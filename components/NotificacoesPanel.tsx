import React, { useMemo, useState } from 'react';
import {
  Bell,
  X,
  CheckCheck,
  Trash2,
  CalendarPlus,
  CalendarX2,
  AlertTriangle,
  Scissors,
  ChevronRight,
  Clock,
} from 'lucide-react';
import { FaWhatsapp } from 'react-icons/fa';
import { motion, AnimatePresence } from 'framer-motion';
import { AppNotification, Staff } from '../types';

interface Props {
  open: boolean;
  onClose: () => void;
  notifications: AppNotification[];
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onClearRead?: () => void;
  onDelete?: (id: string) => void;
  onNavigateToAppointment?: (notification: AppNotification) => void;
  isOwner?: boolean;
  myStaffId?: string | null;
  staffList?: Staff[];
}

function formatRelativeTime(createdAt: number): string {
  if (!createdAt) return '';
  const now = Date.now();
  const diffSec = Math.max(0, Math.floor((now - createdAt) / 1000));

  if (diffSec < 60) return 'Agora mesmo';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `há ${diffMin} min`;

  const dateObj = new Date(createdAt);
  const nowDate = new Date(now);
  const timeStr = dateObj.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const isSameDay =
    dateObj.getDate() === nowDate.getDate() &&
    dateObj.getMonth() === nowDate.getMonth() &&
    dateObj.getFullYear() === nowDate.getFullYear();

  if (isSameDay) {
    return `Hoje às ${timeStr}`;
  }

  const yesterday = new Date(nowDate);
  yesterday.setDate(nowDate.getDate() - 1);
  const isYesterday =
    dateObj.getDate() === yesterday.getDate() &&
    dateObj.getMonth() === yesterday.getMonth() &&
    dateObj.getFullYear() === yesterday.getFullYear();

  if (isYesterday) {
    return `Ontem às ${timeStr}`;
  }

  const dayMonth = dateObj.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
  });
  return `${dayMonth} às ${timeStr}`;
}

function buildWhatsAppClientUrl(phone: string, clientName?: string, date?: string, time?: string): string {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '';
  const normalizedPhone = digits.startsWith('55') && digits.length >= 12 ? digits : `55${digits}`;
  const formattedDate = date ? date.split('-').reverse().slice(0, 2).join('/') : '';
  const greeting = clientName ? `Olá, ${clientName}!` : 'Olá!';
  const contextText =
    formattedDate && time
      ? `${greeting} Falando sobre seu horário do dia ${formattedDate} às ${time}.`
      : greeting;
  return `https://api.whatsapp.com/send?phone=${normalizedPhone}&text=${encodeURIComponent(contextText)}`;
}

