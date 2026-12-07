import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { 
  Wallet, 
  Smile, 
  Package, 
  Scissors, 
  Home, 
  ShoppingBag, 
  Wrench, 
  CreditCard, 
  CircleDollarSign,
  Plus,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Trash2,
  Users,
  ArrowUpCircle,
  ArrowDownCircle,
  TrendingDown,
  TrendingUp,
  DollarSign,
  AlertTriangle,
  UserPlus,
  ArrowUp,
  ArrowDown,
  Lightbulb,
  Clock,
  Ban,
  Activity,
  Info,
  Building2,
  User,
  Shield,
  Calendar,
  Percent,
  Search,
  X,
  Check
} from 'lucide-react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  Tooltip, 
  ResponsiveContainer,
  Cell,
  PieChart, 
  Pie
} from 'recharts';
import { AnimatePresence, motion } from 'motion/react';
import { useStore } from '../context/Store';
import { LancamentoModal } from '../components/LancamentoModal';
import { FinanceGoalsTab } from '../components/FinanceGoalsTab';
import { formatCurrency, getAvatarColor, getInitials } from '../utils/helpers';
import { Transaction } from '../types';
import { useSwipe } from '../hooks/useSwipe';

const loadedFinanceRanges = new Set<string>();

const formatShortName = (fullName: string): string => {
  if (!fullName) return '';
  const parts = fullName.trim().split(/\s+/);
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[parts.length - 1].charAt(0)}.`;
};

const MESES_EXTENSO: Record<string, string> = {
  Jan: 'Janeiro',
  Fev: 'Fevereiro',
  Mar: 'Março',
  Abr: 'Abril',
  Mai: 'Maio',
  Jun: 'Junho',
  Jul: 'Julho',
  Ago: 'Agosto',
  Set: 'Setembro',
  Out: 'Outubro',
  Nov: 'Novembro',
  Dez: 'Dezembro',
};

const DIAS_EXTENSO: Record<string, string> = {
  Dom: 'Domingo',
  Seg: 'Segunda-feira',
  Ter: 'Terça-feira',
  Qua: 'Quarta-feira',
  Qui: 'Quinta-feira',
  Sex: 'Sexta-feira',
  Sáb: 'Sábado',
  Sab: 'Sábado',
};

const formatTooltipHeaderLabel = (rawLabel: string, payloadItem?: any): string => {
  if (payloadItem?.fullLabel) return payloadItem.fullLabel;
  if (!rawLabel) return '';
  if (MESES_EXTENSO[rawLabel]) return MESES_EXTENSO[rawLabel];
  if (DIAS_EXTENSO[rawLabel]) return DIAS_EXTENSO[rawLabel];
  if (/^S\d+$/.test(rawLabel)) return `Semana ${rawLabel.slice(1)}`;
  if (/^\d{1,2}h$/.test(rawLabel)) return `Às ${rawLabel.replace('h', '').padStart(2, '0')}:00`;
  if (/^\d{2}\/\d{2}$/.test(rawLabel)) {
    const [d, m] = rawLabel.split('/').map(Number);
    const mesesCurto = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
    if (m >= 1 && m <= 12) return `${d} de ${mesesCurto[m - 1]}`;
  }
  return rawLabel;
};

const CustomChartTooltip: React.FC<{
  active?: boolean;
  payload?: any[];
  label?: string;
  mode: 'appointments' | 'currency' | 'staff-comparison';
}> = ({ active, payload, label, mode }) => {
  if (!active || !payload || payload.length === 0) return null;
  const dataPoint = payload[0]?.payload;
  const headerText = formatTooltipHeaderLabel(String(label ?? ''), dataPoint);

  return (
    <div className="bg-[#0F1E35]/95 backdrop-blur-md border border-amber-500/30 rounded-xl px-3 py-2 shadow-xl pointer-events-none">
      {headerText && (
        <p className="text-[11px] font-medium text-slate-400 mb-0.5">
          {headerText}
        </p>
      )}
      {mode === 'appointments' && (() => {
        const count = Number(payload[0]?.value ?? 0);
        return (
          <p className="text-sm font-bold text-white">
            {count} {count === 1 ? 'atendimento' : 'atendimentos'}
          </p>
        );
      })()}
      {mode === 'currency' && (() => {
        const receitaVal = dataPoint?.receita !== undefined ? Number(dataPoint.receita) : Number(payload[0]?.value ?? 0);
        const countVal = dataPoint?.count !== undefined ? Number(dataPoint.count) : null;
        return (
          <div className="flex flex-col">
            <p className="text-sm font-bold text-white">
              {formatCurrency(receitaVal)}
            </p>
            {countVal !== null && (
              <p className="text-[11px] font-medium text-amber-400/90">
                {countVal} {countVal === 1 ? 'atendimento' : 'atendimentos'}
              </p>
            )}
          </div>
        );
      })()}
      {mode === 'staff-comparison' && (
        <div className="space-y-0.5">
          {payload.map((entry: any, idx: number) => (
            <p key={idx} className="text-sm font-bold text-white flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: entry.color || '#F59E0B' }} />
              <span className="text-[11px] font-medium text-slate-300">{entry.name}:</span>
              <span>{formatCurrency(Number(entry.value ?? 0))}</span>
            </p>
          ))}
        </div>
      )}
    </div>
  );
};

export const CaixaView: React.FC = () => {
  const { 
    transactions, 
    appointments, 
    customers, 
    services, 
    weeklySchedule, 
    loadTransactions, 
    deleteTransaction,
    isDarkMode,
    permissions,
    staff,
    addTransaction,
    session,
    userRole,
    finishAppointment,
    markNoShow,
    activeTenant,
    activeBarbershopId
  } = useStore();

  const isAdmin = userRole === 'admin_owner' || userRole === 'admin';

  const [activeTab, setActiveTab] = useState<'resumo' | 'extrato' | 'equipe' | 'metas' | 'relatorios'>('resumo');
  const [relatoriosSubTab, setRelatoriosSubTab] = useState<'diagnostico' | 'clientes' | 'servicos' | 'agenda'>(() => isAdmin ? 'diagnostico' : 'servicos');
  const [selectedStaffForCommission, setSelectedStaffForCommission] = useState<any | null>(null);
  const [commissionPaymentSuccess, setCommissionPaymentSuccess] = useState<string | null>(null);
  const [confirmingCommissionStaffId, setConfirmingCommissionStaffId] = useState<string | null>(null);
  const [payingCommissionStaffId, setPayingCommissionStaffId] = useState<string | null>(null);
  const [localPaidCommissions, setLocalPaidCommissions] = useState<Record<string, number>>({});

  // Estados para as Recomendações Operacionais Acionáveis
  const [selectedRecAction, setSelectedRecAction] = useState<any | null>(null);
  const [recSuccessToast, setRecSuccessToast] = useState<string | null>(null);
  const [customSignalValue, setCustomSignalValue] = useState<number>(30);
  const [pixKey, setPixKey] = useState<string>('pix@tesourando.com.br');
  const [selectedCancelWindow, setSelectedCancelWindow] = useState<number>(6);
  const [recActionLoading, setRecActionLoading] = useState<boolean>(false);

  useEffect(() => {
    if (recSuccessToast) {
      const timer = setTimeout(() => {
        setRecSuccessToast(null);
      }, 4000);
      return () => clearTimeout(timer);
    }
  }, [recSuccessToast]);

  if (!permissions?.canViewCaixa) {
    return (
      <div className="flex flex-col items-center justify-center p-8 text-center min-h-[50vh] text-white">
        <AlertTriangle size={48} className="text-[#F97316] mb-4 animate-pulse" />
        <h3 className="text-xl font-bold uppercase tracking-widest text-white mb-2">Acesso Negado</h3>
        <p className="text-sm text-title max-w-xs">
          Apenas profissionais e administradores do estabelecimento possuem permissão para acessar o painel financeiro.
        </p>
      </div>
    );
  }
  const [periodo, setPeriodo] = useState<'dia'|'semana'|'mes'|'ano'>('mes');
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [showLancamento, setShowLancamento] = useState<'income' | 'expense' | false>(false);
  const [fabOpen, setFabOpen] = useState(false);
  const [showAllInativos, setShowAllInativos] = useState(false);
  const [entradasExpanded, setEntradasExpanded] = useState(false);
  const [filtroExtrato, setFiltroExtrato] = useState<'todas' | 'entradas' | 'saidas'>('todas');
  const [extratoSearch, setExtratoSearch] = useState('');
  const [visibleExtratoCount, setVisibleExtratoCount] = useState(20);

  // Controle de Nível e Escopo Financeiro
  const loggedInStaff = useMemo(() => {
    if (!session?.user?.id) return null;
    return staff.find(s => s.userId === session.user.id || s.id === session.user.id) || null;
  }, [staff, session]);

  const activeStaffList = useMemo(() => {
    return staff.filter(s => s.status !== 'inactive');
  }, [staff]);

  const isSoloMode = activeStaffList.length <= 1;
  const hasMultipleStaff = !isSoloMode;

  const [financeScope, setFinanceScope] = useState<'shop' | 'staff'>(() => {
    if (!isAdmin) return 'staff';
    return 'shop';
  });

  const [selectedStaffScopeId, setSelectedStaffScopeId] = useState<string>(() => {
    if (loggedInStaff?.id) return loggedInStaff.id;
    const activeStaff = staff.filter(s => s.status === 'active');
    return activeStaff[0]?.id || staff[0]?.id || '';
  });

  useEffect(() => {
    if (isSoloMode && activeTab === 'equipe') {
      setActiveTab('resumo');
      setSelectedStaffForCommission(null);
    }
    if (!isAdmin) {
      setFinanceScope('staff');
      if (loggedInStaff?.id) {
        setSelectedStaffScopeId(loggedInStaff.id);
      } else if (staff.length > 0) {
        setSelectedStaffScopeId(staff[0].id);
      }
      if (activeTab === 'equipe') {
        setActiveTab('resumo');
      }
      if (relatoriosSubTab === 'diagnostico') {
        setRelatoriosSubTab('servicos');
      }
    } else {
      if (!hasMultipleStaff && financeScope !== 'shop') {
        setFinanceScope('shop');
      }
      if (!selectedStaffScopeId && staff.length > 0) {
        const activeStaff = staff.filter(s => s.status === 'active');
        setSelectedStaffScopeId(activeStaff[0]?.id || staff[0].id);
      }
    }
  }, [isAdmin, isSoloMode, loggedInStaff, staff, hasMultipleStaff, financeScope, activeTab, relatoriosSubTab]);

  const selectedStaff = useMemo(() => {
    return staff.find(s => s.id === selectedStaffScopeId || s.userId === selectedStaffScopeId) || null;
  }, [staff, selectedStaffScopeId]);

  // Determine start/end of the current period
  const dateRange = useMemo(() => {
    const d = new Date(selectedDate);
    const start = new Date(d);
    const end = new Date(d);

    if (periodo === 'dia') {
      start.setHours(0, 0, 0, 0);
      end.setHours(23, 59, 59, 999);
    } else if (periodo === 'semana') {
      const day = d.getDay();
      start.setDate(d.getDate() - day);
      start.setHours(0, 0, 0, 0);
      end.setDate(start.getDate() + 6);
      end.setHours(23, 59, 59, 999);
    } else if (periodo === 'mes') {
      start.setDate(1);
      start.setHours(0, 0, 0, 0);
      end.setMonth(start.getMonth() + 1);
      end.setDate(0);
      end.setHours(23, 59, 59, 999);
    } else if (periodo === 'ano') {
      start.setMonth(0, 1);
      start.setHours(0, 0, 0, 0);
      end.setMonth(11, 31);
      end.setHours(23, 59, 59, 999);
    }

    const fmt = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
    return { start: fmt(start), end: fmt(end) };
  }, [periodo, selectedDate]);

  const [isFinanceLoading, setIsFinanceLoading] = useState(false);
  const prevFinanceRangeRef = React.useRef(`${dateRange.start}_${dateRange.end}`);
  const financeScrollRef = React.useRef<HTMLDivElement>(null);

  const resetFinanceScroll = React.useCallback((behavior: ScrollBehavior = 'instant') => {
    const applyReset = () => {
      const el = financeScrollRef.current;
      if (el) {
        el.scrollTo?.({ top: 0, behavior });
        if (behavior === 'instant') el.scrollTop = 0;

        const mainEl = el.closest('main');
        if (mainEl) {
          mainEl.scrollTo?.({ top: 0, behavior });
          if (behavior === 'instant') mainEl.scrollTop = 0;
        }

        const scrollAncestor = el.closest('.overflow-y-auto') as HTMLElement | null;
        if (scrollAncestor && scrollAncestor !== mainEl) {
          scrollAncestor.scrollTo?.({ top: 0, behavior });
          if (behavior === 'instant') scrollAncestor.scrollTop = 0;
        }
      }
      window.scrollTo({ top: 0, behavior });
      if (behavior === 'instant' && document.documentElement) {
        document.documentElement.scrollTop = 0;
      }
    };

    applyReset();
    if (behavior === 'instant') {
      requestAnimationFrame(applyReset);
    }
  }, []);

  useEffect(() => {
    resetFinanceScroll('instant');
    setVisibleExtratoCount(20);
    setConfirmingCommissionStaffId(null);
  }, [
    activeTab,
    relatoriosSubTab,
    selectedStaffForCommission,
    financeScope,
    selectedStaffScopeId,
    periodo,
    dateRange.start,
    filtroExtrato,
    resetFinanceScroll
  ]);

  useEffect(() => {
    let cancelled = false;
    const rangeKey = `${dateRange.start}_${dateRange.end}`;
    const isInitialMount = prevFinanceRangeRef.current === rangeKey;
    prevFinanceRangeRef.current = rangeKey;

    if (isInitialMount || loadedFinanceRanges.has(rangeKey)) {
      loadedFinanceRanges.add(rangeKey);
      Promise.resolve(loadTransactions(dateRange.start, dateRange.end)).catch(() => {});
      return;
    }

    setIsFinanceLoading(true);
    const minWait = new Promise(resolve => setTimeout(resolve, 150));
    Promise.all([
      Promise.resolve(loadTransactions(dateRange.start, dateRange.end)).catch(() => {}),
      minWait
    ]).finally(() => {
      loadedFinanceRanges.add(rangeKey);
      if (!cancelled) setIsFinanceLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [dateRange.start, dateRange.end]);

  // Garante carregamento das transações do mês inteiro quando a aba Metas estiver ativa (mesmo se o filtro estiver em Dia/Semana)
  useEffect(() => {
    if (activeTab !== 'metas' || periodo === 'mes' || periodo === 'ano') return;
    const y = selectedDate.getFullYear();
    const m = selectedDate.getMonth();
    const lastDay = new Date(y, m + 1, 0).getDate();
    const mm = String(m + 1).padStart(2, '0');
    const monthStart = `${y}-${mm}-01`;
    const monthEnd = `${y}-${mm}-${String(lastDay).padStart(2, '0')}`;
    Promise.resolve(loadTransactions(monthStart, monthEnd)).catch(() => {});
  }, [activeTab, periodo, selectedDate, loadTransactions]);

  const handlePrev = () => {
    const d = new Date(selectedDate);
    if (periodo === 'dia') d.setDate(d.getDate() - 1);
    if (periodo === 'semana') d.setDate(d.getDate() - 7);
    if (periodo === 'mes') d.setMonth(d.getMonth() - 1);
    if (periodo === 'ano') d.setFullYear(d.getFullYear() - 1);
    setSelectedDate(d);
  };

  const handleNext = () => {
    const d = new Date(selectedDate);
    if (periodo === 'dia') d.setDate(d.getDate() + 1);
    if (periodo === 'semana') d.setDate(d.getDate() + 7);
    if (periodo === 'mes') d.setMonth(d.getMonth() + 1);
    if (periodo === 'ano') d.setFullYear(d.getFullYear() + 1);
    setSelectedDate(d);
  };

  // Base sem filtro de escopo no período
  const allPeriodAppointments = useMemo(() => {
    return appointments.filter(a => {
      const aptDate = a.date.split('T')[0];
      return aptDate >= dateRange.start && aptDate <= dateRange.end;
    });
  }, [appointments, dateRange]);

  const allTxNoPeriodo = useMemo(() => {
    return transactions.filter(t => {
      const txDate = (t.date || '').split('T')[0];
      return txDate >= dateRange.start && txDate <= dateRange.end;
    });
  }, [transactions, dateRange]);

  const isAptForCurrentScope = React.useCallback((a: any) => {
    if (financeScope === 'shop' || !selectedStaffScopeId) {
      return true;
    }
    const s = selectedStaff;
    const targetId = selectedStaffScopeId;
    if (!a) return false;
    if (a.staffId === targetId) return true;
    if (s?.userId && (a.staffId === s.userId || a.userId === s.userId)) return true;
    if (s?.id && (a.staffId === s.id || a.barberId === s.id)) return true;
    return false;
  }, [financeScope, selectedStaffScopeId, selectedStaff]);

  const scopedAllAppointments = useMemo(() => {
    return appointments.filter(isAptForCurrentScope);
  }, [appointments, isAptForCurrentScope]);

  // Filtered appointments according to active scope (Shop vs Staff)
  const periodAppointments = useMemo(() => {
    return allPeriodAppointments.filter(isAptForCurrentScope);
  }, [allPeriodAppointments, isAptForCurrentScope]);

  // Filtered transactions according to active scope (Shop vs Staff)
  const txNoPeriodo = useMemo(() => {
    if (financeScope === 'shop' || !selectedStaffScopeId) {
      return allTxNoPeriodo;
    }
    const s = selectedStaff;
    const targetId = selectedStaffScopeId;

    const staffAptIds = new Set(
      allPeriodAppointments
        .filter(a => {
          if (a.staffId === targetId) return true;
          if (s?.userId && (a.staffId === s.userId || a.userId === s.userId)) return true;
          if (s?.id && (a.staffId === s.id || a.barberId === s.id)) return true;
          return false;
        })
        .map(a => a.id)
    );

    return allTxNoPeriodo.filter(t => {
      if (t.staffId === targetId || (s?.userId && t.staffId === s.userId)) return true;
      if ((t as any).linkedAppointmentId && staffAptIds.has((t as any).linkedAppointmentId)) return true;
      if (t.category === 'commission' && (t.description?.includes(s?.name || '') || t.staffId === targetId)) return true;
      return false;
    });
  }, [allTxNoPeriodo, allPeriodAppointments, financeScope, selectedStaffScopeId, selectedStaff]);

  const completedApts = useMemo(() => periodAppointments.filter(a => a.status === 'completed'), [periodAppointments]);
  const noShowApts = useMemo(() => periodAppointments.filter(a => a.status === 'no-show'), [periodAppointments]);

  // KPI Calculations
  const aptIncome = completedApts.reduce((sum, a) => sum + (a.price || 0), 0);
  const manualIncome = txNoPeriodo
    .filter(t => t.type === 'income' && !(t as any).linkedAppointmentId)
    .reduce((sum, t) => sum + t.amount, 0);
  const faturamento = aptIncome + manualIncome;
  const atendimentos = completedApts.length;
  const faltas = noShowApts.length;
  const ticketMedio = atendimentos > 0 ? aptIncome / atendimentos : 0;
  const noShowRate = (atendimentos + faltas) > 0 ? (faltas / (atendimentos + faltas)) * 100 : 0;
  const expenseTotal = txNoPeriodo.filter(t => t.type === 'expense').reduce((sum, t) => sum + t.amount, 0);
  const lucroEstimado = faturamento - expenseTotal;

  const prevRange = useMemo(() => {
    const hoje = new Date();
    const sStart = new Date(dateRange.start);
    const sEnd = new Date(dateRange.end);

    // Detecta se o período selecionado ainda está em andamento
    const periodoEmAndamento =
      hoje >= sStart && hoje <= sEnd;

    // Calcula quantos dias já se passaram no período atual
    const diasDecorridos = periodoEmAndamento
      ? Math.floor((hoje.getTime() - sStart.getTime()) / (1000 * 60 * 60 * 24))
      : Math.floor((sEnd.getTime() - sStart.getTime()) / (1000 * 60 * 60 * 24));

    // Duração total do período atual
    const duracaoTotal = Math.floor((sEnd.getTime() - sStart.getTime()) / (1000 * 60 * 60 * 24)) + 1;

    // Início do período anterior (mesmo tamanho)
    const prevStart = new Date(sStart);
    prevStart.setDate(prevStart.getDate() - duracaoTotal);

    // Fim do período anterior: proporcional se em andamento, completo se encerrado
    const prevEnd = new Date(prevStart);
    prevEnd.setDate(prevEnd.getDate() + diasDecorridos);

    const fmt = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;

    return {
      start: fmt(prevStart),
      end: fmt(prevEnd),
      periodoEmAndamento,
      diasDecorridos,
      duracaoTotal,
    };
  }, [dateRange]);

  const renderResumo = () => {
    const prevCompleted = appointments.filter(a => {
      if (a.status !== 'completed') return false;
      const aptDate = a.date.split('T')[0];
      if (aptDate < prevRange.start || aptDate > prevRange.end) return false;
      if (financeScope === 'staff' && selectedStaffScopeId) {
        const s = selectedStaff;
        const targetId = selectedStaffScopeId;
        if (a.staffId === targetId) return true;
        if (s?.userId && (a.staffId === s.userId || a.userId === s.userId)) return true;
        if (s?.id && (a.staffId === s.id || a.barberId === s.id)) return true;
        return false;
      }
      return true;
    });

    const prevFaturamento = prevCompleted.reduce((s, a) => s + (a.price || 0), 0);
    const faturamentoDiff = prevFaturamento > 0 ? ((faturamento - prevFaturamento) / prevFaturamento * 100) : null;
    const prevTicket = prevCompleted.length > 0 ? prevFaturamento / prevCompleted.length : 0;
    const ticketDiff = prevTicket > 0 ? ((ticketMedio - prevTicket) / prevTicket * 100) : null;
    const prevAtend = prevCompleted.length;
    const atendDiff = prevAtend > 0 ? ((atendimentos - prevAtend) / prevAtend * 100) : null;

    // Filtro de transações do período anterior respeitando o escopo ativo
    const prevTxScoped = transactions.filter(t => {
      const txDate = (t.date || '').split('T')[0];
      if (txDate < prevRange.start || txDate > prevRange.end) return false;
      if (financeScope === 'staff' && selectedStaffScopeId) {
        const s = selectedStaff;
        const targetId = selectedStaffScopeId;
        if (t.staffId === targetId || (s?.userId && t.staffId === s.userId)) return true;
        if (t.category === 'commission' && (t.description?.includes(s?.name || '') || t.staffId === targetId)) return true;
        return false;
      }
      return true;
    });

    // Entrada avulsa do período anterior (para comparação)
    const prevManualIncome = prevTxScoped
      .filter(t =>
        t.type === 'income' &&
        !(t as any).linkedAppointmentId
      )
      .reduce((s, t) => s + t.amount, 0);
    const manualIncomeDiff = prevManualIncome > 0
      ? ((manualIncome - prevManualIncome) / prevManualIncome * 100)
      : null;

    // Despesa avulsa do período anterior (para comparação)
    const prevExpenseTotal = prevTxScoped
      .filter(t => t.type === 'expense')
      .reduce((s, t) => s + t.amount, 0);
    const expenseDiff = prevExpenseTotal > 0
      ? ((expenseTotal - prevExpenseTotal) / prevExpenseTotal * 100)
      : null;

    // Lucro do período anterior (para comparação)
    const prevLucro = prevFaturamento - prevExpenseTotal;
    const lucroDiff = prevLucro !== 0
      ? ((lucroEstimado - prevLucro) / Math.abs(prevLucro) * 100)
      : null;

    // Faltas: valor perdido e comparação
    const valorPerdido = faltas * ticketMedio;
    const prevFaltas = appointments.filter(a => {
      if (a.status !== 'no-show') return false;
      const aptDate = a.date.split('T')[0];
      if (aptDate < prevRange.start || aptDate > prevRange.end) return false;
      if (financeScope === 'staff' && selectedStaffScopeId) {
        const s = selectedStaff;
        const targetId = selectedStaffScopeId;
        if (a.staffId === targetId) return true;
        if (s?.userId && (a.staffId === s.userId || a.userId === s.userId)) return true;
        if (s?.id && (a.staffId === s.id || a.barberId === s.id)) return true;
        return false;
      }
      return true;
    }).length;
    const faltasDiff = prevFaltas > 0
      ? ((faltas - prevFaltas) / prevFaltas * 100)
      : null;

    const chartData = (() => {
      if (periodo === 'dia') {
        return Array.from({ length: 13 }, (_, i) => {
          const h = i + 8;
          return { label: `${h}h`, value: completedApts.filter(a => parseInt(a.time) === h).length };
        });
      }
      if (periodo === 'semana') {
        const dias = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
        return dias.map((d, i) => ({
          label: d,
          value: completedApts.filter(a => {
            const [y, m, day] = a.date.split('-').map(Number);
            return new Date(y, m - 1, day).getDay() === i;
          }).length,
        }));
      }
      if (periodo === 'mes') {
        return Array.from({ length: 5 }, (_, i) => ({
          label: `S${i + 1}`,
          value: completedApts.filter(a => {
            const day = parseInt(a.date.split('-')[2]);
            return Math.floor((day - 1) / 7) === i;
          }).length,
        }));
      }
      const meses = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
      return meses.map((m, i) => ({
        label: m,
        value: completedApts.filter(a => parseInt(a.date.split('-')[1]) - 1 === i).length,
      }));
    })();
    const maxChart = Math.max(...chartData.map(d => d.value), 1);

    const Chip = ({
      titulo,
      valor,
      diff,
      sub,
      sub2,
      icon: Icon,
      diffInvert = false,
    }: {
      titulo: string;
      valor: string;
      diff?: number | null;
      sub?: string;
      sub2?: string;
      icon?: React.ElementType;
      diffInvert?: boolean;
    }) => (
      <div className="rounded-[1.5rem] bg-surface border border-white/8 shadow-[0_4px_16px_rgba(0,0,0,0.3)] p-4 flex flex-col gap-1 relative overflow-hidden">
        {Icon && (
          <Icon size={48} className="absolute bottom-2 right-3 text-white/[0.06] pointer-events-none" />
        )}
        <span className="text-[10px] font-bold uppercase text-title truncate">{titulo}</span>
        <span className="text-base font-black text-white leading-tight break-words min-w-0">{valor}</span>
        {diff !== undefined && diff !== null && (
          <span className={`text-[10px] font-bold flex items-center gap-0.5 ${
            diffInvert
              ? (diff <= 0 ? 'text-[#34D399]' : 'text-[#F87171]')
              : (diff >= 0 ? 'text-[#34D399]' : 'text-[#F87171]')
          }`}>
            {diff >= 0 ? '▲' : '▼'} {Math.abs(diff).toFixed(1)}% vs anterior
          </span>
        )}
        {sub && <span className="text-[10px] text-title">{sub}</span>}
        {sub2 && <span className="text-[10px] text-title">{sub2}</span>}
      </div>
    );

    const totalAtendimentosMes = atendimentos;
    const totalFaltas = faltas;
    const variacaoAtendimentos = atendDiff !== null ? atendDiff.toFixed(1) : 0;
    const valorPerdidoFaltas = valorPerdido;
    const totalGorjetas = txNoPeriodo.filter(t => t.type === 'income' && t.category === 'tip' && !(t as any).linkedAppointmentId).reduce((s,t) => s+t.amount, 0);
    const totalProdutos = txNoPeriodo.filter(t => t.type === 'income' && t.category === 'product' && !(t as any).linkedAppointmentId).reduce((s,t) => s+t.amount, 0);
    const totalAtendimentosValor = aptIncome + txNoPeriodo.filter(t => t.type === 'income' && t.category === 'walk_in' && !(t as any).linkedAppointmentId).reduce((s,t) => s+t.amount, 0);
    const totalOutros = txNoPeriodo.filter(t => t.type === 'income' && !['tip', 'product', 'walk_in'].includes(t.category) && !(t as any).linkedAppointmentId).reduce((s,t) => s+t.amount, 0);

    // Texto de contexto da comparação proporcional
    const ctxComparacao = (() => {
      if (!prevRange.periodoEmAndamento) return null; // período encerrado, sem aviso necessário

      if (periodo === 'dia') return null; // dia é sempre completo

      if (periodo === 'semana') {
        const diasSemana = ['domingo','segunda','terça','quarta','quinta','sexta','sábado'];
        const diaAtual = diasSemana[new Date().getDay()];
        return `até ${diaAtual} (mesmo recorte das 2 semanas)`;
      }

      if (periodo === 'mes') {
        const dia = new Date().getDate();
        const mesAnteriorNome = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho',
          'Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'][
            new Date(prevRange.start).getMonth()
          ];
        return `comparando os primeiros ${dia} dias com os primeiros ${dia} dias de ${mesAnteriorNome}`;
      }

      if (periodo === 'ano') {
        const hoje = new Date();
        return `comparando até ${hoje.getDate()}/${hoje.getMonth()+1} dos dois anos`;
      }

      return null;
    })();

    // Linha de rodapé proporcional para adicionar ao corpo dos insights quando necessário
    const rodapeProporcional = ctxComparacao
      ? `\n📐 Comparação proporcional: ${ctxComparacao}.`
      : '';

    const insights: { emoji: string; titulo: string; corpo: string; cor: 'red' | 'green' | 'yellow' | 'blue' }[] = [];

    const periodoNome = periodo === 'mes' ? 'mês' : periodo === 'semana' ? 'semana' : periodo === 'ano' ? 'ano' : 'dia';
    const prevMesNome = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho',
      'Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'][
        new Date(prevRange.start).getMonth()
      ];

    // 1. Alta taxa de faltas
    if (noShowRate > 20) {
      insights.push({
        emoji: '🚨', cor: 'red',
        titulo: 'Atenção: muitas faltas',
        corpo: `${noShowRate.toFixed(0)}% dos agendamentos viraram falta este ${periodoNome}. Você perdeu ${formatCurrency(valorPerdido)} em receita. Considere cobrar sinal ou confirmar 1h antes.`,
      });
    }

    // 2. Queda de faturamento
    if (faturamentoDiff !== null && faturamentoDiff < -15) {
      insights.push({
        emoji: '📉', cor: 'red',
        titulo: 'Faturamento caindo',
        corpo: `Receita ${faturamentoDiff.toFixed(1)}% menor que o período anterior (era ${formatCurrency(prevFaturamento)}).${rodapeProporcional} Verifique se houve menos dias trabalhados ou perda de clientes.`,
      });
    }

    // 3. Ticket médio crescendo
    if (ticketDiff !== null && ticketDiff > 10 && atendimentos >= 5) {
      insights.push({
        emoji: '📈', cor: 'green',
        titulo: 'Ticket médio em alta',
        corpo: `Seu corte médio subiu ${ticketDiff.toFixed(1)}% em relação ao período anterior${ctxComparacao ? ` (${ctxComparacao})` : ''}. De ${formatCurrency(prevTicket)} para ${formatCurrency(ticketMedio)}. Seus clientes estão pagando mais — resultado de posicionamento ou serviços premium.`,
      });
    }

    // 4. Volume alto, lucro comprimido (Apenas Administrador/Dono)
    if (isAdmin && atendimentos > 15 && lucroEstimado < faturamento * 0.5) {
      insights.push({
        emoji: '⚡', cor: 'yellow',
        titulo: 'Volume alto, lucro comprimido',
        corpo: `Você fez ${atendimentos} atendimentos mas o lucro ficou em ${((lucroEstimado / faturamento) * 100).toFixed(0)}% da receita. Suas despesas estão pesando — revise os custos fixos.`,
      });
    }

    // 5. Melhor período registrado
    if (faturamentoDiff !== null && faturamentoDiff > 50 && atendimentos > 10) {
      insights.push({
        emoji: '🎯', cor: 'green',
        titulo: `Ótimo ${periodoNome}${prevRange.periodoEmAndamento ? ' até agora' : ''}`,
        corpo: prevRange.periodoEmAndamento
          ? `Nos primeiros ${prevRange.diasDecorridos + 1} dias: ${formatCurrency(faturamento)} com ${atendimentos} atendimentos e ticket médio de ${formatCurrency(ticketMedio)}. ${faturamentoDiff.toFixed(0)}% acima dos primeiros ${prevRange.diasDecorridos + 1} dias de ${prevMesNome}. Anote o que está fazendo diferente.`
          : `${formatCurrency(faturamento)} com ${atendimentos} atendimentos e ticket médio de ${formatCurrency(ticketMedio)}. ${faturamentoDiff.toFixed(0)}% acima de ${prevMesNome} completo. Anote o que fez diferente desta vez.`,
      });
    }

    // 6. Faltas com impacto financeiro relevante
    if (faltas > 0 && valorPerdido > faturamento * 0.1) {
      insights.push({
        emoji: '💸', cor: 'yellow',
        titulo: 'Faltas custando caro',
        corpo: `${faltas} falta${faltas > 1 ? 's representaram' : ' representou'} ${formatCurrency(valorPerdido)} — ${((valorPerdido / faturamento) * 100).toFixed(0)}% da sua receita do período jogada fora.`,
      });
    }

    // 7. Despesas crescendo mais rápido que receita (Apenas Administrador/Dono)
    if (isAdmin && expenseDiff !== null && faturamentoDiff !== null && expenseDiff > faturamentoDiff + 20) {
      insights.push({
        emoji: '💰', cor: 'yellow',
        titulo: 'Despesas crescendo mais que a receita',
        corpo: `Suas saídas subiram ${expenseDiff.toFixed(1)}% enquanto a receita cresceu ${faturamentoDiff.toFixed(1)}%${ctxComparacao ? ` (${ctxComparacao})` : ''}. Isso comprime sua margem — fique de olho nos custos.`,
      });
    }

    // 8. Crescimento consistente
    if (faturamentoDiff !== null && faturamentoDiff > 10 && faturamentoDiff <= 50 && atendDiff !== null && atendDiff > 0) {
      insights.push({
        emoji: '🌱', cor: 'blue',
        titulo: 'Crescimento saudável',
        corpo: `Faturamento +${faturamentoDiff.toFixed(1)}% e ${atendimentos} atendimentos (+${atendDiff.toFixed(0)}% vs anterior)${ctxComparacao ? `, ${ctxComparacao}` : ''}. Crescimento consistente é mais valioso que um pico isolado.`,
      });
    }

    const historicData = (() => {
      if (periodo === 'mes') {
        const MESES_ABREV = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
        return Array.from({ length: 12 }, (_, i) => {
          const ref = new Date(selectedDate);
          ref.setDate(15);
          ref.setMonth(ref.getMonth() - (11 - i));
          const ano = ref.getFullYear();
          const mes = ref.getMonth(); // 0-based
          const count = scopedAllAppointments.filter(a => {
            const dateParts = a.date.split('-');
            return a.status === 'completed' && parseInt(dateParts[0]) === ano && parseInt(dateParts[1]) - 1 === mes;
          }).length;
          const receita = scopedAllAppointments
            .filter(a => {
              const dateParts = a.date.split('-');
              return a.status === 'completed' && parseInt(dateParts[0]) === ano && parseInt(dateParts[1]) - 1 === mes;
            })
            .reduce((s, a) => s + (a.price || 0), 0);
          const isSelected = ano === selectedDate.getFullYear() && mes === selectedDate.getMonth();
          return { label: MESES_ABREV[mes], count, receita, isSelected };
        });
      } else if (periodo === 'semana') {
        return Array.from({ length: 8 }, (_, i) => {
          const ref = new Date(dateRange.start); 
          ref.setDate(ref.getDate() - (7 - i) * 7);
          const wStart = ref.toISOString().split('T')[0];
          const wEndDate = new Date(ref);
          wEndDate.setDate(ref.getDate() + 6);
          const wEnd = wEndDate.toISOString().split('T')[0];
          const count = scopedAllAppointments.filter(a =>
            a.status === 'completed' && a.date >= wStart && a.date <= wEnd
          ).length;
          const receita = scopedAllAppointments
            .filter(a => a.status === 'completed' && a.date >= wStart && a.date <= wEnd)
            .reduce((s, a) => s + (a.price || 0), 0);
          const isSelected = i === 7; 
          const label = `${String(ref.getDate()).padStart(2,'0')}/${String(ref.getMonth()+1).padStart(2,'0')}`;
          return { label, count, receita, isSelected };
        });
      } else if (periodo === 'ano') {
        const anos = [...new Set(scopedAllAppointments.map(a => parseInt(a.date.split('-')[0])))].sort();
        if (anos.length < 2) return []; 
        return anos.map(ano => {
          const count = scopedAllAppointments.filter(a =>
            a.status === 'completed' && parseInt(a.date.split('-')[0]) === ano
          ).length;
          const receita = scopedAllAppointments
            .filter(a => a.status === 'completed' && parseInt(a.date.split('-')[0]) === ano)
            .reduce((s, a) => s + (a.price || 0), 0);
          return { label: String(ano), count, receita, isSelected: ano === selectedDate.getFullYear() };
        });
      } else { 
        const hoje = new Date();
        const noventa = new Date(hoje);
        noventa.setDate(hoje.getDate() - 90);
        const noveStr = noventa.toISOString().split('T')[0];
        const diasSemana = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

        const contagemDOW = [0, 0, 0, 0, 0, 0, 0];
        const receitaDOW = [0, 0, 0, 0, 0, 0, 0];
        const totalDias = [0, 0, 0, 0, 0, 0, 0];

        const d = new Date(noventa);
        while (d <= hoje) {
          totalDias[d.getDay()]++;
          d.setDate(d.getDate() + 1);
        }

        scopedAllAppointments
          .filter(a => a.status === 'completed' && a.date >= noveStr)
          .forEach(a => {
            const dow = new Date(a.date + 'T12:00:00').getDay();
            contagemDOW[dow]++;
            receitaDOW[dow] += a.price || 0;
          });

        const currentDOW = selectedDate.getDay();

        return diasSemana.map((label, i) => ({
          label,
          count: totalDias[i] > 0 ? parseFloat((contagemDOW[i] / totalDias[i] * 7).toFixed(1)) : 0,
          receita: totalDias[i] > 0 ? receitaDOW[i] / totalDias[i] : 0,
          isSelected: i === currentDOW,
        }));
      }
    })();
    const tituloHistorico = periodo === 'mes' ? 'Últimos 12 Meses' : periodo === 'semana' ? 'Últimas 8 Semanas' : periodo === 'ano' ? 'Evolução Anual' : 'Média por Dia da Semana (90 dias)';

    return (
      <div className="space-y-4">
        {/* Card Resumo de Caixa */}
        <div className="bg-[#F5F5F8] rounded-[1.5rem] p-4 shadow-[0_3px_12px_rgba(0,0,0,0.10)] border border-black/[0.06]">
          {/* Linha Entradas */}
          <div 
            onClick={() => setEntradasExpanded(!entradasExpanded)}
            className="flex items-center justify-between py-3 border-b border-black/[0.06] cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-green-100/80 flex items-center justify-center">
                <ArrowDown className="w-4 h-4 text-green-600" />
              </div>
              <span className="text-[#1E1B4B] font-medium text-sm flex items-center gap-2">
                {isAdmin ? 'Entradas' : 'Produção / Serviços'}
                <ChevronDown className={`w-4 h-4 text-[#6B7280] transition-transform ${entradasExpanded ? 'rotate-180' : ''}`} />
              </span>
            </div>
            <span className={`text-green-600 font-semibold text-sm leading-5 bg-transparent transition-opacity duration-150 ${isFinanceLoading ? 'animate-pulse opacity-40' : 'opacity-100'}`}>
              {formatCurrency(faturamento)}
            </span>
          </div>

          {/* Breakdown expansível */}
          {entradasExpanded && (
            <div className="pl-11 pb-2 pt-2 space-y-1">
              <div className="flex justify-between items-center text-sm text-[#6B7280] h-5">
                <span>✂️ Atendimentos</span>
                <span className={`text-green-600 leading-5 bg-transparent transition-opacity duration-150 ${isFinanceLoading ? 'animate-pulse opacity-40' : 'opacity-100'}`}>
                  {formatCurrency(totalAtendimentosValor)}
                </span>
              </div>
              <div className="flex justify-between items-center text-sm text-[#6B7280] h-5">
                <span>🤝 Gorjeta</span>
                <span className={`text-green-600 leading-5 bg-transparent transition-opacity duration-150 ${isFinanceLoading ? 'animate-pulse opacity-40' : 'opacity-100'}`}>
                  {formatCurrency(totalGorjetas)}
                </span>
              </div>
              <div className="flex justify-between items-center text-sm text-[#6B7280] h-5">
                <span>🛍️ Produto</span>
                <span className={`text-green-600 leading-5 bg-transparent transition-opacity duration-150 ${isFinanceLoading ? 'animate-pulse opacity-40' : 'opacity-100'}`}>
                  {formatCurrency(totalProdutos)}
                </span>
              </div>
              {totalOutros > 0 && (
                <div className="flex justify-between items-center text-sm text-[#6B7280] h-5">
                  <span>📦 Outros</span>
                  <span className={`text-green-600 leading-5 bg-transparent transition-opacity duration-150 ${isFinanceLoading ? 'animate-pulse opacity-40' : 'opacity-100'}`}>
                    {formatCurrency(totalOutros)}
                  </span>
                </div>
              )}
            </div>
          )}

          {isAdmin ? (
            <>
              {/* Linha Saídas */}
              <div className="flex items-center justify-between py-3 border-b border-black/[0.06]">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-red-100/80 flex items-center justify-center">
                    <ArrowUp className="w-4 h-4 text-red-500" />
                  </div>
                  <span className="text-[#1E1B4B] font-medium text-sm">Saídas</span>
                </div>
                <span className={`text-red-500 font-semibold text-sm leading-5 bg-transparent transition-opacity duration-150 ${isFinanceLoading ? 'animate-pulse opacity-40' : 'opacity-100'}`}>
                  {formatCurrency(expenseTotal)}
                </span>
              </div>
              
              {/* Saldo */}
              <div className="flex items-center justify-between pt-3">
                <span className="text-[#1E1B4B] font-semibold text-base">Saldo {periodo === 'mes' ? 'do mês' : 'do período'}</span>
                <div className="flex flex-col items-end gap-1">
                  <span className={`font-black text-lg leading-7 bg-transparent transition-opacity duration-150 ${lucroEstimado >= 0 ? 'text-green-600' : 'text-red-500'} ${isFinanceLoading ? 'animate-pulse opacity-40' : 'opacity-100'}`}>
                    {formatCurrency(lucroEstimado)}
                  </span>
                  {lucroDiff !== null && (
                    <span className={`text-[10px] font-black px-2 py-0.5 rounded-full transition-opacity duration-150 ${lucroDiff >= 0 ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-600'} ${isFinanceLoading ? 'animate-pulse opacity-40' : 'opacity-100'}`}>
                      {lucroDiff >= 0 ? '↑' : '↓'} {lucroDiff >= 0 ? '+' : ''}{lucroDiff.toFixed(1)}% vs {periodo === 'mes' ? 'mês anterior' : 'período anterior'}
                    </span>
                  )}
                </div>
              </div>
            </>
          ) : (
            <>
              {/* Visão de Funcionário: Comissão e Total a Receber */}
              {(() => {
                const taxa = loggedInStaff?.commissionRate ?? (selectedStaff?.commissionRate || 0);
                const valorComissao = aptIncome * (taxa / 100);
                const totalReceber = valorComissao + totalGorjetas;

                return (
                  <>
                    <div className="flex items-center justify-between py-3 border-b border-black/[0.06]">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-indigo-100/80 flex items-center justify-center">
                          <Percent className="w-4 h-4 text-indigo-600" />
                        </div>
                        <span className="text-[#1E1B4B] font-medium text-sm">
                          Comissão {taxa > 0 ? `(${taxa}%)` : ''}
                        </span>
                      </div>
                      <span className={`text-indigo-600 font-semibold text-sm leading-5 bg-transparent transition-opacity duration-150 ${isFinanceLoading ? 'animate-pulse opacity-40' : 'opacity-100'}`}>
                        {formatCurrency(valorComissao)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between pt-3">
                      <span className="text-[#1E1B4B] font-semibold text-base">Total Estimado</span>
                      <div className="flex flex-col items-end gap-1">
                        <span className={`font-black text-lg leading-7 text-emerald-600 bg-transparent transition-opacity duration-150 ${isFinanceLoading ? 'animate-pulse opacity-40' : 'opacity-100'}`}>
                          {formatCurrency(totalReceber)}
                        </span>
                        <span className="text-[11px] text-[#6B7280]">comissão + gorjetas</span>
                      </div>
                    </div>
                  </>
                );
              })()}
            </>
          )}
        </div>

        {/* Card Atendimentos */}
        <div className="bg-[#F5F5F8] rounded-[1.5rem] p-4 shadow-[0_3px_12px_rgba(0,0,0,0.10)] border border-black/[0.06]">
          {/* Linha 1 — Atendimentos + badge inline */}
          <div className="flex items-center justify-between py-2 border-b border-black/[0.06]">
            <span className="text-[#1E1B4B] font-medium">✂️ Atendimentos</span>
            <div className={`flex items-center gap-2 bg-transparent transition-opacity duration-150 ${isFinanceLoading ? 'animate-pulse opacity-40' : 'opacity-100'}`}>
              <span className="text-[#1E1B4B] font-bold bg-transparent">{totalAtendimentosMes}</span>
              <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${Number(variacaoAtendimentos) >= 0 ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-600'}`}>
                {Number(variacaoAtendimentos) >= 0 ? '↑' : '↓'} {Number(variacaoAtendimentos) >= 0 ? '+' : ''}{variacaoAtendimentos}%
              </span>
            </div>
          </div>
          {/* Linha 2 — Ticket médio */}
          <div className="flex items-center justify-between py-2 border-b border-black/[0.06]">
            <span className="text-[#1E1B4B] font-medium">💰 Ticket médio</span>
            <span className={`text-green-600 font-semibold bg-transparent transition-opacity duration-150 ${isFinanceLoading ? 'animate-pulse opacity-40' : 'opacity-100'}`}>
              {formatCurrency(ticketMedio)}
            </span>
          </div>
          {/* Linha 3 — Faltas */}
          <div className="flex items-center justify-between pt-2">
            <span className="text-[#1E1B4B] font-medium">⚠️ Faltas</span>
            <div className={`flex items-center gap-2 bg-transparent transition-opacity duration-150 ${isFinanceLoading ? 'animate-pulse opacity-40' : 'opacity-100'}`}>
              <span className="text-[#1E1B4B] font-bold bg-transparent">{totalFaltas}</span>
              {(ticketMedio > 0 && totalFaltas > 0) && (
                <span className="bg-red-100 text-red-600 font-black text-[10px] px-2 py-0.5 rounded-full">
                  - {formatCurrency(valorPerdidoFaltas)}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Insights Inteligentes */}
        {insights.length > 0 && (
          <div className="space-y-2">
            {insights.slice(0, 3).map((insight, idx) => {
              const cores = {
                red:    'bg-red-500/10 border-red-500/20 text-[#F87171]',
                green:  'bg-green-500/10 border-green-500/20 text-[#34D399]',
                yellow: 'bg-[#FBBF24]/10 border-[#FBBF24]/20 text-[#FBBF24]',
                blue:   'bg-blue-500/10 border-blue-500/20 text-blue-400',
              };
              return (
                <div key={idx} className={`border rounded-2xl p-3 text-xs font-bold ${cores[insight.cor]}`}>
                  <p className="font-black mb-1">{insight.emoji} {insight.titulo}</p>
                  <p className="font-medium opacity-90 leading-relaxed whitespace-pre-line">{insight.corpo}</p>
                </div>
              );
            })}
          </div>
        )}

        {/* Gráfico */}
        <div className="bg-surface rounded-2xl p-4 border border-white/8 shadow-[0_4px_16px_rgba(0,0,0,0.3)]">
          <p className="text-[10px] font-bold uppercase text-title mb-3">Atendimentos no Período</p>
          <ResponsiveContainer width="100%" height={160}>
            <BarChart data={chartData} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
              <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#8A98A8' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 10, fill: '#8A98A8' }} axisLine={false} tickLine={false} allowDecimals={false} />
              <Tooltip
                cursor={{ fill: 'rgba(245, 158, 11, 0.08)', radius: 6 }}
                content={<CustomChartTooltip mode="appointments" />}
              />
              <Bar
                dataKey="value"
                radius={[6, 6, 0, 0]}
                activeBar={{ fill: '#F59E0B', stroke: '#FBBF24', strokeWidth: 1 }}
              >
                {chartData.map((d, i) => (
                  <Cell key={i} fill="#F99417" fillOpacity={d.value === maxChart ? 1 : 0.3} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Gráfico Histórico */}
        {historicData.length > 0 && (
          <div className="bg-surface rounded-2xl p-4 border border-white/8 shadow-[0_4px_16px_rgba(0,0,0,0.3)]">
            <p className="text-[10px] font-bold uppercase text-title mb-1">{tituloHistorico}</p>
            <p className="text-[9px] text-title/60 mb-3">
              {periodo === 'dia'
                ? 'Atendimentos médios por dia da semana'
                : 'Atendimentos concluídos'}
            </p>
            <ResponsiveContainer width="100%" height={160}>
              <BarChart data={historicData} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: periodo === 'mes' ? 8 : 10, fill: '#8A98A8' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 10, fill: '#8A98A8' }}
                  axisLine={false}
                  tickLine={false}
                  allowDecimals={periodo === 'dia'}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(245, 158, 11, 0.08)', radius: 6 }}
                  content={<CustomChartTooltip mode="currency" />}
                />
                <Bar
                  dataKey="count"
                  radius={[6, 6, 0, 0]}
                  activeBar={{ fill: '#F59E0B', stroke: '#FBBF24', strokeWidth: 1 }}
                >
                  {historicData.map((d, i) => (
                    <Cell
                      key={i}
                      fill={d.isSelected ? '#F99417' : '#F99417'}
                      fillOpacity={d.isSelected ? 1 : 0.25}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>

            {/* Legenda do destaque */}
            <p className="text-[9px] text-title/50 mt-2 text-center">
              {periodo === 'mes' && '● Laranja = mês atual'}
              {periodo === 'semana' && '● Laranja = semana atual'}
              {periodo === 'ano' && '● Laranja = ano atual'}
              {periodo === 'dia' && `● Laranja = ${['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'][selectedDate.getDay()]} (dia selecionado)`}
            </p>
          </div>
        )}
      </div>
    );
  };

  const getIcon = (category: string) => {
    switch(category) {
      case 'tip': return <Smile size={18} />;
      case 'product': return <Package size={18} />;
      case 'walk_in': return <Scissors size={18} />;
      case 'rent': return <Home size={18} />;
      case 'supply': return <ShoppingBag size={18} />;
      case 'equipment': return <Wrench size={18} />;
      case 'fee': return <CreditCard size={18} />;
      default: return <CircleDollarSign size={18} />;
    }
  };

  const getCategoryLabel = (cat: string, description?: string) => {
    if (cat === 'commission' || description?.toLowerCase().includes('comissão') || description?.toLowerCase().includes('comissao')) {
      return 'Comissão';
    }
    const labels: Record<string, string> = {
      appointment: 'Atendimento',
      tip: 'Gorjeta',
      product: 'Produto',
      walk_in: 'Serviço Avulso',
      rent: 'Aluguel',
      supply: 'Insumos',
      equipment: 'Equipamento',
      fee: 'Taxa/Maquininha',
      commission: 'Comissão',
      other: 'Outro'
    };
    return labels[cat] || (cat === 'appointment' ? 'Atendimento' : (cat || 'Outro'));
  };

  const formatExtratoDateHeader = (dateStr: string): string => {
    if (!dateStr) return '';
    const today = new Date();
    const fmt = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const todayStr = fmt(today);
    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);
    const yesterdayStr = fmt(yesterday);

    const [y, m, d] = dateStr.split('-').map(Number);
    const mesesCurto = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
    const mesesExtenso = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

    if (dateStr === todayStr) {
      return `Hoje, ${String(d).padStart(2, '0')} ${mesesCurto[(m || 1) - 1]}`;
    }
    if (dateStr === yesterdayStr) {
      return `Ontem, ${String(d).padStart(2, '0')} ${mesesCurto[(m || 1) - 1]}`;
    }
    if (y !== today.getFullYear()) {
      return `${String(d).padStart(2, '0')} de ${mesesExtenso[(m || 1) - 1]} de ${y}`;
    }
    return `${String(d).padStart(2, '0')} de ${mesesExtenso[(m || 1) - 1]}`;
  };

  const renderExtrato = () => {
    const extratoItems = (() => {
      // Atendimentos concluídos estritamente no período selecionado
      const fromApts = completedApts
        .filter(a => {
          const d = (a.date || '').split('T')[0];
          return d >= dateRange.start && d <= dateRange.end;
        })
        .map(a => ({
          id: `apt-${a.id}`,
          type: 'income' as const,
          category: 'appointment' as string,
          title: a.service || 'Atendimento',
          clientName: a.clientName || '',
          description: `${a.service} — ${a.clientName}`,
          amount: a.price || 0,
          date: a.date.split('T')[0],
          isAppointment: true,
          time: a.time,
          staffId: a.staffId || a.barberId,
        }));

      // Transações manuais estritamente no período selecionado
      const manualTx = txNoPeriodo
        .filter(t => {
          if ((t as any).linkedAppointmentId) return false;
          const d = (t.date || '').split('T')[0];
          return d >= dateRange.start && d <= dateRange.end;
        })
        .map(t => ({
          ...t,
          title: t.description || getCategoryLabel(t.category, t.description),
          clientName: '',
          date: (t.date || '').split('T')[0],
          isAppointment: false,
        }));

      // Unir e ordenar por data desc, depois por hora desc
      return [...fromApts, ...manualTx].sort((a, b) => {
        if (b.date !== a.date) return b.date.localeCompare(a.date);
        return ((b.time as string) || '00:00').localeCompare((a.time as string) || '00:00');
      });
    })();

    const totalEntradas = extratoItems.filter(i => i.type === 'income').reduce((s, i) => s + i.amount, 0);
    const totalSaidas = extratoItems.filter(i => i.type === 'expense').reduce((s, i) => s + i.amount, 0);
    const resultado = totalEntradas - totalSaidas;

    const searchNormalized = extratoSearch.trim().toLowerCase();

    const transacoesFiltradas = extratoItems.filter(t => {
      if (filtroExtrato === 'entradas' && t.type !== 'income') return false;
      if (filtroExtrato === 'saidas' && t.type !== 'expense') return false;
      if (searchNormalized) {
        const linkedStaff = t.staffId
          ? staff.find(s => s.id === t.staffId || s.userId === t.staffId)
          : null;
        const staffName = linkedStaff?.name?.toLowerCase() || '';
        const catLabel = getCategoryLabel(t.category, t.description).toLowerCase();
        const desc = (t.description || '').toLowerCase();
        const title = (t.title || '').toLowerCase();
        const client = (t.clientName || '').toLowerCase();
        if (
          !desc.includes(searchNormalized) &&
          !title.includes(searchNormalized) &&
          !client.includes(searchNormalized) &&
          !catLabel.includes(searchNormalized) &&
          !staffName.includes(searchNormalized)
        ) {
          return false;
        }
      }
      return true;
    });

    // Totais diários calculados sobre as transações filtradas do dia
    const dailyNetTotals = transacoesFiltradas.reduce<Record<string, number>>((acc, item) => {
      const delta = item.type === 'income' ? item.amount : -item.amount;
      acc[item.date] = (acc[item.date] || 0) + delta;
      return acc;
    }, {});

    // Paginação incremental (20 em 20)
    const visibleItems = transacoesFiltradas.slice(0, visibleExtratoCount);
    const remainingCount = Math.max(0, transacoesFiltradas.length - visibleExtratoCount);

    // Agrupar itens visíveis por data (mantendo a ordem decrescente)
    const groupedByDate: Array<{ date: string; items: typeof visibleItems }> = [];
    visibleItems.forEach(item => {
      const lastGroup = groupedByDate[groupedByDate.length - 1];
      if (!lastGroup || lastGroup.date !== item.date) {
        groupedByDate.push({ date: item.date, items: [item] });
      } else {
        lastGroup.items.push(item);
      }
    });

    return (
      <div className="space-y-3.5 pb-24">
        {/* Barra de Filtros Compacta (Pílulas h-8 + Busca Rápida) */}
        <div className="space-y-2">
          <div className="flex bg-surface/90 rounded-xl p-1 gap-1 border border-white/10 shadow-sm">
            {(isAdmin
              ? [
                  { key: 'todas',    label: 'Todas'    },
                  { key: 'entradas', label: 'Entradas' },
                  { key: 'saidas',   label: 'Saídas'   },
                ]
              : [
                  { key: 'todas',    label: 'Todas'    },
                  { key: 'entradas', label: 'Produção' },
                ]
            ).map(({ key, label }) => {
              const isActive = filtroExtrato === key;
              const activeBg =
                key === 'todas'    ? (financeScope === 'staff' ? 'bg-[#8B7CFF]' : 'bg-secondary') :
                key === 'entradas' ? 'bg-[#34D399]' :
                                     'bg-[#F87171]';

              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFiltroExtrato(key as any)}
                  className={`flex-1 h-7 rounded-lg text-[11px] font-extrabold uppercase tracking-wider transition-all duration-200 cursor-pointer border-none ${
                    isActive
                      ? `${activeBg} text-white shadow-[0_2px_8px_rgba(0,0,0,0.25)]`
                      : 'bg-transparent text-title hover:text-white'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {/* Busca rápida no extrato do período */}
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              type="text"
              value={extratoSearch}
              onChange={(e) => {
                setExtratoSearch(e.target.value);
                setVisibleExtratoCount(20);
              }}
              placeholder="Buscar serviço, cliente ou lançamento..."
              className="w-full h-8 pl-8 pr-8 rounded-xl bg-[#161F33]/80 border border-white/10 text-xs text-white placeholder:text-slate-400/70 focus:outline-none focus:border-white/25 transition-colors"
            />
            {extratoSearch && (
              <button
                type="button"
                onClick={() => {
                  setExtratoSearch('');
                  setVisibleExtratoCount(20);
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white p-0.5 bg-transparent border-none cursor-pointer"
              >
                <X size={13} />
              </button>
            )}
          </div>
        </div>

        {transacoesFiltradas.length === 0 ? (
          <div className="text-center py-10 bg-[#161F33]/50 rounded-2xl border border-white/5">
            <p className="text-title text-xs font-bold uppercase tracking-wider">
              {extratoSearch
                ? 'Nenhum lançamento encontrado para esta busca'
                : filtroExtrato === 'entradas'
                  ? 'Nenhuma entrada neste período'
                  : filtroExtrato === 'saidas'
                    ? 'Nenhuma saída neste período'
                    : 'Nenhuma transação neste período'}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {groupedByDate.map(group => {
              const dayNet = dailyNetTotals[group.date] || 0;
              return (
                <div key={group.date} className="space-y-1.5">
                  {/* Cabeçalho do Grupo de Data (Date Header) */}
                  <div className="flex items-center justify-between px-1">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-300">
                      {formatExtratoDateHeader(group.date)}
                    </span>
                    <span className="text-xs font-semibold text-slate-400">
                      {dayNet >= 0 ? '+ ' : '- '}
                      {formatCurrency(Math.abs(dayNet))}
                    </span>
                  </div>

                  {/* Card Agrupado de Linhas Compactas do Dia */}
                  <div className="bg-[#161F33]/90 border border-white/10 rounded-2xl divide-y divide-white/5 overflow-hidden shadow-sm">
                    {group.items.map(item => {
                      let icon, iconBg;
                      if (item.isAppointment) {
                        icon = <Scissors size={16} />;
                        iconBg = 'bg-amber-500/15 text-amber-400';
                      } else if (item.category === 'tip') {
                        icon = <Smile size={16} />;
                        iconBg = 'bg-amber-400/15 text-amber-300';
                      } else if (item.type === 'expense') {
                        icon = getIcon(item.category);
                        iconBg = 'bg-rose-500/15 text-rose-400';
                      } else {
                        icon = <CircleDollarSign size={16} />;
                        iconBg = 'bg-emerald-500/15 text-emerald-400';
                      }

                      const linkedStaff = item.staffId
                        ? (staff.find(s => s.id === item.staffId || s.userId === item.staffId) ||
                           (session?.user?.id === item.staffId ? { id: session.user.id, name: 'Profissional' } : null))
                        : null;

                      const staffShort = linkedStaff ? formatShortName(linkedStaff.name) : '';

                      // Evita repetir o nome do profissional no título principal se já aparece no subtítulo
                      const cleanTitle = (() => {
                        if (item.isAppointment) {
                          return item.title || 'Atendimento';
                        }
                        let raw = (item.title || getCategoryLabel(item.category, item.description)).trim();
                        if (linkedStaff && linkedStaff.name) {
                          const escapedFull = linkedStaff.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                          const escapedShort = staffShort.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                          raw = raw
                            .replace(new RegExp(`\\s*[-—–:]\\s*${escapedFull}$`, 'i'), '')
                            .replace(new RegExp(`\\s*\\(${escapedFull}\\)$`, 'i'), '')
                            .replace(new RegExp(`\\s*[-—–:]\\s*${escapedShort}$`, 'i'), '')
                            .trim();
                        }
                        return raw || getCategoryLabel(item.category, item.description);
                      })();

                      // Subtítulo único compacto sem repetir a data
                      const categoryOrClient = item.isAppointment
                        ? (item.clientName ? `Cliente: ${item.clientName}` : 'Atendimento')
                        : getCategoryLabel(item.category, item.description);

                      return (
                        <div
                          key={item.id}
                          className="px-3.5 py-2.5 flex items-center justify-between gap-3 hover:bg-white/[0.02] transition-colors"
                        >
                          {/* 1. Ícone compacto à esquerda */}
                          <div className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${iconBg}`}>
                            {icon}
                          </div>

                          {/* 2. Bloco Central (2 linhas enxutas sem repetição) */}
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-bold text-white truncate leading-snug">
                              {cleanTitle}
                            </p>
                            <p className="text-[11px] text-slate-400 flex items-center gap-1.5 truncate leading-tight mt-0.5">
                              <span className="truncate">{categoryOrClient}</span>
                              {isAdmin && !isSoloMode && (
                                <>
                                  <span className="text-slate-600 shrink-0">•</span>
                                  <span className={`shrink-0 font-semibold ${linkedStaff ? 'text-[#A599FF]' : 'text-emerald-400/90'}`}>
                                    {linkedStaff ? `✂️ ${staffShort}` : '🏢 Barbearia'}
                                  </span>
                                </>
                              )}
                              {item.time && (
                                <>
                                  <span className="text-slate-600 shrink-0">•</span>
                                  <span className="text-slate-500 shrink-0">{item.time}</span>
                                </>
                              )}
                            </p>
                          </div>

                          {/* 3. Valor à direita (+ botão excluir para lançamentos manuais) */}
                          <div className="flex items-center gap-1.5 flex-shrink-0">
                            <span className={`text-sm font-extrabold whitespace-nowrap ${
                              item.type === 'income' ? 'text-emerald-400' : 'text-rose-400'
                            }`}>
                              {item.type === 'income' ? '+' : '-'} {formatCurrency(item.amount)}
                            </span>
                            {!item.isAppointment && isAdmin && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  deleteTransaction(item.id);
                                }}
                                className="p-1 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer border-none bg-transparent"
                                title="Excluir lançamento"
                              >
                                <Trash2 size={14} />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}

            {/* Botão de Paginação Incremental (Carregar de 20 em 20) */}
            {remainingCount > 0 && (
              <button
                type="button"
                onClick={() => setVisibleExtratoCount(prev => prev + 20)}
                className="w-full py-2.5 px-4 rounded-xl bg-[#161F33] hover:bg-[#1E2942] border border-white/10 text-xs font-bold text-slate-200 flex items-center justify-center gap-2 transition-all active:scale-[0.99] cursor-pointer shadow-sm"
              >
                <span>Mostrar mais lançamentos (+{remainingCount} {remainingCount === 1 ? 'restante' : 'restantes'})</span>
                <ChevronDown size={14} className="text-secondary" />
              </button>
            )}
          </div>
        )}

        {/* Sticky footer renderizado fora de containers com transform */}
        {typeof document !== 'undefined' && createPortal(
          <div className="fixed bottom-[64px] left-0 right-0 bg-surface/90 backdrop-blur-[12px] border-t border-white/10 p-3 flex justify-between items-center text-[10px] font-bold z-20">
            {isAdmin ? (
              <>
                <div className="text-center">
                  <p className="text-title uppercase mb-1">Entradas</p>
                  <p className="text-[#34D399]">{formatCurrency(totalEntradas)}</p>
                </div>
                <div className="text-center">
                  <p className="text-title uppercase mb-1">Saídas</p>
                  <p className="text-[#F87171]">{formatCurrency(totalSaidas)}</p>
                </div>
                <div className="text-center">
                  <p className="text-title uppercase mb-1">Resultado</p>
                  <p className={resultado >= 0 ? 'text-[#34D399]' : 'text-[#F87171]'}>{formatCurrency(resultado)}</p>
                </div>
              </>
            ) : (
              <>
                <div className="text-center">
                  <p className="text-title uppercase mb-1">Produção Total</p>
                  <p className="text-[#34D399] font-black">{formatCurrency(totalEntradas)}</p>
                </div>
                {(() => {
                  const taxa = loggedInStaff?.commissionRate ?? (selectedStaff?.commissionRate || 0);
                  const valorComissao = aptIncome * (taxa / 100);
                  const totalGorjetas = txNoPeriodo.filter(t => t.type === 'income' && t.category === 'tip' && !(t as any).linkedAppointmentId).reduce((s,t) => s+t.amount, 0);
                  const totalReceber = valorComissao + totalGorjetas;
                  return (
                    <>
                      <div className="text-center">
                        <p className="text-title uppercase mb-1">Comissão {taxa > 0 ? `(${taxa}%)` : ''}</p>
                        <p className="text-indigo-400 font-black">{formatCurrency(valorComissao)}</p>
                      </div>
                      <div className="text-center">
                        <p className="text-title uppercase mb-1">Total a Receber</p>
                        <p className="text-emerald-400 font-black">{formatCurrency(totalReceber)}</p>
                      </div>
                    </>
                  );
                })()}
              </>
            )}
          </div>,
          document.body
        )}
      </div>
    );
  };

  const renderClientes = () => {
    // Clientes ativos: tiveram ao menos 1 completed nos últimos 60 dias (ignora filtro de período)
    const hoje = new Date();
    const sessenta = new Date(hoje);
    sessenta.setDate(hoje.getDate() - 60);
    const sessentaStr = sessenta.toISOString().split('T')[0];
    const sourceApts = isAdmin && financeScope === 'shop' ? appointments : scopedAllAppointments;
    const clientesAtivos = new Set(
      sourceApts
        .filter(a => a.status === 'completed' && a.date >= sessentaStr)
        .map(a => a.phone)
    ).size;

    // Clientes únicos no período
    const clientesPeriodo = completedApts.reduce<Record<string, { nome: string; visitas: number; total: number }>>((acc, a) => {
      const key = a.phone || a.clientName || a.id;
      if (!acc[key]) acc[key] = { nome: a.clientName || 'Cliente', visitas: 0, total: 0 };
      acc[key].visitas += 1;
      acc[key].total += a.price || 0;
      return acc;
    }, {});
    const clientesArr = Object.entries(clientesPeriodo).map(([phone, v]: [string, { nome: string; visitas: number; total: number }]) => ({ phone, ...v }));
    const returnRate = clientesArr.length > 0
      ? (clientesArr.filter(c => c.visitas >= 2).length / clientesArr.length * 100)
      : 0;

    const topFreq = [...clientesArr].sort((a, b) => b.visitas - a.visitas || b.total - a.total).slice(0, 5);
    const topValor = [...clientesArr].sort((a, b) => b.total - a.total || b.visitas - a.visitas).slice(0, 5);

    // Clientes inativos: último completed há mais de 30 dias
    const trintaStr = (() => { const d = new Date(); d.setDate(d.getDate() - 30); return d.toISOString().split('T')[0]; })();
    const ultimoCorte: Record<string, string> = {};
    sourceApts.filter(a => a.status === 'completed').forEach(a => {
      const key = a.phone || a.clientName;
      if (!key) return;
      if (!ultimoCorte[key] || a.date > ultimoCorte[key]) ultimoCorte[key] = a.date;
    });
    const inativos = Object.entries(ultimoCorte)
      .filter(([, date]) => date < trintaStr)
      .map(([phone, date]) => ({
        phone,
        nome: sourceApts.find(a => (a.phone || a.clientName) === phone)?.clientName || phone,
        diasAtraso: Math.floor((hoje.getTime() - new Date(date).getTime()) / (1000 * 60 * 60 * 24)),
      }))
      .sort((a, b) => b.diasAtraso - a.diasAtraso);

    const inativosVisiveis = showAllInativos ? inativos : inativos.slice(0, 5);

    const noShowClientes = clientesArr
      .map(c => ({ ...c, faltas: sourceApts.filter(a => (a.phone || a.clientName) === c.phone && a.status === 'no-show' && a.date >= dateRange.start && a.date <= dateRange.end).length }))
      .filter(c => c.faltas > 0)
      .sort((a, b) => b.faltas - a.faltas)
      .slice(0, 3);

    // Clientes atendidos únicos no período
    const clientesAtendidos = clientesArr.length;

    // Total de clientes cadastrados na base (ou total histórico único)
    const totalHistoricoUnicos = new Set(sourceApts.map(a => a.phone || a.clientName).filter(Boolean)).size;
    const totalCadastrados = isAdmin && financeScope === 'shop'
      ? Math.max(customers?.length || 0, totalHistoricoUnicos, clientesAtendidos)
      : Math.max(totalHistoricoUnicos, clientesAtendidos);

    // Novos clientes: primeiro atendimento de todos os tempos cai dentro do dateRange
    const novosClientes = clientesArr.filter(c => {
      const todosApts = sourceApts
        .filter(a => (a.phone || a.clientName) === c.phone && a.status === 'completed')
        .map(a => a.date)
        .sort();
      return todosApts.length > 0 && todosApts[0] >= dateRange.start && todosApts[0] <= dateRange.end;
    }).length;

    // Inativos em risco: sem visita há mais de 60 dias
    const inativosEmRisco = inativos.filter(c => c.diasAtraso > 60).length;

    const RankingClienteRow: React.FC<{
      pos: number;
      nome: string;
      visitas: number;
      valor: string;
    }> = ({ pos, nome, visitas, valor }) => {
      const posBadgeClass =
        pos === 1
          ? 'bg-amber-500/20 text-amber-400 border-amber-500/40'
          : pos === 2
            ? 'bg-slate-300/15 text-slate-200 border-slate-300/30'
            : pos === 3
              ? 'bg-orange-400/15 text-orange-300 border-orange-400/30'
              : 'bg-white/5 text-slate-400 border-white/10';

      return (
        <div className="flex items-center gap-2.5 py-2.5 first:pt-0 last:pb-0">
          <span className={`w-6 h-6 rounded-lg border text-[10px] font-black flex items-center justify-center shrink-0 ${posBadgeClass}`}>
            {pos}º
          </span>
          <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white text-[11px] font-black flex-shrink-0 ${getAvatarColor(nome)}`}>
            {getInitials(nome)}
          </div>
          <p className="text-xs font-bold text-white truncate flex-1 min-w-0">
            {nome}
          </p>
          <span className="px-2 py-0.5 rounded-full bg-white/[0.05] border border-white/10 text-[10px] font-bold text-slate-300 shrink-0">
            {visitas} {visitas === 1 ? 'visita' : 'visitas'}
          </span>
          <span className="text-xs font-black text-secondary shrink-0 min-w-[68px] text-right">
            {valor}
          </span>
        </div>
      );
    };

    return (
      <div className="space-y-3.5 pb-6">
        {/* ── Grid 2x2 Compacto de KPIs de Clientes ── */}
        <div className="grid grid-cols-2 gap-2.5">
          {/* 1. Cadastrados / Base Ativa */}
          <div className="bg-surface rounded-2xl p-3 border border-white/8 shadow-[0_4px_16px_rgba(0,0,0,0.25)] relative overflow-hidden">
            <Users size={36} className="absolute bottom-1.5 right-2.5 text-white/[0.05] pointer-events-none" />
            <p className="text-[10px] font-bold uppercase text-title tracking-wider">Cadastrados</p>
            <p className="text-xl font-black text-white mt-0.5 leading-tight">{totalCadastrados}</p>
            <p className="text-[10px] text-emerald-400/90 font-semibold mt-0.5 truncate">
              {clientesAtivos} ativos (últ. 60d)
            </p>
          </div>

          {/* 2. Atendidos no Período */}
          <div className="bg-surface rounded-2xl p-3 border border-white/8 shadow-[0_4px_16px_rgba(0,0,0,0.25)] relative overflow-hidden">
            <Scissors size={36} className="absolute bottom-1.5 right-2.5 text-white/[0.05] pointer-events-none" />
            <p className="text-[10px] font-bold uppercase text-title tracking-wider">
              {periodo === 'mes' ? 'Atendidos no Mês' : 'Atendidos no Período'}
            </p>
            <p className="text-xl font-black text-white mt-0.5 leading-tight">{clientesAtendidos}</p>
            <p className="text-[10px] text-title mt-0.5 truncate">clientes únicos</p>
          </div>

          {/* 3. Novos no Período */}
          <div className="bg-surface rounded-2xl p-3 border border-white/8 shadow-[0_4px_16px_rgba(0,0,0,0.25)] relative overflow-hidden">
            <UserPlus size={36} className="absolute bottom-1.5 right-2.5 text-white/[0.05] pointer-events-none" />
            <p className="text-[10px] font-bold uppercase text-title tracking-wider">Novos</p>
            <p className={`text-xl font-black mt-0.5 leading-tight ${novosClientes > 0 ? 'text-secondary' : 'text-white'}`}>
              {novosClientes}
            </p>
            <p className="text-[10px] text-title mt-0.5 truncate">primeira visita</p>
          </div>

          {/* 4. Inativos */}
          <div className="bg-surface rounded-2xl p-3 border border-white/8 shadow-[0_4px_16px_rgba(0,0,0,0.25)] relative overflow-hidden">
            <AlertTriangle size={36} className="absolute bottom-1.5 right-2.5 text-white/[0.05] pointer-events-none" />
            <p className="text-[10px] font-bold uppercase text-title tracking-wider">Inativos</p>
            <p className={`text-xl font-black mt-0.5 leading-tight ${inativosEmRisco > 0 ? 'text-[#F87171]' : inativos.length > 0 ? 'text-amber-400' : 'text-white'}`}>
              {inativos.length}
            </p>
            <p className="text-[10px] text-title mt-0.5 truncate">
              {inativosEmRisco > 0 ? `${inativosEmRisco} em risco (+60d)` : 'sem visita +30 dias'}
            </p>
          </div>
        </div>

        {/* ── Barra de Taxa de Retorno / Fidelização ── */}
        <div className="bg-surface rounded-2xl p-3.5 border border-white/8 shadow-[0_4px_16px_rgba(0,0,0,0.25)]">
          <div className="flex justify-between items-center">
            <div>
              <p className="text-[10px] font-bold uppercase text-title tracking-wider">Taxa de Retorno / Fidelização</p>
              <p className="text-[10px] text-title/80 mt-0.5">Clientes com 2 ou mais visitas no período</p>
            </div>
            <span className="text-xl font-black text-secondary">{returnRate.toFixed(0)}%</span>
          </div>
          <div className="w-full bg-primary/40 rounded-full h-2 mt-2.5 overflow-hidden">
            <div
              className="bg-secondary h-2 rounded-full transition-all"
              style={{ width: `${ returnRate > 0 ? Math.max(Math.min(returnRate, 100), 4) : 0 }%` }}
            />
          </div>
        </div>

        {/* ── Rankings Compactos Numerados (Mais Frequentes & Maior Valor) ── */}
        {periodo !== 'dia' && topFreq.length > 0 && (
          <div className="bg-surface rounded-2xl p-3.5 border border-white/8 shadow-[0_4px_16px_rgba(0,0,0,0.25)]">
            <div className="flex items-center justify-between mb-2.5">
              <p className="text-[10px] font-bold uppercase text-title tracking-wider">Mais Frequentes</p>
              <span className="text-[9px] font-semibold text-title/70 uppercase">Posição · Visitas · Total</span>
            </div>
            <div className="divide-y divide-white/5">
              {topFreq.map((c, idx) => (
                <RankingClienteRow
                  key={c.phone}
                  pos={idx + 1}
                  nome={c.nome}
                  visitas={c.visitas}
                  valor={formatCurrency(c.total)}
                />
              ))}
            </div>
          </div>
        )}

        {periodo !== 'dia' && topValor.length > 0 && (
          <div className="bg-surface rounded-2xl p-3.5 border border-white/8 shadow-[0_4px_16px_rgba(0,0,0,0.25)]">
            <div className="flex items-center justify-between mb-2.5">
              <p className="text-[10px] font-bold uppercase text-title tracking-wider">Maior Valor (LTV no Período)</p>
              <span className="text-[9px] font-semibold text-title/70 uppercase">Top {topValor.length}</span>
            </div>
            <div className="divide-y divide-white/5">
              {topValor.map((c, idx) => (
                <RankingClienteRow
                  key={c.phone}
                  pos={idx + 1}
                  nome={c.nome}
                  visitas={c.visitas}
                  valor={formatCurrency(c.total)}
                />
              ))}
            </div>
          </div>
        )}

        {/* ── Atendimentos do Dia (quando filtro = Dia) ── */}
        {periodo === 'dia' && clientesAtendidos > 0 && (
          <div className="bg-surface rounded-2xl p-3.5 border border-white/8 shadow-[0_4px_16px_rgba(0,0,0,0.25)]">
            <p className="text-[10px] font-bold uppercase text-title mb-2.5 tracking-wider">Atendimentos do Dia</p>
            <div className="divide-y divide-white/5">
              {completedApts.map((a, idx) => (
                <div key={a.id} className="flex items-center gap-2.5 py-2.5 first:pt-0 last:pb-0">
                  <span className="w-6 h-6 rounded-lg bg-white/5 border border-white/10 text-[10px] font-black text-slate-300 flex items-center justify-center shrink-0">
                    {idx + 1}º
                  </span>
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white text-[11px] font-black flex-shrink-0 ${getAvatarColor(a.clientName)}`}>
                    {getInitials(a.clientName)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold text-white truncate">{a.clientName}</p>
                    <p className="text-[10px] text-title truncate">{a.service} · {a.time}</p>
                  </div>
                  <span className="text-xs font-black text-secondary shrink-0">{formatCurrency(a.price || 0)}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── Clientes Inativos (+30 dias) ── */}
        {inativos.length > 0 && (
          <div className="bg-surface rounded-2xl p-3.5 border border-white/8 shadow-[0_4px_16px_rgba(0,0,0,0.25)]">
            <div className="flex items-center justify-between mb-2.5">
              <p className="text-[10px] font-bold uppercase text-title tracking-wider">Clientes Inativos (+30 dias)</p>
              <span className="text-[10px] font-bold text-slate-400">{inativos.length} {inativos.length === 1 ? 'cliente' : 'clientes'}</span>
            </div>
            <div className="divide-y divide-white/5">
              {inativosVisiveis.map(c => (
                <div key={c.phone} className="flex items-center justify-between gap-2.5 py-2 first:pt-0 last:pb-0">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white text-[11px] font-black flex-shrink-0 ${getAvatarColor(c.nome)}`}>
                      {getInitials(c.nome)}
                    </div>
                    <p className="text-xs font-bold text-white truncate">{c.nome}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[10px] text-title">{c.diasAtraso}d sem visita</span>
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[9px] font-black ${
                      c.diasAtraso > 60
                        ? 'bg-[#F87171]/15 text-[#F87171] border border-[#F87171]/30'
                        : 'bg-[#FBBF24]/15 text-[#FBBF24] border border-[#FBBF24]/30'
                    }`}>
                      {c.diasAtraso > 60 ? '⚠ Risco' : 'Atenção'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
            {inativos.length > 5 && (
              <button
                type="button"
                onClick={() => setShowAllInativos(!showAllInativos)}
                className="mt-2.5 pt-2 border-t border-white/5 text-xs text-secondary font-bold w-full text-center bg-transparent border-x-0 border-b-0 cursor-pointer"
              >
                {showAllInativos ? 'Ver menos' : `Ver todos (${inativos.length})`}
              </button>
            )}
          </div>
        )}

        {/* ── Maiores Faltantes ── */}
        {noShowClientes.length > 0 && (
          <div className="bg-surface rounded-2xl p-3.5 border border-white/8 shadow-[0_4px_16px_rgba(0,0,0,0.25)]">
            <p className="text-[10px] font-bold uppercase text-title mb-2.5 tracking-wider">Maiores Faltantes no Período</p>
            <div className="divide-y divide-white/5">
              {noShowClientes.map((c, idx) => (
                <div key={c.phone} className="flex items-center gap-2.5 py-2 first:pt-0 last:pb-0">
                  <span className="w-6 h-6 rounded-lg bg-rose-500/15 border border-rose-500/30 text-[10px] font-black text-rose-400 flex items-center justify-center shrink-0">
                    {idx + 1}º
                  </span>
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white text-[11px] font-black flex-shrink-0 ${getAvatarColor(c.nome)}`}>
                    {getInitials(c.nome)}
                  </div>
                  <p className="text-xs font-bold text-white truncate flex-1">{c.nome}</p>
                  <span className="px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-400 text-[10px] font-bold shrink-0">
                    {c.faltas} {c.faltas === 1 ? 'falta' : 'faltas'}
                  </span>
                  {ticketMedio > 0 && (
                    <span className="text-xs font-black text-rose-400 shrink-0">
                      -{formatCurrency(c.faltas * ticketMedio)}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {clientesArr.length === 0 && (
          <div className="flex flex-col items-center justify-center py-8 px-4 text-title bg-surface/50 rounded-2xl border border-white/5">
            <Users size={36} className="mb-2 opacity-40" />
            <p className="text-xs font-bold uppercase tracking-wider">Nenhum cliente atendido neste período</p>
          </div>
        )}
      </div>
    );
  };

  const renderServicos = () => {
    const servicosMap = completedApts.reduce<Record<string, { total: number; count: number }>>((acc, a) => {
      const sName = a.service || 'Serviço';
      if (!acc[sName]) acc[sName] = { total: 0, count: 0 };
      acc[sName].total += a.price || 0;
      acc[sName].count += 1;
      return acc;
    }, {});

    const servicosArr = Object.entries(servicosMap)
      .map(([name, v]: [string, { total: number; count: number }]) => ({ name, ...v, ticket: v.count > 0 ? v.total / v.count : 0 }))
      .sort((a, b) => b.total - a.total);

    const maxTotal = servicosArr[0]?.total || 1;
    const totalRevenueServicos = servicosArr.reduce((sum, s) => sum + s.total, 0);

    // Paleta de Cores Harmônica (Âmbar, Roxo, Azul, Esmeralda, Rosa)
    const PIE_COLORS = ['#F59E0B', '#8B5CF6', '#38BDF8', '#10B981', '#F43F5E'];
    const totalApts = completedApts.length;
    const pieData = (() => {
      const top = servicosArr.slice(0, 5);
      const outros = servicosArr.slice(5).reduce((s, v) => s + v.count, 0);
      const outrosRevenue = servicosArr.slice(5).reduce((s, v) => s + v.total, 0);
      const data = top.map(s => ({ name: s.name, value: s.count, revenue: s.total }));
      if (outros > 0) data.push({ name: 'Outros', value: outros, revenue: outrosRevenue });
      return data;
    })();

    if (servicosArr.length === 0) return (
      <div className="flex flex-col items-center justify-center p-8 text-title bg-surface/50 rounded-2xl border border-white/5">
        <Scissors size={40} className="mb-3 opacity-40" />
        <p className="text-xs font-bold uppercase tracking-wider">Nenhum serviço realizado neste período.</p>
      </div>
    );

    return (
      <div className="space-y-4 pb-6">
        {/* Ranking por Faturamento Enriquecido */}
        <div className="bg-surface rounded-2xl p-4 border border-white/8 shadow-[0_4px_16px_rgba(0,0,0,0.3)]">
          <div className="flex items-center justify-between mb-3">
            <p className="text-[10px] font-bold uppercase text-title tracking-wider">Ranking por Faturamento</p>
            <span className="text-[10px] font-extrabold text-emerald-400">{formatCurrency(totalRevenueServicos)} total</span>
          </div>
          <div className="space-y-3.5">
            {servicosArr.map((s, i) => {
              const revPct = totalRevenueServicos > 0 ? Math.round((s.total / totalRevenueServicos) * 100) : 0;
              const barColor = PIE_COLORS[i % PIE_COLORS.length];
              return (
                <div key={s.name} className="space-y-1.5">
                  <div className="flex justify-between items-center gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-5 h-5 rounded-md text-[10px] font-black flex items-center justify-center shrink-0 text-slate-950"
                        style={{ backgroundColor: barColor }}
                      >
                        {i + 1}º
                      </span>
                      <span className="text-sm font-bold text-white truncate">{s.name}</span>
                    </div>
                    <span className="text-sm font-black text-secondary shrink-0">{formatCurrency(s.total)}</span>
                  </div>
                  <div className="w-full bg-primary/40 rounded-full h-2 overflow-hidden">
                    <div
                      className="h-2 rounded-full transition-all"
                      style={{ width: `${Math.max((s.total / maxTotal) * 100, 4)}%`, backgroundColor: barColor }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-400 font-semibold">
                    <span>
                      {s.count} {s.count === 1 ? 'atendimento' : 'atendimentos'} • <strong className="text-slate-200">{revPct}% da receita</strong>
                    </span>
                    <span className="text-[10px] text-title">
                      Ticket: {formatCurrency(s.ticket)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Gráfico de Rosca (Donut Chart) com Centro Informativo */}
        {pieData.length > 0 && (
          <div className="bg-surface rounded-2xl p-4 border border-white/8 shadow-[0_4px_16px_rgba(0,0,0,0.3)]">
            <p className="text-[10px] font-bold uppercase text-title mb-2 tracking-wider">Distribuição por Atendimentos</p>
            <div className="relative h-[190px] w-full flex items-center justify-center">
              <ResponsiveContainer width="100%" height={190}>
                <PieChart>
                  <Pie
                    data={pieData}
                    dataKey="value"
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={78}
                    paddingAngle={pieData.length > 1 ? 4 : 0}
                    stroke="none"
                  >
                    {pieData.map((_, i) => (
                      <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload || !payload.length) return null;
                      const item = payload[0];
                      const count = Number(item?.value ?? 0);
                      const rev = Number(item?.payload?.revenue ?? 0);
                      const pct = totalApts > 0 ? ((count / totalApts) * 100).toFixed(1) : '0.0';
                      return (
                        <div className="bg-[#0F1E35]/95 backdrop-blur-md border border-amber-500/30 rounded-xl px-3 py-2 shadow-xl pointer-events-none z-20">
                          <p className="text-[11px] font-bold text-slate-300 mb-0.5">{item?.name}</p>
                          <p className="text-xs font-black text-white">
                            {count} {count === 1 ? 'atendimento' : 'atendimentos'} ({pct}%)
                          </p>
                          <p className="text-[11px] font-bold text-amber-400 mt-0.5">
                            {formatCurrency(rev)}
                          </p>
                        </div>
                      );
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>

              {/* Centro Informativo da Rosca */}
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center px-4">
                <span className="text-xl font-black text-white leading-none">{totalApts}</span>
                <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 mt-0.5">
                  {totalApts === 1 ? 'atend.' : 'atendimentos'}
                </span>
                <span className="text-[11px] font-extrabold text-amber-400 mt-0.5">
                  {formatCurrency(totalRevenueServicos)}
                </span>
              </div>
            </div>

            <div className="divide-y divide-white/5 mt-2 pt-2 border-t border-white/5">
              {pieData.map((s, i) => {
                const pct = totalApts > 0 ? ((s.value / totalApts) * 100).toFixed(1).replace('.0', '') : '0';
                return (
                  <div key={s.name} className="flex items-center justify-between gap-2 py-1.5 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <div
                        className="w-3 h-3 rounded-full flex-shrink-0"
                        style={{ backgroundColor: PIE_COLORS[i % PIE_COLORS.length] }}
                      />
                      <span className="text-white font-semibold truncate">{s.name}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[11px] text-slate-400">
                        {s.value} {s.value === 1 ? 'atend.' : 'atend.'}
                      </span>
                      <span className="text-white font-black min-w-[36px] text-right">{pct}%</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderAgenda = () => {
    // Base unificada de agendamentos válidos do período para Ocupação e Dias/Horários de Pico
    const validPeriodApts = periodAppointments.filter(a => a.status !== 'canceled');
    const baseApts = completedApts.length > 0 ? completedApts : validPeriodApts;

    // Ocupação do período
    const totalSlots = (() => {
      let count = 0;
      const d = new Date(dateRange.start);
      d.setHours(12);
      const end = new Date(dateRange.end);
      end.setHours(12);
      while (d <= end) {
        const dow = d.getDay();
        const cfg = weeklySchedule[dow];
        if (cfg?.isOpen && cfg.start && cfg.end) {
          const [sh, sm] = cfg.start.split(':').map(Number);
          const [eh, em] = cfg.end.split(':').map(Number);
          count += Math.floor(((eh * 60 + em) - (sh * 60 + sm)) / 30);
        }
        d.setDate(d.getDate() + 1);
      }
      return count;
    })();

    const usedSlots = validPeriodApts.length > 0 ? validPeriodApts.length : completedApts.length;
    const rawOcupacao = totalSlots > 0 ? (usedSlots / totalSlots) * 100 : 0;
    const ocupacaoDisplay =
      rawOcupacao > 0 && rawOcupacao < 1
        ? rawOcupacao.toFixed(1).replace('.', ',')
        : Math.round(rawOcupacao).toString();
    const ocupacaoColor = rawOcupacao >= 70 ? '#34D399' : rawOcupacao >= 25 ? '#FBBF24' : '#F59E0B';

    // Dias mais movimentados (usando a mesma base do período)
    const diasSemana = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
    const porDia = [0, 0, 0, 0, 0, 0, 0];
    baseApts.forEach(a => {
      const cleanDate = (a.date || '').split('T')[0];
      const [y, m, d] = cleanDate.split('-').map(Number);
      if (y && m && d) {
        porDia[new Date(y, m - 1, d).getDay()]++;
      }
    });
    const maxDia = Math.max(...porDia, 1);

    // Horários de pico por turno (Manhã 08h-12h, Tarde 12h-18h, Noite 18h-22h)
    const picoManha = [0, 0, 0, 0, 0, 0, 0];
    const picoTarde = [0, 0, 0, 0, 0, 0, 0];
    const picoNoite = [0, 0, 0, 0, 0, 0, 0];
    let countManha = 0;
    let countTarde = 0;
    let countNoite = 0;

    baseApts.forEach(a => {
      const cleanDate = (a.date || '').split('T')[0];
      const [y, m, d] = cleanDate.split('-').map(Number);
      const dow = y && m && d ? new Date(y, m - 1, d).getDay() : 0;
      const h = parseInt((a.time || '0').split(':')[0] || '0', 10);
      if (h < 12) {
        picoManha[dow]++;
        countManha++;
      } else if (h >= 12 && h < 18) {
        picoTarde[dow]++;
        countTarde++;
      } else {
        picoNoite[dow]++;
        countNoite++;
      }
    });

    const totalTurnos = countManha + countTarde + countNoite;
    const maxTurnoCount = Math.max(countManha, countTarde, countNoite);

    const shiftCards = [
      {
        id: 'manha',
        icon: '☀️',
        label: 'Manhã',
        range: '08h-12h',
        count: countManha,
        pct: totalTurnos > 0 ? Math.round((countManha / totalTurnos) * 100) : 0,
      },
      {
        id: 'tarde',
        icon: '🌤️',
        label: 'Tarde',
        range: '12h-18h',
        count: countTarde,
        pct: totalTurnos > 0 ? Math.round((countTarde / totalTurnos) * 100) : 0,
      },
      {
        id: 'noite',
        icon: '🌙',
        label: 'Noite',
        range: '18h-22h',
        count: countNoite,
        pct: totalTurnos > 0 ? Math.round((countNoite / totalTurnos) * 100) : 0,
      },
    ];

    // Para período === 'semana'
    const porDiaSemana = diasSemana.map((label, dow) => {
      const count = baseApts.filter(a => {
        const cleanDate = (a.date || '').split('T')[0];
        const [y, m, d] = cleanDate.split('-').map(Number);
        return y && m && d && new Date(y, m - 1, d).getDay() === dow;
      }).length;
      const diaReal = new Date(dateRange.start);
      diaReal.setHours(12);
      while (diaReal.getDay() !== dow) diaReal.setDate(diaReal.getDate() + 1);
      const dentroDoRange =
        diaReal.toISOString().split('T')[0] >= dateRange.start &&
        diaReal.toISOString().split('T')[0] <= dateRange.end;
      return { label, dow, count, dentroDoRange };
    });
    const maxDiaSemana = Math.max(...porDiaSemana.map(d => d.count), 1);

    // Para período === 'dia'
    const porHora = Array.from({ length: 13 }, (_, i) => {
      const h = i + 8;
      const count = baseApts.filter(a => {
        const hora = parseInt((a.time || '0').split(':')[0] || '0', 10);
        return hora === h;
      }).length;
      return { label: `${h}h`, h, count };
    });
    const maxHora = Math.max(...porHora.map(d => d.count), 1);
    const horaPico = porHora.reduce((max, cur) => cur.count > max.count ? cur : max, porHora[0]);

    const renderShiftSummaryCards = (title: string, subtitle?: string) => (
      <div className="bg-surface rounded-2xl p-4 border border-white/8 shadow-[0_4px_16px_rgba(0,0,0,0.3)]">
        <div className="flex items-center justify-between mb-3">
          <div>
            <p className="text-[10px] font-bold uppercase text-title tracking-wider">{title}</p>
            {subtitle && <p className="text-[10px] text-title/70 mt-0.5">{subtitle}</p>}
          </div>
          <span className="text-[10px] font-bold text-slate-400">
            {totalTurnos} {totalTurnos === 1 ? 'atendimento' : 'atendimentos'}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          {shiftCards.map(shift => {
            const isChampion = shift.count > 0 && shift.count === maxTurnoCount;
            return (
              <div
                key={shift.id}
                className={`relative rounded-2xl p-3 border flex flex-col justify-between transition-all ${
                  isChampion
                    ? 'bg-amber-500/15 border-amber-500/40 shadow-[0_4px_14px_rgba(245,158,11,0.14)]'
                    : 'bg-[#161F33]/80 border-white/8'
                }`}
              >
                {isChampion && (
                  <span className="absolute top-2.5 right-2.5 px-1.5 py-0.5 rounded-md bg-amber-500 text-slate-950 text-[9px] font-black uppercase tracking-wider leading-none">
                    Pico
                  </span>
                )}

                <div>
                  <span className="text-sm leading-none block mb-1">{shift.icon}</span>
                  <p className="text-xs font-black text-white leading-tight whitespace-nowrap">
                    {shift.label}
                  </p>
                  <p className="text-[10px] font-semibold text-slate-400 mt-0.5 whitespace-nowrap">
                    {shift.range}
                  </p>
                </div>

                <div className="mt-3">
                  <div className="flex items-baseline justify-between gap-1">
                    <span className={`text-sm font-black whitespace-nowrap ${isChampion ? 'text-amber-400' : 'text-white'}`}>
                      {shift.count} <span className="text-[10px] font-bold text-slate-300">atend.</span>
                    </span>
                    <span className={`text-[11px] font-extrabold whitespace-nowrap ${isChampion ? 'text-amber-300' : 'text-slate-400'}`}>
                      {shift.pct}%
                    </span>
                  </div>
                  <div className="w-full bg-primary/50 rounded-full h-1.5 mt-1.5 overflow-hidden">
                    <div
                      className={`h-1.5 rounded-full transition-all ${isChampion ? 'bg-amber-400' : 'bg-[#8B7CFF]'}`}
                      style={{ width: `${shift.count > 0 ? Math.max(shift.pct, 8) : 0}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );

    return (
      <div className="space-y-4 pb-6">
        {/* Card Taxa de Ocupação Corrigido */}
        <div className="bg-surface rounded-2xl p-4 border border-white/8 shadow-[0_4px_16px_rgba(0,0,0,0.3)]">
          <div className="flex justify-between items-baseline mb-2">
            <div>
              <p className="text-[10px] font-bold uppercase text-title tracking-wider">Taxa de Ocupação</p>
              <p className="text-[11px] text-slate-300 font-semibold mt-0.5">
                <strong className="text-white">{usedSlots}</strong> de <strong className="text-white">{totalSlots}</strong> slots utilizados no período
              </p>
            </div>
            <span className="text-2xl font-black" style={{ color: ocupacaoColor }}>{ocupacaoDisplay}%</span>
          </div>
          <div className="w-full bg-primary/40 rounded-full h-3 overflow-hidden">
            <div
              className="h-3 rounded-full transition-all"
              style={{
                width: `${usedSlots > 0 ? Math.max(Math.min(rawOcupacao, 100), 3) : 0}%`,
                backgroundColor: ocupacaoColor
              }}
            />
          </div>
        </div>

        {/* Impacto faltas */}
        {faltas > 0 && (
          <div className="bg-red-500/10 border border-red-500/20 rounded-2xl p-4">
            <p className="text-[10px] font-bold uppercase text-[#F87171] mb-1">Impacto das Faltas</p>
            <p className="text-sm text-[#F87171] font-bold">
              {faltas} falta{faltas > 1 ? 's' : ''} × {formatCurrency(ticketMedio)} = <span className="text-lg font-black">{formatCurrency(faltas * ticketMedio)}</span> perdidos
            </p>
          </div>
        )}

        {(periodo === 'mes' || periodo === 'ano') && (
          <>
            {/* Dias movimentados */}
            <div className="bg-surface rounded-2xl p-4 border border-white/8 shadow-[0_4px_16px_rgba(0,0,0,0.3)]">
              <p className="text-[10px] font-bold uppercase text-title mb-3 tracking-wider">Dias Mais Movimentados</p>
              <div className="space-y-2">
                {diasSemana.map((d, i) => (
                  <div key={d} className="flex items-center gap-2">
                    <span className="text-xs text-title w-8 font-semibold">{d}</span>
                    <div className="flex-1 bg-primary/40 rounded-full h-2 overflow-hidden">
                      <div
                        className="bg-secondary h-2 rounded-full transition-all"
                        style={{ width: `${porDia[i] > 0 ? Math.max((porDia[i] / maxDia) * 100, 6) : 0}%` }}
                      />
                    </div>
                    <span className="text-xs font-bold text-white w-6 text-right">{porDia[i]}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Horários de pico por Turno */}
            {renderShiftSummaryCards('Horários de Pico por Turno', 'Concentração de atendimentos por faixa de horário')}
          </>
        )}

        {periodo === 'semana' && (
          <>
            {/* Movimento da Semana */}
            <div className="bg-surface rounded-2xl p-4 border border-white/8 shadow-[0_4px_16px_rgba(0,0,0,0.3)]">
              <p className="text-[10px] font-bold uppercase text-title mb-3 tracking-wider">
                Movimento da Semana
              </p>
              <div className="space-y-2">
                {porDiaSemana.map(({ label, count, dentroDoRange }) => (
                  <div key={label} className={`flex items-center gap-2 ${!dentroDoRange ? 'opacity-30' : ''}`}>
                    <span className="text-xs text-title w-8 font-semibold">{label}</span>
                    <div className="flex-1 bg-primary/40 rounded-full h-2 overflow-hidden">
                      <div
                        className="bg-secondary h-2 rounded-full transition-all"
                        style={{ width: `${count > 0 ? Math.max((count / maxDiaSemana) * 100, 6) : 0}%` }}
                      />
                    </div>
                    <span className="text-xs font-bold text-white w-6 text-right">{count}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Turnos da Semana */}
            {renderShiftSummaryCards('Turnos da Semana', 'Concentração de atendimentos por turno')}
          </>
        )}

        {periodo === 'dia' && (
          <>
            {renderShiftSummaryCards('Turnos do Dia', 'Distribuição dos atendimentos de hoje')}
            <div className="bg-surface rounded-2xl p-4 border border-white/8 shadow-[0_4px_16px_rgba(0,0,0,0.3)]">
              <div className="flex justify-between items-baseline mb-3">
                <p className="text-[10px] font-bold uppercase text-title tracking-wider">Linha do Dia</p>
                {horaPico && horaPico.count > 0 && (
                  <span className="text-[10px] font-bold text-secondary">
                    Pico: {horaPico.label} ({horaPico.count} atend.)
                  </span>
                )}
              </div>

              {baseApts.length === 0 ? (
                <p className="text-[11px] text-title text-center py-4">
                  Nenhum atendimento neste dia
                </p>
              ) : (
                <div className="space-y-1.5">
                  {porHora.map(({ label, count }) => (
                    <div key={label} className="flex items-center gap-2">
                      <span className="text-[10px] text-title w-7">{label}</span>
                      <div className="flex-1 bg-primary/40 rounded-full h-2 overflow-hidden">
                        <div
                          className="bg-secondary h-2 rounded-full transition-all"
                          style={{ width: `${count > 0 ? Math.max((count / maxHora) * 100, 6) : 0}%` }}
                        />
                      </div>
                      <span className="text-[10px] font-bold text-white w-4 text-right">
                        {count > 0 ? count : ''}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    );
  };

  const renderComissoes = () => {
    // Filtramos os profissionais ativos do tenant (respeitando escopo)
    const activeStaff = financeScope === 'staff' && selectedStaff
      ? [selectedStaff]
      : staff.filter(s => s.status === 'active');

    // Calcula comissões, já pago e pendente de cada staff no período selecionado
    const staffCommissions = activeStaff.map(s => {
      const sApts = completedApts
        .filter(a => a.staffId === s.id || (s.userId && a.staffId === s.userId) || (s.id && a.barberId === s.id))
        .sort((a, b) => b.date.localeCompare(a.date) || (b.time || '').localeCompare(a.time || ''));

      const sNoShows = periodAppointments.filter(
        a => (a.staffId === s.id || (s.userId && a.staffId === s.userId) || (s.id && a.barberId === s.id)) && a.status === 'no-show'
      );

      const gross = sApts.reduce((sum, a) => sum + (a.price || 0), 0);
      const commissionAmount = sApts.reduce((sum, a) => sum + ((a.price || 0) * ((s.commissionRate || 0) / 100)), 0);

      // Comissões já pagas neste período registradas em transactions
      const txPaidAmount = allTxNoPeriodo
        .filter(t => {
          if (t.type !== 'expense') return false;
          const isComm =
            t.category === ('commission' as any) ||
            t.description?.toLowerCase().includes('comissão') ||
            t.description?.toLowerCase().includes('comissao');
          if (!isComm) return false;
          if (t.staffId && (t.staffId === s.id || (s.userId && t.staffId === s.userId))) return true;
          if (s.name && t.description?.toLowerCase().includes(s.name.toLowerCase())) return true;
          return false;
        })
        .reduce((sum, t) => sum + (t.amount || 0), 0);

      const periodStaffKey = `${s.id}_${dateRange.start}_${dateRange.end}`;
      const paidAmount = Math.max(txPaidAmount, localPaidCommissions[periodStaffKey] || 0);
      const pendingAmount = Math.max(0, Number((commissionAmount - paidAmount).toFixed(2)));
      const net = gross - commissionAmount;
      const totalServices = sApts.length;
      const ticket = totalServices > 0 ? gross / totalServices : 0;

      return {
        staff: s,
        gross,
        commissionAmount,
        paidAmount,
        pendingAmount,
        net,
        totalServices,
        noShowCount: sNoShows.length,
        ticket,
        appointments: sApts
      };
    });

    // Totais consolidados da equipe
    const totalGross = staffCommissions.reduce((sum, item) => sum + item.gross, 0);
    const totalCommissions = staffCommissions.reduce((sum, item) => sum + item.commissionAmount, 0);
    const totalPaid = staffCommissions.reduce((sum, item) => sum + item.paidAmount, 0);
    const totalPending = staffCommissions.reduce((sum, item) => sum + item.pendingAmount, 0);
    const totalNet = staffCommissions.reduce((sum, item) => sum + item.net, 0);
    const totalServices = staffCommissions.reduce((sum, item) => sum + item.totalServices, 0);

    const handleExecutePayCommission = async (item: typeof staffCommissions[0]) => {
      const amountToPay = item.pendingAmount;
      if (amountToPay <= 0 || payingCommissionStaffId === item.staff.id) return;

      const periodStaffKey = `${item.staff.id}_${dateRange.start}_${dateRange.end}`;
      setPayingCommissionStaffId(item.staff.id);

      const todayIso = (() => {
        const now = new Date();
        return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      })();
      const txDateStr = (todayIso >= dateRange.start && todayIso <= dateRange.end)
        ? `${todayIso}T12:00:00`
        : `${dateRange.end}T12:00:00`;

      try {
        try {
          await addTransaction({
            type: 'expense',
            amount: amountToPay,
            category: 'commission' as any,
            description: `Comissão paga: ${item.staff.name} (${getPeriodLabel()})`,
            date: txDateStr,
            staffId: item.staff.id,
          });
        } catch {
          await addTransaction({
            type: 'expense',
            amount: amountToPay,
            category: 'other',
            description: `Comissão paga: ${item.staff.name} (${getPeriodLabel()})`,
            date: txDateStr,
            staffId: item.staff.id,
          });
        }

        setLocalPaidCommissions(prev => ({
          ...prev,
          [periodStaffKey]: (prev[periodStaffKey] || item.paidAmount) + amountToPay
        }));
        setConfirmingCommissionStaffId(null);
        setCommissionPaymentSuccess(`Pagamento de ${formatCurrency(amountToPay)} para ${item.staff.name} registrado com sucesso!`);
        setTimeout(() => setCommissionPaymentSuccess(null), 4000);
      } catch (err) {
        console.error("Erro ao registrar pagamento de comissão:", err);
      } finally {
        setPayingCommissionStaffId(null);
      }
    };

    if (activeStaff.length === 0) {
      return (
        <div className="flex flex-col items-center justify-center p-8 text-center min-h-[40vh] text-title">
          <Users size={48} className="text-[#A5B4FC] mb-4 opacity-40 animate-pulse" />
          <h3 className="text-lg font-bold text-white mb-2">Nenhum Profissional Cadastrado</h3>
          <p className="text-sm max-w-xs mb-4 text-title/70">
            Cadastre membros da equipe no painel administrativo ("Gerenciar Equipe") para monitorar faturamentos e comissões.
          </p>
        </div>
      );
    }

    // ── SUB-TELA: DETALHAMENTO DO PROFISSIONAL ──
    if (selectedStaffForCommission) {
      const details = staffCommissions.find(sc => sc.staff.id === selectedStaffForCommission.id);
      if (!details) {
        setSelectedStaffForCommission(null);
        return null;
      }

      const ocupacaoRate = details.totalServices + details.noShowCount > 0
        ? Math.round((details.totalServices / (details.totalServices + details.noShowCount)) * 100)
        : 100;
      const isConfirmingDetail = confirmingCommissionStaffId === details.staff.id;
      const isPayingDetail = payingCommissionStaffId === details.staff.id;

      return (
        <div className="flex flex-col gap-3.5 pb-6">
          {/* Toast de Sucesso */}
          {commissionPaymentSuccess && (
            <div className="bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 px-3.5 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 shadow-md">
              <Check size={15} className="text-emerald-400 shrink-0" />
              <span className="flex-1">{commissionPaymentSuccess}</span>
            </div>
          )}

          {/* 1. Card de Resumo de Repasse no TOPO (Acima da Dobra) */}
          <div className="bg-[#161F33] rounded-2xl p-3.5 border border-[#8B7CFF]/30 shadow-lg flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                <CircleDollarSign size={13} className="text-[#A599FF]" />
                Resumo de Repasse ({getPeriodLabel()})
              </span>
              <span className="text-[10px] font-bold text-slate-400">
                {details.totalServices} {details.totalServices === 1 ? 'atendimento' : 'atendimentos'}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 bg-[#0F172A]/60 p-2.5 rounded-xl border border-white/5 text-center">
              <div className="flex flex-col">
                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-tight">Comissão Total</span>
                <span className="text-sm font-black text-[#A599FF] mt-0.5">{formatCurrency(details.commissionAmount)}</span>
              </div>
              <div className="flex flex-col border-x border-white/5 px-1">
                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-tight">Já Pago</span>
                <span className="text-sm font-black text-emerald-400 mt-0.5">{formatCurrency(details.paidAmount)}</span>
              </div>
              <div className="flex flex-col">
                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-tight">Pendente a Pagar</span>
                <span className={`text-sm font-black mt-0.5 ${details.pendingAmount > 0 ? 'text-amber-400' : 'text-emerald-400'}`}>
                  {formatCurrency(details.pendingAmount)}
                </span>
              </div>
            </div>

            {/* Ação de Pagamento ou Status Pago no Topo */}
            {details.pendingAmount > 0 ? (
              isConfirmingDetail ? (
                <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-3 flex flex-col gap-2.5">
                  <p className="text-xs font-bold text-amber-200 text-center">
                    Confirmar pagamento de <span className="text-white font-black">{formatCurrency(details.pendingAmount)}</span> para <span className="text-white font-black">{details.staff.name}</span>?
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={isPayingDetail}
                      onClick={() => handleExecutePayCommission(details)}
                      className="flex-1 py-2 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer border-none"
                    >
                      <Check size={14} strokeWidth={3} />
                      <span>{isPayingDetail ? 'Registrando...' : 'Confirmar'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={isPayingDetail}
                      onClick={() => setConfirmingCommissionStaffId(null)}
                      className="py-2 px-3 rounded-lg bg-white/10 hover:bg-white/15 text-slate-200 font-bold text-xs transition-colors cursor-pointer border-none"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmingCommissionStaffId(details.staff.id)}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-white font-black rounded-xl transition-all shadow-md shadow-amber-500/20 text-xs cursor-pointer border-none"
                >
                  <CircleDollarSign size={16} />
                  <span>Registrar Pagamento de Comissão ({formatCurrency(details.pendingAmount)})</span>
                </button>
              )
            ) : (
              <div className="w-full py-2 px-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-xs font-extrabold flex items-center justify-center gap-1.5">
                <Check size={14} strokeWidth={3} />
                <span>✓ Todas as comissões deste período foram pagas</span>
              </div>
            )}
          </div>

          {/* 2. Cards Compactos de Métricas (p-3) */}
          <div className="grid grid-cols-3 gap-2">
            <div className="bg-surface rounded-2xl p-3 border border-white/5 flex flex-col justify-between">
              <span className="text-[9px] font-bold text-title uppercase tracking-wider truncate">Fat. Bruto</span>
              <p className="text-sm font-black text-white mt-1 truncate">{formatCurrency(details.gross)}</p>
            </div>

            <div className="bg-surface rounded-2xl p-3 border border-white/5 flex flex-col justify-between">
              <span className="text-[9px] font-bold text-title uppercase tracking-wider truncate">Líquido Salão</span>
              <p className="text-sm font-black text-[#34D399] mt-1 truncate">{formatCurrency(details.net)}</p>
            </div>

            <div className="bg-surface rounded-2xl p-3 border border-white/5 flex flex-col justify-between">
              <span className="text-[9px] font-bold text-title uppercase tracking-wider truncate">Ticket Médio</span>
              <p className="text-sm font-black text-amber-400 mt-1 truncate">{formatCurrency(details.ticket)}</p>
            </div>

            <div className="bg-surface rounded-2xl p-3 border border-white/5 flex flex-col justify-between">
              <span className="text-[9px] font-bold text-title uppercase tracking-wider truncate">Atendimentos</span>
              <p className="text-sm font-black text-[#818CF8] mt-1">{details.totalServices}</p>
            </div>

            <div className="bg-surface rounded-2xl p-3 border border-white/5 flex flex-col justify-between">
              <span className="text-[9px] font-bold text-title uppercase tracking-wider truncate">Faltas</span>
              <p className="text-sm font-black text-rose-400 mt-1">{details.noShowCount}</p>
            </div>

            <div className="bg-surface rounded-2xl p-3 border border-white/5 flex flex-col justify-between">
              <span className="text-[9px] font-bold text-title uppercase tracking-wider truncate">Ocupação</span>
              <p className="text-sm font-black text-white mt-1">{ocupacaoRate}%</p>
            </div>
          </div>

          {/* 3. Lista "Serviços Realizados no Período" no Padrão Compacto */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between px-1">
              <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                Serviços Realizados no Período
              </h4>
              <span className="text-[10px] font-semibold text-slate-500">
                {details.appointments.length} {details.appointments.length === 1 ? 'item' : 'itens'}
              </span>
            </div>

            {details.appointments.length === 0 ? (
              <div className="bg-[#161F33]/90 border border-white/10 rounded-2xl p-6 text-center">
                <p className="text-xs text-title">Nenhum atendimento concluído neste período.</p>
              </div>
            ) : (
              <div className="bg-[#161F33]/90 border border-white/10 rounded-2xl divide-y divide-white/5 overflow-hidden shadow-sm">
                {details.appointments.map(a => {
                  const itemCommission = (a.price || 0) * ((details.staff.commissionRate || 0) / 100);
                  const dateShort = a.date ? a.date.split('-').reverse().slice(0, 2).join('/') : '';
                  return (
                    <div key={a.id} className="px-3.5 py-2.5 flex items-center justify-between gap-3 hover:bg-white/[0.02] transition-colors">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-white truncate leading-snug">
                          {a.service || 'Atendimento'}
                        </p>
                        <p className="text-[11px] text-slate-400 truncate leading-tight mt-0.5">
                          {dateShort}{a.time ? ` às ${a.time}` : ''} • Cliente: <span className="text-slate-300 font-medium">{a.clientName || 'Cliente'}</span>
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-xs font-extrabold text-emerald-400 whitespace-nowrap">
                          {formatCurrency(a.price || 0)}
                        </p>
                        <p className="text-[10px] text-slate-400 mt-0.5 whitespace-nowrap">
                          Comissão: <span className="font-bold text-[#A599FF]">{formatCurrency(itemCommission)}</span>
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      );
    }

    // ── TELA PRINCIPAL: CONSOLIDAÇÃO + LISTA DE PROFISSIONAIS ──
    return (
      <div className="flex flex-col gap-3.5 pb-6">
        {/* Toast de Sucesso */}
        {commissionPaymentSuccess && (
          <div className="bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 px-3.5 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 shadow-md">
            <Check size={15} className="text-emerald-400 shrink-0" />
            <span className="flex-1">{commissionPaymentSuccess}</span>
          </div>
        )}

        {/* 1. Card de "Consolidação da Equipe" Compacto (Grid 2x2 enxuto) */}
        <div className="bg-[#161F33] p-3.5 rounded-2xl border border-white/10 shadow-md">
          <div className="flex items-center justify-between mb-2.5">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
              Consolidação da Equipe
            </p>
            <span className="text-[10px] font-bold text-slate-400">
              <strong className="text-[#818CF8]">{totalServices}</strong> atend. • Pago: <strong className="text-emerald-400">{formatCurrency(totalPaid)}</strong>
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="bg-[#0F172A]/50 rounded-xl px-3 py-2 border border-white/5">
              <span className="text-[9px] text-slate-400 uppercase font-bold tracking-wider block truncate">Faturamento Bruto</span>
              <p className="text-base font-black text-white mt-0.5 leading-tight">{formatCurrency(totalGross)}</p>
            </div>

            <div className="bg-[#0F172A]/50 rounded-xl px-3 py-2 border border-white/5">
              <span className="text-[9px] text-slate-400 uppercase font-bold tracking-wider block truncate">Total Comissões (Geradas)</span>
              <p className="text-base font-black text-[#A599FF] mt-0.5 leading-tight">{formatCurrency(totalCommissions)}</p>
            </div>

            <div className="bg-[#0F172A]/50 rounded-xl px-3 py-2 border border-white/5">
              <span className="text-[9px] text-slate-400 uppercase font-bold tracking-wider block truncate">Líquido Salão</span>
              <p className="text-base font-black text-[#34D399] mt-0.5 leading-tight">{formatCurrency(totalNet)}</p>
            </div>

            <div className={`rounded-xl px-3 py-2 border ${
              totalPending > 0
                ? 'bg-amber-500/10 border-amber-500/30'
                : 'bg-emerald-500/10 border-emerald-500/25'
            }`}>
              <span className={`text-[9px] uppercase font-bold tracking-wider block truncate ${
                totalPending > 0 ? 'text-amber-300' : 'text-emerald-300'
              }`}>
                Pendente a Pagar
              </span>
              <p className={`text-base font-black mt-0.5 leading-tight ${
                totalPending > 0 ? 'text-amber-400' : 'text-emerald-400'
              }`}>
                {formatCurrency(totalPending)}
              </p>
            </div>
          </div>
        </div>

        {/* 2. Lista de Profissionais com Pagamento Rápido Inline */}
        <div className="flex flex-col gap-2.5">
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-1">
            Faturamento e Comissão por Profissional
          </p>

          {staffCommissions.map(item => {
            const isConfirming = confirmingCommissionStaffId === item.staff.id;
            const isPaying = payingCommissionStaffId === item.staff.id;

            return (
              <div
                key={item.staff.id}
                onClick={() => {
                  resetFinanceScroll('instant');
                  setSelectedStaffForCommission(item.staff);
                  setConfirmingCommissionStaffId(null);
                }}
                className="bg-[#161F33]/95 hover:bg-[#1B263E] transition-colors rounded-2xl p-3.5 border border-white/10 shadow-sm cursor-pointer flex flex-col gap-2.5"
              >
                {/* Linha Superior: Avatar, Nome, Badge % Comissão, Atendimentos e A Pagar */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-10 h-10 rounded-full bg-background overflow-hidden flex items-center justify-center text-secondary border border-secondary/70 shrink-0">
                      {item.staff.photo ? (
                        <img referrerPolicy="no-referrer" src={item.staff.photo} alt={item.staff.name} className="w-full h-full object-cover" />
                      ) : (
                        <span className="text-xs font-black uppercase">{getInitials(item.staff.name)}</span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="text-sm font-black text-white truncate">{item.staff.name}</p>
                        <span className="px-1.5 py-0.5 rounded-md bg-[#8B7CFF]/15 border border-[#8B7CFF]/30 text-[#C4BCFF] text-[9px] font-extrabold shrink-0">
                          {item.staff.commissionRate || 0}%
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 font-semibold mt-0.5 truncate">
                        <span className="text-[#818CF8] font-bold">{item.totalServices}</span> {item.totalServices === 1 ? 'atendimento' : 'atendimentos'} • Bruto: <span className="text-slate-200 font-bold">{formatCurrency(item.gross)}</span>
                      </p>
                    </div>
                  </div>

                  {/* Destaque A Pagar + Já Pago */}
                  <div className="text-right shrink-0 pl-1">
                    <p className="text-[10px] uppercase tracking-wider font-bold text-slate-400">
                      A pagar
                    </p>
                    <p className={`text-sm font-black leading-tight mt-0.5 ${
                      item.pendingAmount > 0 ? 'text-amber-400' : 'text-emerald-400'
                    }`}>
                      {formatCurrency(item.pendingAmount)}
                    </p>
                    <span className="text-[10px] text-emerald-400/90 font-semibold block mt-0.5">
                      Já pago: {formatCurrency(item.paidAmount)}
                    </span>
                  </div>
                </div>

                {/* Linha Inferior: Ações Rápidas ou Confirmação Inline */}
                <div
                  className="pt-2.5 border-t border-white/8"
                  onClick={(e) => e.stopPropagation()}
                >
                  {isConfirming && item.pendingAmount > 0 ? (
                    <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-2.5 flex flex-col gap-2">
                      <p className="text-[11px] font-bold text-amber-200 text-center">
                        Confirmar pagamento de <span className="text-white font-black">{formatCurrency(item.pendingAmount)}</span> para <span className="text-white font-black">{formatShortName(item.staff.name)}</span>?
                      </p>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={isPaying}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleExecutePayCommission(item);
                          }}
                          className="flex-1 py-1.5 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-black text-xs flex items-center justify-center gap-1 transition-colors cursor-pointer border-none"
                        >
                          <Check size={13} strokeWidth={3} />
                          <span>{isPaying ? 'Salvando...' : 'Confirmar'}</span>
                        </button>
                        <button
                          type="button"
                          disabled={isPaying}
                          onClick={(e) => {
                            e.stopPropagation();
                            setConfirmingCommissionStaffId(null);
                          }}
                          className="py-1.5 px-3 rounded-lg bg-white/10 hover:bg-white/15 text-slate-200 font-bold text-xs transition-colors cursor-pointer border-none"
                        >
                          Cancelar
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          resetFinanceScroll('instant');
                          setSelectedStaffForCommission(item.staff);
                          setConfirmingCommissionStaffId(null);
                        }}
                        className="py-1.5 px-2.5 rounded-xl bg-white/[0.04] hover:bg-white/10 border border-white/10 text-[11px] font-bold text-slate-300 hover:text-white flex items-center gap-1 transition-colors cursor-pointer"
                      >
                        <span>Ver extrato / Detalhes</span>
                        <ChevronRight size={13} className="text-slate-400" />
                      </button>

                      {item.pendingAmount > 0 ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setConfirmingCommissionStaffId(item.staff.id);
                          }}
                          className="py-1.5 px-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-white font-black text-xs shadow-md shadow-amber-500/20 flex items-center gap-1 transition-all active:scale-[0.98] cursor-pointer border-none"
                        >
                          <span>$ Pagar {formatCurrency(item.pendingAmount)}</span>
                        </button>
                      ) : (
                        <span className="py-1 px-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[11px] font-extrabold flex items-center gap-1">
                          <Check size={12} strokeWidth={3} />
                          <span>{item.paidAmount > 0 ? 'Em dia (Pago)' : 'Comissão em dia'}</span>
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const renderDiagnosticoRelatorios = () => {
    const activeStaff = financeScope === 'staff' && selectedStaff
      ? [selectedStaff]
      : staff.filter(s => s.status === 'active');
    
    // Agendamentos por status no período
    const totalAptsCount = periodAppointments.length;
    const completedAptsCount = completedApts.length;
    const noShowAptsCount = noShowApts.length;
    const pendingAptsCount = periodAppointments.filter(a => a.status === 'pending').length;
    
    // Métricas por profissional
    const staffMetrics = activeStaff.map(s => {
      const matchesStaff = (a: any) =>
        a.staffId === s.id || (s.userId && a.staffId === s.userId) || (s.id && a.barberId === s.id);

      const sCompleted = completedApts.filter(matchesStaff);
      const sNoShows = noShowApts.filter(matchesStaff);
      const sPending = periodAppointments.filter(a => matchesStaff(a) && a.status === 'pending');
      const sTotal = sCompleted.length + sNoShows.length + sPending.length;
      
      const grossRevenue = sCompleted.reduce((sum, a) => sum + (a.price || 0), 0);
      const commissionEarned = sCompleted.reduce((sum, a) => sum + ((a.price || 0) * ((s.commissionRate || 0) / 100)), 0);
      const netSalon = grossRevenue - commissionEarned;
      const avgTicket = sCompleted.length > 0 ? grossRevenue / sCompleted.length : 0;
      const utilizationRate = sTotal > 0 ? (sCompleted.length / (sCompleted.length + sNoShows.length || 1)) * 100 : 100;

      return {
        staff: s,
        completed: sCompleted.length,
        noShows: sNoShows.length,
        pending: sPending.length,
        total: sTotal,
        gross: grossRevenue,
        commission: commissionEarned,
        net: netSalon,
        avgTicket,
        utilizationRate
      };
    });

    // Totais consolidados
    const totalGrossRevenue = staffMetrics.reduce((sum, item) => sum + item.gross, 0);
    const totalCommissionsEarned = staffMetrics.reduce((sum, item) => sum + item.commission, 0);
    const totalNetSalon = staffMetrics.reduce((sum, item) => sum + item.net, 0);
    const overallAvgTicket = completedAptsCount > 0 ? totalGrossRevenue / completedAptsCount : 0;

    // --- CÁLCULO DE ALERTAS OPERACIONAIS EM TEMPO REAL ---
    const alerts: Array<{
      id: string;
      type: 'critical' | 'warning' | 'info' | 'success';
      title: string;
      description: string;
      recommendation: string;
    }> = [];

    // 1. Alerta: Aumento anormal de no-shows (Faltas)
    const overallNoShowRate = (completedAptsCount + noShowAptsCount) > 0 
      ? (noShowAptsCount / (completedAptsCount + noShowAptsCount)) * 100 
      : 0;

    if (overallNoShowRate > 15 && noShowAptsCount >= 2) {
      alerts.push({
        id: 'high-noshow-rate',
        type: 'critical',
        title: 'Alto Índice de Faltas (No-shows)',
        description: `As faltas representam ${Math.round(overallNoShowRate)}% dos agendamentos finalizados no período (${noShowAptsCount} ausências).`,
        recommendation: 'Recomenda-se ativar lembretes de confirmação automáticos via WhatsApp e estabelecer políticas de depósito prévio para clientes recorrentes que faltam.'
      });
    }

    // 2. Alerta: Queda de aproveitamento por profissional específico
    staffMetrics.forEach(m => {
      if (m.total >= 3 && m.utilizationRate < 75) {
        alerts.push({
          id: `low-utilization-${m.staff.id}`,
          type: 'warning',
          title: `Baixa taxa de presença: ${m.staff.name}`,
          description: `O profissional registrou ${m.noShows} faltas em ${m.completed + m.noShows} agendamentos (${Math.round(m.utilizationRate)}% de presença).`,
          recommendation: `Sugira a ${m.staff.name} reconfirmar suas reservas individualmente por telefone ou mensagem um dia antes do serviço.`
        });
      }
    });

    // 3 & 6. Alertas comparativos de faturamento e produtividade contra a média
    const staffWithGross = staffMetrics.filter(m => m.completed > 0);
    const avgGross = staffWithGross.length > 0 
      ? staffWithGross.reduce((sum, m) => sum + m.gross, 0) / staffWithGross.length 
      : 0;

    if (staffMetrics.length > 1 && avgGross > 0) {
      staffMetrics.forEach(m => {
        if (m.gross < avgGross * 0.5 && m.completed > 0) {
          alerts.push({
            id: `low-revenue-${m.staff.id}`,
            type: 'info',
            title: `Baixo faturamento relativo: ${m.staff.name}`,
            description: `O faturamento bruto de ${formatCurrency(m.gross)} está abaixo de 50% da média dos profissionais ativos (${formatCurrency(avgGross)}).`,
            recommendation: `Considere criar combos promocionais para serviços executados por ${m.staff.name} ou direcionar novas reservas de balcão para ele.`
          });
        }
        
        const overallPresenca = (completedAptsCount + noShowAptsCount) > 0 
          ? (completedAptsCount / (completedAptsCount + noShowAptsCount)) * 100 
          : 100;
        if (m.total >= 3 && (overallPresenca - m.utilizationRate) > 15) {
          alerts.push({
            id: `low-presence-diff-${m.staff.id}`,
            type: 'warning',
            title: `Presença abaixo da média: ${m.staff.name}`,
            description: `A taxa de presença de ${m.staff.name} (${Math.round(m.utilizationRate)}%) está bem abaixo da média do estabelecimento (${Math.round(overallPresenca)}%).`,
            recommendation: `Analise se há clientes específicos agendando recorrentemente com ${m.staff.name} e gerando no-shows propositais.`
          });
        }
      });
    }

    // 4. Alerta: Concentração de Cancelamentos
    const canceledAptsCount = periodAppointments.filter(a => a.status === 'canceled').length;
    if (canceledAptsCount >= 3) {
      const canceledRate = totalAptsCount > 0 ? (canceledAptsCount / totalAptsCount) * 100 : 0;
      if (canceledRate > 15) {
        alerts.push({
          id: 'high-cancellations',
          type: 'warning',
          title: 'Alta Taxa de Cancelamentos',
          description: `Foram registrados ${canceledAptsCount} cancelamentos no período, correspondendo a ${Math.round(canceledRate)}% das solicitações de agenda.`,
          recommendation: 'Verifique se há gargalos no agendamento online ou se os clientes estão cancelando por incompatibilidade de horários.'
        });
      }
    }

    // 5. Alerta: Horários com baixa ocupação (Ocupação de Vale)
    if (completedAptsCount >= 5) {
      const hourCounts: Record<number, number> = {};
      completedApts.forEach(a => {
        const h = parseInt(a.time.split(':')[0]);
        if (!isNaN(h)) {
          hourCounts[h] = (hourCounts[h] || 0) + 1;
        }
      });

      const businessHours = [9, 10, 11, 13, 14, 15, 16, 17];
      const lowTrafficHours = businessHours.filter(h => (hourCounts[h] || 0) <= (completedAptsCount * 0.05));
      
      if (lowTrafficHours.length > 0) {
        const formattedHours = lowTrafficHours.map(h => `${h}h`).join(', ');
        alerts.push({
          id: 'low-occupancy-hours',
          type: 'info',
          title: 'Gargalos de Ocupação de Agenda',
          description: `Identificamos baixo tráfego de clientes nas faixas horárias de ${formattedHours} neste período.`,
          recommendation: 'Aproveite esses horários de vale para lançar campanhas de "Desconto de Ocupação Rápida" ou agendar manutenções do salão.'
        });
      }
    }

    // 7. Alerta Comercial: Agendamentos pendentes de baixa no período
    if (completedAptsCount === 0 && totalAptsCount > 0) {
      alerts.push({
        id: 'no-completed-apts',
        type: 'warning',
        title: 'Nenhum Agendamento Concluído no Período',
        description: `Existem ${totalAptsCount} agendamentos no período selecionado, mas nenhum foi marcado como concluído até o momento.`,
        recommendation: 'Certifique-se de finalizar os agendamentos realizados no painel da Agenda para atualizar o caixa e os relatórios financeiros do salão.'
      });
    }

    // Rankings de Destaque
    const topFaturamento = staffMetrics.length > 0 ? [...staffMetrics].sort((a, b) => b.gross - a.gross)[0] : null;
    const topProdutividade = staffMetrics.length > 0 ? [...staffMetrics].filter(m => m.total > 0).sort((a, b) => b.utilizationRate - a.utilizationRate)[0] : null;
    const topTicket = staffMetrics.length > 0 ? [...staffMetrics].filter(m => m.completed > 0).sort((a, b) => b.avgTicket - a.avgTicket)[0] : null;

    const maxStaffGross = Math.max(...staffMetrics.map(m => Math.max(m.gross, m.commission)), 1);

    // --- GERAÇÃO DE RECOMENDAÇÕES OPERACIONAIS ACIONÁVEIS ---
    const recsList: Array<{
      id: string;
      title: string;
      description: string;
      priority: 'high' | 'medium' | 'low';
      category: string;
      actionLabel: string;
      actionType: 'config_whatsapp' | 'setup_deposit' | 'adjust_schedule' | 'create_coupon' | 'contact_staff' | 'review_rules' | 'close_register';
      staffId?: string;
      meta?: any;
    }> = [];

    if (overallNoShowRate > 15 && noShowAptsCount >= 2) {
      recsList.push({
        id: 'rec-preventive-confirmation',
        title: 'Ativar Confirmação Preventiva de Agendamentos',
        description: `Com uma taxa de no-show de ${Math.round(overallNoShowRate)}% neste período, sugerimos enviar mensagens de confirmação obrigatórias 24h antes do horário para mitigar as faltas (${noShowAptsCount} ausências).`,
        priority: 'high',
        category: 'No-show / Faltas',
        actionLabel: 'Ativar Mensagens de Confirmação',
        actionType: 'config_whatsapp'
      });
    }

    const hasHighValueServicesNoShow = periodAppointments.some(a => a.status === 'no-show' && a.price >= 80);
    if (overallNoShowRate > 10 || hasHighValueServicesNoShow) {
      recsList.push({
        id: 'rec-charge-signal',
        title: 'Sugerir Cobrança de Sinal (Depósito Prévio)',
        description: 'Para reduzir o impacto de ausências em serviços de maior valor ou horários concorridos, ative a cobrança de um sinal Pix de 30% no agendamento online.',
        priority: 'high',
        category: 'Financeiro',
        actionLabel: 'Configurar Sinal Pix',
        actionType: 'setup_deposit'
      });
    }

    if (isAdmin) {
      staffMetrics.forEach(m => {
        if (m.total >= 3 && m.utilizationRate < 75) {
          recsList.push({
            id: `rec-scale-review-${m.staff.id}`,
            title: `Revisar Escala de Trabalho: ${m.staff.name}`,
            description: `${m.staff.name} está com apenas ${Math.round(m.utilizationRate)}% de presença. Sugerimos readequar seus horários ou dias de escala para reduzir janelas vazias na agenda.`,
            priority: 'medium',
            category: 'Gestão de Equipe',
            actionLabel: 'Ajustar Escala',
            actionType: 'adjust_schedule',
            staffId: m.staff.id
          });
        }
      });
    }

    if (completedAptsCount >= 5) {
      const hourCounts: Record<number, number> = {};
      completedApts.forEach(a => {
        const h = parseInt(a.time.split(':')[0]);
        if (!isNaN(h)) {
          hourCounts[h] = (hourCounts[h] || 0) + 1;
        }
      });
      const businessHours = [9, 10, 11, 13, 14, 15, 16, 17];
      const lowTrafficHours = businessHours.filter(h => (hourCounts[h] || 0) <= (completedAptsCount * 0.05));
      if (lowTrafficHours.length > 0) {
        const formattedHours = lowTrafficHours.map(h => `${h}h`).join(', ');
        recsList.push({
          id: 'rec-low-occupancy-promo',
          title: 'Criar Campanha Promocional para Horários Ociosos',
          description: `Identificamos baixíssima ocupação nas faixas de ${formattedHours}. Recomendamos criar uma promoção relâmpago de 15% de desconto para esses horários de vale.`,
          priority: 'medium',
          category: 'Marketing',
          actionLabel: 'Criar Cupom de Desconto',
          actionType: 'create_coupon',
          meta: { hours: formattedHours }
        });
      }
    }

    if (isAdmin && staffMetrics.length > 1 && avgGross > 0) {
      staffMetrics.forEach(m => {
        if (m.gross < avgGross * 0.5 && m.completed > 0) {
          recsList.push({
            id: `rec-below-average-${m.staff.id}`,
            title: `Atenção Especial: Desempenho de ${m.staff.name}`,
            description: `O faturamento bruto de ${formatCurrency(m.gross)} está abaixo de 50% da média do salão (${formatCurrency(avgGross)}). Sugere-se uma conversa de alinhamento técnico ou melhor distribuição de novos clientes.`,
            priority: 'low',
            category: 'Gestão de Equipe',
            actionLabel: 'Falar com Profissional',
            actionType: 'contact_staff',
            staffId: m.staff.id
          });
        }
      });
    }

    if (periodAppointments.length >= 5) {
      const dayStats: Record<number, { completed: number; noShow: number; total: number }> = {};
      periodAppointments.forEach(a => {
        const dateObj = new Date(a.date + 'T12:00:00');
        const dow = dateObj.getDay();
        if (!dayStats[dow]) dayStats[dow] = { completed: 0, noShow: 0, total: 0 };
        dayStats[dow].total++;
        if (a.status === 'completed') dayStats[dow].completed++;
        else if (a.status === 'no-show') dayStats[dow].noShow++;
      });

      let worstDow = -1;
      let worstNoShowRate = 0;
      Object.entries(dayStats).forEach(([dowStr, stats]) => {
        const dow = parseInt(dowStr);
        if (stats.total >= 3) {
          const nsRate = (stats.noShow / stats.total) * 100;
          if (nsRate > worstNoShowRate && nsRate > 15) {
            worstNoShowRate = nsRate;
            worstDow = dow;
          }
        }
      });

      if (worstDow !== -1) {
        const dayNames = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];
        recsList.push({
          id: `rec-operational-day-review-${worstDow}`,
          title: `Revisão Operacional de Dia de Pico: ${dayNames[worstDow]}s`,
          description: `Identificamos que as ${dayNames[worstDow]}s apresentam um índice crítico de no-shows de ${Math.round(worstNoShowRate)}%. Recomenda-se endurecer as políticas de cancelamento para este dia específico.`,
          priority: 'high',
          category: 'Revisão Operacional',
          actionLabel: 'Revisar Regras de Agendamento',
          actionType: 'review_rules',
          meta: { dow: worstDow }
        });
      }
    }

    if (pendingAptsCount > 0) {
      recsList.push({
        id: 'rec-close-register-pending',
        title: 'Fechamento de Agenda Pendente',
        description: `Há ${pendingAptsCount} agendamento(s) com status "Pendente" no período. Conclua ou registre no-shows para que o cálculo de faturamento e comissões fique correto.`,
        priority: 'high',
        category: 'Fechamento Operacional',
        actionLabel: 'Ver Agendamentos Pendentes',
        actionType: 'close_register',
        meta: { count: pendingAptsCount }
      });
    }

    // Filtragem de permissões
    const filteredRecommendations = recsList.filter(rec => {
      if (userRole === 'admin_owner') {
        return true;
      } else if (userRole === 'staff') {
        const loggedInStaff = staff.find(s => s.userId === session?.user?.id);
        if (!loggedInStaff) return false;
        return rec.staffId === loggedInStaff.id;
      }
      return false;
    });

    if (!isSoloMode && activeStaff.length === 0) {
      return (
        <div className="flex flex-col items-center justify-center p-8 text-center min-h-[40vh] text-title">
          <Users size={48} className="text-[#A5B4FC] mb-4 opacity-40 animate-pulse" />
          <h3 className="text-lg font-bold text-white mb-2">Nenhum Profissional Cadastrado</h3>
          <p className="text-sm max-w-xs text-title/70">
            Cadastre profissionais no painel para gerar relatórios de faturamento, comissões e produtividade.
          </p>
        </div>
      );
    }

    // Cálculos exclusivos do Modo Autônomo (isSoloMode === true)
    const soloNetProfit = faturamento - expenseTotal;
    const soloProfitMargin = faturamento > 0 ? Math.round((soloNetProfit / faturamento) * 100) : 0;

    const WEEKDAY_NAMES_PT = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
    const bestDayHighlight = (() => {
      if (completedApts.length === 0) return null;
      const byDay: Record<number, { revenue: number; count: number }> = {};
      completedApts.forEach(a => {
        const clean = (a.date || '').split('T')[0];
        const parts = clean.split('-').map(Number);
        if (parts.length !== 3) return;
        const dow = new Date(parts[0], parts[1] - 1, parts[2]).getDay();
        if (!byDay[dow]) byDay[dow] = { revenue: 0, count: 0 };
        byDay[dow].revenue += Number(a.price || 0);
        byDay[dow].count += 1;
      });
      const sorted = Object.entries(byDay).sort((a, b) => b[1].revenue - a[1].revenue || b[1].count - a[1].count);
      if (sorted.length === 0) return null;
      const [dowStr, stats] = sorted[0];
      return {
        label: WEEKDAY_NAMES_PT[Number(dowStr)] || '—',
        revenue: stats.revenue,
        count: stats.count
      };
    })();

    const topServiceHighlight = (() => {
      if (completedApts.length === 0) return null;
      const byService: Record<string, { revenue: number; count: number }> = {};
      completedApts.forEach(a => {
        const srvName = (a.service || 'Atendimento').trim();
        if (!byService[srvName]) byService[srvName] = { revenue: 0, count: 0 };
        byService[srvName].revenue += Number(a.price || 0);
        byService[srvName].count += 1;
      });
      const sorted = Object.entries(byService).sort((a, b) => b[1].revenue - a[1].revenue || b[1].count - a[1].count);
      if (sorted.length === 0) return null;
      return {
        name: sorted[0][0],
        revenue: sorted[0][1].revenue,
        count: sorted[0][1].count
      };
    })();

    const bestShiftHighlight = (() => {
      if (completedApts.length === 0) return null;
      const shifts: Record<'Manhã' | 'Tarde' | 'Noite', number> = { Manhã: 0, Tarde: 0, Noite: 0 };
      completedApts.forEach(a => {
        const hour = parseInt((a.time || '12:00').split(':')[0], 10);
        if (isNaN(hour)) return;
        if (hour < 12) shifts['Manhã'] += 1;
        else if (hour < 18) shifts['Tarde'] += 1;
        else shifts['Noite'] += 1;
      });
      const sorted = (Object.entries(shifts) as Array<['Manhã' | 'Tarde' | 'Noite', number]>).sort((a, b) => b[1] - a[1]);
      if (sorted.length === 0 || sorted[0][1] === 0) return null;
      return {
        label: sorted[0][0],
        pct: Math.round((sorted[0][1] / completedApts.length) * 100),
        count: sorted[0][1]
      };
    })();

    const EXPENSE_CATEGORY_META: Record<string, { label: string; color: string }> = {
      rent: { label: 'Aluguel', color: 'bg-rose-400' },
      supply: { label: 'Insumos', color: 'bg-amber-400' },
      equipment: { label: 'Equipamento', color: 'bg-indigo-400' },
      fee: { label: 'Taxa/Maquininha', color: 'bg-sky-400' },
      commission: { label: 'Comissão', color: 'bg-purple-400' },
      other: { label: 'Outros', color: 'bg-slate-400' }
    };

    const expensesByCategory = (() => {
      const expenseTxs = txNoPeriodo.filter(t => t.type === 'expense');
      if (expenseTxs.length === 0) return [];
      const map: Record<string, { category: string; label: string; color: string; total: number; count: number }> = {};
      expenseTxs.forEach(t => {
        const cat = t.category || 'other';
        const meta = EXPENSE_CATEGORY_META[cat] || EXPENSE_CATEGORY_META.other;
        if (!map[cat]) {
          map[cat] = { category: cat, label: meta.label, color: meta.color, total: 0, count: 0 };
        }
        map[cat].total += Number(t.amount || 0);
        map[cat].count += 1;
      });
      return Object.values(map).sort((a, b) => b.total - a.total);
    })();

    return (
      <div className="flex flex-col gap-3.5">
        {/* Bloco 1: KPIs Bento Grid Compacto */}
        <div className="grid grid-cols-2 md:grid-cols-3 gap-2.5">
          <div className="bg-surface rounded-2xl p-3 border border-white/5 flex flex-col justify-between">
            <span className="text-[10px] font-bold text-title uppercase tracking-wider whitespace-nowrap truncate">Agendamentos Totais</span>
            <div>
              <h4 className="text-xl font-black text-white mt-0.5 leading-tight">{totalAptsCount}</h4>
              <p className="text-[9px] text-title/60 mt-0.5 truncate">
                {completedAptsCount} concluídos · {noShowAptsCount} faltas
              </p>
            </div>
          </div>

          <div className="bg-surface rounded-2xl p-3 border border-white/5 flex flex-col justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider whitespace-nowrap truncate text-[#34D399]">Faturamento Bruto</span>
            <div>
              <h4 className="text-xl font-black text-[#34D399] mt-0.5 leading-tight">{formatCurrency(isSoloMode ? faturamento : totalGrossRevenue)}</h4>
              <p className="text-[9px] text-[#A7F3D0] mt-0.5 truncate">
                {isSoloMode ? (manualIncome > 0 ? 'Agendamentos + avulsos' : 'Entradas do período') : 'Apenas agendamentos'}
              </p>
            </div>
          </div>

          {isSoloMode ? (
            <>
              <div className="bg-surface rounded-2xl p-3 border border-white/5 flex flex-col justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider whitespace-nowrap truncate text-[#F43F5E]">Despesas do Período</span>
                <div>
                  <h4 className="text-xl font-black text-[#F43F5E] mt-0.5 leading-tight">{formatCurrency(expenseTotal)}</h4>
                  <p className="text-[9px] text-[#FDA4AF] mt-0.5 truncate">Saídas lançadas</p>
                </div>
              </div>

              <div className="bg-surface rounded-2xl p-3 border border-white/5 flex flex-col justify-between">
                <span className={`text-[10px] font-bold uppercase tracking-wider whitespace-nowrap truncate ${soloNetProfit >= 0 ? 'text-[#34D399]' : 'text-[#F43F5E]'}`}>
                  Lucro Líquido Real
                </span>
                <div>
                  <h4 className={`text-xl font-black mt-0.5 leading-tight ${soloNetProfit >= 0 ? 'text-[#34D399]' : 'text-[#F43F5E]'}`}>
                    {formatCurrency(soloNetProfit)}
                  </h4>
                  <p className={`text-[9px] mt-0.5 truncate ${soloNetProfit >= 0 ? 'text-[#A7F3D0]' : 'text-[#FDA4AF]'}`}>
                    {faturamento > 0 ? `${soloProfitMargin}% de margem` : 'Entradas − Saídas'}
                  </p>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="bg-surface rounded-2xl p-3 border border-white/5 flex flex-col justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider whitespace-nowrap truncate text-[#F43F5E]">Comissões Estimadas</span>
                <div>
                  <h4 className="text-xl font-black text-[#F43F5E] mt-0.5 leading-tight">{formatCurrency(totalCommissionsEarned)}</h4>
                  <p className="text-[9px] text-[#FDA4AF] mt-0.5 truncate">Devido à equipe</p>
                </div>
              </div>

              <div className="bg-surface rounded-2xl p-3 border border-white/5 flex flex-col justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider whitespace-nowrap truncate text-[#818CF8]">Líquido Salão</span>
                <div>
                  <h4 className="text-xl font-black text-[#818CF8] mt-0.5 leading-tight">{formatCurrency(totalNetSalon)}</h4>
                  <p className="text-[9px] text-[#C7D2FE] mt-0.5 truncate">Retido no estabelecimento</p>
                </div>
              </div>
            </>
          )}

          <div className="bg-surface rounded-2xl p-3 border border-white/5 flex flex-col justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider whitespace-nowrap truncate text-amber-400">Ticket Médio</span>
            <div>
              <h4 className="text-xl font-black text-amber-400 mt-0.5 leading-tight">{formatCurrency(overallAvgTicket)}</h4>
              <p className="text-[9px] text-amber-200 mt-0.5 truncate">Valor médio por corte</p>
            </div>
          </div>

          <div className="bg-surface rounded-2xl p-3 border border-white/5 flex flex-col justify-between">
            <span className="text-[10px] font-bold text-title uppercase tracking-wider whitespace-nowrap truncate">Aproveitamento</span>
            <div>
              <h4 className="text-xl font-black text-white mt-0.5 leading-tight">
                {totalAptsCount > 0 ? `${Math.round(((completedAptsCount) / (completedAptsCount + noShowAptsCount || 1)) * 100)}%` : '100%'}
              </h4>
              <p className="text-[9px] text-title/60 mt-0.5 truncate">Taxa de presença</p>
            </div>
          </div>
        </div>

        {/* Toast de Ação Executada */}
        {recSuccessToast && (
          <div className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 py-2.5 px-3.5 rounded-xl text-[11px] font-bold flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping shrink-0" />
            <span>{recSuccessToast}</span>
          </div>
        )}

        {/* Sinais, Alertas e Recomendações Compactos */}
        {alerts.length === 0 && filteredRecommendations.length === 0 ? (
          <div className="py-2.5 px-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center text-xs font-black shrink-0">
                ✓
              </span>
              <span className="text-xs font-bold text-emerald-300 whitespace-nowrap">
                Operação saudável • Sem alertas ativos
              </span>
            </div>
            <Check size={14} className="text-emerald-400 shrink-0" />
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {alerts.length > 0 && (
              <div className="bg-surface rounded-2xl p-4 border border-white/5">
                <div className="flex items-center gap-2 mb-3">
                  <Lightbulb size={16} className="text-amber-400" />
                  <h4 className="text-xs font-bold text-white uppercase tracking-wider">Sinais e Alertas Operacionais</h4>
                </div>
                <div className="flex flex-col gap-2.5">
                  {alerts.map(alert => {
                    const isCritical = alert.type === 'critical';
                    const isWarning = alert.type === 'warning';
                    const isInfo = alert.type === 'info';
                    const iconColor = isCritical ? 'text-rose-400' : isWarning ? 'text-amber-400' : 'text-indigo-400';
                    const bgColor = isCritical ? 'bg-rose-500/10 border-rose-500/15' : isWarning ? 'bg-amber-500/10 border-amber-500/15' : 'bg-indigo-500/10 border-indigo-500/15';

                    return (
                      <div key={alert.id} className={`flex flex-col gap-1.5 p-3 rounded-xl border ${bgColor}`}>
                        <div className="flex items-start gap-2.5">
                          <div className={`w-7 h-7 rounded-full ${isCritical ? 'bg-rose-500/15' : isWarning ? 'bg-amber-500/15' : 'bg-indigo-500/15'} flex items-center justify-center shrink-0 ${iconColor}`}>
                            {isCritical || isWarning ? <AlertTriangle size={14} /> : <Lightbulb size={14} />}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-black text-white flex items-center gap-1.5 flex-wrap">
                              <span>{alert.title}</span>
                              {isCritical && <span className="text-[8px] bg-rose-500 text-white font-bold px-1.5 py-0.5 rounded uppercase tracking-widest">Crítico</span>}
                              {isWarning && <span className="text-[8px] bg-amber-500 text-black font-bold px-1.5 py-0.5 rounded uppercase tracking-widest">Atenção</span>}
                              {isInfo && <span className="text-[8px] bg-indigo-500 text-white font-bold px-1.5 py-0.5 rounded uppercase tracking-widest">Insight</span>}
                            </p>
                            <p className="text-[10px] text-title/90 mt-0.5 leading-relaxed font-medium">
                              {alert.description}
                            </p>
                            <p className="text-[10px] text-white/95 leading-relaxed mt-1.5 pt-1.5 border-t border-white/5">
                              <strong className="font-extrabold text-[#A5B4FC]">Recomendação:</strong> {alert.recommendation}
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {filteredRecommendations.length > 0 && (
              <div className="bg-surface rounded-2xl p-4 border border-white/5 flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Activity size={16} className="text-[#818CF8]" />
                    <h4 className="text-xs font-bold text-white uppercase tracking-wider">Ações Recomendadas</h4>
                  </div>
                  <span className="text-[9px] bg-[#818CF8]/15 text-[#818CF8] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
                    {filteredRecommendations.length} {filteredRecommendations.length === 1 ? 'Pendente' : 'Pendentes'}
                  </span>
                </div>

                <div className="flex flex-col gap-2.5">
                  {filteredRecommendations.map(rec => {
                    const isHigh = rec.priority === 'high';
                    const isMedium = rec.priority === 'medium';
                    const priorityBadgeColor = isHigh 
                      ? 'bg-rose-500/10 text-rose-400 border-rose-500/20' 
                      : isMedium 
                        ? 'bg-amber-500/10 text-amber-400 border-amber-500/20' 
                        : 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20';

                    return (
                      <div key={rec.id} className="bg-background/40 p-3.5 rounded-xl border border-white/5 flex flex-col gap-2">
                        <div className="flex justify-between items-start gap-2">
                          <div className="min-w-0">
                            <span className="text-[9px] font-bold text-[#818CF8] uppercase tracking-wider block">
                              {rec.category}
                            </span>
                            <h5 className="text-xs font-black text-white leading-tight mt-0.5">
                              {rec.title}
                            </h5>
                          </div>
                          <span className={`text-[8px] font-extrabold px-2 py-0.5 rounded border uppercase tracking-widest shrink-0 ${priorityBadgeColor}`}>
                            {rec.priority === 'high' ? 'Alta' : rec.priority === 'medium' ? 'Média' : 'Baixa'}
                          </span>
                        </div>

                        <p className="text-[10px] text-title/90 leading-relaxed font-medium">
                          {rec.description}
                        </p>

                        <button
                          type="button"
                          onClick={() => setSelectedRecAction(rec)}
                          className="w-full mt-0.5 flex items-center justify-center gap-1.5 py-2 bg-secondary hover:bg-secondary/90 text-white text-[10px] font-black uppercase tracking-widest rounded-xl transition-all shadow-md cursor-pointer border-none"
                        >
                          {rec.actionLabel}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Bloco 2: Barras Horizontais Comparativas (Solo: Entradas vs Saídas | Equipe: Faturamento vs Comissão) */}
        {isSoloMode ? (
          (faturamento > 0 || expenseTotal > 0) && (
            <div className="bg-surface rounded-2xl p-4 border border-white/5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-bold text-white uppercase tracking-wider">Entradas vs Saídas do Período</h4>
                <span className={`text-[10px] font-black px-2 py-0.5 rounded-md ${
                  soloNetProfit >= 0 ? 'bg-emerald-500/15 text-emerald-400' : 'bg-rose-500/15 text-rose-400'
                }`}>
                  {faturamento > 0 ? `${soloProfitMargin}% margem` : 'Balanço'}
                </span>
              </div>

              {(() => {
                const maxVal = Math.max(faturamento, expenseTotal, 1);
                const incomePct = faturamento > 0 ? Math.max((faturamento / maxVal) * 100, 6) : 0;
                const expensePct = expenseTotal > 0 ? Math.max((expenseTotal / maxVal) * 100, 6) : 0;
                return (
                  <div className="bg-background/35 rounded-xl p-3 border border-white/5 space-y-2.5">
                    {/* Entradas */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-slate-200">Entradas Totais</span>
                        <span className="text-xs font-black text-[#34D399] whitespace-nowrap">
                          {formatCurrency(faturamento)}
                        </span>
                      </div>
                      <div className="w-full bg-primary/50 rounded-full h-2.5 overflow-hidden">
                        <div
                          className="h-2.5 rounded-full bg-gradient-to-r from-[#F59E0B] to-[#34D399] transition-all"
                          style={{ width: `${incomePct}%` }}
                        />
                      </div>
                      <p className="text-[10px] text-slate-400">
                        Agendamentos: {formatCurrency(aptIncome)} · Avulsos/Produtos: {formatCurrency(manualIncome)}
                      </p>
                    </div>

                    {/* Saídas */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-slate-200">Despesas Totais</span>
                        <span className="text-xs font-black text-[#F43F5E] whitespace-nowrap">
                          {formatCurrency(expenseTotal)}
                        </span>
                      </div>
                      <div className="w-full bg-primary/50 rounded-full h-2.5 overflow-hidden">
                        <div
                          className="h-2.5 rounded-full bg-[#F43F5E] transition-all"
                          style={{ width: `${expensePct}%` }}
                        />
                      </div>
                    </div>

                    <div className="pt-2 border-t border-white/5 flex items-center justify-between gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Saldo Líquido Real
                      </span>
                      <span className={`text-xs font-black whitespace-nowrap ${
                        soloNetProfit >= 0 ? 'text-[#34D399]' : 'text-[#F43F5E]'
                      }`}>
                        {soloNetProfit >= 0 ? '+' : ''}{formatCurrency(soloNetProfit)}
                      </span>
                    </div>
                  </div>
                );
              })()}
            </div>
          )
        ) : (
          totalGrossRevenue > 0 && (
            <div className="bg-surface rounded-2xl p-4 border border-white/5">
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-xs font-bold text-white uppercase tracking-wider">Faturamento vs Comissão por Profissional</h4>
                <div className="flex items-center gap-3 text-[10px] font-bold shrink-0">
                  <span className="flex items-center gap-1 text-emerald-400">
                    <span className="w-2 h-2 rounded-full bg-[#34D399]" /> Bruto
                  </span>
                  <span className="flex items-center gap-1 text-rose-400">
                    <span className="w-2 h-2 rounded-full bg-[#F43F5E]" /> Comissão
                  </span>
                </div>
              </div>

              <div className="space-y-3.5">
                {staffMetrics.map(item => {
                  const grossPct = item.gross > 0 ? Math.max((item.gross / maxStaffGross) * 100, 6) : 0;
                  const commPct = item.commission > 0 ? Math.max((item.commission / maxStaffGross) * 100, 6) : 0;

                  return (
                    <div key={item.staff.id} className="bg-background/35 rounded-xl p-3 border border-white/5 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="w-6 h-6 rounded-full bg-surface overflow-hidden flex items-center justify-center text-secondary border border-secondary/60 shrink-0">
                            {item.staff.photo ? (
                              <img referrerPolicy="no-referrer" src={item.staff.photo} alt={item.staff.name} className="w-full h-full object-cover" />
                            ) : (
                              <span className="text-[10px] font-black uppercase">{getInitials(item.staff.name)}</span>
                            )}
                          </div>
                          <span className="text-xs font-black text-white truncate">{item.staff.name}</span>
                          <span className="px-1.5 py-0.5 rounded-md bg-[#8B7CFF]/15 text-[#A599FF] text-[9px] font-extrabold shrink-0">
                            {item.staff.commissionRate || 0}% com.
                          </span>
                        </div>
                        <span className="text-[10px] font-bold text-slate-400 shrink-0">
                          {item.completed} {item.completed === 1 ? 'atend.' : 'atend.'}
                        </span>
                      </div>

                      {/* Barra Faturamento Bruto */}
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-semibold text-slate-400 w-16 shrink-0">Bruto</span>
                          <div className="flex-1 bg-primary/50 rounded-full h-2.5 overflow-hidden">
                            <div
                              className="h-2.5 rounded-full bg-[#34D399] transition-all"
                              style={{ width: `${grossPct}%` }}
                            />
                          </div>
                          <span className="text-xs font-black text-[#34D399] w-20 text-right shrink-0">
                            {formatCurrency(item.gross)}
                          </span>
                        </div>

                        {/* Barra Comissão */}
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-semibold text-slate-400 w-16 shrink-0">Comissão</span>
                          <div className="flex-1 bg-primary/50 rounded-full h-2.5 overflow-hidden">
                            <div
                              className="h-2.5 rounded-full bg-[#F43F5E] transition-all"
                              style={{ width: `${commPct}%` }}
                            />
                          </div>
                          <span className="text-xs font-black text-[#F43F5E] w-20 text-right shrink-0">
                            {formatCurrency(item.commission)}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )
        )}

        {/* Bloco 3: Destaques (Solo: Destaques do Negócio | Equipe: Destaques do Período) */}
        {completedAptsCount > 0 && (
          isSoloMode ? (
            <div className="bg-surface rounded-2xl p-3.5 border border-white/5 flex flex-col gap-2.5">
              <h4 className="text-xs font-bold text-white uppercase tracking-wider">Destaques do Negócio</h4>
              <div className="grid grid-cols-3 gap-2">
                <div className="bg-background/40 p-2.5 rounded-xl border border-white/5 flex flex-col justify-between min-w-0">
                  <div>
                    <div className="w-6 h-6 rounded-lg bg-emerald-500/15 text-emerald-400 flex items-center justify-center mb-1.5">
                      <Calendar size={13} />
                    </div>
                    <span className="text-[9px] font-bold tracking-wider uppercase text-title block leading-tight">
                      Melhor Dia
                    </span>
                  </div>
                  <p className="text-xs font-black text-white mt-1.5 leading-tight break-words">
                    {bestDayHighlight?.label || '—'}
                  </p>
                  <p className="text-[11px] text-emerald-400 font-black mt-0.5 whitespace-nowrap">
                    {bestDayHighlight ? formatCurrency(bestDayHighlight.revenue) : 'R$ 0,00'}
                  </p>
                </div>

                <div className="bg-background/40 p-2.5 rounded-xl border border-white/5 flex flex-col justify-between min-w-0">
                  <div>
                    <div className="w-6 h-6 rounded-lg bg-amber-500/15 text-amber-400 flex items-center justify-center mb-1.5">
                      <Scissors size={13} />
                    </div>
                    <span className="text-[9px] font-bold tracking-wider uppercase text-title block leading-tight">
                      Top Serviço
                    </span>
                  </div>
                  <p className="text-xs font-black text-white mt-1.5 leading-tight line-clamp-2">
                    {topServiceHighlight?.name || '—'}
                  </p>
                  <p className="text-[11px] text-amber-400 font-black mt-0.5 whitespace-nowrap">
                    {topServiceHighlight ? formatCurrency(topServiceHighlight.revenue) : 'R$ 0,00'}
                  </p>
                </div>

                <div className="bg-background/40 p-2.5 rounded-xl border border-white/5 flex flex-col justify-between min-w-0">
                  <div>
                    <div className="w-6 h-6 rounded-lg bg-indigo-500/15 text-indigo-400 flex items-center justify-center mb-1.5">
                      <Clock size={13} />
                    </div>
                    <span className="text-[9px] font-bold tracking-wider uppercase text-title block leading-tight">
                      Turno Forte
                    </span>
                  </div>
                  <p className="text-xs font-black text-white mt-1.5 leading-tight">
                    {bestShiftHighlight?.label || '—'}
                  </p>
                  <p className="text-[11px] text-indigo-400 font-black mt-0.5 whitespace-nowrap">
                    {bestShiftHighlight ? `${bestShiftHighlight.pct}% atend.` : '0%'}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-surface rounded-2xl p-3.5 border border-white/5 flex flex-col gap-2.5">
              <h4 className="text-xs font-bold text-white uppercase tracking-wider">Destaques do Período</h4>
              <div className="grid grid-cols-3 gap-2">
                {topFaturamento && topFaturamento.gross > 0 && (
                  <div className="bg-background/40 p-2.5 rounded-xl border border-white/5 flex flex-col justify-between min-w-0 overflow-hidden">
                    <div>
                      <div className="w-6 h-6 rounded-lg bg-emerald-500/15 text-emerald-400 flex items-center justify-center mb-1.5">
                        <TrendingUp size={13} />
                      </div>
                      <span className="text-[9px] font-bold tracking-wider uppercase text-title block whitespace-nowrap">
                        Faturam.
                      </span>
                    </div>
                    <p className="text-xs font-black text-white truncate mt-1.5">
                      {formatShortName(topFaturamento.staff.name)}
                    </p>
                    <p className="text-[11px] text-emerald-400 font-black mt-0.5 whitespace-nowrap">
                      {formatCurrency(topFaturamento.gross)}
                    </p>
                  </div>
                )}

                {topProdutividade && topProdutividade.completed > 0 && (
                  <div className="bg-background/40 p-2.5 rounded-xl border border-white/5 flex flex-col justify-between min-w-0 overflow-hidden">
                    <div>
                      <div className="w-6 h-6 rounded-lg bg-indigo-500/15 text-indigo-400 flex items-center justify-center mb-1.5">
                        <Smile size={13} />
                      </div>
                      <span className="text-[9px] font-bold tracking-wider uppercase text-title block whitespace-nowrap">
                        PRESENÇA
                      </span>
                    </div>
                    <p className="text-xs font-black text-white truncate mt-1.5">
                      {formatShortName(topProdutividade.staff.name)}
                    </p>
                    <p className="text-[11px] text-indigo-400 font-black mt-0.5 whitespace-nowrap">
                      {Math.round(topProdutividade.utilizationRate)}% ({topProdutividade.completed} atend.)
                    </p>
                  </div>
                )}

                {topTicket && topTicket.avgTicket > 0 && (
                  <div className="bg-background/40 p-2.5 rounded-xl border border-white/5 flex flex-col justify-between min-w-0 overflow-hidden">
                    <div>
                      <div className="w-6 h-6 rounded-lg bg-amber-500/15 text-amber-400 flex items-center justify-center mb-1.5">
                        <CircleDollarSign size={13} />
                      </div>
                      <span className="text-[9px] font-bold tracking-wider uppercase text-title block whitespace-nowrap">
                        TICKET MÉDIO
                      </span>
                    </div>
                    <p className="text-xs font-black text-white truncate mt-1.5">
                      {formatShortName(topTicket.staff.name)}
                    </p>
                    <p className="text-[11px] text-amber-400 font-black mt-0.5 whitespace-nowrap">
                      {formatCurrency(topTicket.avgTicket)}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )
        )}

        {/* Bloco 4: Solo: Despesas por Categoria | Equipe: Produtividade por Profissional */}
        {isSoloMode ? (
          expensesByCategory.length === 0 ? (
            <div className="py-2.5 px-3.5 rounded-xl bg-surface border border-white/5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Wallet size={14} className="text-slate-400 shrink-0" />
                <span className="text-xs font-semibold text-slate-300 truncate">
                  Nenhuma despesa registrada no período
                </span>
              </div>
              <span className="text-[11px] font-bold text-slate-400 whitespace-nowrap shrink-0">
                R$ 0,00
              </span>
            </div>
          ) : (
            <div className="bg-surface rounded-2xl p-4 border border-white/5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-bold text-white uppercase tracking-wider">Despesas por Categoria</h4>
                <span className="text-[10px] font-extrabold text-rose-400 whitespace-nowrap">
                  {formatCurrency(expenseTotal)}
                </span>
              </div>

              <div className="space-y-2.5">
                {expensesByCategory.map(item => {
                  const pct = expenseTotal > 0 ? Math.round((item.total / expenseTotal) * 100) : 0;
                  return (
                    <div key={item.category} className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className={`w-2 h-2 rounded-full shrink-0 ${item.color}`} />
                          <span className="text-xs font-bold text-white truncate">{item.label}</span>
                          <span className="text-[10px] text-slate-400 shrink-0">
                            ({item.count} {item.count === 1 ? 'lanç.' : 'lanç.'})
                          </span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-[10px] font-bold text-slate-400">{pct}%</span>
                          <span className="text-xs font-black text-rose-400 whitespace-nowrap">
                            {formatCurrency(item.total)}
                          </span>
                        </div>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-primary/50 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${item.color} transition-all`}
                          style={{ width: `${Math.max(pct, 4)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )
        ) : (
          <div className="bg-surface rounded-2xl p-4 border border-white/5">
            <div className="flex items-center justify-between mb-2.5">
              <h4 className="text-xs font-bold text-white uppercase tracking-wider">Produtividade por Profissional</h4>
              <span className="text-[9px] text-title uppercase font-bold tracking-widest">
                {activeStaff.length} {activeStaff.length === 1 ? 'ativo' : 'ativos'}
              </span>
            </div>

            {/* Cabeçalho da Tabela Slim */}
            <div className="grid grid-cols-12 gap-2 px-2 pb-2 border-b border-white/10 text-[9px] font-extrabold uppercase tracking-wider text-slate-400">
              <div className="col-span-5">Profissional</div>
              <div className="col-span-2 text-center">Atend.</div>
              <div className="col-span-2 text-center">Presença</div>
              <div className="col-span-3 text-right">Faturam.</div>
            </div>

            <div className="divide-y divide-white/5">
              {staffMetrics.map(item => (
                <div key={item.staff.id} className="grid grid-cols-12 gap-2 items-center py-2.5 px-2 hover:bg-white/[0.02] transition-colors">
                  {/* Avatar + Nome */}
                  <div className="col-span-5 flex items-center gap-2 min-w-0">
                    <div className="w-7 h-7 rounded-full bg-surface overflow-hidden flex items-center justify-center text-secondary border border-secondary/70 shrink-0">
                      {item.staff.photo ? (
                        <img referrerPolicy="no-referrer" src={item.staff.photo} alt={item.staff.name} className="w-full h-full object-cover" />
                      ) : (
                        <span className="text-[10px] font-black uppercase">{getInitials(item.staff.name)}</span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white truncate">{formatShortName(item.staff.name)}</p>
                      <p className="text-[9px] text-slate-400 truncate">
                        {item.staff.commissionRate || 0}% com. · Líq. {formatCurrency(item.net)}
                      </p>
                    </div>
                  </div>

                  {/* Atendimentos */}
                  <div className="col-span-2 text-center">
                    <span className="text-xs font-black text-white">{item.completed}</span>
                    <span className="text-[10px] text-slate-500">/{item.total}</span>
                  </div>

                  {/* % Presença */}
                  <div className="col-span-2 flex justify-center">
                    <span className={`text-[10px] px-1.5 py-0.5 font-extrabold rounded-md ${
                      item.utilizationRate >= 80
                        ? 'bg-emerald-500/15 text-emerald-400'
                        : item.utilizationRate >= 50
                          ? 'bg-amber-500/15 text-amber-400'
                          : 'bg-rose-500/15 text-rose-400'
                    }`}>
                      {Math.round(item.utilizationRate)}%
                    </span>
                  </div>

                  {/* Faturamento */}
                  <div className="col-span-3 text-right">
                    <p className="text-xs font-black text-emerald-400 whitespace-nowrap">
                      {formatCurrency(item.gross)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Disclaimer Operacional */}
        <p className="text-[9px] text-title/40 text-center leading-relaxed">
          Relatórios atualizados em tempo real conforme os agendamentos no painel.
        </p>
      </div>
    );
  };

  const renderRelatorios = () => {
    return (
      <div className="space-y-3.5 pb-6">
        {/* Conteúdo da sub-aba ativa */}
        <motion.div
          key={relatoriosSubTab}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
        >
          {isAdmin && relatoriosSubTab === 'diagnostico' && renderDiagnosticoRelatorios()}
          {relatoriosSubTab === 'clientes' && renderClientes()}
          {relatoriosSubTab === 'servicos' && renderServicos()}
          {relatoriosSubTab === 'agenda' && renderAgenda()}
        </motion.div>
      </div>
    );
  };

  const getPeriodLabel = () => {
    const MESES = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
    if (periodo === 'dia') {
      return `${selectedDate.getDate()} DE ${MESES[selectedDate.getMonth()].toUpperCase()} - ${selectedDate.getFullYear()}`;
    }
    if (periodo === 'semana') {
      const inicio = new Date(dateRange.start);
      // to offset timezone issues we add 12 hours here
      inicio.setHours(12);
      const fim = new Date(dateRange.end);
      fim.setHours(12);
      return `${inicio.getDate()} A ${fim.getDate()} DE ${MESES[fim.getMonth()].toUpperCase()} - ${fim.getFullYear()}`;
    }
    if (periodo === 'mes') {
      return `${MESES[selectedDate.getMonth()].toUpperCase()} - ${selectedDate.getFullYear()}`;
    }
    return `${selectedDate.getFullYear()}`;
  };

  return (
    <div ref={financeScrollRef} className="w-full flex-1 flex flex-col bg-[#1E1B4B]">
      {/* Scope, Period & Navigation Top Header (Unificado, Enxuto e Sticky) */}
      <div className="px-4 pt-1.5 pb-2 sticky top-0 bg-[#1E1B4B] z-40 border-b border-white/10 space-y-1.5 shadow-lg">
        
        {/* LINHA 1: SELETOR DE ESCOPO (Simétrico igual à Agenda com pílula deslizante suave) */}
        {isAdmin && hasMultipleStaff && (
          <div className="relative grid grid-cols-2 p-1 h-9 bg-[#161F33] border border-white/10 rounded-full w-full items-center overflow-hidden">
            {/* Indicador deslizante suave */}
            <motion.div
              initial={false}
              animate={{
                x: financeScope === 'staff' ? '100%' : '0%',
              }}
              transition={{
                type: 'spring',
                stiffness: 400,
                damping: 32,
                mass: 0.8,
              }}
              className={`absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-full pointer-events-none transition-colors duration-300 ${
                financeScope === 'staff'
                  ? 'bg-[#8B7CFF] shadow-md shadow-[#8B7CFF]/30'
                  : 'bg-gradient-to-r from-amber-500 to-orange-500 shadow-md shadow-amber-500/20'
              }`}
            />
            <button
              type="button"
              onClick={() => {
                setFinanceScope('shop');
                setSelectedStaffForCommission(null);
              }}
              className={`relative z-10 w-full h-7 rounded-full flex items-center justify-center gap-1.5 transition-colors duration-200 cursor-pointer border-none bg-transparent ${
                financeScope === 'shop'
                  ? 'text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Building2 size={14} className="shrink-0" />
              <span className="text-[11px] font-bold tracking-wide uppercase whitespace-nowrap leading-none truncate">Barbearia Inteira</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setFinanceScope('staff');
                if (!selectedStaffScopeId && staff.length > 0) {
                  const activeStaff = staff.filter(s => s.status === 'active');
                  setSelectedStaffScopeId(activeStaff[0]?.id || staff[0].id);
                }
              }}
              className={`relative z-10 w-full h-7 rounded-full flex items-center justify-center gap-1.5 transition-colors duration-200 cursor-pointer border-none bg-transparent ${
                financeScope === 'staff'
                  ? 'text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <User size={14} className="shrink-0" />
              <span className="text-[11px] font-bold tracking-wide uppercase whitespace-nowrap leading-none truncate">Por Profissional</span>
            </button>
          </div>
        )}

        {/* LINHA 2: SELETOR DE PROFISSIONAL (QUEM - Sujeito Específico) */}
        <AnimatePresence initial={false}>
          {isAdmin && hasMultipleStaff && financeScope === 'staff' && (
            <motion.div
              key="staff-scope-selector"
              initial={{ opacity: 0, height: 0, x: 12 }}
              animate={{ opacity: 1, height: 'auto', x: 0 }}
              exit={{ opacity: 0, height: 0, x: -12 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="w-full overflow-hidden"
            >
              <div className="relative w-full">
                <select
                  value={selectedStaffScopeId}
                  onChange={(e) => {
                    setSelectedStaffScopeId(e.target.value);
                    setSelectedStaffForCommission(null);
                  }}
                  className="w-full appearance-none bg-surface border border-[#8B7CFF]/50 rounded-xl pl-8 pr-8 h-9 text-xs font-bold text-white focus:outline-none focus:border-[#8B7CFF] shadow-md cursor-pointer truncate"
                >
                  {staff.filter(s => s.status === 'active').map(s => {
                    const isSelf = s.userId === session?.user?.id;
                    return (
                      <option key={s.id} value={s.id} className="bg-[#1E1B4B] text-white">
                        {s.name} {isSelf ? '(Você)' : ''}
                      </option>
                    );
                  })}
                </select>
                <User size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8B7CFF] pointer-events-none" />
                <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-title pointer-events-none" />
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* LINHA 3: CONTROLES DE TEMPO E PERÍODO (QUANDO) */}
        <div className="flex items-center gap-2 w-full">
          {/* Select de período */}
          <div className="relative shrink-0 w-24">
            <select
              value={periodo}
              onChange={e => {
                const newPeriodo = e.target.value as 'dia' | 'semana' | 'mes' | 'ano';
                setPeriodo(newPeriodo);

                const d = new Date(selectedDate);
                if (newPeriodo === 'semana') {
                  const day = d.getDay();
                  d.setDate(d.getDate() - day);
                } else if (newPeriodo === 'mes') {
                  d.setDate(1);
                } else if (newPeriodo === 'ano') {
                  d.setMonth(0, 1);
                }
                setSelectedDate(new Date(d));
              }}
              className="w-full appearance-none bg-surface border border-title/30 rounded-xl pl-2.5 pr-6 h-9 text-xs font-bold uppercase tracking-wider text-white shadow-md focus:outline-none cursor-pointer text-center"
            >
              <option value="dia">Dia</option>
              <option value="semana">Semana</option>
              <option value="mes">Mês</option>
              <option value="ano">Ano</option>
            </select>
            <ChevronDown size={13} className="absolute right-2 top-1/2 -translate-y-1/2 text-title pointer-events-none" />
          </div>

          {/* Navegador de data */}
          <div className="flex-1 flex items-center justify-between bg-surface rounded-xl px-2 h-9 shadow-md border border-title/30 min-w-0">
            <button 
              onClick={handlePrev} 
              className="p-1 text-title hover:text-white hover:bg-white/5 rounded-lg transition-colors shrink-0 border-none bg-transparent cursor-pointer"
              aria-label="Período anterior"
            >
              <ChevronLeft size={16} />
            </button>
            <span className="text-xs font-bold text-white uppercase truncate text-center px-1 tracking-tight">
              {getPeriodLabel()}
            </span>
            <button 
              onClick={handleNext} 
              className="p-1 text-title hover:text-white hover:bg-white/5 rounded-lg transition-colors shrink-0 border-none bg-transparent cursor-pointer"
              aria-label="Próximo período"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>

        {/* LINHA 4 + LINHA 5: NAVEGAÇÃO PRINCIPAL + GAVETA ANIMADA DE SUB-PÍLULAS DE RELATÓRIOS */}
        <div className="w-full flex flex-col">
          {/* LINHA 4: NAVEGAÇÃO PRINCIPAL DO FINANCEIRO (Abas Primárias Mobile-First 360px+) */}
          {(() => {
            const visibleTabs =
              isAdmin && !isSoloMode
                ? (['resumo', 'extrato', 'equipe', 'metas', 'relatorios'] as const)
                : (['resumo', 'extrato', 'metas', 'relatorios'] as const);
            return (
              <div className="relative z-10 flex items-center justify-between gap-1 p-1 rounded-2xl bg-[#0F1E35] border border-white/10 overflow-x-auto scrollbar-none [&::-webkit-scrollbar]:hidden shadow-inner">
                {visibleTabs.map(t => {
                  const isTabActive = activeTab === t;
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => {
                        if (activeTab === t && !selectedStaffForCommission) {
                          resetFinanceScroll('smooth');
                        } else {
                          resetFinanceScroll('instant');
                          setActiveTab(t);
                          setSelectedStaffForCommission(null);
                        }
                      }}
                      className={`px-2.5 py-2 text-[11px] font-bold whitespace-nowrap rounded-xl transition-all shrink-0 cursor-pointer border-none flex items-center justify-center ${
                        visibleTabs.length <= 4 ? 'flex-1' : ''
                      } ${
                        isTabActive
                          ? financeScope === 'staff'
                            ? 'bg-[#8B7CFF] hover:bg-[#7C6CFF] text-white shadow-[0_2px_10px_rgba(139,124,255,0.35)]'
                            : 'bg-secondary hover:bg-secondary/90 text-white shadow-[0_2px_10px_rgba(245,158,11,0.3)]'
                          : 'bg-transparent text-title hover:text-white hover:bg-white/[0.04]'
                      }`}
                    >
                      {t === 'resumo' ? 'Resumo'
                        : t === 'extrato' ? 'Extrato'
                        : t === 'equipe' ? 'Equipe'
                        : t === 'metas' ? 'Metas'
                        : 'Relatórios'}
                    </button>
                  );
                })}
              </div>
            );
          })()}

          {/* LINHA 5: GAVETA DESLIZANTE DE SUB-PÍLULAS DE RELATÓRIOS (Abre para baixo / fecha para cima) */}
          <AnimatePresence initial={false}>
            {activeTab === 'relatorios' && (
              <motion.div
                key="relatorios-subpills-drawer"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                className="w-full overflow-hidden"
              >
                <motion.div
                  initial={{ y: -24, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: -24, opacity: 0 }}
                  transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                  className="pt-1.5"
                >
                  <div className={`grid ${isAdmin ? 'grid-cols-4' : 'grid-cols-3'} w-full bg-surface/60 rounded-xl p-1 gap-1 border border-white/5 shadow-inner`}>
                    {(isAdmin
                      ? [
                          { id: 'diagnostico', label: 'Geral', icon: Activity },
                          { id: 'clientes', label: 'Clientes', icon: Users },
                          { id: 'servicos', label: 'Serviços', icon: Scissors },
                          { id: 'agenda', label: 'Ocupação', icon: Calendar },
                        ]
                      : [
                          { id: 'servicos', label: 'Serviços', icon: Scissors },
                          { id: 'clientes', label: 'Clientes', icon: Users },
                          { id: 'agenda', label: 'Ocupação', icon: Calendar },
                        ]
                    ).map(sub => {
                      const Icon = sub.icon;
                      const isActive = relatoriosSubTab === sub.id;
                      return (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => {
                            if (relatoriosSubTab === sub.id) {
                              resetFinanceScroll('smooth');
                            } else {
                              resetFinanceScroll('instant');
                              setRelatoriosSubTab(sub.id as any);
                            }
                          }}
                          className={`w-full h-7 px-1 sm:px-2 rounded-lg text-[10px] sm:text-[11px] font-bold uppercase tracking-tight flex items-center justify-center gap-1 sm:gap-1.5 transition-all duration-150 cursor-pointer whitespace-nowrap border ${
                            isActive
                              ? financeScope === 'staff'
                                ? 'bg-[#8B7CFF]/20 border-[#8B7CFF]/50 text-[#C4BCFF] font-black shadow-[0_0_8px_rgba(139,124,255,0.2)]'
                                : 'bg-secondary/15 border-secondary/40 text-secondary font-black shadow-[0_0_8px_rgba(245,158,11,0.15)]'
                              : 'bg-transparent border-transparent text-title/70 hover:text-white hover:bg-white/[0.04]'
                          }`}
                        >
                          <Icon 
                            size={11} 
                            className={`shrink-0 ${
                              isActive 
                                ? (financeScope === 'staff' ? 'text-[#C4BCFF]' : 'text-secondary')
                                : 'text-title/60'
                            }`} 
                          />
                          <span className="whitespace-nowrap select-none">{sub.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* LINHA 5B: CABEÇALHO DO PROFISSIONAL CONGELADO (Quando Detalhamento de Equipe estiver ativo) */}
        {isAdmin && activeTab === 'equipe' && selectedStaffForCommission && (
          <div className="flex items-center justify-between gap-2 w-full bg-[#161F33] rounded-xl px-2.5 py-1.5 border border-white/10 shadow-sm animate-in fade-in duration-150">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => {
                  resetFinanceScroll('instant');
                  setSelectedStaffForCommission(null);
                  setConfirmingCommissionStaffId(null);
                }}
                className="flex items-center gap-1 px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 hover:text-white text-[11px] font-bold transition-colors border border-white/10 cursor-pointer shrink-0"
              >
                <ChevronLeft size={14} />
                <span>Voltar</span>
              </button>

              <div className="flex items-center gap-2 min-w-0">
                <div className="w-7 h-7 rounded-full bg-background overflow-hidden flex items-center justify-center text-secondary border border-secondary/60 shrink-0">
                  {selectedStaffForCommission.photo ? (
                    <img referrerPolicy="no-referrer" src={selectedStaffForCommission.photo} alt={selectedStaffForCommission.name} className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-[10px] font-black uppercase">{getInitials(selectedStaffForCommission.name)}</span>
                  )}
                </div>
                <span className="text-xs font-black text-white truncate">
                  {selectedStaffForCommission.name}
                </span>
              </div>
            </div>

            <span className="px-2 py-0.5 rounded-full bg-[#8B7CFF]/15 border border-[#8B7CFF]/35 text-[#C4BCFF] text-[10px] font-extrabold whitespace-nowrap shrink-0">
              {selectedStaffForCommission.commissionRate || 0}% Comissão
            </span>
          </div>
        )}
      </div>

      {/* Content Container (SEM overflow-y-auto e SEM overflow-x-hidden para evitar duplo scroll) */}
      <div className="flex-1 px-4 w-full max-w-full pt-3 pb-28 bg-[#1E1B4B]">
        <motion.div
          key={`${activeTab}-${financeScope}`}
          initial={{ opacity: 0, x: financeScope === 'staff' ? 14 : -14, y: 4 }}
          animate={{ opacity: 1, x: 0, y: 0 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        >
          {activeTab === 'resumo' && renderResumo()}
          {activeTab === 'extrato' && renderExtrato()}
          {isAdmin && !isSoloMode && activeTab === 'equipe' && renderComissoes()}
          {activeTab === 'metas' && (
            <FinanceGoalsTab
              isSoloMode={isSoloMode}
              isAdmin={isAdmin}
              selectedDate={selectedDate}
              barbershopId={activeTenant?.id || activeBarbershopId || ''}
              appointments={appointments}
              transactions={transactions}
              services={services}
              weeklySchedule={weeklySchedule}
              activeStaff={activeStaffList}
              financeScope={financeScope}
              selectedStaff={selectedStaff}
            />
          )}
          {activeTab === 'relatorios' && renderRelatorios()}
        </motion.div>
      </div>

      {/* FAB renderizado fora de containers com transform para posicionamento fixed estável */}
      {isAdmin && (activeTab === 'resumo' || activeTab === 'extrato') && typeof document !== 'undefined' && createPortal(
        <div className={`fixed right-5 z-40 flex flex-col-reverse items-end gap-3 ${
          activeTab === 'resumo' ? 'bottom-24' : 'bottom-[140px]'
        }`}>
          <AnimatePresence>
            {fabOpen && (
              <>
                {/* Botão Saída */}
                <motion.div initial={{opacity:0,y:16}} animate={{opacity:1,y:0}} exit={{opacity:0,y:16}}
                  transition={{delay:0.05}} className="flex items-center gap-2">
                  <span className="bg-white dark:bg-[#162032] text-xs font-bold px-2 py-1 rounded-full shadow text-[#1A2332] dark:text-[#E2EAF4]">Saída</span>
                  <button onClick={()=>{setFabOpen(false);setShowLancamento('expense')}}
                    className="w-12 h-12 rounded-full bg-[#F87171] text-white flex items-center justify-center shadow-lg opacity-80">
                    <ArrowDownCircle size={22}/>
                  </button>
                </motion.div>
                {/* Botão Entrada */}
                <motion.div initial={{opacity:0,y:16}} animate={{opacity:1,y:0}} exit={{opacity:0,y:16}}
                  className="flex items-center gap-2">
                  <span className="bg-white dark:bg-[#162032] text-xs font-bold px-2 py-1 rounded-full shadow text-[#1A2332] dark:text-[#E2EAF4]">Entrada</span>
                  <button onClick={()=>{setFabOpen(false);setShowLancamento('income')}}
                    className="w-12 h-12 rounded-full bg-[#34D399] text-white flex items-center justify-center shadow-lg opacity-80">
                    <ArrowUpCircle size={22}/>
                  </button>
                </motion.div>
              </>
            )}
          </AnimatePresence>
          {/* Botão principal */}
          <motion.button
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1, rotate: fabOpen ? 45 : 0 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            onClick={()=>setFabOpen(v=>!v)}
            className={`w-14 h-14 rounded-full text-white flex items-center justify-center transition-colors cursor-pointer border-none ${
              financeScope === 'staff'
                ? 'bg-[#8B7CFF] hover:bg-[#7C6CFF] shadow-[0_4px_20px_rgba(139,124,255,0.4)] opacity-[0.95]'
                : 'bg-secondary hover:bg-secondary/90 shadow-xl opacity-[0.85]'
            }`}>
            <Plus size={26}/>
          </motion.button>
        </div>,
        document.body
      )}

      {/* Modal */}
      <LancamentoModal 
        isOpen={!!showLancamento} 
        onClose={() => setShowLancamento(false)} 
        isDarkMode={isDarkMode} 
        defaultType={showLancamento || 'income'}
        initialScope={financeScope}
        initialStaffId={selectedStaffScopeId}
      />

      {/* Modal de Ação da Recomendação */}
      {selectedRecAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-[#1E1B4B] border border-white/10 w-full max-w-md rounded-3xl p-6 shadow-2xl flex flex-col gap-4 animate-in zoom-in-95 duration-200 relative">
            
            {/* Header */}
            <div className="flex justify-between items-start">
              <div>
                <span className="text-[9px] font-bold text-[#818CF8] uppercase tracking-wider block">
                  {selectedRecAction.category}
                </span>
                <h4 className="text-sm font-black text-white mt-1">
                  {selectedRecAction.title}
                </h4>
              </div>
              <button 
                onClick={() => setSelectedRecAction(null)}
                className="text-title hover:text-white p-1 hover:bg-white/5 rounded-full transition-all border-none bg-transparent cursor-pointer"
              >
                <ChevronDown size={20} className="rotate-90 text-white" />
              </button>
            </div>

            {/* Conteúdo dinâmico por tipo de ação */}
            <div className="flex flex-col gap-4 py-2">
              
              {/* Caso 1: config_whatsapp */}
              {selectedRecAction.actionType === 'config_whatsapp' && (
                <div className="flex flex-col gap-3">
                  <p className="text-[10px] text-title font-medium leading-relaxed">
                    Personalize o modelo de mensagem de confirmação automática. Os clientes receberão o lembrete via WhatsApp e poderão confirmar com um clique.
                  </p>
                  <div className="bg-background/40 border border-white/5 p-3 rounded-2xl flex flex-col gap-1.5">
                    <span className="text-[8px] font-bold text-title uppercase tracking-wider">Template da Mensagem</span>
                    <p className="text-[10px] text-white/90 leading-relaxed italic font-mono bg-background/20 p-2 rounded-xl border border-white/5">
                      "Olá, [Cliente]! Tudo bem? Passando para lembrar do seu atendimento amanhã às [Horário] com o profissional [Profissional]. Responda SIM para confirmar."
                    </p>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[9px] font-bold text-title uppercase tracking-wider">Antecedência de Envio</label>
                    <select className="bg-surface border border-white/10 rounded-xl h-10 px-3 text-[10px] font-bold text-white focus:outline-none">
                      <option value="24">24 horas antes (Recomendado)</option>
                      <option value="12">12 horas antes</option>
                      <option value="48">48 horas antes</option>
                    </select>
                  </div>
                  <div className="flex items-center gap-2 bg-indigo-500/10 border border-indigo-500/20 p-3 rounded-2xl mt-1">
                    <input type="checkbox" defaultChecked id="enable_wa" className="accent-[#818CF8]" />
                    <label htmlFor="enable_wa" className="text-[10px] font-bold text-indigo-200 cursor-pointer">
                      Ativar lembretes preventivos automatizados
                    </label>
                  </div>
                </div>
              )}

              {/* Caso 2: setup_deposit */}
              {selectedRecAction.actionType === 'setup_deposit' && (
                <div className="flex flex-col gap-3">
                  <p className="text-[10px] text-title font-medium leading-relaxed">
                    Sugerimos configurar um sinal (garantia) Pix para reduzir no-shows em horários críticos ou serviços caros.
                  </p>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[9px] font-bold text-title uppercase tracking-wider">Porcentagem do Sinal</label>
                    <div className="grid grid-cols-4 gap-2">
                      {[15, 20, 30, 50].map(val => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => setCustomSignalValue(val)}
                          className={`py-2 text-[10px] font-black rounded-xl border transition-all cursor-pointer ${
                            customSignalValue === val 
                              ? 'bg-secondary border-secondary text-white' 
                              : 'bg-surface border-white/5 text-title hover:text-white'
                          }`}
                        >
                          {val}%
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[9px] font-bold text-title uppercase tracking-wider">Chave Pix para Recebimento</label>
                    <input 
                      type="text" 
                      value={pixKey}
                      onChange={e => setPixKey(e.target.value)}
                      placeholder="Celular, E-mail ou CNPJ"
                      className="bg-surface border border-white/10 rounded-xl h-10 px-3 text-[10px] font-mono text-white focus:outline-none focus:border-secondary"
                    />
                  </div>
                  <div className="flex items-center gap-2 bg-rose-500/10 border border-rose-500/20 p-3 rounded-2xl mt-1">
                    <input type="checkbox" defaultChecked id="only_new" className="accent-rose-500" />
                    <label htmlFor="only_new" className="text-[10px] font-bold text-rose-200 cursor-pointer">
                      Cobrar apenas de clientes com histórico de no-show
                    </label>
                  </div>
                </div>
              )}

              {/* Caso 3: adjust_schedule */}
              {selectedRecAction.actionType === 'adjust_schedule' && (
                <div className="flex flex-col gap-3">
                  <p className="text-[10px] text-title font-medium leading-relaxed">
                    Otimize os horários de atendimento do profissional para preencher horários ociosos e diminuir lacunas improdutivas.
                  </p>
                  <div className="bg-background/40 border border-white/5 p-3 rounded-2xl flex flex-col gap-1">
                    <span className="text-[8px] font-bold text-title uppercase tracking-wider">Profissional Selecionado</span>
                    <span className="text-xs font-black text-white">
                      {staff.find(s => s.id === selectedRecAction.staffId)?.name || 'Profissional'}
                    </span>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[9px] font-bold text-title uppercase tracking-wider">Dias Permitidos de Atendimento</label>
                    <div className="grid grid-cols-4 gap-1.5">
                      {['Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map(day => (
                        <div key={day} className="bg-surface border border-white/5 p-2 rounded-xl flex items-center justify-center gap-1">
                          <input type="checkbox" defaultChecked id={`day-${day}`} className="accent-secondary" />
                          <label htmlFor={`day-${day}`} className="text-[9px] font-bold text-white cursor-pointer">{day}</label>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[9px] font-bold text-title uppercase tracking-wider">Intervalo de Atendimento</label>
                    <div className="grid grid-cols-2 gap-2">
                      <input type="time" defaultValue="09:00" className="bg-surface border border-white/10 rounded-xl h-10 px-3 text-[10px] text-white focus:outline-none" />
                      <input type="time" defaultValue="18:00" className="bg-surface border border-white/10 rounded-xl h-10 px-3 text-[10px] text-white focus:outline-none" />
                    </div>
                  </div>
                </div>
              )}

              {/* Caso 4: create_coupon */}
              {selectedRecAction.actionType === 'create_coupon' && (
                <div className="flex flex-col gap-3">
                  <p className="text-[10px] text-title font-medium leading-relaxed">
                    Crie um cupom de desconto inteligente válido exclusivamente para as faixas horárias de baixa ocupação para incentivar agendamentos rápidos.
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="flex flex-col gap-1.5">
                      <label className="text-[9px] font-bold text-title uppercase tracking-wider">Código do Cupom</label>
                      <input type="text" defaultValue="VALE15" className="bg-surface border border-white/10 rounded-xl h-10 px-3 text-[10px] font-black uppercase text-white focus:outline-none" />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label className="text-[9px] font-bold text-title uppercase tracking-wider">Desconto (%)</label>
                      <input type="number" defaultValue={15} className="bg-surface border border-white/10 rounded-xl h-10 px-3 text-[10px] font-bold text-white focus:outline-none" />
                    </div>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[9px] font-bold text-title uppercase tracking-wider">Válido para as faixas horárias</label>
                    <div className="bg-indigo-500/10 border border-indigo-500/20 p-2.5 rounded-xl text-[10px] font-bold text-indigo-200">
                      Horários de vale detectados: {selectedRecAction.meta?.hours || '9h às 11h, 14h às 15h'}
                    </div>
                  </div>
                </div>
              )}

              {/* Caso 5: contact_staff */}
              {selectedRecAction.actionType === 'contact_staff' && (
                <div className="flex flex-col gap-3">
                  <p className="text-[10px] text-title font-medium leading-relaxed">
                    Acompanhe o desempenho do colaborador de forma individual e construtiva. Registre anotações ou envie um lembrete rápido.
                  </p>
                  <div className="bg-background/40 border border-white/5 p-3 rounded-2xl flex items-center justify-between">
                    <div>
                      <span className="text-[8px] font-bold text-title uppercase tracking-wider block">Profissional</span>
                      <span className="text-xs font-black text-white">
                        {staff.find(s => s.id === selectedRecAction.staffId)?.name || 'Profissional'}
                      </span>
                    </div>
                    <a 
                      href={`https://wa.me/${staff.find(s => s.id === selectedRecAction.staffId)?.phone || ''}`} 
                      target="_blank" 
                      rel="noreferrer"
                      className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-[9px] font-bold uppercase tracking-wider rounded-xl transition-all"
                    >
                      Enviar WhatsApp
                    </a>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[9px] font-bold text-title uppercase tracking-wider">Notas de Orientação</label>
                    <textarea 
                      placeholder="Digite aqui as notas de alinhamento com o colaborador (feedbacks, metas, etc)"
                      className="bg-surface border border-white/10 rounded-xl p-3 text-[10px] font-medium text-white h-20 focus:outline-none focus:border-secondary resize-none"
                    />
                  </div>
                </div>
              )}

              {/* Caso 6: review_rules */}
              {selectedRecAction.actionType === 'review_rules' && (
                <div className="flex flex-col gap-3">
                  <p className="text-[10px] text-title font-medium leading-relaxed">
                    Atualize as regras globais de cancelamento e de agendamento do tenant para o próximo ciclo operacional.
                  </p>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[9px] font-bold text-title uppercase tracking-wider">Janela Mínima de Cancelamento</label>
                    <select 
                      value={selectedCancelWindow}
                      onChange={e => setSelectedCancelWindow(Number(e.target.value))}
                      className="bg-surface border border-white/10 rounded-xl h-10 px-3 text-[10px] font-bold text-white focus:outline-none"
                    >
                      <option value="2">2 horas antes</option>
                      <option value="4">4 horas antes</option>
                      <option value="6">6 horas antes (Recomendado)</option>
                      <option value="12">12 horas antes</option>
                      <option value="24">24 horas antes</option>
                    </select>
                  </div>
                  <div className="flex items-center gap-2 bg-indigo-500/10 border border-indigo-500/20 p-3 rounded-2xl mt-1">
                    <input type="checkbox" defaultChecked id="auto_block" className="accent-secondary" />
                    <label htmlFor="auto_block" className="text-[10px] font-bold text-indigo-200 cursor-pointer">
                      Bloquear cliente automaticamente após 2 no-shows seguidos
                    </label>
                  </div>
                </div>
              )}

              {/* Caso 7: close_register */}
              {selectedRecAction.actionType === 'close_register' && (
                <div className="flex flex-col gap-3">
                  <p className="text-[10px] text-title font-medium leading-relaxed">
                    Para garantir relatórios financeiros e de comissão 100% corretos, defina o status (Concluir ou No-Show) para as agendas pendentes deste período:
                  </p>
                  <div className="flex flex-col gap-2 max-h-[220px] overflow-y-auto pr-1">
                    {periodAppointments.filter(a => a.status === 'pending').length === 0 ? (
                      <p className="text-xs text-emerald-400 font-bold text-center py-4">Excelente! Nenhum agendamento pendente.</p>
                    ) : (
                      periodAppointments.filter(a => a.status === 'pending').map(apt => (
                        <div key={apt.id} className="bg-background/60 p-3 rounded-2xl border border-white/5 flex flex-col gap-2">
                          <div className="flex justify-between items-start">
                            <div>
                              <p className="text-[11px] font-black text-white">{apt.clientName}</p>
                              <p className="text-[9px] text-title mt-0.5">
                                {apt.service} • {apt.date.split('-').reverse().slice(0, 2).join('/')} às {apt.time}
                              </p>
                            </div>
                            <span className="text-[9px] font-bold text-emerald-400">{formatCurrency(apt.price)}</span>
                          </div>
                          <div className="grid grid-cols-2 gap-2 mt-1">
                            <button
                              onClick={async () => {
                                setRecActionLoading(true);
                                try {
                                  await finishAppointment(apt.id);
                                } catch (e: any) {
                                  console.error("[CaixaView] Erro ao concluir agendamento:", e);
                                  alert(e?.message || "Não foi possível concluir o agendamento no servidor.");
                                } finally {
                                  setRecActionLoading(false);
                                }
                              }}
                              disabled={recActionLoading}
                              className="py-1.5 bg-emerald-500 hover:bg-emerald-600 text-white text-[9px] font-bold uppercase tracking-wider rounded-lg transition-all border-none cursor-pointer"
                            >
                              Concluir
                            </button>
                            <button
                              onClick={async () => {
                                setRecActionLoading(true);
                                try {
                                  await markNoShow(apt.id);
                                } catch (e: any) {
                                  console.error("[CaixaView] Erro ao marcar no-show:", e);
                                  alert(e?.message || "Não foi possível registrar no-show no servidor.");
                                } finally {
                                  setRecActionLoading(false);
                                }
                              }}
                              disabled={recActionLoading}
                              className="py-1.5 bg-rose-500 hover:bg-rose-600 text-white text-[9px] font-bold uppercase tracking-wider rounded-lg transition-all border-none cursor-pointer"
                            >
                              No-Show
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

            </div>

            {/* Footer Actions */}
            <div className="flex gap-2.5 mt-2">
              <button
                onClick={() => setSelectedRecAction(null)}
                className="flex-1 py-3 bg-surface hover:bg-white/5 text-title hover:text-white text-[11px] font-black uppercase tracking-widest rounded-2xl transition-all border border-white/5 cursor-pointer bg-transparent"
              >
                Voltar / Fechar
              </button>
              {selectedRecAction.actionType !== 'close_register' && (
                <button
                  onClick={() => {
                    let successMsg = "Ação operacional executada!";
                    if (selectedRecAction.actionType === 'config_whatsapp') successMsg = "Lembretes automatizados via WhatsApp ativados com sucesso!";
                    else if (selectedRecAction.actionType === 'setup_deposit') successMsg = `Sinal Pix de ${customSignalValue}% ativado e integrado à agenda!`;
                    else if (selectedRecAction.actionType === 'adjust_schedule') successMsg = "Escala de trabalho reconfigurada e salva!";
                    else if (selectedRecAction.actionType === 'create_coupon') successMsg = "Cupom VALE15 gerado e ativo para horários de vale!";
                    else if (selectedRecAction.actionType === 'contact_staff') successMsg = "Notas de alinhamento técnico salvas com sucesso!";
                    else if (selectedRecAction.actionType === 'review_rules') successMsg = `Janela de cancelamento de ${selectedCancelWindow}h estabelecida!`;

                    setRecSuccessToast(successMsg);
                    setSelectedRecAction(null);
                  }}
                  className="flex-1 py-3 bg-[#34D399] hover:bg-[#34D399]/90 text-black text-[11px] font-black uppercase tracking-widest rounded-2xl transition-all shadow-md cursor-pointer border-none"
                >
                  Confirmar Ação
                </button>
              )}
            </div>

          </div>
        </div>
      )}
    </div>
  );
};

