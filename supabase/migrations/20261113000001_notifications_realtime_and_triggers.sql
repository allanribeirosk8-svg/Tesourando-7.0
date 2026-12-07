-- ==============================================================================
-- MIGRATION: 20261113000001_notifications_realtime_and_triggers.sql
-- Reformulação Completa do Sistema de Notificações (Multi-Staff, Triggers SECURITY DEFINER e Realtime)
-- ==============================================================================

-- 1. Garantir colunas e índice composto em public.notifications
ALTER TABLE IF EXISTS public.notifications
  ADD COLUMN IF NOT EXISTS barbershop_id UUID REFERENCES public.barbershops(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS staff_id UUID REFERENCES public.staff_profiles(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS user_id UUID,
  ADD COLUMN IF NOT EXISTS type TEXT NOT NULL DEFAULT 'new_appointment',
  ADD COLUMN IF NOT EXISTS title TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS body TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS data JSONB DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS read BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT now();

CREATE INDEX IF NOT EXISTS idx_notifications_barbershop_staff_created
  ON public.notifications (barbershop_id, staff_id, created_at DESC);

-- 2. Habilitar Realtime para public.notifications de forma idempotente
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (
      SELECT 1
      FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = 'notifications'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
    END IF;
  END IF;
END $$;

-- 3. Políticas de RLS para public.notifications (Escopo Multi-Staff + Inserção Pública Segura)
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "notifications_select" ON public.notifications;
CREATE POLICY "notifications_select" ON public.notifications
  FOR SELECT TO authenticated
  USING (
    barbershop_id IN (SELECT public.get_user_barbershop_ids())
    OR user_id = auth.uid()
  );

DROP POLICY IF EXISTS "notifications_insert" ON public.notifications;
CREATE POLICY "notifications_insert" ON public.notifications
  FOR INSERT TO anon, authenticated
  WITH CHECK (
    barbershop_id IN (SELECT public.get_user_barbershop_ids())
    OR EXISTS (SELECT 1 FROM public.barbershops b WHERE b.id = barbershop_id)
  );

DROP POLICY IF EXISTS "notifications_update" ON public.notifications;
CREATE POLICY "notifications_update" ON public.notifications
  FOR UPDATE TO authenticated
  USING (
    barbershop_id IN (SELECT public.get_user_barbershop_ids())
    OR user_id = auth.uid()
  )
  WITH CHECK (
    barbershop_id IN (SELECT public.get_user_barbershop_ids())
    OR user_id = auth.uid()
  );

DROP POLICY IF EXISTS "notifications_delete" ON public.notifications;
CREATE POLICY "notifications_delete" ON public.notifications
  FOR DELETE TO authenticated
  USING (
    barbershop_id IN (SELECT public.get_user_barbershop_ids())
    OR barbershop_id IN (SELECT public.get_admin_barbershop_ids())
    OR user_id = auth.uid()
  );

-- 4. Função Trigger SECURITY DEFINER para Eventos de Agendamento (INSERT e UPDATE de Cancelamento / No-Show)
CREATE OR REPLACE FUNCTION public.fn_notify_appointment_events()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_owner_id UUID;
  v_staff_user_id UUID;
  v_staff_name TEXT;
  v_target_user_id UUID;
  v_service_name TEXT;
  v_time_str TEXT;
  v_date_fmt TEXT;
  v_date_iso TEXT;
  v_payload JSONB;
BEGIN
  IF NEW.barbershop_id IS NULL THEN
    RETURN NEW;
  END IF;

  -- Resolver owner_id da barbearia
  SELECT b.owner_id INTO v_owner_id
  FROM public.barbershops b
  WHERE b.id = NEW.barbershop_id
  LIMIT 1;

  -- Resolver dados do profissional (staff_profiles)
  IF NEW.staff_id IS NOT NULL THEN
    SELECT sp.user_id, sp.name
    INTO v_staff_user_id, v_staff_name
    FROM public.staff_profiles sp
    WHERE sp.id = NEW.staff_id
    LIMIT 1;
  END IF;

  v_target_user_id := COALESCE(v_staff_user_id, v_owner_id, NEW.user_id);
  v_service_name := COALESCE(NULLIF(btrim(NEW.service), ''), 'Atendimento');
  v_time_str := substring(NEW.time::text from 1 for 5);
  v_date_fmt := to_char(NEW.date::date, 'DD/MM');
  v_date_iso := to_char(NEW.date::date, 'YYYY-MM-DD');

  v_payload := jsonb_build_object(
    'appointment_id', NEW.id,
    'date', v_date_iso,
    'time', v_time_str,
    'client_name', NEW.client_name,
    'client_phone', NEW.phone,
    'staff_id', NEW.staff_id,
    'staff_name', v_staff_name,
    'service_name', v_service_name,
    'price', NEW.price
  );

  -- A) Novo Agendamento (AFTER INSERT)
  IF TG_OP = 'INSERT' THEN
    IF NOT EXISTS (
      SELECT 1
      FROM public.notifications n
      WHERE n.barbershop_id = NEW.barbershop_id
        AND (
          n.data->>'appointment_id' = NEW.id::text
          OR n.data->>'appointmentId' = NEW.id::text
        )
        AND n.type IN ('new_appointment', 'appointment_created', 'appointment_confirmed')
        AND n.created_at >= (now() - interval '10 seconds')
    ) THEN
      INSERT INTO public.notifications (
        barbershop_id,
        staff_id,
        user_id,
        type,
        title,
        body,
        data,
        read
      ) VALUES (
        NEW.barbershop_id,
        NEW.staff_id,
        v_target_user_id,
        'new_appointment',
        '📅 Novo agendamento!',
        NEW.client_name || ' agendou ' || v_service_name || ' para ' || v_date_fmt || ' às ' || v_time_str ||
          CASE WHEN v_staff_name IS NOT NULL AND btrim(v_staff_name) <> '' THEN ' (' || v_staff_name || ')' ELSE '' END,
        v_payload,
        false
      );
    END IF;
    RETURN NEW;
  END IF;

  -- B) Cancelamento de Agendamento (AFTER UPDATE quando status muda para 'cancelled')
  IF TG_OP = 'UPDATE' AND OLD.status IS DISTINCT FROM 'cancelled' AND NEW.status = 'cancelled' THEN
    IF NOT EXISTS (
      SELECT 1
      FROM public.notifications n
      WHERE n.barbershop_id = NEW.barbershop_id
        AND (
          n.data->>'appointment_id' = NEW.id::text
          OR n.data->>'appointmentId' = NEW.id::text
        )
        AND n.type = 'appointment_cancelled'
        AND n.created_at >= (now() - interval '10 seconds')
    ) THEN
      INSERT INTO public.notifications (
        barbershop_id,
        staff_id,
        user_id,
        type,
        title,
        body,
        data,
        read
      ) VALUES (
        NEW.barbershop_id,
        NEW.staff_id,
        v_target_user_id,
        'appointment_cancelled',
        '⚠️ Agendamento cancelado',
        NEW.client_name || ' cancelou ' || v_service_name || ' do dia ' || v_date_fmt || ' às ' || v_time_str ||
          CASE WHEN v_staff_name IS NOT NULL AND btrim(v_staff_name) <> '' THEN ' (' || v_staff_name || ')' ELSE '' END,
        v_payload,
        false
      );
    END IF;
    RETURN NEW;
  END IF;

  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  -- Nunca bloquear a transação principal do agendamento caso ocorra erro secundário
  RAISE NOTICE '[fn_notify_appointment_events] Aviso: %', SQLERRM;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_appointment_events ON public.appointments;
CREATE TRIGGER trg_notify_appointment_events
  AFTER INSERT OR UPDATE OF status ON public.appointments
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_notify_appointment_events();
