-- ==============================================================================
-- MIGRATION: Modo Encaixe (Sobreposição Autorizada + Suporte a Profissionais)
-- Data: 2026-12-07
-- Descrição:
--   1. Atualiza a trigger trg_validate_appointment_staff_eligibility para:
--      - Permitir que proprietários, administradores e o próprio profissional ativo
--        (em sua própria agenda) autorizem encaixes (is_exceptional = true).
--      - Liberar sobreposição de horários EXCLUSIVAMENTE quando NEW.is_exceptional = true,
--        mantendo a proteção transacional anti-overbooking (pg_advisory_xact_lock)
--        100% ativa para agendamentos regulares e públicos (is_exceptional = false).
--      - Garantir que encaixes ativos continuem RESERVANDO o horário contra novos
--        agendamentos regulares ou públicos.
--   2. Atualiza a RPC create_my_appointment para aceitar p_is_exceptional boolean DEFAULT false,
--      permitindo que profissionais (staff) façam encaixes na própria agenda com auditoria.
-- ==============================================================================

BEGIN;

-- ------------------------------------------------------------------------------
-- 1. ATUALIZAÇÃO DO TRIGGER: trg_validate_appointment_staff_eligibility
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.trg_validate_appointment_staff_eligibility()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_staff_status text;
  v_staff_barbershop_id uuid;
  v_day_of_week int;
  v_staff_is_open boolean;
  v_staff_start time;
  v_staff_end time;
  v_sched_is_open boolean;
  v_sched_start time;
  v_sched_end time;
  v_start_ts timestamp;
  v_end_ts timestamp;
  v_day_end_ts timestamp;
  v_shift_start_ts timestamp;
  v_shift_end_ts timestamp;
  v_caller_uid uuid := auth.uid();
  v_is_admin_or_owner boolean := false;
  v_is_self_active_staff boolean := false;
  v_is_general_unblocked boolean := false;
  v_is_staff_unblocked boolean := false;
  v_schedule_exists boolean := false;
  v_has_individual_schedule boolean := false;
  v_schedule_changed boolean := false;
