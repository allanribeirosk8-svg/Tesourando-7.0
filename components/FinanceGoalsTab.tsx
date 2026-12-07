import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  Target,
  Pencil,
  TrendingUp,
  Calendar,
  Scissors,
  Trophy,
  X,
  Check,
  Users,
  Wallet,
  Sparkles,
  Flame
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { Appointment, DayConfig, ServiceItem, Staff, Transaction } from '../types';
import { formatCurrency, getInitials } from '../utils/helpers';
import { supabaseService } from '../services/supabaseService';

interface FinanceGoalsTabProps {
  isSoloMode: boolean;
  isAdmin: boolean;
  selectedDate: Date;
  barbershopId: string;
  appointments: Appointment[];
  transactions: Transaction[];
  services: ServiceItem[];
  weeklySchedule: Record<number, DayConfig>;
  activeStaff: Staff[];
  financeScope: 'shop' | 'staff';
  selectedStaff: Staff | null;
}

const QUICK_GOAL_PRESETS = [3000, 5000, 8000];

const MONTH_NAMES_PT = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro'
];

const formatShortName = (fullName: string): string => {
  if (!fullName) return '';
  const parts = fullName.trim().split(/\s+/);
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[parts.length - 1].charAt(0)}.`;
};

const formatDigitsToBRL = (digitsStr: string): string => {
  const num = parseInt(digitsStr || '0', 10);
  if (isNaN(num) || num <= 0) return '';
  return `R$ ${(num / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

const numberToCentsString = (val: number | null | undefined): string => {
  if (!val || val <= 0) return '';
  return String(Math.round(val * 100));
};

export const FinanceGoalsTab: React.FC<FinanceGoalsTabProps> = ({
  isSoloMode,
  isAdmin,
  selectedDate,
  barbershopId,
  appointments,
  transactions,
  services,
  weeklySchedule,
  activeStaff,
  financeScope,
  selectedStaff
}) => {
  const year = selectedDate.getFullYear();
  const month = selectedDate.getMonth(); // 0-indexed
  const monthKey = `${year}-${String(month + 1).padStart(2, '0')}`;
  const monthLabel = `${MONTH_NAMES_PT[month]} ${year}`;

  const [monthlyGoal, setMonthlyGoal] = useState<number>(0);
  const [expenseLimit, setExpenseLimit] = useState<number | null>(null);
  const [isLoadingGoal, setIsLoadingGoal] = useState<boolean>(true);
  const [isSavingGoal, setIsSavingGoal] = useState<boolean>(false);

  // Inline / Modal editor states
  const [isEditModalOpen, setIsEditModalOpen] = useState<boolean>(false);
  const [goalCentsInput, setGoalCentsInput] = useState<string>('');
  const [expenseLimitCentsInput, setExpenseLimitCentsInput] = useState<string>('');
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);

  // Load persisted goal for this barbershop + month
  useEffect(() => {
    let active = true;
    const loadGoal = async () => {
      setIsLoadingGoal(true);
      try {
        const keyShop = barbershopId || 'local-default';
        const data = await supabaseService.getFinancialGoal(keyShop, monthKey);
        if (!active) return;
        setMonthlyGoal(data.monthlyGoal || 0);
        setExpenseLimit(data.expenseLimit ?? null);
      } catch (err) {
        console.warn('[FinanceGoalsTab] Erro ao carregar meta:', err);
      } finally {
        if (active) setIsLoadingGoal(false);
      }
    };
    loadGoal();
    return () => {
      active = false;
    };
  }, [barbershopId, monthKey]);

  useEffect(() => {
    if (!saveFeedback) return;
    const t = setTimeout(() => setSaveFeedback(null), 3000);
    return () => clearTimeout(t);
  }, [saveFeedback]);

  // Month range strings
  const monthDateBounds = useMemo(() => {
    const lastDay = new Date(year, month + 1, 0).getDate();
    const mm = String(month + 1).padStart(2, '0');
    return {
      start: `${year}-${mm}-01`,
      end: `${year}-${mm}-${String(lastDay).padStart(2, '0')}`,
      daysInMonth: lastDay
    };
  }, [year, month]);

  // Scoped appointments & transactions for the selected month
  const { monthRevenue, monthExpenses, completedMonthApts, teamContribution } = useMemo(() => {
    const inMonth = (dateStr?: string) => {
      if (!dateStr) return false;
      const clean = dateStr.split('T')[0];
      return clean >= monthDateBounds.start && clean <= monthDateBounds.end;
    };

    const matchesScopeApt = (a: any) => {
      if (financeScope === 'shop' || !selectedStaff) return true;
      if (a.staffId === selectedStaff.id) return true;
      if (selectedStaff.userId && (a.staffId === selectedStaff.userId || a.userId === selectedStaff.userId)) return true;
      if (selectedStaff.id && a.barberId === selectedStaff.id) return true;
      return false;
    };

    const allCompletedInMonth = appointments.filter(
      a => a.status === 'completed' && inMonth(a.date)
    );
    const scopedCompleted = allCompletedInMonth.filter(matchesScopeApt);

    const scopedAptIds = new Set(scopedCompleted.map(a => a.id));

    const allTxInMonth = transactions.filter(t => inMonth(t.date));
    const scopedTxInMonth =
      financeScope === 'shop' || !selectedStaff
        ? allTxInMonth
        : allTxInMonth.filter(t => {
            if (t.staffId === selectedStaff.id || (selectedStaff.userId && t.staffId === selectedStaff.userId)) return true;
            if ((t as any).linkedAppointmentId && scopedAptIds.has((t as any).linkedAppointmentId)) return true;
            return false;
          });

    const aptIncome = scopedCompleted.reduce((sum, a) => sum + Number(a.price || 0), 0);
    const manualIncome = scopedTxInMonth
      .filter(t => t.type === 'income' && !(t as any).linkedAppointmentId)
      .reduce((sum, t) => sum + Number(t.amount || 0), 0);

    const expenses = scopedTxInMonth
      .filter(t => t.type === 'expense')
      .reduce((sum, t) => sum + Number(t.amount || 0), 0);

    const totalRev = aptIncome + manualIncome;

    // Team contribution (always shop-wide across active staff when !isSoloMode)
    const contrib = activeStaff
      .map(member => {
        const memberApts = allCompletedInMonth.filter(
          (a: any) =>
            a.staffId === member.id ||
            (member.userId && a.staffId === member.userId) ||
            (member.id && a.barberId === member.id)
        );
        const memberAptIds = new Set(memberApts.map(a => a.id));
        const memberManual = allTxInMonth
          .filter(
            t =>
              t.type === 'income' &&
              !(t as any).linkedAppointmentId &&
              (t.staffId === member.id || (member.userId && t.staffId === member.userId))
          )
          .reduce((sum, t) => sum + Number(t.amount || 0), 0);

        const memberRev =
          memberApts.reduce((sum, a) => sum + Number(a.price || 0), 0) + memberManual;

        return {
          staff: member,
          revenue: memberRev,
          completedCount: memberApts.length,
          shareOfRevenue: totalRev > 0 ? (memberRev / totalRev) * 100 : 0,
          shareOfGoal: 0, // computed below with monthlyGoal
          hasLinkedApts: memberAptIds.size > 0
        };
      })
      .sort((a, b) => b.revenue - a.revenue);

    return {
      monthRevenue: totalRev,
      monthExpenses: expenses,
      completedMonthApts: scopedCompleted,
      teamContribution: contrib
    };
  }, [appointments, transactions, monthDateBounds, financeScope, selectedStaff, activeStaff]);

  // Business days & pace intelligence (using weeklySchedule)
  const scheduleMetrics = useMemo(() => {
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth();
    const todayDay = now.getDate();

    let monthStatus: 'past' | 'current' | 'future' = 'current';
    if (year < currentYear || (year === currentYear && month < currentMonth)) {
      monthStatus = 'past';
    } else if (year > currentYear || (year === currentYear && month > currentMonth)) {
      monthStatus = 'future';
    }

    const hasScheduleKeys = weeklySchedule && Object.keys(weeklySchedule).length > 0;
    const isDayOpen = (dow: number): boolean => {
      if (hasScheduleKeys && weeklySchedule[dow] !== undefined) {
        return Boolean(weeklySchedule[dow].isOpen);
      }
      // Fallback: Mon-Sat open, Sun closed
      return dow !== 0;
    };

    let totalOpenDays = 0;
    let remainingOpenDays = 0;
    let elapsedOpenDays = 0;

    for (let day = 1; day <= monthDateBounds.daysInMonth; day++) {
      const dow = new Date(year, month, day).getDay();
      if (!isDayOpen(dow)) continue;
      totalOpenDays++;

      if (monthStatus === 'past') {
        elapsedOpenDays++;
      } else if (monthStatus === 'future') {
        remainingOpenDays++;
      } else {
        if (day <= todayDay) elapsedOpenDays++;
        if (day >= todayDay) remainingOpenDays++;
      }
    }

    const expectedPacePct =
      monthStatus === 'past'
        ? 100
        : monthStatus === 'future'
          ? 0
          : totalOpenDays > 0
            ? Math.min(100, Math.round((elapsedOpenDays / totalOpenDays) * 100))
            : Math.min(100, Math.round((todayDay / monthDateBounds.daysInMonth) * 100));

    return {
      monthStatus,
      totalOpenDays,
      remainingOpenDays,
      elapsedOpenDays,
      expectedPacePct
    };
  }, [year, month, monthDateBounds.daysInMonth, weeklySchedule]);

  // Derived goal metrics
  const goalStats = useMemo(() => {
    const goal = monthlyGoal > 0 ? monthlyGoal : 0;
    const rawPct = goal > 0 ? Math.round((monthRevenue / goal) * 100) : 0;
    const clampedPct = goal > 0 ? Math.min(100, (monthRevenue / goal) * 100) : 0;
    const achieved = goal > 0 && monthRevenue >= goal;
    const remaining = Math.max(0, goal - monthRevenue);
    const excess = Math.max(0, monthRevenue - goal);

    const dailyTarget =
      scheduleMetrics.remainingOpenDays > 0 && remaining > 0
        ? remaining / scheduleMetrics.remainingOpenDays
        : 0;

    let projectedTotal = 0;
    if (scheduleMetrics.monthStatus === 'past') {
      projectedTotal = monthRevenue;
    } else if (scheduleMetrics.monthStatus === 'current') {
      if (scheduleMetrics.elapsedOpenDays > 0 && scheduleMetrics.totalOpenDays > 0) {
        projectedTotal = (monthRevenue / scheduleMetrics.elapsedOpenDays) * scheduleMetrics.totalOpenDays;
      } else {
        projectedTotal = monthRevenue;
      }
    }

    const expectedRevenueSoFar = goal * (scheduleMetrics.expectedPacePct / 100);
    const isOnPace =
      achieved ||
      (goal > 0 &&
        (projectedTotal >= goal ||
          (scheduleMetrics.expectedPacePct > 0 && monthRevenue >= expectedRevenueSoFar)));

    const realAvgTicket =
      completedMonthApts.length > 0
        ? completedMonthApts.reduce((s, a) => s + Number(a.price || 0), 0) / completedMonthApts.length
        : 0;

    const catalogAvgPrice =
      services.length > 0
        ? services.reduce((s, srv) => s + Number(srv.price || 0), 0) / services.length
        : 0;

    const effectiveTicket = realAvgTicket > 0 ? realAvgTicket : catalogAvgPrice;
    const cutsNeeded = remaining > 0 && effectiveTicket > 0 ? Math.ceil(remaining / effectiveTicket) : 0;

    return {
      rawPct,
      clampedPct,
      achieved,
      remaining,
      excess,
      dailyTarget,
      projectedTotal,
      isOnPace,
      effectiveTicket,
      usingCatalogTicket: realAvgTicket === 0 && catalogAvgPrice > 0,
      cutsNeeded
    };
  }, [monthlyGoal, monthRevenue, scheduleMetrics, completedMonthApts, services]);

  const openEditModal = (presetAmount?: number) => {
    setGoalCentsInput(numberToCentsString(presetAmount !== undefined ? presetAmount : monthlyGoal));
    setExpenseLimitCentsInput(numberToCentsString(expenseLimit));
    setIsEditModalOpen(true);
  };

  const handleSaveGoal = async (explicitGoal?: number, explicitExpenseLimit?: number | null) => {
    const parsedGoal =
      explicitGoal !== undefined
        ? explicitGoal
        : (parseInt(goalCentsInput || '0', 10) || 0) / 100;

    if (parsedGoal <= 0) return;

    const parsedLimit =
      explicitExpenseLimit !== undefined
        ? explicitExpenseLimit
        : (parseInt(expenseLimitCentsInput || '0', 10) || 0) / 100;

    const finalLimit = parsedLimit && parsedLimit > 0 ? parsedLimit : null;

    setIsSavingGoal(true);
    try {
      const keyShop = barbershopId || 'local-default';
      await supabaseService.saveFinancialGoal(keyShop, monthKey, {
        monthlyGoal: parsedGoal,
        expenseLimit: finalLimit
      });
      setMonthlyGoal(parsedGoal);
      setExpenseLimit(finalLimit);
      setIsEditModalOpen(false);
      setSaveFeedback('Meta do mês salva!');
    } catch (err) {
      console.error('[FinanceGoalsTab] Erro ao salvar meta:', err);
    } finally {
      setIsSavingGoal(false);
    }
  };

  const handleCurrencyInputChange = (
    raw: string,
    setter: React.Dispatch<React.SetStateAction<string>>
  ) => {
    const digits = raw.replace(/\D/g, '').replace(/^0+/, '');
    if (digits.length > 9) return;
    setter(digits);
  };

  const renderEditModal = () => {
    if (!isEditModalOpen || typeof document === 'undefined') return null;

    const previewGoalValue = (parseInt(goalCentsInput || '0', 10) || 0) / 100;

    return createPortal(
      <AnimatePresence>
        <div className="fixed inset-0 z-[110] flex items-end justify-center bg-black/70 backdrop-blur-xs">
          <div className="absolute inset-0" onClick={() => !isSavingGoal && setIsEditModalOpen(false)} />
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 300 }}
            className="relative w-full max-w-md bg-[#0F1E35] border-t border-white/10 rounded-t-3xl px-4 pt-3 pb-[calc(1.5rem+env(safe-area-inset-bottom))] shadow-2xl z-10 flex flex-col gap-4 max-h-[90dvh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Alça discreta */}
            <div className="w-10 h-1 bg-white/20 rounded-full mx-auto shrink-0" />

            {/* Header */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#F59E0B]/15 border border-[#F59E0B]/30 text-[#F59E0B] flex items-center justify-center shrink-0">
                  <Target size={18} />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-black text-white leading-tight truncate">
                    {monthlyGoal > 0 ? 'Editar Meta' : 'Definir Meta'}
                  </h3>
                  <p className="text-[11px] text-slate-400 font-medium truncate">
                    {monthLabel}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => !isSavingGoal && setIsEditModalOpen(false)}
                aria-label="Fechar"
                className="w-10 h-10 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 flex items-center justify-center border border-white/10 cursor-pointer shrink-0"
              >
                <X size={18} />
              </button>
            </div>

            {/* Sugestões rápidas */}
            <div className="space-y-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                Sugestões rápidas
              </span>
              <div className="grid grid-cols-3 gap-2">
                {QUICK_GOAL_PRESETS.map(preset => {
                  const isSelected = Math.round(previewGoalValue) === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setGoalCentsInput(numberToCentsString(preset))}
                      className={`min-h-[40px] rounded-xl text-xs font-extrabold transition-all cursor-pointer border ${
                        isSelected
                          ? 'bg-[#F59E0B]/20 border-[#F59E0B] text-[#F59E0B]'
                          : 'bg-white/[0.04] border-white/10 text-slate-200 hover:bg-white/[0.08]'
                      }`}
                    >
                      R$ {preset.toLocaleString('pt-BR')}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Campo Meta de Faturamento */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-300 block">
                Meta de Faturamento do Mês
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={formatDigitsToBRL(goalCentsInput)}
                onChange={(e) => handleCurrencyInputChange(e.target.value, setGoalCentsInput)}
                placeholder="R$ 4.000,00"
                className="w-full h-12 px-4 rounded-xl bg-[#162742] border border-white/15 focus:border-[#F59E0B] text-white text-lg font-black placeholder:text-slate-500 focus:outline-none"
              />
            </div>

            {/* Campo opcional Teto de Despesas */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                  Teto de Despesas / Reserva
                </label>
                <span className="text-[10px] text-slate-400 font-semibold">Opcional</span>
              </div>
              <input
                type="text"
                inputMode="numeric"
                value={formatDigitsToBRL(expenseLimitCentsInput)}
                onChange={(e) => handleCurrencyInputChange(e.target.value, setExpenseLimitCentsInput)}
                placeholder="Ex: R$ 1.200,00"
                className="w-full h-11 px-4 rounded-xl bg-[#162742] border border-white/10 focus:border-[#10B981] text-white text-sm font-bold placeholder:text-slate-500 focus:outline-none"
              />
              <p className="text-[10px] text-slate-400 leading-snug">
                Ajuda a acompanhar suas saídas mensais sem estourar o orçamento.
              </p>
            </div>

            {/* Ações */}
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                disabled={isSavingGoal}
                onClick={() => setIsEditModalOpen(false)}
                className="min-h-[44px] rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 text-xs font-bold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={previewGoalValue <= 0 || isSavingGoal}
                onClick={() => handleSaveGoal()}
                className="min-h-[44px] rounded-xl bg-[#F59E0B] hover:bg-[#D97706] disabled:opacity-40 text-slate-950 text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer border-none shadow-lg shadow-[#F59E0B]/20"
              >
                <Check size={15} strokeWidth={3} />
                <span>{isSavingGoal ? 'Salvando...' : 'Salvar Meta'}</span>
              </button>
            </div>
          </motion.div>
        </div>
      </AnimatePresence>,
      document.body
    );
  };

  if (isLoadingGoal) {
    return (
      <div className="space-y-3 animate-pulse">
        <div className="h-44 rounded-2xl bg-[#0F1E35] border border-white/10" />
        <div className="grid grid-cols-2 gap-2.5">
          <div className="h-24 rounded-2xl bg-[#0F1E35] border border-white/10" />
          <div className="h-24 rounded-2xl bg-[#0F1E35] border border-white/10" />
          <div className="h-24 rounded-2xl bg-[#0F1E35] border border-white/10" />
          <div className="h-24 rounded-2xl bg-[#0F1E35] border border-white/10" />
        </div>
      </div>
    );
  }

  // Estado inicial convidativo quando ainda não há meta configurada
  if (monthlyGoal <= 0) {
    return (
      <div className="space-y-3.5 pb-4">
        <div className="bg-[#0F1E35] border border-white/10 rounded-2xl p-4 shadow-lg space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#F59E0B]/15 border border-[#F59E0B]/30 text-[#F59E0B] flex items-center justify-center shrink-0">
              <Target size={22} />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-black text-white leading-tight">
                {isSoloMode ? 'Defina sua Meta do Mês' : 'Defina a Meta da Barbearia'}
              </h3>
              <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                Acompanhe quanto falta faturar em <span className="font-bold text-white">{monthLabel}</span>, a meta diária nos dias úteis e sua projeção de fechamento.
              </p>
            </div>
          </div>

          {/* Faturamento já acumulado no mês */}
          {monthRevenue > 0 && (
            <div className="px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-emerald-200">
                Já faturado em {MONTH_NAMES_PT[month]}
              </span>
              <span className="text-xs font-black text-[#10B981] whitespace-nowrap">
                {formatCurrency(monthRevenue)}
              </span>
            </div>
          )}

          {/* Sugestões rápidas em 1 toque */}
          <div className="space-y-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
              Escolha em 1 toque
            </span>
            <div className="grid grid-cols-3 gap-2">
              {QUICK_GOAL_PRESETS.map(preset => (
                <button
                  key={preset}
                  type="button"
                  disabled={!isAdmin || isSavingGoal}
                  onClick={() => handleSaveGoal(preset, null)}
                  className="min-h-[44px] rounded-xl bg-[#162742] hover:bg-[#F59E0B]/15 border border-white/10 hover:border-[#F59E0B]/50 text-white text-xs font-extrabold transition-all active:scale-95 cursor-pointer disabled:opacity-50"
                >
                  R$ {preset.toLocaleString('pt-BR')}
                </button>
              ))}
            </div>
          </div>

          {/* Botão valor personalizado */}
          {isAdmin && (
            <button
              type="button"
              onClick={() => openEditModal(0)}
              className="w-full min-h-[44px] rounded-xl bg-[#F59E0B] hover:bg-[#D97706] text-slate-950 text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 transition-all active:scale-[0.99] cursor-pointer border-none shadow-lg shadow-[#F59E0B]/20"
            >
              <Sparkles size={15} />
              <span>Definir Meta Personalizada</span>
            </button>
          )}
        </div>

        {isSoloMode && (
          <p className="text-[11px] text-slate-400/80 text-center leading-relaxed px-2">
            Cresceu a equipe? Ao adicionar um profissional em Gestão, a aba Equipe e Comissões é liberada automaticamente.
          </p>
        )}

        {renderEditModal()}
      </div>
    );
  }

  // Painel principal da Meta configurada
  const expenseRatioPct =
    expenseLimit && expenseLimit > 0 ? Math.round((monthExpenses / expenseLimit) * 100) : 0;
  const expenseClampedPct = Math.min(100, expenseRatioPct);

  return (
    <div className="space-y-3.5 pb-4">
      {saveFeedback && (
        <div className="py-2 px-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-bold flex items-center gap-2">
          <Check size={14} className="text-[#10B981] shrink-0" />
          <span>{saveFeedback}</span>
        </div>
      )}

      {/* 1. CARD HERÓI DE PROGRESSO */}
      <div className="bg-[#0F1E35] border border-white/10 rounded-2xl p-4 shadow-lg space-y-3.5 relative overflow-hidden">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <Target size={14} className="text-[#F59E0B] shrink-0" />
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-300 truncate">
                {isSoloMode ? 'Meta do Mês' : 'Meta da Barbearia'}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 font-medium mt-0.5">{monthLabel}</p>
          </div>

          {isAdmin && (
            <button
              type="button"
              onClick={() => openEditModal()}
              className="min-h-[36px] px-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 text-[11px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
            >
              <Pencil size={12} className="text-[#F59E0B]" />
              <span>Editar</span>
            </button>
          )}
        </div>

        {/* Destaque Principal */}
        <div className="flex items-end justify-between gap-2">
          <div className="min-w-0">
            <p className="text-2xl font-black text-white leading-none tracking-tight">
              {formatCurrency(monthRevenue)}
            </p>
            <p className="text-xs text-slate-400 font-semibold mt-1">
              de <span className="text-slate-200 font-bold">{formatCurrency(monthlyGoal)}</span>
            </p>
          </div>

          {goalStats.achieved ? (
            <span className="px-2.5 py-1 rounded-xl bg-[#10B981]/20 border border-[#10B981]/40 text-[#10B981] text-[11px] font-black flex items-center gap-1 whitespace-nowrap shrink-0">
              <Trophy size={12} />
              <span>Meta batida!</span>
            </span>
          ) : (
            <span className="px-2.5 py-1 rounded-xl bg-[#F59E0B]/15 border border-[#F59E0B]/35 text-[#F59E0B] text-xs font-black whitespace-nowrap shrink-0">
              {goalStats.rawPct}%
            </span>
          )}
        </div>

        {/* Barra de Progresso Horizontal Espessa com Marcador de Ritmo Esperado */}
        <div className="space-y-1.5 pt-0.5">
          <div className="relative h-3.5 w-full rounded-full bg-[#1B2D4B] overflow-visible border border-white/5">
            <div className="h-full w-full rounded-full overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${goalStats.clampedPct}%` }}
                transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                className={`h-full rounded-full ${
                  goalStats.achieved
                    ? 'bg-gradient-to-r from-[#10B981] to-emerald-300'
                    : 'bg-gradient-to-r from-[#F59E0B] via-amber-400 to-[#10B981]'
                }`}
              />
            </div>

            {/* Marcador de ritmo esperado para hoje */}
            {scheduleMetrics.monthStatus === 'current' &&
              scheduleMetrics.expectedPacePct > 2 &&
              scheduleMetrics.expectedPacePct < 99 && (
                <div
                  className="absolute -top-1 -bottom-1 w-0.5 bg-white shadow-[0_0_8px_rgba(255,255,255,0.85)] rounded-full pointer-events-none z-10"
                  style={{ left: `${scheduleMetrics.expectedPacePct}%` }}
                  title={`Ritmo esperado hoje: ${scheduleMetrics.expectedPacePct}%`}
                />
              )}
          </div>

          <div className="flex items-center justify-between gap-2 text-[10px] font-semibold">
            <span className="text-slate-400">
              {scheduleMetrics.monthStatus === 'current'
                ? `Ritmo esperado hoje: ${scheduleMetrics.expectedPacePct}%`
                : scheduleMetrics.monthStatus === 'past'
                  ? 'Período encerrado'
                  : 'Mês ainda não iniciado'}
            </span>
            <span className={goalStats.isOnPace ? 'text-[#10B981] font-bold' : 'text-[#F59E0B] font-bold'}>
              {goalStats.achieved
                ? `${goalStats.rawPct}% atingido`
                : goalStats.isOnPace
                  ? 'No ritmo ✓'
                  : 'Acelerar ritmo'}
            </span>
          </div>
        </div>
      </div>

      {/* 2. GRID 2x2 DE INTELIGÊNCIA OPERACIONAL */}
      <div className="grid grid-cols-2 gap-2.5">
        {/* Card 1: Falta Faturar */}
        <div className="bg-[#0F1E35] border border-white/10 rounded-2xl p-3 flex flex-col justify-between min-w-0">
          <div className="flex items-center gap-1.5">
            <Wallet size={13} className={goalStats.achieved ? 'text-[#10B981] shrink-0' : 'text-[#F59E0B] shrink-0'} />
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-300 truncate">
              {goalStats.achieved ? 'Acima da Meta' : 'Falta Faturar'}
            </span>
          </div>
          <div className="mt-2">
            <p className={`text-base font-black leading-tight ${goalStats.achieved ? 'text-[#10B981]' : 'text-white'}`}>
              {goalStats.achieved ? `+${formatCurrency(goalStats.excess)}` : formatCurrency(goalStats.remaining)}
            </p>
            <p className="text-[10px] text-slate-400 mt-0.5 leading-tight">
              {goalStats.achieved ? 'Objetivo superado' : `Para bater ${formatCurrency(monthlyGoal)}`}
            </p>
          </div>
        </div>

        {/* Card 2: Meta por Dia Útil Restante */}
        <div className="bg-[#0F1E35] border border-white/10 rounded-2xl p-3 flex flex-col justify-between min-w-0">
          <div className="flex items-center gap-1.5">
            <Calendar size={13} className="text-sky-400 shrink-0" />
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-300 truncate">
              Meta / Dia Útil
            </span>
          </div>
          <div className="mt-2">
            {scheduleMetrics.monthStatus === 'past' ? (
              <>
                <p className="text-sm font-black text-slate-300 leading-tight">Mês encerrado</p>
                <p className="text-[10px] text-slate-400 mt-0.5 leading-tight">
                  {scheduleMetrics.totalOpenDays} dias de expediente
                </p>
              </>
            ) : goalStats.achieved ? (
              <>
                <p className="text-base font-black text-[#10B981] leading-tight">Batida ✓</p>
                <p className="text-[10px] text-slate-400 mt-0.5 leading-tight">
                  {scheduleMetrics.remainingOpenDays}{' '}
                  {scheduleMetrics.remainingOpenDays === 1 ? 'dia útil restante' : 'dias úteis restantes'}
                </p>
              </>
            ) : scheduleMetrics.remainingOpenDays > 0 ? (
              <>
                <p className="text-base font-black text-white leading-tight">
                  {formatCurrency(goalStats.dailyTarget)}
                  <span className="text-[11px] font-bold text-slate-400">/dia</span>
                </p>
                <p className="text-[10px] text-slate-400 mt-0.5 leading-tight">
                  {scheduleMetrics.remainingOpenDays}{' '}
                  {scheduleMetrics.remainingOpenDays === 1 ? 'dia útil restante' : 'dias úteis'}
                </p>
              </>
            ) : (
              <>
                <p className="text-sm font-black text-amber-400 leading-tight">Sem dias abertos</p>
                <p className="text-[10px] text-slate-400 mt-0.5 leading-tight">Configure seus horários</p>
              </>
            )}
          </div>
        </div>

        {/* Card 3: Ritmo / Projeção de Fechamento */}
        <div className="bg-[#0F1E35] border border-white/10 rounded-2xl p-3 flex flex-col justify-between min-w-0">
          <div className="flex items-center gap-1.5">
            <TrendingUp size={13} className={goalStats.isOnPace ? 'text-[#10B981] shrink-0' : 'text-[#F59E0B] shrink-0'} />
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-300 truncate">
              Projeção
            </span>
          </div>
          <div className="mt-2">
            <p className="text-base font-black text-white leading-tight">
              {formatCurrency(goalStats.projectedTotal)}
            </p>
            <p
              className={`text-[10px] font-bold mt-0.5 leading-tight ${
                scheduleMetrics.monthStatus === 'future'
                  ? 'text-slate-400'
                  : goalStats.isOnPace
                    ? 'text-[#10B981]'
                    : 'text-[#F59E0B]'
              }`}
            >
              {scheduleMetrics.monthStatus === 'future'
                ? 'Aguardando início'
                : goalStats.isOnPace
                  ? 'No ritmo ✓'
                  : 'Abaixo do ritmo'}
            </p>
          </div>
        </div>

        {/* Card 4: Ticket / Cortes Necessários */}
        <div className="bg-[#0F1E35] border border-white/10 rounded-2xl p-3 flex flex-col justify-between min-w-0">
          <div className="flex items-center gap-1.5">
            <Scissors size={13} className="text-[#F59E0B] shrink-0" />
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-300 truncate">
              Atendimentos
            </span>
          </div>
          <div className="mt-2">
            {goalStats.achieved ? (
              <>
                <p className="text-base font-black text-[#10B981] leading-tight">
                  {completedMonthApts.length} feitos
                </p>
                <p className="text-[10px] text-slate-400 mt-0.5 leading-tight">
                  Ticket {formatCurrency(goalStats.effectiveTicket)}
                </p>
              </>
            ) : goalStats.effectiveTicket > 0 ? (
              <>
                <p className="text-base font-black text-white leading-tight">
                  ~{goalStats.cutsNeeded} {goalStats.cutsNeeded === 1 ? 'atend.' : 'atend.'}
                </p>
                <p className="text-[10px] text-slate-400 mt-0.5 leading-tight">
                  {goalStats.usingCatalogTicket ? 'Média serviços ' : 'Ticket '}
                  {formatCurrency(goalStats.effectiveTicket)}
                </p>
              </>
            ) : (
              <>
                <p className="text-sm font-black text-slate-300 leading-tight">—</p>
                <p className="text-[10px] text-slate-400 mt-0.5 leading-tight">Sem ticket médio</p>
              </>
            )}
          </div>
        </div>
      </div>

      {/* 3. BLOCO CONTEXTUAL POR MODO */}
      {!isSoloMode ? (
        /* MODO EQUIPE: Contribuição da Equipe na Meta */
        <div className="bg-[#0F1E35] border border-white/10 rounded-2xl p-4 space-y-3 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <Users size={14} className="text-[#F59E0B] shrink-0" />
              <h4 className="text-[11px] font-black text-white uppercase tracking-wider truncate">
                Contribuição da Equipe na Meta
              </h4>
            </div>
            <span className="text-[10px] font-bold text-slate-400 shrink-0">
              {activeStaff.length} ativos
            </span>
          </div>

          <div className="space-y-3">
            {teamContribution.map(item => {
              const goalSharePct =
                monthlyGoal > 0 ? Math.min(100, Math.round((item.revenue / monthlyGoal) * 100)) : 0;
              const revSharePct = Math.round(item.shareOfRevenue);

              return (
                <div key={item.staff.id} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-6 h-6 rounded-full bg-[#162742] border border-[#F59E0B]/40 overflow-hidden flex items-center justify-center text-[#F59E0B] shrink-0">
                        {item.staff.photo ? (
                          <img
                            referrerPolicy="no-referrer"
                            src={item.staff.photo}
                            alt={item.staff.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span className="text-[9px] font-black uppercase">
                            {getInitials(item.staff.name)}
                          </span>
                        )}
                      </div>
                      <span className="text-xs font-bold text-white truncate">
                        {formatShortName(item.staff.name)}
                      </span>
                      <span className="text-[10px] text-slate-400 font-semibold shrink-0">
                        {revSharePct}%
                      </span>
                    </div>
                    <span className="text-xs font-black text-[#10B981] whitespace-nowrap shrink-0">
                      {formatCurrency(item.revenue)}
                    </span>
                  </div>

                  <div className="h-1.5 w-full rounded-full bg-[#1B2D4B] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#F59E0B] to-[#10B981] transition-all duration-500"
                      style={{ width: `${item.revenue > 0 ? Math.max(goalSharePct, 4) : 0}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* MODO AUTÔNOMO: Limite de Despesas (se configurado) + Aviso discreto de crescimento */
        <div className="space-y-3">
          {expenseLimit && expenseLimit > 0 && (
            <div className="bg-[#0F1E35] border border-white/10 rounded-2xl p-3.5 space-y-2 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Flame
                    size={14}
                    className={
                      expenseRatioPct >= 100
                        ? 'text-rose-400 shrink-0'
                        : expenseRatioPct >= 75
                          ? 'text-[#F59E0B] shrink-0'
                          : 'text-[#10B981] shrink-0'
                    }
                  />
                  <span className="text-[11px] font-black uppercase tracking-wider text-white truncate">
                    Saídas vs. Limite de Despesas
                  </span>
                </div>
                <span
                  className={`text-[11px] font-black whitespace-nowrap shrink-0 ${
                    expenseRatioPct >= 100
                      ? 'text-rose-400'
                      : expenseRatioPct >= 75
                        ? 'text-[#F59E0B]'
                        : 'text-[#10B981]'
                  }`}
                >
                  {expenseRatioPct}%
                </span>
              </div>

              <div className="h-2 w-full rounded-full bg-[#1B2D4B] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    expenseRatioPct >= 100
                      ? 'bg-rose-500'
                      : expenseRatioPct >= 75
                        ? 'bg-[#F59E0B]'
                        : 'bg-[#10B981]'
                  }`}
                  style={{ width: `${expenseClampedPct}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-[11px] text-slate-400 font-semibold">
                <span>Gasto: {formatCurrency(monthExpenses)}</span>
                <span>Limite: {formatCurrency(expenseLimit)}</span>
              </div>
            </div>
          )}

          <div className="px-3 py-2.5 rounded-xl bg-white/[0.03] border border-white/5 text-center">
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Cresceu a equipe? Ao adicionar um profissional em <span className="text-slate-200 font-semibold">Gestão</span>, a aba <span className="text-slate-200 font-semibold">Equipe e Comissões</span> é liberada automaticamente.
            </p>
          </div>
        </div>
      )}

      {renderEditModal()}
    </div>
  );
};