export default function NotificacoesPanel({
  open,
  onClose,
  notifications,
  onMarkRead,
  onMarkAllRead,
  onClearRead,
  onDelete,
  onNavigateToAppointment,
  isOwner = false,
  myStaffId = null,
  staffList = [],
}: Props) {
  const [statusFilter, setStatusFilter] = useState<'all' | 'unread'>('all');
  const [scopeFilter, setScopeFilter] = useState<'all' | 'mine' | 'team'>('all');

  // Fechar ao pressionar botão voltar no navegador/mobile
  React.useEffect(() => {
    if (open) {
      const handlePop = () => {
        onClose();
      };
      window.history.pushState(null, '', window.location.href);
      window.addEventListener('popstate', handlePop);
      return () => {
        window.removeEventListener('popstate', handlePop);
      };
    }
  }, [open, onClose]);

  const activeStaffCount = useMemo(
    () => (staffList || []).filter((s) => s.status !== 'inactive').length,
    [staffList]
  );
  const showTeamScopePills = isOwner && activeStaffCount > 1;

  const staffNameMap = useMemo(() => {
    const map = new Map<string, string>();
    (staffList || []).forEach((s) => {
      if (s.id && s.name) map.set(s.id, s.name);
      if (s.userId && s.name) map.set(s.userId, s.name);
    });
    return map;
  }, [staffList]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const readCount = useMemo(
    () => notifications.filter((n) => n.read).length,
    [notifications]
  );

  const filteredNotifications = useMemo(() => {
    return notifications.filter((n) => {
      if (statusFilter === 'unread' && n.read) return false;

      if (showTeamScopePills && scopeFilter !== 'all') {
        const notifStaffId =
          n.staffId ||
          n.data?.staff_id ||
          n.data?.staffId ||
          n.meta?.staff_id ||
          n.meta?.staffId ||
          null;

        if (scopeFilter === 'mine') {
          if (!myStaffId) return true;
          return !notifStaffId || notifStaffId === myStaffId;
        }
        if (scopeFilter === 'team') {
          if (!notifStaffId) return false;
          return !myStaffId || notifStaffId !== myStaffId;
        }
      }

      return true;
    });
  }, [notifications, statusFilter, scopeFilter, showTeamScopePills, myStaffId]);

  // Agrupar notificações filtradas por data (HOJE, ONTEM, DD/MM/YYYY)
  const groupedNotifications = useMemo<Record<string, AppNotification[]>>(() => {
    const groups: Record<string, AppNotification[]> = {};
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')}`;

    const yesterdayDate = new Date(now);
    yesterdayDate.setDate(now.getDate() - 1);
    const yesterday = `${yesterdayDate.getFullYear()}-${String(
      yesterdayDate.getMonth() + 1
    ).padStart(2, '0')}-${String(yesterdayDate.getDate()).padStart(2, '0')}`;

    filteredNotifications.forEach((n) => {
      let dateStr = today;
      try {
        const d = new Date(n.createdAt);
        dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
          d.getDate()
        ).padStart(2, '0')}`;
      } catch {
        dateStr = today;
      }

      let groupKey = dateStr;
      if (dateStr === today) groupKey = 'HOJE';
      else if (dateStr === yesterday) groupKey = 'ONTEM';
      else groupKey = dateStr.split('-').reverse().join('/');

      if (!groups[groupKey]) groups[groupKey] = [];
      groups[groupKey].push(n);
    });

    return groups;
  }, [filteredNotifications]);

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/65 backdrop-blur-[2px] z-[300]"
            onClick={onClose}
          />
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 26, stiffness: 220 }}
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={0.2}
            onDragEnd={(_e, info) => {
              if (info.offset.y > 100 || info.velocity.y > 500) {
                onClose();
              }
            }}
            className="fixed inset-x-0 bottom-0 z-[301] bg-[#0F1E35] border-t border-white/10 rounded-t-3xl shadow-2xl flex flex-col h-[80vh] max-w-lg mx-auto"
          >
            {/* Drag Handle */}
            <div className="w-full flex justify-center pt-3 pb-1.5 shrink-0">
              <div className="w-10 h-1 bg-white/20 rounded-full" />
            </div>

            {/* Header */}
            <div className="px-4 pb-3 border-b border-white/10 shrink-0 space-y-2.5">
              {/* Linha 1 (Topo): Ícone + Notificações + Badge contador à esquerda | Botão X à direita */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-[#F59E0B]/15 border border-[#F59E0B]/30 flex items-center justify-center shrink-0">
                    <Bell size={16} className="text-[#F59E0B]" />
                  </div>
                  <h2 className="whitespace-nowrap text-base font-bold text-white">
                    Notificações
                  </h2>
                  {unreadCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-[#F59E0B] text-[#0F1E35] text-[11px] font-black shrink-0">
                      {unreadCount}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  className="w-8 h-8 rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center text-slate-300 hover:text-white transition-colors cursor-pointer shrink-0"
                  aria-label="Fechar notificações"
                >
                  <X size={16} />
                </button>
              </div>

              {/* Linha 2 (Barra de filtros + ações compactas na mesma linha em 360px) */}
              <div className="flex items-center justify-between gap-2 flex-nowrap">
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setStatusFilter('all')}
                    className={`px-2.5 py-1 rounded-xl text-xs font-extrabold transition-all cursor-pointer whitespace-nowrap ${
                      statusFilter === 'all'
                        ? 'bg-[#F59E0B] text-[#0F1E35] shadow-sm'
                        : 'bg-[#161F33] text-slate-300 border border-white/10 hover:border-white/20'
                    }`}
                  >
                    Todas
                  </button>
                  <button
                    type="button"
                    onClick={() => setStatusFilter('unread')}
                    className={`px-2.5 py-1 rounded-xl text-xs font-extrabold transition-all cursor-pointer whitespace-nowrap ${
                      statusFilter === 'unread'
                        ? 'bg-[#F59E0B] text-[#0F1E35] shadow-sm'
                        : 'bg-[#161F33] text-slate-300 border border-white/10 hover:border-white/20'
                    }`}
                  >
                    Não lidas ({unreadCount})
                  </button>
                </div>

                {(unreadCount > 0 || (readCount > 0 && onClearRead)) && (
                  <div className="flex items-center gap-1.5 shrink-0 ml-auto">
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={onMarkAllRead}
                        title="Marcar todas como lidas"
                        className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-bold text-slate-200 hover:text-white flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <CheckCheck size={12} className="text-[#F59E0B] shrink-0" />
                        <span>Ler</span>
                      </button>
                    )}

                    {readCount > 0 && onClearRead && (
                      <button
                        type="button"
                        onClick={onClearRead}
                        title="Limpar notificações lidas"
                        className="px-2 py-1 rounded-lg bg-white/5 hover:bg-rose-500/15 border border-white/10 hover:border-rose-500/30 text-[11px] font-bold text-slate-300 hover:text-rose-300 flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <Trash2 size={11} className="shrink-0" />
                        <span>Limpar</span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Linha 3 (Escopo do Dono): Segmented control Todos | Minha Agenda | Equipe ocupando 100% da largura */}
              {showTeamScopePills && (
                <div className="grid grid-cols-3 gap-1 bg-[#161F33] p-1 rounded-xl border border-white/10 h-9">
                  <button
                    type="button"
                    onClick={() => setScopeFilter('all')}
                    className={`flex items-center justify-center px-2 rounded-lg text-[11px] transition-all cursor-pointer whitespace-nowrap ${
                      scopeFilter === 'all'
                        ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30 font-semibold shadow-sm'
                        : 'text-slate-400 hover:text-white font-medium border border-transparent'
                    }`}
                  >
                    Todos
                  </button>
                  <button
                    type="button"
                    onClick={() => setScopeFilter((prev) => (prev === 'mine' ? 'all' : 'mine'))}
                    className={`flex items-center justify-center px-2 rounded-lg text-[11px] transition-all cursor-pointer whitespace-nowrap ${
                      scopeFilter === 'mine'
                        ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30 font-semibold shadow-sm'
                        : 'text-slate-400 hover:text-white font-medium border border-transparent'
                    }`}
                  >
                    Minha Agenda
                  </button>
                  <button
                    type="button"
                    onClick={() => setScopeFilter((prev) => (prev === 'team' ? 'all' : 'team'))}
                    className={`flex items-center justify-center px-2 rounded-lg text-[11px] transition-all cursor-pointer whitespace-nowrap ${
                      scopeFilter === 'team'
                        ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30 font-semibold shadow-sm'
                        : 'text-slate-400 hover:text-white font-medium border border-transparent'
                    }`}
                  >
                    Equipe
                  </button>
                </div>
              )}
            </div>

            {/* Lista de Notificações */}
            <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-5">
              {filteredNotifications.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center px-4 py-8">
                  <div className="w-14 h-14 rounded-2xl bg-[#161F33] border border-white/10 flex items-center justify-center mb-3">
                    <Bell size={26} className="text-slate-400 opacity-60" />
                  </div>
                  <h3 className="font-bold text-white text-sm mb-1">
                    {statusFilter === 'unread'
                      ? 'Nenhuma notificação não lida'
                      : 'Nenhuma notificação por aqui'}
                  </h3>
                  <p className="text-xs text-slate-400 font-medium max-w-[240px]">
                    Quando novos agendamentos ou cancelamentos acontecerem, eles aparecerão aqui em tempo real.
                  </p>
                </div>
              ) : (
                (Object.entries(groupedNotifications) as [string, AppNotification[]][]).map(
                  ([dateLabel, notifs]) => (
                    <div key={dateLabel} className="space-y-2.5">
                      <h3 className="text-[10px] font-black tracking-widest uppercase text-slate-400 px-1">
                        {dateLabel}
                      </h3>

                      <div className="space-y-2">
                        {notifs.map((n) => {
                          const rawMeta = { ...(n.meta || {}), ...(n.data || {}) };
                          const aptDate: string | undefined = rawMeta.date
                            ? String(rawMeta.date).substring(0, 10)
                            : undefined;
                          const aptTime: string | undefined = rawMeta.time
                            ? String(rawMeta.time).substring(0, 5)
                            : undefined;
                          const clientPhone: string | undefined =
                            rawMeta.client_phone || rawMeta.clientPhone || rawMeta.phone;
                          const clientName: string | undefined =
                            rawMeta.client_name || rawMeta.clientName;
                          const notifStaffId: string | null =
                            n.staffId || rawMeta.staff_id || rawMeta.staffId || null;
                          const resolvedStaffName: string | null =
                            rawMeta.staff_name ||
                            rawMeta.staffName ||
                            (notifStaffId ? staffNameMap.get(notifStaffId) || null : null);

                          const showStaffBadge = Boolean(isOwner && resolvedStaffName);
                          const cleanTitle =
                            String(n.title || '')
                              .replace(/^[\p{Emoji}\p{Emoji_Presentation}\uFE0F\s]+/u, '')
                              .trim() || n.title;

                          let displayMessage = String(n.message || '').trim();
                          if (showStaffBadge && resolvedStaffName) {
                            const escapedFull = resolvedStaffName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                            const firstStaffName = resolvedStaffName.split(' ')[0];
                            const escapedFirst = firstStaffName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                            displayMessage = displayMessage
                              .replace(new RegExp(`\\s*\\((?:${escapedFull}|${escapedFirst})\\)\\.?\\s*$`, 'i'), '')
                              .trim();
                          }

                          const isCancelled = n.type === 'appointment_cancelled';
                          const isNoShow = n.type === 'no_show_alert' || n.type === 'no_show';
                          const hasDeepLink = Boolean(
                            aptDate || rawMeta.appointment_id || rawMeta.appointmentId
                          );

                          const iconConfig = isCancelled
                            ? {
                                Icon: CalendarX2,
                                boxClass: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
                                cardBorder: !n.read
                                  ? 'border-rose-500/35 bg-[#161F33]'
                                  : 'border-white/8 bg-[#161F33]/60',
                              }
                            : isNoShow
                            ? {
                                Icon: AlertTriangle,
                                boxClass: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
                                cardBorder: !n.read
                                  ? 'border-amber-500/35 bg-[#161F33]'
                                  : 'border-white/8 bg-[#161F33]/60',
                              }
                            : {
                                Icon: CalendarPlus,
                                boxClass: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
                                cardBorder: !n.read
                                  ? 'border-[#F59E0B]/35 bg-[#161F33]'
                                  : 'border-white/8 bg-[#161F33]/60',
                              };

                          const { Icon } = iconConfig;
                          const relativeTimeLabel = formatRelativeTime(n.createdAt);
                          const shortAptDate = aptDate
                            ? aptDate.split('-').reverse().slice(0, 2).join('/')
                            : '';

                          const whatsappUrl = clientPhone
                            ? buildWhatsAppClientUrl(clientPhone, clientName, aptDate, aptTime)
                            : '';

                          return (
                            <div
                              key={n.id}
                              onClick={() => {
                                if (!n.read) onMarkRead(n.id);
                                if (hasDeepLink && onNavigateToAppointment) {
                                  onClose();
                                  onNavigateToAppointment(n);
                                }
                              }}
                              className={`p-3 rounded-2xl border transition-all relative ${
                                iconConfig.cardBorder
                              } ${
                                hasDeepLink
                                  ? 'cursor-pointer hover:border-white/25 active:scale-[0.99]'
                                  : ''
                              }`}
                            >
                              <div className="flex items-start gap-2.5">
                                {/* Ícone Semântico */}
                                <div
                                  className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 ${iconConfig.boxClass}`}
                                >
                                  <Icon size={17} />
                                </div>

                                {/* Conteúdo Principal */}
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-1.5 min-w-0">
                                      {!n.read && (
                                        <span
                                          className={`w-2 h-2 rounded-full shrink-0 ${
                                            isCancelled
                                              ? 'bg-rose-400 shadow-[0_0_8px_rgba(244,63,94,0.7)]'
                                              : 'bg-[#F59E0B] shadow-[0_0_8px_rgba(245,158,11,0.7)]'
                                          }`}
                                        />
                                      )}
                                      <h4
                                        className={`text-xs sm:text-sm truncate ${
                                          n.read
                                            ? 'text-slate-200 font-bold'
                                            : 'text-white font-black'
                                        }`}
                                      >
                                        {cleanTitle}
                                      </h4>
                                    </div>

                                    <span className="text-[10px] font-bold text-slate-400 shrink-0 whitespace-nowrap">
                                      {relativeTimeLabel}
                                    </span>
                                  </div>

                                  <p
                                    className={`text-xs leading-snug mt-1 ${
                                      n.read ? 'text-slate-400 font-medium' : 'text-slate-200 font-semibold'
                                    }`}
                                  >
                                    {displayMessage}
                                  </p>

                                  {isCancelled && (shortAptDate || aptTime) && (
                                    <div className="mt-1.5">
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-500/15 border border-rose-500/25 text-[10px] font-extrabold text-rose-300">
                                        <Clock size={10} />
                                        <span>
                                          Livre: {shortAptDate}
                                          {aptTime ? ` às ${aptTime}` : ''}
                                        </span>
                                      </span>
                                    </div>
                                  )}

                                  {/* Rodapé Compacto Mobile-First (360px) sem sobreposição */}
                                  <div className="flex items-center justify-between gap-2 mt-2.5 pt-2 border-t border-white/5">
                                    <div className="flex items-center gap-2 min-w-0">
                                      {/* Badge do Profissional (para visão do Dono) */}
                                      {showStaffBadge && resolvedStaffName && (
                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/5 border border-white/10 text-[10px] font-bold text-amber-300 shrink-0">
                                          <Scissors className="w-3 h-3 text-[#F59E0B] shrink-0" />
                                          <span className="truncate max-w-[84px]">
                                            {resolvedStaffName.split(' ')[0]}
                                          </span>
                                        </span>
                                      )}

                                      {/* Link curto de ir para a agenda */}
                                      {hasDeepLink && (
                                        <span className="inline-flex items-center gap-0.5 text-xs text-amber-400 font-semibold whitespace-nowrap shrink-0">
                                          <span>Ver</span>
                                          <ChevronRight size={13} className="shrink-0" />
                                        </span>
                                      )}
                                    </div>

                                    <div className="flex items-center gap-1.5 shrink-0 ml-auto">
                                      {/* Botão rápido de WhatsApp direto no card */}
                                      {whatsappUrl && (
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            if (!n.read) onMarkRead(n.id);
                                            window.open(whatsappUrl, '_blank', 'noopener,noreferrer');
                                          }}
                                          className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                                          title="Chamar cliente no WhatsApp"
                                        >
                                          <span className="text-emerald-400 inline-flex items-center shrink-0">
                                            <FaWhatsapp size={12} />
                                          </span>
                                          <span>WhatsApp</span>
                                        </button>
                                      )}

                                      {onDelete && (
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            onDelete(n.id);
                                          }}
                                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-white/5 transition-colors cursor-pointer shrink-0"
                                          title="Excluir notificação"
                                        >
                                          <Trash2 size={13} />
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )
                )
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