BEGIN
  -- 1. Política para staff_id NULL: rejeitado com erro explícito de validação
  IF NEW.staff_id IS NULL THEN
    RAISE EXCEPTION 'staff_id é obrigatório para agendamentos operacionais.' USING ERRCODE = '22023';
  END IF;

  -- 2. Duração e Passagem de Meia-Noite com Aritmética de Timestamp
  IF NEW.duration IS NULL OR NEW.duration <= 0 OR NEW.duration > 720 THEN
    RAISE EXCEPTION 'Duração inválida. Deve estar entre 1 e 720 minutos.' USING ERRCODE = '22023';
  END IF;

  v_start_ts := NEW.date + NEW.time;
  v_end_ts := v_start_ts + (NEW.duration || ' minutes')::interval;
  v_day_end_ts := NEW.date + interval '1 day';

  IF v_end_ts > v_day_end_ts THEN
    RAISE EXCEPTION 'Agendamento ultrapassa o encerramento do dia (meia-noite). Horário e duração inválidos.' USING ERRCODE = '22023';
  END IF;

  -- 3. Detectar se houve alteração de grade, profissional, status ou data/hora
  IF TG_OP = 'UPDATE' THEN
    IF (OLD.status IN ('cancelled', 'no-show') AND NEW.status NOT IN ('cancelled', 'no-show'))
       OR NEW.staff_id IS DISTINCT FROM OLD.staff_id
       OR NEW.barbershop_id <> OLD.barbershop_id
       OR NEW.date <> OLD.date
       OR NEW.time <> OLD.time
       OR NEW.duration <> OLD.duration
       OR NEW.is_exceptional IS DISTINCT FROM OLD.is_exceptional THEN
      v_schedule_changed := true;
    END IF;
  ELSE
    v_schedule_changed := true;
  END IF;

  -- 4. Validação relacional e de status com lock FOR SHARE
  SELECT status, barbershop_id INTO v_staff_status, v_staff_barbershop_id
  FROM public.staff_profiles
  WHERE id = NEW.staff_id
  FOR SHARE;

  IF v_staff_barbershop_id IS NULL OR v_staff_barbershop_id <> NEW.barbershop_id THEN
    RAISE EXCEPTION 'O profissional selecionado não pertence a esta barbearia.' USING ERRCODE = '22023';
  END IF;

  IF (TG_OP = 'INSERT' OR v_schedule_changed = true) THEN
    IF v_staff_status <> 'active' THEN
      RAISE EXCEPTION 'Não é permitido criar, reatribuir, reagendar ou reocupar horário para um profissional inativo ou suspenso.' USING ERRCODE = '22023';
    END IF;
  END IF;

  -- 5. Auditoria e Proteção de Encaixes / Exceções (is_exceptional)
  IF NEW.is_exceptional IS TRUE THEN
    IF TG_OP = 'INSERT' OR (TG_OP = 'UPDATE' AND (OLD.is_exceptional IS NOT TRUE OR v_schedule_changed = true)) THEN
      IF v_caller_uid IS NULL THEN
        RAISE EXCEPTION 'Encaixes requerem autorização de usuário autenticado da barbearia.'
          USING ERRCODE = '42501';
      END IF;

      -- Proprietário ou Administrador da barbearia
      SELECT true INTO v_is_admin_or_owner
      FROM public.barbershops b
      WHERE b.id = NEW.barbershop_id AND b.owner_id = v_caller_uid
      UNION
      SELECT true FROM public.barbershop_members bm
      WHERE bm.barbershop_id = NEW.barbershop_id
        AND bm.user_id = v_caller_uid
        AND bm.role IN ('owner', 'admin')
      LIMIT 1;

      -- Próprio profissional ativo operando estritamente na própria agenda
      IF coalesce(v_is_admin_or_owner, false) = false THEN
        SELECT true INTO v_is_self_active_staff
        FROM public.staff_profiles sp
        JOIN public.barbershop_members bm
          ON bm.barbershop_id = sp.barbershop_id
         AND bm.user_id = v_caller_uid
        WHERE sp.id = NEW.staff_id
          AND sp.barbershop_id = NEW.barbershop_id
          AND sp.user_id = v_caller_uid
          AND sp.status = 'active'
        LIMIT 1;
      END IF;

      IF coalesce(v_is_admin_or_owner, false) = false
         AND coalesce(v_is_self_active_staff, false) = false THEN
        RAISE EXCEPTION 'Acesso negado: apenas proprietários, administradores ou o próprio profissional ativo podem autorizar encaixes.'
          USING ERRCODE = '42501';
      END IF;

      NEW.exceptional_by := v_caller_uid;
      NEW.exceptional_at := now();
    ELSE
      NEW.exceptional_by := OLD.exceptional_by;
      NEW.exceptional_at := OLD.exceptional_at;
    END IF;
  ELSE
    NEW.exceptional_by := NULL;
    NEW.exceptional_at := NULL;
  END IF;

  -- 6. Cancelamento / no-show desocupa horário
  IF NEW.status IN ('cancelled', 'no-show') THEN
    RETURN NEW;
  END IF;

  -- 7. Validação de Expediente, Pausas e Bloqueios para Agendamentos Regulares (is_exceptional = false)
  IF NEW.is_exceptional IS NOT TRUE AND v_schedule_changed = true THEN
    v_day_of_week := extract(dow FROM NEW.date);

    -- 7.1 Horário de Trabalho (Individual ou Herança Geral)
    SELECT is_open, start_time, end_time INTO v_staff_is_open, v_staff_start, v_staff_end
    FROM public.staff_availability
    WHERE barbershop_id = NEW.barbershop_id AND staff_id = NEW.staff_id AND day_of_week = v_day_of_week;

    IF FOUND THEN
      v_schedule_exists := true;
      v_has_individual_schedule := true;
      IF coalesce(v_staff_is_open, false) = false THEN
        RAISE EXCEPTION 'O profissional não atende neste dia da semana. Para agendar fora do expediente, ative o Modo Encaixe.' USING ERRCODE = '22023';
      END IF;

      v_shift_start_ts := NEW.date + v_staff_start;
      v_shift_end_ts := CASE
        WHEN v_staff_end = '24:00:00'::time OR (v_staff_end = '00:00:00'::time AND v_staff_start > '00:00:00'::time)
          THEN NEW.date + interval '1 day'
        ELSE NEW.date + v_staff_end
      END;

      IF v_start_ts < v_shift_start_ts OR v_end_ts > v_shift_end_ts THEN
        RAISE EXCEPTION 'Horário fora do expediente do profissional. Para agendar fora do horário, ative o Modo Encaixe.' USING ERRCODE = '22023';
      END IF;
    ELSE
      -- Herança da grade geral da barbearia
      SELECT is_open, start_time, end_time INTO v_sched_is_open, v_sched_start, v_sched_end
      FROM public.weekly_schedule
      WHERE barbershop_id = NEW.barbershop_id AND day_of_week = v_day_of_week;

      IF FOUND THEN
        v_schedule_exists := true;
        IF coalesce(v_sched_is_open, false) = false THEN
          RAISE EXCEPTION 'A barbearia está fechada neste dia da semana. Para agendar fora do expediente, ative o Modo Encaixe.' USING ERRCODE = '22023';
        END IF;

        v_shift_start_ts := NEW.date + v_sched_start;
        v_shift_end_ts := CASE
          WHEN v_sched_end = '24:00:00'::time OR (v_sched_end = '00:00:00'::time AND v_sched_start > '00:00:00'::time)
            THEN NEW.date + interval '1 day'
          ELSE NEW.date + v_sched_end
        END;

        IF v_start_ts < v_shift_start_ts OR v_end_ts > v_shift_end_ts THEN
          RAISE EXCEPTION 'Horário fora do expediente da barbearia. Para agendar fora do horário, ative o Modo Encaixe.' USING ERRCODE = '22023';
        END IF;
      END IF;
    END IF;

    IF v_schedule_exists = false THEN
      RAISE EXCEPTION 'Nenhum horário de funcionamento configurado para este dia da semana. Não é permitido agendar sem grade definida.' USING ERRCODE = '22023';
    END IF;

    -- 7.2 Distinção Estrita de Desbloqueios: Geral vs Individual
    SELECT true INTO v_is_general_unblocked
    FROM public.unblocked_slots u
    WHERE u.barbershop_id = NEW.barbershop_id
      AND u.date = NEW.date
      AND u.staff_id IS NULL
      AND to_char(u.time::time, 'HH24:MI') = to_char(NEW.time, 'HH24:MI')
    LIMIT 1;

    SELECT true INTO v_is_staff_unblocked
    FROM public.unblocked_slots u
    WHERE u.barbershop_id = NEW.barbershop_id
      AND u.date = NEW.date
      AND u.staff_id = NEW.staff_id
      AND to_char(u.time::time, 'HH24:MI') = to_char(NEW.time, 'HH24:MI')
    LIMIT 1;

    -- Pausas e Bloqueios Gerais da Barbearia
    IF coalesce(v_is_general_unblocked, false) = false THEN
      IF v_has_individual_schedule = false THEN
        IF EXISTS (
          SELECT 1 FROM public.weekly_breaks wb
          WHERE wb.barbershop_id = NEW.barbershop_id
            AND wb.staff_id IS NULL
            AND wb.day_of_week = v_day_of_week
            AND (
              v_start_ts < (NEW.date + coalesce(wb.start_time, wb.time) + (
                CASE
                  WHEN wb.end_time IS NOT NULL AND wb.end_time > coalesce(wb.start_time, wb.time)
                    THEN (wb.end_time - coalesce(wb.start_time, wb.time))
                  WHEN wb.end_time = '24:00:00'::time OR (wb.end_time = '00:00:00'::time AND coalesce(wb.start_time, wb.time) > '00:00:00'::time)
                    THEN (interval '24 hours' - coalesce(wb.start_time, wb.time)::interval)
                  ELSE interval '30 minutes'
                END
              ))
              AND v_end_ts > (NEW.date + coalesce(wb.start_time, wb.time))
            )
        ) THEN
          RAISE EXCEPTION 'SLOT_OCCUPIED: Horário coincide com período de intervalo da barbearia.' USING ERRCODE = '23505';
        END IF;
      END IF;

      IF EXISTS (
        SELECT 1 FROM public.blocked_slots b
        WHERE b.barbershop_id = NEW.barbershop_id
          AND b.staff_id IS NULL
          AND b.date = NEW.date
          AND (v_start_ts < (b.date + b.time::time + interval '30 minutes') AND v_end_ts > (b.date + b.time::time))
      ) THEN
        RAISE EXCEPTION 'SLOT_OCCUPIED: Horário bloqueado na agenda do estabelecimento.' USING ERRCODE = '23505';
      END IF;
    END IF;

    -- Pausas e Bloqueios Individuais deste profissional
    IF coalesce(v_is_staff_unblocked, false) = false THEN
      IF EXISTS (
        SELECT 1 FROM public.weekly_breaks wb
        WHERE wb.barbershop_id = NEW.barbershop_id
          AND wb.staff_id = NEW.staff_id
          AND wb.day_of_week = v_day_of_week
          AND (
            v_start_ts < (NEW.date + coalesce(wb.start_time, wb.time) + (
              CASE
                WHEN wb.end_time IS NOT NULL AND wb.end_time > coalesce(wb.start_time, wb.time)
                  THEN (wb.end_time - coalesce(wb.start_time, wb.time))
                WHEN wb.end_time = '24:00:00'::time OR (wb.end_time = '00:00:00'::time AND coalesce(wb.start_time, wb.time) > '00:00:00'::time)
                  THEN (interval '24 hours' - coalesce(wb.start_time, wb.time)::interval)
                ELSE interval '30 minutes'
              END
            ))
            AND v_end_ts > (NEW.date + coalesce(wb.start_time, wb.time))
          )
      ) THEN
        RAISE EXCEPTION 'SLOT_OCCUPIED: Horário coincide com intervalo de descanso deste profissional.' USING ERRCODE = '23505';
      END IF;

      IF EXISTS (
        SELECT 1 FROM public.blocked_slots b
        WHERE b.barbershop_id = NEW.barbershop_id
          AND b.staff_id = NEW.staff_id
          AND b.date = NEW.date
          AND (v_start_ts < (b.date + b.time::time + interval '30 minutes') AND v_end_ts > (b.date + b.time::time))
      ) THEN
        RAISE EXCEPTION 'SLOT_OCCUPIED: Profissional indisponível neste horário.' USING ERRCODE = '23505';
      END IF;
    END IF;
  END IF;

  -- 8. SERIALIZAÇÃO TRANSACIONAL ANTI-SOBREPOSIÇÃO
  --    • Agendamentos regulares e públicos (is_exceptional = false) continuam BLOQUEADOS
  --      contra qualquer atendimento ativo (inclusive encaixes já existentes — reserva garantida!).
  --    • Encaixes autorizados (is_exceptional = true) ignoram choque de horário.
  IF NEW.is_exceptional IS NOT TRUE AND v_schedule_changed = true THEN
    PERFORM pg_advisory_xact_lock(
      hashtextextended(
        NEW.barbershop_id::text
        || ':' || NEW.date::text
        || ':' || NEW.staff_id::text,
        0
      )
    );

    IF EXISTS (
      SELECT 1 FROM public.appointments a
      WHERE a.barbershop_id = NEW.barbershop_id
        AND a.staff_id = NEW.staff_id
        AND a.date = NEW.date
        AND a.id <> coalesce(NEW.id, '00000000-0000-0000-0000-000000000000'::uuid)
        AND a.status NOT IN ('cancelled', 'no-show')
        AND (v_start_ts < (a.date + a.time + (coalesce(a.duration, 30) || ' minutes')::interval))
        AND (v_end_ts > (a.date + a.time))
    ) THEN
      RAISE EXCEPTION 'SLOT_OCCUPIED: Horário já ocupado por outro atendimento para este profissional.'
        USING ERRCODE = '23505';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validate_appointment_integrity ON public.appointments;
DROP TRIGGER IF EXISTS trg_validate_appointment_staff_eligibility ON public.appointments;
CREATE TRIGGER trg_validate_appointment_staff_eligibility
  BEFORE INSERT OR UPDATE OF staff_id, barbershop_id, date, time, duration, status, is_exceptional, exceptional_by, exceptional_at
  ON public.appointments
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_validate_appointment_staff_eligibility();

-- ------------------------------------------------------------------------------
-- 2. ATUALIZAÇÃO DA RPC: create_my_appointment (suporte a p_is_exceptional)
-- ------------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.create_my_appointment(uuid, text, text, uuid[], date, time, text);

CREATE OR REPLACE FUNCTION public.create_my_appointment(
  p_barbershop_id uuid,
  p_client_name text,
  p_client_phone text,
  p_service_ids uuid[],
  p_date date,
  p_time time,
  p_observation text DEFAULT NULL,
  p_is_exceptional boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_caller_uid uuid := auth.uid();
  v_staff_id uuid;
  v_owner_id uuid;
  v_total_price numeric := 0;
  v_total_duration int := 0;
  v_service_names text;
  v_valid_services_count int;
  v_customer_id uuid;
  v_new_apt record;
  v_clean_phone text := regexp_replace(coalesce(p_client_phone, ''), '\D', '', 'g');
  v_clean_name text := trim(p_client_name);
  v_clean_obs text := trim(p_observation);
  v_is_exceptional boolean := coalesce(p_is_exceptional, false);
BEGIN
  IF v_caller_uid IS NULL THEN
    RAISE EXCEPTION 'Não autenticado' USING ERRCODE = '42501';
  END IF;

  IF p_barbershop_id IS NULL THEN
    RAISE EXCEPTION 'barbershop_id é obrigatório.' USING ERRCODE = '22023';
  END IF;

  -- Resolver perfil de colaborador ativo do chamador
  SELECT sp.id, b.owner_id
  INTO v_staff_id, v_owner_id
  FROM public.barbershops b
  JOIN public.staff_profiles sp ON sp.barbershop_id = b.id
  WHERE b.id = p_barbershop_id
    AND sp.user_id = v_caller_uid
    AND sp.status = 'active';

  IF v_staff_id IS NULL THEN
    RAISE EXCEPTION 'Perfil de profissional ativo não encontrado para este usuário no estabelecimento.' USING ERRCODE = '42501';
  END IF;

  -- Conferir membership ativa
  IF NOT EXISTS (
    SELECT 1 FROM public.barbershop_members bm
    WHERE bm.barbershop_id = p_barbershop_id AND bm.user_id = v_caller_uid
  ) THEN
    RAISE EXCEPTION 'Vínculo de membro inativo para este estabelecimento.' USING ERRCODE = '42501';
  END IF;

  IF length(v_clean_name) < 2 OR length(v_clean_name) > 100 THEN
    RAISE EXCEPTION 'Nome do cliente deve ter entre 2 e 100 caracteres.' USING ERRCODE = '22023';
  END IF;

  IF length(v_clean_phone) < 8 OR length(v_clean_phone) > 15 THEN
    RAISE EXCEPTION 'Telefone do cliente inválido.' USING ERRCODE = '22023';
  END IF;

  IF p_date < (now() AT TIME ZONE 'America/Sao_Paulo')::date THEN
    RAISE EXCEPTION 'Data do agendamento não pode ser no passado.' USING ERRCODE = '22023';
  END IF;

  IF p_service_ids IS NULL OR array_length(p_service_ids, 1) IS NULL OR array_length(p_service_ids, 1) < 1 THEN
    RAISE EXCEPTION 'Selecione ao menos um serviço.' USING ERRCODE = '22023';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.services
    WHERE barbershop_id = p_barbershop_id
      AND id = ANY(p_service_ids)
      AND (duration IS NULL OR duration <= 0)
  ) THEN
    RAISE EXCEPTION 'Um ou mais serviços possuem duração inválida (deve ser estritamente positiva).' USING ERRCODE = '22023';
  END IF;

  SELECT count(*), coalesce(sum(price), 0), coalesce(sum(duration), 0), string_agg(name, ' + ')
  INTO v_valid_services_count, v_total_price, v_total_duration, v_service_names
  FROM public.services
  WHERE barbershop_id = p_barbershop_id
    AND id = ANY(p_service_ids);

  IF v_valid_services_count <> array_length(p_service_ids, 1) THEN
    RAISE EXCEPTION 'Um ou mais serviços não pertencem a esta barbearia.' USING ERRCODE = '22023';
  END IF;

  IF v_total_duration <= 0 OR v_total_duration > 720 THEN
    RAISE EXCEPTION 'Duração total de serviços inválida (deve estar entre 1 e 720 minutos).' USING ERRCODE = '22023';
  END IF;

  IF (p_date + p_time + (v_total_duration || ' minutes')::interval) > (p_date + interval '1 day') THEN
    RAISE EXCEPTION 'Agendamento ultrapassa o encerramento do dia (meia-noite). Horário e duração inválidos.' USING ERRCODE = '22023';
  END IF;

  -- Upsert do cliente por telefone normalizado (exceto walk-in sem telefone 00000000000)
  IF v_clean_phone <> '00000000000' THEN
    SELECT id INTO v_customer_id
    FROM public.customers
    WHERE barbershop_id = p_barbershop_id
      AND regexp_replace(phone, '\D', '', 'g') = v_clean_phone
    LIMIT 1;

    IF v_customer_id IS NULL THEN
      BEGIN
        INSERT INTO public.customers (barbershop_id, user_id, name, phone, cut_count)
        VALUES (p_barbershop_id, v_owner_id, v_clean_name, v_clean_phone, 0)
        RETURNING id INTO v_customer_id;
      EXCEPTION WHEN unique_violation THEN
        SELECT id INTO v_customer_id
        FROM public.customers
        WHERE barbershop_id = p_barbershop_id
          AND regexp_replace(phone, '\D', '', 'g') = v_clean_phone
        LIMIT 1;

        UPDATE public.customers
        SET name = v_clean_name, phone = v_clean_phone, updated_at = now()
        WHERE id = v_customer_id;
      END;
    ELSE
      UPDATE public.customers
      SET name = v_clean_name, phone = v_clean_phone, updated_at = now()
      WHERE id = v_customer_id;
    END IF;
  END IF;

  -- Inserir agendamento (o trigger trg_validate_appointment_staff_eligibility aplica todas as regras)
  INSERT INTO public.appointments (
    barbershop_id,
    user_id,
    staff_id,
    client_name,
    phone,
    service,
    price,
    duration,
    date,
    time,
    status,
    observation,
    is_exceptional
  ) VALUES (
    p_barbershop_id,
    v_caller_uid,
    v_staff_id,
    v_clean_name,
    CASE WHEN v_clean_phone = '00000000000' THEN '' ELSE v_clean_phone END,
    v_service_names,
    v_total_price,
    v_total_duration,
    p_date,
    p_time,
    'pending',
    v_clean_obs,
    v_is_exceptional
  )
  RETURNING * INTO v_new_apt;

  RETURN jsonb_build_object(
    'id', v_new_apt.id,
    'barbershop_id', v_new_apt.barbershop_id,
    'staff_id', v_new_apt.staff_id,
    'client_name', v_new_apt.client_name,
    'phone', v_new_apt.phone,
    'service', v_new_apt.service,
    'price', v_new_apt.price,
    'duration', v_new_apt.duration,
    'date', v_new_apt.date,
    'time', to_char(v_new_apt.time, 'HH24:MI'),
    'status', v_new_apt.status,
    'observation', v_new_apt.observation,
    'is_exceptional', v_new_apt.is_exceptional,
    'exceptional_by', v_new_apt.exceptional_by,
    'exceptional_at', v_new_apt.exceptional_at,
    'created_at', v_new_apt.created_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.create_my_appointment(uuid, text, text, uuid[], date, time, text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_my_appointment(uuid, text, text, uuid[], date, time, text, boolean) TO authenticated;

COMMIT;
