import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { 
  Scissors, 
  ChevronLeft, 
  ChevronRight,
  Check, 
  User, 
  Instagram,
  Loader2,
  CalendarDays,
  Clock,
  AlertTriangle,
  Smartphone,
  MessageSquare,
  MapPin,
  ArrowRight,
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Trash2,
  X,
  Plus,
  Users,
  Sparkles,
  Sun,
  Sunset,
  Moon,
  Send
} from 'lucide-react';
import { formatCurrency, generateTimeSlots, validateBrazilianPhone } from '../utils/helpers';

interface BarberProfile {
  id: string;
  name: string;
  shop_name: string | null;
  description: string | null;
  photo: string | null;
  logo: string | null;
  instagram: string | null;
  slug: string;
  phone?: string | null;
  address?: string | null;
}

interface Service {
  id: string;
  name: string;
  price: number;
  duration: number;
  order_index: number;
  user_id?: string;
  barbershop_id?: string;
}

interface WeeklySchedule {
  day_of_week: number;
  start_time: string;
  end_time: string;
  is_open: boolean;
  user_id?: string;
  barbershop_id?: string;
}

interface ActiveLocalBooking {
  id: string;
  slug: string;
  shopName: string;
  shopPhone?: string;
  shopAddress?: string;
  servicesLabel: string;
  totalPrice: number;
  totalDuration: number;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  endTime: string; // HH:MM
  staffName: string;
  clientName: string;
  clientPhone: string;
  createdAt: number;
}

const CLIENT_INFO_STORAGE_KEY = 'meucorte_client_info';
const ACTIVE_BOOKINGS_STORAGE_KEY = 'meucorte_active_bookings';
const MAX_FUTURE_DAYS = 90;
const MAX_WEEK_OFFSET = Math.floor(MAX_FUTURE_DAYS / 7); // ~12 semanas (90 dias)

const toMin = (t: string): number => {
  if (!t) return 0;
  const [h, m] = t.substring(0, 5).split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
};

const toTimeStr = (mins: number): string => {
  const clamped = Math.max(0, Math.min(24 * 60, mins));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
};

const formatYMDLocal = (d: Date): string => {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const formatFriendlyDate = (dateStr: string): string => {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);

  const dow = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'][date.getDay()];
  const month = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'][m - 1];

  if (date.getTime() === today.getTime()) {
    return `Hoje, ${d} de ${month}`;
  }
  if (date.getTime() === tomorrow.getTime()) {
    return `Amanhã, ${d} de ${month}`;
  }
  return `${dow}, ${d} de ${month}`;
};

export default function AgendamentoPublico() {
  const { slug } = useParams();
  // 0=Loading, 1=Selection (Inline), 4=Identification Form, 5=Success, 6=Error
  const [step, setStep] = useState(0);
  const [profile, setProfile] = useState<BarberProfile | null>(null);
  const [services, setServices] = useState<Service[]>([]);
  const [schedule, setSchedule] = useState<WeeklySchedule[]>([]);

  const [barbershopId, setBarbershopId] = useState<string>('');
  const [staff, setStaff] = useState<any[]>([]);
  const [selectedStaff, setSelectedStaff] = useState<any | null>(null);
  const [staffAvailabilities, setStaffAvailabilities] = useState<any[]>([]);
  const [assignedStaffName, setAssignedStaffName] = useState<string>('');

  const [selectedServices, setSelectedServices] = useState<Service[]>([]);
  const [selectedDate, setSelectedDate] = useState<string>(''); // YYYY-MM-DD
  const [availableSlots, setAvailableSlots] = useState<string[]>([]);
  const [selectedTime, setSelectedTime] = useState<string>(''); // HH:MM
  const [activeShift, setActiveShift] = useState<'manha' | 'tarde' | 'noite'>('manha');
  const [showIntermediateSlots, setShowIntermediateSlots] = useState(false);

  const [weekOffset, setWeekOffset] = useState(0);
  const [showCalendarModal, setShowCalendarModal] = useState(false);
  const [modalYearMonth, setModalYearMonth] = useState({
    year: new Date().getFullYear(),
    month: new Date().getMonth(),
  });
  const [fullDays, setFullDays] = useState<Set<string>>(new Set());
  const touchStartX = useRef<number>(0);
  const dateSectionRef = useRef<HTMLDivElement | null>(null);
  const timeSectionRef = useRef<HTMLDivElement | null>(null);
  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const scrollToDateOnBackRef = useRef<boolean>(false);

  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [observation, setObservation] = useState('');
  const [rememberedFromStorage, setRememberedFromStorage] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const [dateLoading, setDateLoading] = useState(false);
  const [searchingNextAvailableDay, setSearchingNextAvailableDay] = useState(false);

  // Active bookings saved on this device & cancellation state
  const [activeBookings, setActiveBookings] = useState<ActiveLocalBooking[]>([]);
  const [showActiveBookingModal, setShowActiveBookingModal] = useState(false);
  const [lastCreatedBookingId, setLastCreatedBookingId] = useState<string>('');
  const [confirmCancelBookingId, setConfirmCancelBookingId] = useState<string | null>(null);
  const [isCancellingBooking, setIsCancellingBooking] = useState(false);
  const [cancelNoticeMessage, setCancelNoticeMessage] = useState('');

  // Reset scroll to the very top whenever step changes (or scroll to Date/Time section if triggered via "Trocar horário")
  useEffect(() => {
    if (step === 1 && scrollToDateOnBackRef.current) {
      scrollToDateOnBackRef.current = false;
      setTimeout(() => {
        dateSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 80);
      return;
    }
    if (step === 1 || step === 4 || step === 5) {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    }
  }, [step]);

  // Collapse intermediate 15-min slots when changing date, shift, or professional
  useEffect(() => {
    setShowIntermediateSlots(false);
  }, [selectedDate, activeShift, selectedStaff]);

  // Load remembered client info & active future bookings from localStorage
  const refreshLocalBookings = useCallback(() => {
    try {
      const rawBookings = localStorage.getItem(ACTIVE_BOOKINGS_STORAGE_KEY);
      if (rawBookings) {
        const parsed: ActiveLocalBooking[] = JSON.parse(rawBookings);
        const now = new Date();
        const todayStr = formatYMDLocal(now);
        const nowMin = now.getHours() * 60 + now.getMinutes();

        const validFuture = (Array.isArray(parsed) ? parsed : []).filter((b) => {
          if (!b.date || !b.time) return false;
          if (slug && b.slug && b.slug !== slug) return false;
          if (b.date > todayStr) return true;
          if (b.date === todayStr && toMin(b.time) >= nowMin - 30) return true;
          return false;
        });

        validFuture.sort((a, b) => {
          if (a.date !== b.date) return a.date.localeCompare(b.date);
          return a.time.localeCompare(b.time);
        });

        setActiveBookings(validFuture);
      }
    } catch {
      setActiveBookings([]);
    }
  }, [slug]);

  useEffect(() => {
    try {
      const savedInfo = localStorage.getItem(CLIENT_INFO_STORAGE_KEY);
      if (savedInfo) {
        const parsed = JSON.parse(savedInfo);
        if (parsed?.name && parsed?.phone) {
          setClientName(parsed.name);
          setClientPhone(parsed.phone);
          setRememberedFromStorage(true);
        }
      }
    } catch {}
    refreshLocalBookings();
  }, [refreshLocalBookings]);

  // Phone input mask with instant error clearing
  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let value = e.target.value.replace(/\D/g, '');
    if (value.length > 11) value = value.slice(0, 11);
    if (value.length > 2) value = `(${value.slice(0, 2)}) ${value.slice(2)}`;
    if (value.length > 10) value = `${value.slice(0, 10)}-${value.slice(10)}`;
    setClientPhone(value);
    if (errorMessage) setErrorMessage('');
  };

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setClientName(e.target.value);
    if (errorMessage) setErrorMessage('');
  };

  // Helper to parse end time in minutes (handling 00:00 and 24:00 as 1440)
  const parseEndTimeMin = useCallback((endStr: string | null | undefined, startMin: number): number => {
    const raw = String(endStr || '').trim();
    if (!raw || raw.startsWith('24:00')) return 1440;
    const min = toMin(raw.substring(0, 5));
    if (min === 0 && startMin > 0) return 1440;
    return min;
  }, []);

  // Helper to find the first open date starting from a given Date (up to MAX_FUTURE_DAYS)
  const findFirstOpenDate = useCallback(
    (schedList: WeeklySchedule[], startFromDate?: Date): string => {
      const base = startFromDate ? new Date(startFromDate) : new Date();
      base.setHours(0, 0, 0, 0);

      for (let i = 0; i <= MAX_FUTURE_DAYS; i++) {
        const d = new Date(base);
        d.setDate(base.getDate() + i);
        const dow = d.getDay();
        const entry = schedList.find((s) => Number(s.day_of_week) === dow);
        if (entry?.is_open) {
          // If it's today, check if the shop hasn't already closed for the day
          if (i === 0) {
            const now = new Date();
            const nowMin = now.getHours() * 60 + now.getMinutes();
            const startMin = toMin(String(entry.start_time || '09:00').substring(0, 5));
            const endMin = parseEndTimeMin(entry.end_time, startMin);
            if (nowMin + 25 >= endMin) {
              continue; // Today's shift is already over, pick next open day
            }
          }
          return formatYMDLocal(d);
        }
      }
      return formatYMDLocal(base);
    },
    [parseEndTimeMin]
  );

  // Initial load of barbershop profile, services, schedule, and staff
  useEffect(() => {
    async function loadData() {
      if (!slug) {
        setStep(6);
        return;
      }
      try {
        const cleanSlug = slug.trim().toLowerCase();

        // 1. Try finding profile by slug or barbershop by slug
        let profData: any = null;
        let shopData: any = null;

        const { data: prof } = await supabase
          .from('profiles')
          .select('*')
          .eq('slug', cleanSlug)
          .maybeSingle();

        if (prof) {
          profData = prof;
          const { data: shop } = await supabase
            .from('barbershops')
            .select('*')
            .or(`id.eq.${prof.id},owner_id.eq.${prof.id},slug.eq.${cleanSlug}`)
            .maybeSingle();
          if (shop) shopData = shop;
        } else {
          const { data: shop } = await supabase
            .from('barbershops')
            .select('*')
            .eq('slug', cleanSlug)
            .maybeSingle();
          if (shop) {
            shopData = shop;
            const { data: ownerProf } = await supabase
              .from('profiles')
              .select('*')
              .eq('id', shop.owner_id)
              .maybeSingle();
            if (ownerProf) profData = ownerProf;
          }
        }

        if (!profData && !shopData) {
          throw new Error('Barbeiro não encontrado');
        }

        const ownerUserId = profData?.id || shopData?.owner_id || shopData?.id;
        const resolvedBarbershopId = shopData?.id || profData?.id;

        const resolvedProfile: BarberProfile = {
          id: ownerUserId,
          name: profData?.name || shopData?.name || 'Barbearia',
          shop_name: shopData?.name || profData?.shop_name || profData?.name || 'Barbearia',
          description: shopData?.description || profData?.description || null,
          photo: profData?.photo || null,
          logo: shopData?.logo || profData?.logo || null,
          instagram: shopData?.instagram || profData?.instagram || null,
          slug: shopData?.slug || profData?.slug || cleanSlug,
          phone:
            shopData?.phone ||
            profData?.business_phone ||
            profData?.personal_phone ||
            null,
          address: shopData?.address || profData?.address || null,
        };

        setProfile(resolvedProfile);
        setBarbershopId(resolvedBarbershopId);

        // 2. Load services (supporting both barbershop_id and user_id)
        let loadedServices: Service[] = [];
        const { data: servByShop, error: servShopErr } = await supabase
          .from('services')
          .select('*')
          .eq('barbershop_id', resolvedBarbershopId)
          .order('order_index');

        if (!servShopErr && servByShop && servByShop.length > 0) {
          loadedServices = servByShop;
        } else {
          const { data: servByUser } = await supabase
            .from('services')
            .select('*')
            .eq('user_id', ownerUserId)
            .order('order_index');
          if (servByUser) loadedServices = servByUser;
        }

        setServices(loadedServices);

        // 3. Load weekly schedule (supporting both barbershop_id and user_id)
        let loadedSchedule: WeeklySchedule[] = [];
        const { data: schedByShop, error: schedShopErr } = await supabase
          .from('weekly_schedule')
          .select('*')
          .eq('barbershop_id', resolvedBarbershopId);

        if (!schedShopErr && schedByShop && schedByShop.length > 0) {
          loadedSchedule = schedByShop;
        } else {
          const { data: schedByUser } = await supabase
            .from('weekly_schedule')
            .select('*')
            .eq('user_id', ownerUserId);
          if (schedByUser) loadedSchedule = schedByUser;
        }

        setSchedule(loadedSchedule);

        // If only 1 service exists, auto-select it and auto-select the date
        if (loadedServices.length === 1) {
          setSelectedServices([loadedServices[0]]);
          const initialDate = findFirstOpenDate(loadedSchedule);
          setSelectedDate(initialDate);
        }

        // 4. Fetch active staff members for this barbershop
        const { data: dbStaff, error: staffErr } = await supabase
          .from('staff_profiles')
          .select('*')
          .eq('barbershop_id', resolvedBarbershopId)
          .eq('status', 'active');

        if (!staffErr && dbStaff && dbStaff.length > 0) {
          const userIds = dbStaff.map((s: any) => s.user_id).filter(Boolean);
          const profilesMap: Record<string, any> = {};
          if (userIds.length > 0) {
            try {
              const { data: profs } = await supabase
                .from('profiles')
                .select('id, name, photo, avatar')
                .in('id', userIds);
              if (profs) {
                profs.forEach((p: any) => {
                  profilesMap[p.id] = p;
                });
              }
            } catch {}
          }

          const seenStaffUserIds = new Set<string>();
          const seenStaffIds = new Set<string>();
          const mappedStaff = [];
          for (const s of dbStaff || []) {
            if (s.user_id) {
              if (seenStaffUserIds.has(s.user_id)) continue;
              seenStaffUserIds.add(s.user_id);
            }
            if (seenStaffIds.has(s.id)) continue;
            seenStaffIds.add(s.id);
            const userProf = s.user_id ? profilesMap[s.user_id] : null;
            mappedStaff.push({
              id: s.id,
              tenantId: s.barbershop_id || resolvedBarbershopId,
              userId: s.user_id,
              name: s.name || userProf?.name || 'Profissional',
              phone: s.phone || '',
              photo: s.photo || userProf?.photo || userProf?.avatar || undefined,
              status: s.status,
              commissionRate: s.commission_rate,
            });
          }

          mappedStaff.sort((a, b) => {
            const aIsAdmin = a.userId === ownerUserId || a.id === ownerUserId ? 1 : 0;
            const bIsAdmin = b.userId === ownerUserId || b.id === ownerUserId ? 1 : 0;
            if (aIsAdmin !== bIsAdmin) return bIsAdmin - aIsAdmin;
            return (a.name || '').localeCompare(b.name || '');
          });

          setStaff(mappedStaff);

          const fallbackStaffPhone = mappedStaff.find((s) => s.phone)?.phone || null;
          if (!resolvedProfile.phone && fallbackStaffPhone) {
            setProfile((prev) => (prev ? { ...prev, phone: fallbackStaffPhone } : prev));
          }

          // Fetch staff availabilities (enriched with local cache fallback if breaks were cached locally)
          try {
            let dbAvail: any[] = [];
            const { data: availByStaff, error: availErr } = await supabase
              .from('staff_availability')
              .select('*')
              .in(
                'staff_id',
                mappedStaff.map((s) => s.id)
              );

            if (!availErr && availByStaff && availByStaff.length > 0) {
              dbAvail = availByStaff;
            } else if (resolvedBarbershopId) {
              const { data: availByShop } = await supabase
                .from('staff_availability')
                .select('*')
                .eq('barbershop_id', resolvedBarbershopId);
              if (availByShop) dbAvail = availByShop;
            }

            // Enrich with localStorage cache (meucorte_availability_<staffId>) if present on this device
            const enrichedAvail: any[] = [...dbAvail];
            mappedStaff.forEach((s) => {
              try {
                const rawLocal = localStorage.getItem(`meucorte_availability_${s.id}`);
                if (!rawLocal) return;
                const parsedLocal = JSON.parse(rawLocal);
                if (!Array.isArray(parsedLocal)) return;

                parsedLocal.forEach((localDay: any) => {
                  const dow =
                    typeof localDay.dayOfWeek === 'number'
                      ? localDay.dayOfWeek
                      : Number(localDay.day_of_week);
                  if (isNaN(dow)) return;

                  const localBreaks = Array.isArray(localDay.breaks) ? localDay.breaks : [];
                  const existingIdx = enrichedAvail.findIndex(
                    (a) => a.staff_id === s.id && Number(a.day_of_week) === dow
                  );

                  if (existingIdx >= 0) {
                    const existingBreaks = Array.isArray(enrichedAvail[existingIdx].breaks)
                      ? enrichedAvail[existingIdx].breaks
                      : [];
                    if (existingBreaks.length === 0 && localBreaks.length > 0) {
                      enrichedAvail[existingIdx] = {
                        ...enrichedAvail[existingIdx],
                        breaks: localBreaks,
                      };
                    }
                  } else {
                    enrichedAvail.push({
                      staff_id: s.id,
                      barbershop_id: resolvedBarbershopId,
                      day_of_week: dow,
                      start_time: localDay.startTime || localDay.start_time || '09:00',
                      end_time: localDay.endTime || localDay.end_time || '19:00',
                      is_open:
                        localDay.isOpen !== undefined
                          ? Boolean(localDay.isOpen)
                          : Boolean(localDay.is_open ?? true),
                      breaks: localBreaks,
                    });
                  }
                });
              } catch {}
            });

            setStaffAvailabilities(enrichedAvail);
          } catch {
            setStaffAvailabilities([]);
          }
        } else {
          setStaff([]);
          setStaffAvailabilities([]);
        }

        setStep(1);
      } catch (err) {
        console.error('[AGENDAMENTO PUBLICO] Erro fatal:', err);
        setStep(6);
      }
    }
    loadData();
  }, [slug, findFirstOpenDate]);

  // Auto-select Today (or next open date) as soon as at least 1 service is selected
  useEffect(() => {
    if (selectedServices.length > 0 && !selectedDate && schedule.length > 0) {
      const nextOpen = findFirstOpenDate(schedule);
      setSelectedDate(nextOpen);
      setSelectedTime('');

      // Update weekOffset if nextOpen is in a future week
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const [y, m, d] = nextOpen.split('-').map(Number);
      const targetDate = new Date(y, m - 1, d);
      const diffDays = Math.max(0, Math.floor((targetDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)));
      setWeekOffset(Math.min(MAX_WEEK_OFFSET, Math.floor(diffDays / 7)));
    }
  }, [selectedServices, selectedDate, schedule, findFirstOpenDate]);

  // Pure function to compute available slots for any date (used for current date AND "Find next available day")
  const computeAvailableSlotsForDate = useCallback(
    async (targetDateStr: string): Promise<{ slots: string[]; dayApts: any[] }> => {
      if (!profile || selectedServices.length === 0) return { slots: [], dayApts: [] };

      const [ty, tm, td] = targetDateStr.split('-').map(Number);
      const dateObj = new Date(ty, tm - 1, td);
      const dayOfWeek = dateObj.getDay();

      const dayConfig = schedule.find((s) => Number(s.day_of_week) === dayOfWeek);
      const anyStaffOpenIndividually = staffAvailabilities.some(
        (a) => Number(a.day_of_week) === dayOfWeek && a.is_open
      );

      if ((!dayConfig || !dayConfig.is_open) && !anyStaffOpenIndividually) {
        return { slots: [], dayApts: [] };
      }

      // 1. Fetch existing appointments on targetDateStr
      let aptQuery = supabase
        .from('appointments')
        .select('time, duration, status, staff_id')
        .eq('date', targetDateStr)
        .not('status', 'in', '("cancelled","no-show")');

      if (barbershopId) {
        aptQuery = aptQuery.eq('barbershop_id', barbershopId);
      } else {
        aptQuery = aptQuery.eq('user_id', profile.id);
      }

      const [aptsRes, breaksByShopRes, breaksByUserRes, blockedRes, unblockedRes] = await Promise.all([
        aptQuery,
        barbershopId
          ? supabase
              .from('weekly_breaks')
              .select('*')
              .eq('barbershop_id', barbershopId)
              .eq('day_of_week', dayOfWeek)
          : Promise.resolve({ data: [] as any[] }),
        supabase
          .from('weekly_breaks')
          .select('*')
          .eq('user_id', profile.id)
          .eq('day_of_week', dayOfWeek),
        barbershopId
          ? supabase
              .from('blocked_slots')
              .select('time, staff_id')
              .eq('barbershop_id', barbershopId)
              .eq('date', targetDateStr)
          : supabase
              .from('blocked_slots')
              .select('time, staff_id')
              .eq('user_id', profile.id)
              .eq('date', targetDateStr),
        barbershopId
          ? supabase
              .from('unblocked_slots')
              .select('time, staff_id')
              .eq('barbershop_id', barbershopId)
              .eq('date', targetDateStr)
          : supabase
              .from('unblocked_slots')
              .select('time, staff_id')
              .eq('user_id', profile.id)
              .eq('date', targetDateStr),
      ]);

      const existingInfo = aptsRes.data || [];
      const allBreakRows = [
        ...((breaksByShopRes.data as any[]) || []),
        ...((breaksByUserRes.data as any[]) || []),
      ];
      const allBlockedRows = (blockedRes.data || []) as any[];
      const allUnblockedRows = (unblockedRes.data || []) as any[];

      // Convert any break row or break item into [startMin, endMin] interval
      const toBreakInterval = (b: any): { startMin: number; endMin: number; staffId: string | null } | null => {
        if (!b) return null;
        if (typeof b === 'string') {
          const clean = b.trim();
          if (!clean) return null;
          if (clean.includes('-')) {
            const [p1, p2] = clean.split('-').map((s) => s.trim().substring(0, 5));
            const sMin = toMin(p1);
            const eMin = parseEndTimeMin(p2, sMin);
            return { startMin: sMin, endMin: eMin > sMin ? eMin : sMin + 30, staffId: null };
          }
          const sMin = toMin(clean.substring(0, 5));
          return { startMin: sMin, endMin: sMin + 30, staffId: null };
        }
        const rawStart = String(b.start_time || b.start || b.time || '').substring(0, 5);
        if (!rawStart) return null;
        const sMin = toMin(rawStart);
        let eMin = sMin + 30;
        const rawEnd = b.end_time || b.end;
        if (rawEnd) {
          eMin = parseEndTimeMin(rawEnd, sMin);
          if (eMin <= sMin) eMin = sMin + 30;
        }
        return { startMin: sMin, endMin: eMin, staffId: b.staff_id || null };
      };

      const parsedBreakIntervals = allBreakRows
        .map(toBreakInterval)
        .filter((x): x is { startMin: number; endMin: number; staffId: string | null } => x !== null);

      // Also include general breaks from localStorage ('meucorte_weekly_schedule_v2') if present on same device
      try {
        const rawLocalSchedule = localStorage.getItem('meucorte_weekly_schedule_v2');
        if (rawLocalSchedule) {
          const parsedSched = JSON.parse(rawLocalSchedule);
          const dayLocalCfg = parsedSched?.[dayOfWeek];
          if (dayLocalCfg && Array.isArray(dayLocalCfg.breaks)) {
            dayLocalCfg.breaks.forEach((bItem: any) => {
              const iv = toBreakInterval(bItem);
              if (iv) {
                parsedBreakIntervals.push({ ...iv, staffId: null });
              }
            });
          }
        }
      } catch {}

      // Helper to get all break intervals for a specific staff member on dayOfWeek
      const getBreakIntervalsForStaff = (
        staffId: string,
        individualAvail: any | undefined
      ): Array<{ startMin: number; endMin: number; isGeneral: boolean }> => {
        const intervals: Array<{ startMin: number; endMin: number; isGeneral: boolean }> = [];

        // 1. Breaks in weekly_breaks explicitly assigned to this staffId
        parsedBreakIntervals
          .filter((brk) => brk.staffId === staffId)
          .forEach((brk) => {
            intervals.push({ startMin: brk.startMin, endMin: brk.endMin, isGeneral: false });
          });

        // 2. Breaks in staff_availability.breaks for this staffId
        const rawAvailBreaks = individualAvail?.breaks;
        if (Array.isArray(rawAvailBreaks)) {
          rawAvailBreaks.forEach((item: any) => {
            const iv = toBreakInterval(item);
            if (iv) {
              intervals.push({ startMin: iv.startMin, endMin: iv.endMin, isGeneral: false });
            }
          });
        } else if (typeof rawAvailBreaks === 'string' && rawAvailBreaks.trim() !== '') {
          try {
            const parsed = JSON.parse(rawAvailBreaks);
            if (Array.isArray(parsed)) {
              parsed.forEach((item: any) => {
                const iv = toBreakInterval(item);
                if (iv) {
                  intervals.push({ startMin: iv.startMin, endMin: iv.endMin, isGeneral: false });
                }
              });
            }
          } catch {}
        }

        // 3. Breaks in localStorage 'meucorte_availability_<staffId>' for this staffId and dayOfWeek
        try {
          const rawLocalStaff = localStorage.getItem(`meucorte_availability_${staffId}`);
          if (rawLocalStaff) {
            const parsedLocalStaff = JSON.parse(rawLocalStaff);
            if (Array.isArray(parsedLocalStaff)) {
              const dayObj = parsedLocalStaff.find(
                (d: any) => Number(d.dayOfWeek ?? d.day_of_week) === dayOfWeek
              );
              if (dayObj && Array.isArray(dayObj.breaks)) {
                dayObj.breaks.forEach((item: any) => {
                  const iv = toBreakInterval(item);
                  if (iv) {
                    intervals.push({ startMin: iv.startMin, endMin: iv.endMin, isGeneral: false });
                  }
                });
              }
            }
          }
        } catch {}

        // 4. General barbershop breaks (staff_id IS NULL):
        // Apply whenever staff inherits general schedule OR has no individual breaks defined for this day
        if (!individualAvail || intervals.length === 0) {
          parsedBreakIntervals
            .filter((brk) => !brk.staffId)
            .forEach((brk) => {
              intervals.push({ startMin: brk.startMin, endMin: brk.endMin, isGeneral: true });
            });
        }

        return intervals;
      };

      const generalUnblockedSet = new Set<string>(
        allUnblockedRows
          .filter((u) => !u.staff_id && u.time)
          .map((u) => String(u.time).substring(0, 5))
      );

      const staffUnblockedMap = new Map<string, Set<string>>();
      allUnblockedRows.forEach((u) => {
        if (u.staff_id && u.time) {
          if (!staffUnblockedMap.has(u.staff_id)) {
            staffUnblockedMap.set(u.staff_id, new Set());
          }
          staffUnblockedMap.get(u.staff_id)!.add(String(u.time).substring(0, 5));
        }
      });

      const evaluableStaff =
        staff.length > 0
          ? staff
          : [
              {
                id: profile.id,
                name: profile.shop_name || profile.name || 'Barbeiro',
              },
            ];

      const totalDuration = selectedServices.reduce((sum, s) => sum + (Number(s.duration) || 30), 0);

      const generalStartMin = dayConfig?.is_open
        ? toMin(String(dayConfig.start_time || '09:00').substring(0, 5))
        : 0;
      const generalEndMin = dayConfig?.is_open
        ? parseEndTimeMin(dayConfig.end_time, generalStartMin)
        : 0;

      // Determine overall candidate window in minutes across shop and individual staff schedules
      let earliestStartMin = dayConfig?.is_open ? generalStartMin : 1440;
      let latestEndMin = dayConfig?.is_open ? generalEndMin : 0;

      staffAvailabilities
        .filter((a) => Number(a.day_of_week) === dayOfWeek && a.is_open)
        .forEach((a) => {
          const stMin = toMin(String(a.start_time || '09:00').substring(0, 5));
          const etMin = parseEndTimeMin(a.end_time || '19:00', stMin);
          if (stMin < earliestStartMin) earliestStartMin = stMin;
          if (etMin > latestEndMin) latestEndMin = etMin;
        });

      const allSlots: string[] = [];
      if (earliestStartMin < latestEndMin) {
        for (let m = earliestStartMin; m + 15 <= latestEndMin && m < 1440; m += 15) {
          allSlots.push(toTimeStr(m));
        }
      }

      // Helper: generate all 15-min slices inside [slotMin, slotEndMin)
      const get15MinSlices = (startM: number, endM: number): number[] => {
        const slices: number[] = [];
        for (let m = startM; m < endM; m += 15) {
          slices.push(m);
        }
        return slices;
      };

      const isStaffFreeForInterval = (staffId: string, slotMin: number, slotEndMin: number): boolean => {
        const individualAvail = staffAvailabilities.find(
          (a) => a.staff_id === staffId && Number(a.day_of_week) === dayOfWeek
        );
        const staffUnblocked = staffUnblockedMap.get(staffId) || new Set<string>();
        const staffBreakIntervals = getBreakIntervalsForStaff(staffId, individualAvail);

        // 1. Working hours validation
        let effectiveStartMin = generalStartMin;
        let effectiveEndMin = generalEndMin;

        if (individualAvail) {
          if (!individualAvail.is_open) return false;
          effectiveStartMin = toMin(String(individualAvail.start_time || '09:00').substring(0, 5));
          effectiveEndMin = parseEndTimeMin(individualAvail.end_time || '19:00', effectiveStartMin);
        } else {
          if (!dayConfig || !dayConfig.is_open) return false;
        }

        if (slotMin < effectiveStartMin || slotEndMin > effectiveEndMin) {
          return false;
        }

        // 2. Direct interval overlap check against all breaks [breakStartMin, breakEndMin]
        const slotStartStr = toTimeStr(slotMin);
        const isSlotGenUnblocked = generalUnblockedSet.has(slotStartStr);
        const isSlotStaffUnblocked = staffUnblocked.has(slotStartStr);

        for (const brk of staffBreakIntervals) {
          if (brk.isGeneral && isSlotGenUnblocked) continue;
          if (!brk.isGeneral && isSlotStaffUnblocked) continue;
          if (slotMin < brk.endMin && slotEndMin > brk.startMin) {
            return false;
          }
        }

        const slices = get15MinSlices(slotMin, slotEndMin);

        // 3. Check general & staff blocked_slots and slice-level breaks for EVERY 15-min slice in [slotMin, slotEndMin)
        for (const sliceMin of slices) {
          const sliceStr = toTimeStr(sliceMin);
          const isGenUnblocked = generalUnblockedSet.has(sliceStr);

          if (!isGenUnblocked) {
            const hitGeneralBlock = allBlockedRows.some((b) => {
              if (b.staff_id) return false;
              const bMin = toMin(String(b.time || '').substring(0, 5));
              return sliceMin >= bMin && sliceMin < bMin + 30;
            });
            if (hitGeneralBlock) return false;

            const hitGeneralBreak = staffBreakIntervals.some(
              (brk) => brk.isGeneral && sliceMin >= brk.startMin && sliceMin < brk.endMin
            );
            if (hitGeneralBreak) return false;
          }

          const isIndUnblocked = staffUnblocked.has(sliceStr);
          if (!isIndUnblocked) {
            const hitStaffBlock = allBlockedRows.some((b) => {
              if (b.staff_id !== staffId) return false;
              const bMin = toMin(String(b.time || '').substring(0, 5));
              return sliceMin >= bMin && sliceMin < bMin + 30;
            });
            if (hitStaffBlock) return false;

            const hitStaffBreak = staffBreakIntervals.some(
              (brk) => !brk.isGeneral && sliceMin >= brk.startMin && sliceMin < brk.endMin
            );
            if (hitStaffBreak) return false;
          }
        }

        // 4. Check existing appointments overlap: [slotMin, slotEndMin) vs [aptMin, aptEndMin)
        const hasAptConflict = existingInfo.some((apt: any) => {
          const aptStaffId = apt.staff_id || profile.id;
          const targetStaffId = staffId || profile.id;
          if (aptStaffId !== targetStaffId) return false;

          const aptMin = toMin(String(apt.time).substring(0, 5));
          const aptEndMin = aptMin + (Number(apt.duration) || 30);
          return slotMin < aptEndMin && slotEndMin > aptMin;
        });

        return !hasAptConflict;
      };

      const now = new Date();
      const todayStr = formatYMDLocal(now);
      const currentMin = now.getHours() * 60 + now.getMinutes();

      const filteredSlots = allSlots.filter((slot) => {
        const slotMin = toMin(slot);
        const slotEndMin = slotMin + totalDuration;

        // Minimum +10 minutes lead time for bookings today
        if (targetDateStr === todayStr && slotMin <= currentMin + 10) {
          return false;
        }

        if (selectedStaff) {
          return isStaffFreeForInterval(selectedStaff.id, slotMin, slotEndMin);
        } else {
          return evaluableStaff.some((s) => isStaffFreeForInterval(s.id, slotMin, slotEndMin));
        }
      });

      return { slots: filteredSlots, dayApts: existingInfo };
    },
    [profile, selectedServices, schedule, staffAvailabilities, barbershopId, staff, selectedStaff, parseEndTimeMin]
  );

  // Load available times whenever selectedDate, services, or staff changes
  useEffect(() => {
    if (!selectedDate || !profile || selectedServices.length === 0) return;

    let cancelled = false;
    setDateLoading(true);
    setAvailableSlots([]);
    async function loadSlots() {
      try {
        const { slots } = await computeAvailableSlotsForDate(selectedDate);
        if (cancelled) return;

        setAvailableSlots(slots);
        // Never auto-select a time slot; clear if previously selected time is no longer available
        setSelectedTime((prev) => (prev && slots.includes(prev) ? prev : ''));

        setFullDays((prev) => {
          const next = new Set(prev);
          if (slots.length === 0) next.add(selectedDate);
          else next.delete(selectedDate);
          return next;
        });
      } catch (err) {
        console.error('[loadSlots] Erro ao carregar horários:', err);
      } finally {
        if (!cancelled) setDateLoading(false);
      }
    }

    loadSlots();
    return () => {
      cancelled = true;
    };
  }, [selectedDate, profile, selectedServices, selectedStaff, computeAvailableSlotsForDate]);

  // Quick action: "Procurar próximo dia com vaga →"
  const handleFindNextAvailableDay = async () => {
    if (!selectedDate || searchingNextAvailableDay) return;
    setSearchingNextAvailableDay(true);
    try {
      const [y, m, d] = selectedDate.split('-').map(Number);
      const startSearch = new Date(y, m - 1, d);
      startSearch.setHours(0, 0, 0, 0);

      const today = new Date();
      today.setHours(0, 0, 0, 0);

      let firstOpenFallback: { dateStr: string; diffFromToday: number } | null = null;

      for (let i = 1; i <= 14; i++) {
        const candidate = new Date(startSearch);
        candidate.setDate(startSearch.getDate() + i);
        candidate.setHours(0, 0, 0, 0);

        const diffFromToday = Math.round(
          (candidate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
        );
        if (diffFromToday > MAX_FUTURE_DAYS) break;

        const dow = candidate.getDay();
        const dayEntry = schedule.find((s) => Number(s.day_of_week) === dow);
        const anyStaffOpen = staffAvailabilities.some(
          (a) => Number(a.day_of_week) === dow && a.is_open
        );
        const isOpen =
          schedule.length === 0 && staffAvailabilities.length === 0
            ? true
            : Boolean(dayEntry?.is_open || anyStaffOpen);

        if (!isOpen) continue;

        const candidateStr = formatYMDLocal(candidate);
        if (!firstOpenFallback) {
          firstOpenFallback = { dateStr: candidateStr, diffFromToday };
        }

        const { slots } = await computeAvailableSlotsForDate(candidateStr);
        if (slots.length > 0) {
          setFullDays((prev) => {
            const next = new Set(prev);
            next.delete(candidateStr);
            return next;
          });
          setAvailableSlots(slots);
          setSelectedDate(candidateStr);
          setSelectedTime('');
          setWeekOffset(Math.min(MAX_WEEK_OFFSET, Math.max(0, Math.floor(diffFromToday / 7))));
          return;
        } else {
          setFullDays((prev) => new Set(prev).add(candidateStr));
        }
      }

      // Fallback direto para o próximo dia aberto da agenda se a varredura não retornar slots imediatamente
      if (firstOpenFallback) {
        if (firstOpenFallback.dateStr !== selectedDate) {
          setDateLoading(true);
          setAvailableSlots([]);
        }
        setSelectedDate(firstOpenFallback.dateStr);
        setSelectedTime('');
        setWeekOffset(
          Math.min(MAX_WEEK_OFFSET, Math.max(0, Math.floor(firstOpenFallback.diffFromToday / 7)))
        );
      } else {
        const nextDay = new Date(startSearch);
        nextDay.setDate(startSearch.getDate() + 1);
        nextDay.setHours(0, 0, 0, 0);
        const diffFromToday = Math.max(
          0,
          Math.round((nextDay.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
        );
        const nextDayStr = formatYMDLocal(nextDay);
        if (nextDayStr !== selectedDate) {
          setDateLoading(true);
          setAvailableSlots([]);
        }
        setSelectedDate(nextDayStr);
        setSelectedTime('');
        setWeekOffset(Math.min(MAX_WEEK_OFFSET, Math.floor(diffFromToday / 7)));
      }
    } finally {
      setSearchingNextAvailableDay(false);
    }
  };

  // Toggle service selection inline without jumping the page automatically
  const toggleService = (service: Service) => {
    setSelectedServices((prev) => {
      const exists = prev.some((s) => s.id === service.id);
      const next = exists ? prev.filter((s) => s.id !== service.id) : [...prev, service];
      if (next.length === 0) {
        setSelectedTime('');
      }
      return next;
    });
  };

  // Totals
  const totalDuration = useMemo(
    () => selectedServices.reduce((sum, s) => sum + (Number(s.duration) || 30), 0),
    [selectedServices]
  );

  const totalPrice = useMemo(
    () => selectedServices.reduce((sum, s) => sum + (Number(s.price) || 0), 0),
    [selectedServices]
  );

  const serviceNamesLabel = useMemo(
    () => selectedServices.map((s) => s.name).join(' + '),
    [selectedServices]
  );

  const estimatedEndTime = useMemo(() => {
    if (!selectedTime) return '';
    return toTimeStr(toMin(selectedTime) + totalDuration);
  }, [selectedTime, totalDuration]);

  // Realistic header status badge based on today's schedule and current time
  const shopStatusBadge = useMemo(() => {
    const now = new Date();
    const todayDow = now.getDay();
    const todayStr = formatYMDLocal(now);
    const nowMin = now.getHours() * 60 + now.getMinutes();

    const entry = schedule.find((s) => Number(s.day_of_week) === todayDow);
    const openStaffToday = staffAvailabilities.filter(
      (a) => Number(a.day_of_week) === todayDow && a.is_open
    );

    const isDayOpenInSchedule = Boolean(entry?.is_open || openStaffToday.length > 0);
    if (!isDayOpenInSchedule) {
      return {
        state: 'closed_today' as const,
        label: '🔴 Fechado hoje',
        className: 'bg-rose-500/10 text-rose-300 border-rose-500/25',
      };
    }

    let latestEndMin = 0;
    if (entry?.is_open) {
      const startMin = toMin(String(entry.start_time || '09:00').substring(0, 5));
      latestEndMin = Math.max(latestEndMin, parseEndTimeMin(entry.end_time, startMin));
    }
    openStaffToday.forEach((a) => {
      const stMin = toMin(String(a.start_time || '09:00').substring(0, 5));
      const etMin = parseEndTimeMin(a.end_time || '19:00', stMin);
      if (etMin > latestEndMin) latestEndMin = etMin;
    });

    const isShiftOver =
      (latestEndMin > 0 && nowMin + 20 >= latestEndMin) || fullDays.has(todayStr);

    if (isShiftOver) {
      return {
        state: 'closed_now' as const,
        label: '🌙 Fechado agora • Agende para amanhã',
        className: 'bg-amber-500/10 text-amber-300 border-amber-500/25',
      };
    }

    return {
      state: 'open_now' as const,
      label: '🟢 Aberto agora',
      className: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/25',
    };
  }, [schedule, staffAvailabilities, parseEndTimeMin, fullDays]);

  // Group available slots by shift (Manhã, Tarde, Noite)
  const shiftsData = useMemo(() => {
    const manha: string[] = [];
    const tarde: string[] = [];
    const noite: string[] = [];

    availableSlots.forEach((t) => {
      const h = parseInt(t.split(':')[0], 10);
      if (h < 12) manha.push(t);
      else if (h < 18) tarde.push(t);
      else noite.push(t);
    });

    return [
      { key: 'manha' as const, label: '☀️ Manhã', slots: manha },
      { key: 'tarde' as const, label: '🌤️ Tarde', slots: tarde },
      { key: 'noite' as const, label: '🌙 Noite', slots: noite },
    ];
  }, [availableSlots]);

  // Auto-select the first shift with available slots when slots update
  useEffect(() => {
    if (availableSlots.length === 0) return;
    const currentShiftObj = shiftsData.find((s) => s.key === activeShift);
    if (!currentShiftObj || currentShiftObj.slots.length === 0) {
      const firstAvailable = shiftsData.find((s) => s.slots.length > 0);
      if (firstAvailable) {
        setActiveShift(firstAvailable.key);
      }
    }
  }, [availableSlots, shiftsData, activeShift]);

  // Submit appointment with least-busy staff allocation + customer upsert + localStorage persistence
  const submitAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = clientName.trim().replace(/\s+/g, ' ');

    if (cleanName.length < 2) {
      setErrorMessage('Por favor, informe seu nome (mínimo 2 caracteres).');
      return;
    }

    const valPhone = validateBrazilianPhone(clientPhone);
    if (!valPhone.valid) {
      setErrorMessage(valPhone.message || 'Por favor, insira um WhatsApp válido com DDD.');
      return;
    }
    const phoneDigits = valPhone.digits;

    setIsSubmitting(true);
    setErrorMessage('');

    try {
      const targetBarbershopId = barbershopId || profile!.id;
      let finalStaffId: string = selectedStaff?.id || profile!.id;
      let finalStaffName: string =
        selectedStaff?.name || profile!.name || profile!.shop_name || 'Profissional';

      // Re-verify availability and allocate least-busy free staff member when "Qualquer um" is chosen
      const [sy, sm, sd] = selectedDate.split('-').map(Number);
      const dateObj = new Date(sy, sm - 1, sd);
      const dayOfWeek = dateObj.getDay();

      let currentDayQuery = supabase
        .from('appointments')
        .select('time, duration, staff_id')
        .eq('date', selectedDate)
        .not('status', 'in', '("cancelled","no-show")');

      if (barbershopId) {
        currentDayQuery = currentDayQuery.eq('barbershop_id', barbershopId);
      } else {
        currentDayQuery = currentDayQuery.eq('user_id', profile!.id);
      }

      const [dayAptsRes, breaksRes, blockedRes, unblockedRes] = await Promise.all([
        currentDayQuery,
        barbershopId
          ? supabase
              .from('weekly_breaks')
              .select('*')
              .eq('barbershop_id', barbershopId)
              .eq('day_of_week', dayOfWeek)
          : supabase
              .from('weekly_breaks')
              .select('*')
              .eq('user_id', profile!.id)
              .eq('day_of_week', dayOfWeek),
        barbershopId
          ? supabase
              .from('blocked_slots')
              .select('time, staff_id')
              .eq('barbershop_id', barbershopId)
              .eq('date', selectedDate)
          : supabase
              .from('blocked_slots')
              .select('time, staff_id')
              .eq('user_id', profile!.id)
              .eq('date', selectedDate),
        barbershopId
          ? supabase
              .from('unblocked_slots')
              .select('time, staff_id')
              .eq('barbershop_id', barbershopId)
              .eq('date', selectedDate)
          : supabase
              .from('unblocked_slots')
              .select('time, staff_id')
              .eq('user_id', profile!.id)
              .eq('date', selectedDate),
      ]);

      const dayApts = dayAptsRes.data || [];
      const allBreakRows = (breaksRes.data || []) as any[];
      const allBlockedRows = (blockedRes.data || []) as any[];
      const allUnblockedRows = (unblockedRes.data || []) as any[];

      const slotMin = toMin(selectedTime);
      const slotEndMin = slotMin + totalDuration;

      const slices: number[] = [];
      for (let m = slotMin; m < slotEndMin; m += 15) slices.push(m);

      const generalUnblockedSet = new Set<string>(
        allUnblockedRows
          .filter((u) => !u.staff_id && u.time)
          .map((u) => String(u.time).substring(0, 5))
      );

      const toBreakIv = (b: any): { startMin: number; endMin: number; staffId: string | null } | null => {
        if (!b) return null;
        if (typeof b === 'string') {
          const clean = b.trim();
          if (!clean) return null;
          if (clean.includes('-')) {
            const [p1, p2] = clean.split('-').map((s) => s.trim().substring(0, 5));
            const sMin = toMin(p1);
            const eMin = parseEndTimeMin(p2, sMin);
            return { startMin: sMin, endMin: eMin > sMin ? eMin : sMin + 30, staffId: null };
          }
          const sMin = toMin(clean.substring(0, 5));
          return { startMin: sMin, endMin: sMin + 30, staffId: null };
        }
        const rawStart = String(b.start_time || b.start || b.time || '').substring(0, 5);
        if (!rawStart) return null;
        const sMin = toMin(rawStart);
        let eMin = sMin + 30;
        const rawEnd = b.end_time || b.end;
        if (rawEnd) {
          eMin = parseEndTimeMin(rawEnd, sMin);
          if (eMin <= sMin) eMin = sMin + 30;
        }
        return { startMin: sMin, endMin: eMin, staffId: b.staff_id || null };
      };

      const checkCandidateStaffFree = (staffId: string): boolean => {
        const individualAvail = staffAvailabilities.find(
          (a) => a.staff_id === staffId && Number(a.day_of_week) === dayOfWeek
        );
        const dayConfig = schedule.find((s) => Number(s.day_of_week) === dayOfWeek);

        let effStart = dayConfig?.is_open ? toMin(dayConfig.start_time.substring(0, 5)) : 0;
        let effEnd = dayConfig?.is_open ? parseEndTimeMin(dayConfig.end_time, effStart) : 0;

        if (individualAvail) {
          if (!individualAvail.is_open) return false;
          effStart = toMin(String(individualAvail.start_time).substring(0, 5));
          effEnd = parseEndTimeMin(individualAvail.end_time, effStart);
        } else if (!dayConfig?.is_open) {
          return false;
        }

        if (slotMin < effStart || slotEndMin > effEnd) return false;

        // Collect all breaks for this candidate staff
        const staffBrks: Array<{ startMin: number; endMin: number; isGeneral: boolean }> = [];
        allBreakRows.forEach((b) => {
          if (b.staff_id === staffId) {
            const iv = toBreakIv(b);
            if (iv) staffBrks.push({ startMin: iv.startMin, endMin: iv.endMin, isGeneral: false });
          }
        });
        if (individualAvail && Array.isArray(individualAvail.breaks)) {
          individualAvail.breaks.forEach((bItem: any) => {
            const iv = toBreakIv(bItem);
            if (iv) staffBrks.push({ startMin: iv.startMin, endMin: iv.endMin, isGeneral: false });
          });
        }
        if (!individualAvail || staffBrks.length === 0) {
          allBreakRows.forEach((b) => {
            if (!b.staff_id) {
              const iv = toBreakIv(b);
              if (iv) staffBrks.push({ startMin: iv.startMin, endMin: iv.endMin, isGeneral: true });
            }
          });
        }

        const slotStartStr = toTimeStr(slotMin);
        const isSlotGenUnblocked = generalUnblockedSet.has(slotStartStr);
        const isSlotStaffUnblocked = allUnblockedRows.some(
          (u) => u.staff_id === staffId && String(u.time || '').substring(0, 5) === slotStartStr
        );

        for (const brk of staffBrks) {
          if (brk.isGeneral && isSlotGenUnblocked) continue;
          if (!brk.isGeneral && isSlotStaffUnblocked) continue;
          if (slotMin < brk.endMin && slotEndMin > brk.startMin) return false;
        }

        for (const sliceMin of slices) {
          const sliceStr = toTimeStr(sliceMin);
          if (!generalUnblockedSet.has(sliceStr)) {
            const genBlock = allBlockedRows.some((b) => {
              if (b.staff_id) return false;
              const bMin = toMin(String(b.time || '').substring(0, 5));
              return sliceMin >= bMin && sliceMin < bMin + 30;
            });
            if (genBlock) return false;

            const genBreak = staffBrks.some(
              (brk) => brk.isGeneral && sliceMin >= brk.startMin && sliceMin < brk.endMin
            );
            if (genBreak) return false;
          }

          const isStaffUnblocked = allUnblockedRows.some(
            (u) => u.staff_id === staffId && String(u.time || '').substring(0, 5) === sliceStr
          );
          if (!isStaffUnblocked) {
            const stBlock = allBlockedRows.some((b) => {
              if (b.staff_id !== staffId) return false;
              const bMin = toMin(String(b.time || '').substring(0, 5));
              return sliceMin >= bMin && sliceMin < bMin + 30;
            });
            if (stBlock) return false;

            const stBreak = staffBrks.some(
              (brk) => !brk.isGeneral && sliceMin >= brk.startMin && sliceMin < brk.endMin
            );
            if (stBreak) return false;
          }
        }

        const conflict = dayApts.some((apt: any) => {
          const aptStaffId = apt.staff_id || profile!.id;
          const targetId = staffId || profile!.id;
          if (aptStaffId !== targetId) return false;
          const aptMin = toMin(String(apt.time).substring(0, 5));
          const aptEndMin = aptMin + (Number(apt.duration) || 30);
          return slotMin < aptEndMin && slotEndMin > aptMin;
        });

        return !conflict;
      };

      if (!selectedStaff && staff.length > 0) {
        const freeCandidates = staff.filter((s) => checkCandidateStaffFree(s.id));
        if (freeCandidates.length === 0) {
          setErrorMessage('Este horário acabou de ser ocupado. Por favor, escolha outro horário.');
          setStep(1);
          return;
        }
        // Sort by fewest appointments on the day to distribute workload fairly
        freeCandidates.sort((a, b) => {
          const countA = dayApts.filter((apt: any) => (apt.staff_id || profile!.id) === a.id).length;
          const countB = dayApts.filter((apt: any) => (apt.staff_id || profile!.id) === b.id).length;
          return countA - countB;
        });

        finalStaffId = freeCandidates[0].id;
        finalStaffName = freeCandidates[0].name;
      } else if (selectedStaff) {
        if (!checkCandidateStaffFree(selectedStaff.id)) {
          setErrorMessage('Este horário acabou de ser ocupado. Por favor, escolha outro horário.');
          setStep(1);
          return;
        }
        finalStaffId = selectedStaff.id;
        finalStaffName = selectedStaff.name;
      }

      // 1. Try atomic RPC first (if accessible), then fallback to direct client queries
      let createdAppointmentId: string = '';
      let rpcSucceeded = false;

      try {
        const { data: rpcData, error: rpcErr } = await supabase.rpc('process_public_booking_atomic', {
          p_slug: (profile!.slug || slug || '').trim().toLowerCase(),
          p_client_name: cleanName,
          p_client_phone: phoneDigits,
          p_service_ids: selectedServices.map((s) => s.id),
          p_staff_id: finalStaffId,
          p_date: selectedDate,
          p_time: `${selectedTime}:00`,
          p_observation: observation.trim() || null,
        });

        if (!rpcErr && rpcData) {
          rpcSucceeded = true;
          createdAppointmentId = rpcData.appointment_id || String(Date.now());
          if (rpcData.staff_name) {
            finalStaffName = rpcData.staff_name;
          }
        }
      } catch {
        // Fallback to direct persistence below
      }

      if (!rpcSucceeded) {
        // 2. Mandatory Customer Upsert in `customers` table so client appears in Barber's Clientes tab
        try {
          const { data: existingCust } = await supabase
            .from('customers')
            .select('id, name, phone')
            .eq('barbershop_id', targetBarbershopId)
            .eq('phone', phoneDigits)
            .maybeSingle();

          if (existingCust?.id) {
            await supabase
              .from('customers')
              .update({ name: cleanName, updated_at: new Date().toISOString() })
              .eq('id', existingCust.id);
          } else {
            await supabase.from('customers').insert({
              barbershop_id: targetBarbershopId,
              user_id: profile!.id,
              name: cleanName,
              phone: phoneDigits,
              cut_count: 0,
              no_show_count: 0,
              total_visits: 0,
              total_spent: 0,
            });
          }
        } catch (custErr) {
          console.warn('[AGENDAMENTO PUBLICO] Aviso ao sincronizar cliente:', custErr);
        }

        // 3. Insert Appointment with real allocated staff_id
        const { data: insertedApt, error: insertError } = await supabase
          .from('appointments')
          .insert({
            barbershop_id: targetBarbershopId,
            user_id: profile!.id,
            created_by: null,
            staff_id: finalStaffId,
            client_name: cleanName,
            phone: phoneDigits,
            service: serviceNamesLabel,
            price: totalPrice,
            duration: totalDuration,
            date: selectedDate,
            time: `${selectedTime}:00`,
            status: 'pending',
            observation: observation.trim() || null,
            is_exceptional: false,
          })
          .select('id')
          .maybeSingle();

        if (insertError) {
          if (
            insertError.code === '23505' ||
            insertError.message.includes('SLOT_OCCUPIED') ||
            insertError.message.includes('unique') ||
            insertError.message.includes('overlapping')
          ) {
            setErrorMessage('Este horário acabou de ser ocupado. Escolha outro horário.');
            setStep(1);
            return;
          }
          setErrorMessage('Erro ao confirmar agendamento. Tente novamente.');
          return;
        }

        createdAppointmentId = insertedApt?.id || String(Date.now());

        // 4. Create Operational Notification for the Barbershop (if trigger didn't already create it)
        const formattedShortDate = selectedDate.split('-').reverse().slice(0, 2).join('/');
        const notifDataPayload = {
          appointment_id: createdAppointmentId,
          date: selectedDate,
          time: selectedTime,
          client_name: cleanName,
          client_phone: phoneDigits,
          staff_id: finalStaffId,
          staff_name: finalStaffName,
          service_name: serviceNamesLabel,
          price: totalPrice,
        };
        supabase
          .from('notifications')
          .select('id, data, type')
          .eq('barbershop_id', targetBarbershopId)
          .gte('created_at', new Date(Date.now() - 10000).toISOString())
          .limit(5)
          .then(async ({ data: existingRows }) => {
            const alreadyNotified = (existingRows || []).some(
              (r: any) =>
                (r.data?.appointment_id === createdAppointmentId ||
                  r.data?.appointmentId === createdAppointmentId) &&
                ['new_appointment', 'appointment_created', 'appointment_confirmed'].includes(r.type)
            );
            if (!alreadyNotified) {
              const { error: nErr } = await supabase.from('notifications').insert({
                barbershop_id: targetBarbershopId,
                staff_id: finalStaffId,
                user_id: profile!.id,
                type: 'new_appointment',
                title: '📅 Novo agendamento!',
                body: `${cleanName} agendou ${serviceNamesLabel} para ${formattedShortDate} às ${selectedTime} (${finalStaffName})`,
                data: notifDataPayload,
                read: false,
              });
              if (nErr && String(nErr.message || '').includes('staff_id')) {
                await supabase.from('notifications').insert({
                  barbershop_id: targetBarbershopId,
                  user_id: profile!.id,
                  type: 'new_appointment',
                  title: '📅 Novo agendamento!',
                  body: `${cleanName} agendou ${serviceNamesLabel} para ${formattedShortDate} às ${selectedTime} (${finalStaffName})`,
                  data: notifDataPayload,
                  read: false,
                });
              }
            }
          })
          .catch(() => {});
      }

      // 5. Save Client Info & Active Booking in localStorage
      setAssignedStaffName(finalStaffName);
      const finalBookingId = createdAppointmentId || String(Date.now());
      setLastCreatedBookingId(finalBookingId);
      setConfirmCancelBookingId(null);

      try {
        localStorage.setItem(
          CLIENT_INFO_STORAGE_KEY,
          JSON.stringify({ name: cleanName, phone: clientPhone })
        );

        const newBookingRecord: ActiveLocalBooking = {
          id: finalBookingId,
          slug: profile!.slug || slug || '',
          shopName: profile!.shop_name || profile!.name,
          shopPhone: profile!.phone || undefined,
          shopAddress: profile!.address || undefined,
          servicesLabel: serviceNamesLabel,
          totalPrice,
          totalDuration,
          date: selectedDate,
          time: selectedTime,
          endTime: toTimeStr(toMin(selectedTime) + totalDuration),
          staffName: finalStaffName,
          clientName: cleanName,
          clientPhone,
          createdAt: Date.now(),
        };

        const rawExisting = localStorage.getItem(ACTIVE_BOOKINGS_STORAGE_KEY);
        const existingList: ActiveLocalBooking[] = rawExisting ? JSON.parse(rawExisting) : [];
        const updatedList = [
          newBookingRecord,
          ...(Array.isArray(existingList) ? existingList : []).filter(
            (b) => !(b.date === selectedDate && b.time === selectedTime && b.slug === newBookingRecord.slug)
          ),
        ].slice(0, 10);

        localStorage.setItem(ACTIVE_BOOKINGS_STORAGE_KEY, JSON.stringify(updatedList));
        refreshLocalBookings();
      } catch {}

      setStep(5);
    } catch (err) {
      console.error(err);
      setErrorMessage('Erro ao agendar, tente novamente.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Cancel an active booking (2-click safety confirmation)
  const handleCancelBooking = async (bookingToCancel: {
    id?: string;
    date: string;
    time: string;
    clientPhone?: string;
  }) => {
    if (isCancellingBooking) return;
    setIsCancellingBooking(true);
    try {
      const targetShopId = barbershopId || profile?.id;
      const isUuid =
        bookingToCancel.id &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(bookingToCancel.id);

      let cancelledAptRow: any = null;

      if (isUuid) {
        const { data: updatedRow } = await supabase
          .from('appointments')
          .update({ status: 'cancelled' })
          .eq('id', bookingToCancel.id!)
          .select('id, barbershop_id, staff_id, client_name, phone, service, price, date, time')
          .maybeSingle();
        cancelledAptRow = updatedRow;
      } else if (targetShopId) {
        const { data: updatedRow } = await supabase
          .from('appointments')
          .update({ status: 'cancelled' })
          .eq('barbershop_id', targetShopId)
          .eq('date', bookingToCancel.date)
          .eq('time', `${bookingToCancel.time.substring(0, 5)}:00`)
          .select('id, barbershop_id, staff_id, client_name, phone, service, price, date, time')
          .maybeSingle();
        cancelledAptRow = updatedRow;
      }

      // Garantir que a notificação de cancelamento exista caso a trigger SQL ainda não esteja ativa no banco remoto
      if (targetShopId) {
        try {
          const aptId = cancelledAptRow?.id || bookingToCancel.id || '';
          const cancelDate = String(cancelledAptRow?.date || bookingToCancel.date).substring(0, 10);
          const cancelTime = String(cancelledAptRow?.time || bookingToCancel.time).substring(0, 5);
          const cancelShortDate = cancelDate.split('-').reverse().slice(0, 2).join('/');
          const cancelClientName = cancelledAptRow?.client_name || clientName.trim() || 'Cliente';
          const cancelPhone =
            cancelledAptRow?.phone ||
            (bookingToCancel.clientPhone || clientPhone || '').replace(/\D/g, '');
          const cancelService =
            cancelledAptRow?.service || serviceNamesLabel || 'o atendimento';
          const cancelStaffId = cancelledAptRow?.staff_id || selectedStaff?.id || null;
          const cancelStaffName =
            (cancelStaffId && staff.find((s) => s.id === cancelStaffId)?.name) ||
            assignedStaffName ||
            selectedStaff?.name ||
            null;

          const { data: recentNotifs } = await supabase
            .from('notifications')
            .select('id, type, data')
            .eq('barbershop_id', targetShopId)
            .eq('type', 'appointment_cancelled')
            .gte('created_at', new Date(Date.now() - 10000).toISOString())
            .limit(5);

          const alreadyHasCancelNotif = (recentNotifs || []).some((r: any) => {
            if (aptId && (r.data?.appointment_id === aptId || r.data?.appointmentId === aptId)) {
              return true;
            }
            return r.data?.date === cancelDate && r.data?.time === cancelTime;
          });

          if (!alreadyHasCancelNotif) {
            const cancelDataPayload = {
              appointment_id: aptId || undefined,
              date: cancelDate,
              time: cancelTime,
              client_name: cancelClientName,
              client_phone: cancelPhone,
              staff_id: cancelStaffId,
              staff_name: cancelStaffName,
              service_name: cancelService,
              price: cancelledAptRow?.price ?? totalPrice,
            };
            const cancelBody = `${cancelClientName} cancelou ${cancelService} do dia ${cancelShortDate} às ${cancelTime}${
              cancelStaffName ? ` (${cancelStaffName})` : ''
            }`;

            const { error: insErr } = await supabase.from('notifications').insert({
              barbershop_id: targetShopId,
              staff_id: cancelStaffId,
              user_id: profile?.id || targetShopId,
              type: 'appointment_cancelled',
              title: '⚠️ Agendamento cancelado',
              body: cancelBody,
              data: cancelDataPayload,
              read: false,
            });

            if (insErr && String(insErr.message || '').includes('staff_id')) {
              await supabase.from('notifications').insert({
                barbershop_id: targetShopId,
                user_id: profile?.id || targetShopId,
                type: 'appointment_cancelled',
                title: '⚠️ Agendamento cancelado',
                body: cancelBody,
                data: cancelDataPayload,
                read: false,
              });
            }
          }
        } catch {
          // Ignorar erro silenciosamente caso a trigger já tenha processado
        }
      }

      // Remove from localStorage
      try {
        const rawExisting = localStorage.getItem(ACTIVE_BOOKINGS_STORAGE_KEY);
        if (rawExisting) {
          const parsed: ActiveLocalBooking[] = JSON.parse(rawExisting);
          const filtered = (Array.isArray(parsed) ? parsed : []).filter(
            (b) =>
              !(
                (bookingToCancel.id && b.id === bookingToCancel.id) ||
                (b.date === bookingToCancel.date && b.time === bookingToCancel.time)
              )
          );
          localStorage.setItem(ACTIVE_BOOKINGS_STORAGE_KEY, JSON.stringify(filtered));
        }
      } catch {}

      refreshLocalBookings();
      setConfirmCancelBookingId(null);
      setShowActiveBookingModal(false);
      setSelectedTime('');
      setCancelNoticeMessage('Agendamento cancelado com sucesso. O horário foi liberado.');
      setTimeout(() => setCancelNoticeMessage(''), 5000);

      // Refresh slots for current date if loaded
      if (selectedDate) {
        const { slots } = await computeAvailableSlotsForDate(selectedDate);
        setAvailableSlots(slots);
        setFullDays((prev) => {
          const next = new Set(prev);
          if (slots.length === 0) next.add(selectedDate);
          else next.delete(selectedDate);
          return next;
        });
      }

      setStep(1);
    } catch (err) {
      console.error('[handleCancelBooking] Erro ao cancelar agendamento:', err);
    } finally {
      setIsCancellingBooking(false);
    }
  };

  // Build WhatsApp URL for receipt (clean formatting without corrupted characters)
  const buildWhatsAppReceiptUrl = (booking: {
    shopPhone?: string | null;
    servicesLabel: string;
    date: string;
    time: string;
    staffName: string;
    clientName: string;
    totalPrice?: number;
  }) => {
    const formattedDate = booking.date.split('-').reverse().join('/');
    const priceValue = booking.totalPrice !== undefined ? booking.totalPrice : totalPrice;
    const totalPriceFormatted = Number(priceValue || 0)
      .toFixed(2)
      .replace('.', ',');

    const rawMessage = [
      `Olá! Acabei de agendar pelo *Meu Corte*:`,
      ``,
      `• *Serviço:* ${booking.servicesLabel}`,
      `• *Data:* ${formattedDate} às ${booking.time}`,
      `• *Profissional:* ${booking.staffName}`,
      `• *Valor:* R$ ${totalPriceFormatted}`,
      `• *Cliente:* ${booking.clientName}`,
    ].join('\n');

    const rawPhone = String(booking.shopPhone || profile?.phone || '').replace(/\D/g, '');
    let cleanShopPhone = '';
    if (rawPhone.length === 10 || rawPhone.length === 11) {
      cleanShopPhone = `55${rawPhone}`;
    } else if (rawPhone.length >= 12 && rawPhone.startsWith('55')) {
      cleanShopPhone = rawPhone;
    } else if (rawPhone.length >= 10) {
      cleanShopPhone = `55${rawPhone}`;
    }

    if (cleanShopPhone) {
      return `https://api.whatsapp.com/send?phone=${cleanShopPhone}&text=${encodeURIComponent(rawMessage)}`;
    }
    return `https://api.whatsapp.com/send?text=${encodeURIComponent(rawMessage)}`;
  };

  // Build Google Calendar URL
  const buildGoogleCalendarUrl = (booking: {
    servicesLabel: string;
    shopName: string;
    date: string;
    time: string;
    duration: number;
    staffName: string;
  }) => {
    const pad = (n: number) => String(n).padStart(2, '0');
    const [startH, startM] = booking.time.split(':').map(Number);
    const [yyyy, mm, dd] = booking.date.split('-').map(Number);

    const start = new Date(yyyy, mm - 1, dd, startH, startM);
    const end = new Date(start.getTime() + booking.duration * 60000);

    const fmt = (d: Date) =>
      `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}` +
      `T${pad(d.getHours())}${pad(d.getMinutes())}00`;

    return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(
      `${booking.servicesLabel} — ${booking.shopName}`
    )}&dates=${fmt(start)}/${fmt(end)}&ctz=America/Sao_Paulo&details=${encodeURIComponent(
      `Profissional: ${booking.staffName}\nAgendado via Meu Corte`
    )}`;
  };

  // Calendar limits (Today up to +90 days)
  const calendarBounds = useMemo(() => {
    const minDate = new Date();
    minDate.setHours(0, 0, 0, 0);
    const maxDate = new Date(minDate);
    maxDate.setDate(minDate.getDate() + MAX_FUTURE_DAYS);
    return { minDate, maxDate };
  }, []);

  const canGoPrevMonth =
    modalYearMonth.year > calendarBounds.minDate.getFullYear() ||
    (modalYearMonth.year === calendarBounds.minDate.getFullYear() &&
      modalYearMonth.month > calendarBounds.minDate.getMonth());

  const canGoNextMonth =
    modalYearMonth.year < calendarBounds.maxDate.getFullYear() ||
    (modalYearMonth.year === calendarBounds.maxDate.getFullYear() &&
      modalYearMonth.month < calendarBounds.maxDate.getMonth());

  // Loading state
  if (step === 0) {
    return (
      <div className="min-h-screen bg-[#0F1E35] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-[#F59E0B]" />
      </div>
    );
  }

  // Error / Invalid slug state
  if (step === 6 || !profile) {
    return (
      <div className="min-h-screen bg-[#0F1E35] flex flex-col items-center justify-center p-6 text-center">
        <div className="w-16 h-16 bg-[#162642] rounded-full flex items-center justify-center mb-4 border border-white/10">
          <AlertTriangle className="w-8 h-8 text-[#F59E0B]" />
        </div>
        <h1 className="text-xl font-black text-white mb-2">Link inválido</h1>
        <p className="text-slate-400 text-sm">
          Este estabelecimento não foi encontrado ou o link de agendamento expirou.
        </p>
      </div>
    );
  }

  const nextActiveBooking = activeBookings[0] || null;

  return (
    <div className="min-h-screen bg-[#0F1E35] text-white w-full selection:bg-[#F59E0B]/30">
      {/* HEADER DE NAVEGAÇÃO FIXO NO TOPO QUANDO ESTIVER NO PASSO 2 (step === 4) */}
      {step === 4 && (
        <div className="sticky top-0 z-30 bg-[#0F1E35]/95 backdrop-blur-md border-b border-white/10">
          <div className="max-w-[480px] mx-auto w-full py-2.5 px-4 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                scrollToDateOnBackRef.current = false;
                setErrorMessage('');
                setStep(1);
              }}
              className="flex items-center gap-2 text-sm font-bold text-white bg-white/10 hover:bg-white/15 px-3.5 py-2 rounded-xl transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-4 h-4 text-amber-400" />
              <span>Voltar</span>
            </button>

            <div className="flex items-center gap-2 shrink-0 whitespace-nowrap">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-300 whitespace-nowrap">
                Confirmar Reserva
              </span>
              <span className="px-2 py-0.5 rounded-md bg-[#F59E0B]/15 border border-[#F59E0B]/30 text-[11px] font-black text-[#F59E0B] whitespace-nowrap">
                2/2
              </span>
            </div>
          </div>
        </div>
      )}

      <div
        className={`max-w-[480px] mx-auto w-full px-4 ${
          step === 1 ? 'pt-4 pb-28' : 'pt-3 pb-4'
        }`}
      >
        {/* Aviso caso um agendamento tenha acabado de ser cancelado */}
        {cancelNoticeMessage && (
          <div className="mb-4 p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-bold flex items-center justify-between gap-2">
            <span>✓ {cancelNoticeMessage}</span>
            <button
              type="button"
              onClick={() => setCancelNoticeMessage('')}
              className="text-emerald-300/70 hover:text-emerald-200 cursor-pointer"
            >
              <X size={14} />
            </button>
          </div>
        )}

        {/* A. CABEÇALHO PREMIUM DA BARBEARIA (Visível no Passo 1) */}
        {step === 1 && (
          <header className="bg-[#162642]/90 border border-white/10 rounded-2xl p-3.5 mb-4 shadow-[0_8px_24px_rgba(0,0,0,0.28)]">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-full bg-[#0F1E35] shrink-0 flex items-center justify-center text-[#F59E0B] border-2 border-[#F59E0B] overflow-hidden p-0.5">
                <div className="w-full h-full rounded-full overflow-hidden flex items-center justify-center">
                  {profile.logo || profile.photo ? (
                    <img
                      referrerPolicy="no-referrer"
                      src={profile.logo || profile.photo!}
                      alt={profile.shop_name || profile.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <User size={22} className="text-[#F59E0B]" />
                  )}
                </div>
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <h1 className="text-base sm:text-lg font-black text-white truncate">
                    {profile.shop_name || profile.name}
                  </h1>

                  <span
                    className={`shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wide border ${shopStatusBadge.className}`}
                  >
                    <span>{shopStatusBadge.label}</span>
                  </span>
                </div>

                <div className="flex items-center gap-2.5 mt-0.5 flex-wrap">
                  {profile.description && (
                    <p className="text-xs text-slate-300 font-medium truncate max-w-[200px]">
                      {profile.description}
                    </p>
                  )}
                  {profile.instagram && (
                    <a
                      href={`https://instagram.com/${profile.instagram.replace('@', '')}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-[#F59E0B] font-bold hover:underline"
                    >
                      <Instagram size={13} />
                      <span>
                        {profile.instagram.startsWith('@')
                          ? profile.instagram
                          : `@${profile.instagram}`}
                      </span>
                    </a>
                  )}
                </div>
              </div>
            </div>

            {/* Botão rápido se o cliente já tiver agendamento futuro salvo neste aparelho */}
            {nextActiveBooking && (
              <button
                type="button"
                onClick={() => {
                  setConfirmCancelBookingId(null);
                  setShowActiveBookingModal(true);
                }}
                className="mt-3 w-full py-2 px-3 rounded-xl bg-[#F59E0B]/12 hover:bg-[#F59E0B]/20 border border-[#F59E0B]/30 flex items-center justify-between gap-2 transition-all active:scale-[0.99] cursor-pointer"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-xs font-extrabold text-[#F59E0B] truncate">
                    📅 Ver meu agendamento ativo ({formatFriendlyDate(nextActiveBooking.date)} às{' '}
                    {nextActiveBooking.time})
                  </span>
                </div>
                <ChevronRight size={15} className="text-[#F59E0B] shrink-0" />
              </button>
            )}
          </header>
        )}

        {/* B. PASSO 1: SELEÇÃO INLINE PROGRESSIVA */}
        {step === 1 && (
          <div className="space-y-6 animate-in fade-in duration-200">
            {/* 1º — Escolha do Profissional (Grid 3 Colunas 100% Visível) */}
            {staff.length > 1 && (
              <section>
                <div className="flex items-center justify-between mb-2.5">
                  <span className="text-xs font-extrabold text-slate-300 uppercase tracking-wider">
                    1. Profissional
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (selectedStaff !== null) {
                        setDateLoading(true);
                        setAvailableSlots([]);
                      }
                      setSelectedStaff(null);
                      setSelectedTime('');
                    }}
                    className={`p-3 rounded-2xl flex flex-col items-center text-center gap-1.5 border transition-all cursor-pointer ${
                      !selectedStaff
                        ? 'bg-[#F59E0B]/15 border-[#F59E0B] text-white shadow-[0_4px_14px_rgba(245,158,11,0.18)]'
                        : 'bg-[#162642] border-white/10 text-slate-300 hover:border-white/20'
                    }`}
                  >
                    <div className="relative">
                      <div
                        className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 ${
                          !selectedStaff
                            ? 'bg-[#F59E0B] text-[#0F1E35]'
                            : 'bg-white/10 text-slate-300'
                        }`}
                      >
                        <Users size={19} />
                      </div>
                      <span className="w-3 h-3 rounded-full bg-emerald-400 border-2 border-[#0F1E35] absolute -bottom-0.5 -right-0.5" />
                    </div>
                    <p className="text-xs font-bold text-white truncate w-full">Qualquer um</p>
                    <p className="text-[10px] text-emerald-400 font-bold leading-none">
                      Mais rápido
                    </p>
                  </button>

                  {staff.map((s: any) => {
                    const isSelected = selectedStaff?.id === s.id;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => {
                          if (selectedStaff?.id !== s.id) {
                            setDateLoading(true);
                            setAvailableSlots([]);
                          }
                          setSelectedStaff(s);
                          setSelectedTime('');
                        }}
                        className={`p-3 rounded-2xl flex flex-col items-center text-center gap-1.5 border transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-[#F59E0B]/15 border-[#F59E0B] text-white shadow-[0_4px_14px_rgba(245,158,11,0.18)]'
                            : 'bg-[#162642] border-white/10 text-slate-300 hover:border-white/20'
                        }`}
                      >
                        <div className="relative">
                          <div
                            className={`w-11 h-11 rounded-full bg-[#0F1E35] shrink-0 flex items-center justify-center text-[#F59E0B] border overflow-hidden ${
                              isSelected ? 'border-[#F59E0B]' : 'border-white/15'
                            }`}
                          >
                            {s.photo ? (
                              <img
                                referrerPolicy="no-referrer"
                                src={s.photo}
                                alt={s.name}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <User size={18} />
                            )}
                          </div>
                          <span className="w-3 h-3 rounded-full bg-emerald-400 border-2 border-[#0F1E35] absolute -bottom-0.5 -right-0.5" />
                        </div>
                        <p className="text-xs font-bold text-white truncate w-full">{s.name}</p>
                        <p className="text-[10px] text-emerald-400 font-bold leading-none">
                          Disponível
                        </p>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {/* 2º — Escolha de Serviços DIRETO NA TELA (Zero Bottom Sheets) */}
            <section>
              <div className="flex items-center justify-between mb-2.5">
                <span className="text-xs font-extrabold text-slate-300 uppercase tracking-wider">
                  {staff.length > 1 ? '2. Escolha os Serviços' : '1. Escolha os Serviços'}
                </span>
                {selectedServices.length > 0 && (
                  <span className="text-[11px] font-bold text-[#F59E0B]">
                    {selectedServices.length}{' '}
                    {selectedServices.length === 1 ? 'selecionado' : 'selecionados'}
                  </span>
                )}
              </div>

              {services.length === 0 ? (
                <div className="bg-[#162642] border border-white/10 rounded-2xl p-6 text-center">
                  <p className="text-sm text-slate-300 font-semibold">
                    Nenhum serviço cadastrado no momento.
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {services.map((service) => {
                    const isSelected = selectedServices.some((s) => s.id === service.id);
                    return (
                      <button
                        key={service.id}
                        type="button"
                        onClick={() => toggleService(service)}
                        className={`w-full p-3.5 rounded-2xl border flex items-center justify-between gap-3 transition-all text-left active:scale-[0.99] cursor-pointer ${
                          isSelected
                            ? 'bg-[#F59E0B]/12 border-[#F59E0B] shadow-[0_4px_16px_rgba(245,158,11,0.12)]'
                            : 'bg-[#162642] border-white/10 hover:border-white/20'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-bold text-white truncate">{service.name}</p>
                          <div className="flex items-center gap-2.5 mt-1 text-xs">
                            <span className="inline-flex items-center gap-1 text-slate-300 font-medium">
                              <Clock size={12} className="text-slate-400" />
                              <span>⏱ {service.duration} min</span>
                            </span>
                            <span className="text-white/20">•</span>
                            <span
                              className={`font-black ${
                                isSelected ? 'text-[#F59E0B]' : 'text-amber-400/90'
                              }`}
                            >
                              {formatCurrency(service.price)}
                            </span>
                          </div>
                        </div>

                        <div
                          className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-all ${
                            isSelected
                              ? 'bg-[#F59E0B] text-[#0F1E35] shadow-md shadow-[#F59E0B]/30'
                              : 'bg-[#0F1E35] text-slate-300 border border-white/15'
                          }`}
                        >
                          {isSelected ? (
                            <Check size={16} strokeWidth={3} />
                          ) : (
                            <Plus size={16} strokeWidth={2.5} />
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>

            {/* 3º — Escolha da Data (Tira Semanal + Calendário Mensal com Limite de 90 dias) */}
            {selectedServices.length > 0 && (
              <section
                ref={dateSectionRef}
                className="pt-1 animate-in fade-in slide-in-from-bottom-2 duration-200"
              >
                <div className="flex items-center justify-between mb-2.5">
                  <span className="text-xs font-extrabold text-slate-300 uppercase tracking-wider">
                    {staff.length > 1 ? '3. Data' : '2. Data'}
                  </span>

                  <div className="flex items-center gap-2">
                    {weekOffset > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setWeekOffset(0);
                          const openDate = findFirstOpenDate(schedule);
                          if (openDate !== selectedDate) {
                            setDateLoading(true);
                            setAvailableSlots([]);
                          }
                          setSelectedDate(openDate);
                          setSelectedTime('');
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[#F59E0B]/15 border border-[#F59E0B]/30 text-[#F59E0B] text-[11px] font-bold hover:bg-[#F59E0B]/25 transition-colors cursor-pointer"
                      >
                        Hoje
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        if (selectedDate) {
                          const [y, m] = selectedDate.split('-').map(Number);
                          setModalYearMonth({ year: y, month: m - 1 });
                        }
                        setShowCalendarModal(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#162642] border border-white/10 text-xs font-bold text-slate-200 hover:border-white/25 transition-colors cursor-pointer"
                    >
                      <CalendarDays size={13} className="text-[#F59E0B]" />
                      <span>
                        {(() => {
                          const today = new Date();
                          today.setHours(0, 0, 0, 0);
                          const start = new Date(today);
                          start.setDate(today.getDate() + weekOffset * 7);
                          const centralDay = new Date(start);
                          centralDay.setDate(start.getDate() + 3);
                          const monthStr = centralDay.toLocaleDateString('pt-BR', {
                            month: 'short',
                          });
                          return `${
                            monthStr.charAt(0).toUpperCase() + monthStr.slice(1).replace('.', '')
                          } ${centralDay.getFullYear()}`;
                        })()}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Navegação da Tira de 7 Dias */}
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setWeekOffset((prev) => Math.max(0, prev - 1))}
                    disabled={weekOffset === 0}
                    className={`w-8 h-16 flex items-center justify-center rounded-xl border border-white/10 bg-[#162642] shrink-0 transition-all cursor-pointer ${
                      weekOffset === 0
                        ? 'opacity-25 pointer-events-none'
                        : 'text-white hover:bg-white/10 active:scale-95'
                    }`}
                    aria-label="Semana anterior"
                  >
                    <ChevronLeft size={16} />
                  </button>

                  <div
                    className="flex-1 overflow-hidden"
                    onTouchStart={(e) => {
                      touchStartX.current = e.touches[0].clientX;
                    }}
                    onTouchEnd={(e) => {
                      const diff = touchStartX.current - e.changedTouches[0].clientX;
                      if (Math.abs(diff) < 50) return;
                      if (diff > 0 && weekOffset < MAX_WEEK_OFFSET) {
                        setWeekOffset((prev) => prev + 1);
                      } else if (diff < 0 && weekOffset > 0) {
                        setWeekOffset((prev) => prev - 1);
                      }
                    }}
                  >
                    <div key={weekOffset} className="grid grid-cols-7 gap-1.5">
                      {(() => {
                        const today = new Date();
                        today.setHours(0, 0, 0, 0);
                        const start = new Date(today);
                        start.setDate(today.getDate() + weekOffset * 7);

                        const items = [];
                        for (let i = 0; i < 7; i++) {
                          const d = new Date(start);
                          d.setDate(start.getDate() + i);

                          const dateStr = formatYMDLocal(d);
                          const isToday = d.getTime() === today.getTime();
                          const isPast = d.getTime() < today.getTime();
                          const isBeyondMax = d.getTime() > calendarBounds.maxDate.getTime();
                          const dow = d.getDay();
                          const dayEntry = schedule.find((sch) => sch.day_of_week === dow);
                          const anyStaffOpen = staffAvailabilities.some(
                            (a) => a.day_of_week === dow && a.is_open
                          );
                          const isOpen = Boolean(dayEntry?.is_open || anyStaffOpen);
                          const isDisabled = isPast || isBeyondMax || !isOpen;
                          const isFull = fullDays.has(dateStr);
                          const isSelected = selectedDate === dateStr;

                          const w = isToday
                            ? 'HOJE'
                            : ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'][dow];

                          items.push(
                            <button
                              key={dateStr}
                              type="button"
                              disabled={isDisabled}
                              onClick={() => {
                                if (dateStr !== selectedDate) {
                                  setDateLoading(true);
                                  setAvailableSlots([]);
                                }
                                setSelectedDate(dateStr);
                                setSelectedTime('');
                              }}
                              className={`h-16 rounded-xl flex flex-col items-center justify-center gap-0.5 transition-all relative cursor-pointer ${
                                isDisabled
                                  ? 'opacity-25 pointer-events-none bg-[#162642]/40 border border-white/5'
                                  : isSelected
                                  ? 'bg-[#F59E0B] text-[#0F1E35] font-black shadow-[0_4px_14px_rgba(245,158,11,0.35)]'
                                  : isFull
                                  ? 'opacity-45 bg-[#162642] border border-white/10'
                                  : 'bg-[#162642] border border-white/10 text-white hover:border-white/25 active:scale-95'
                              }`}
                            >
                              <span
                                className={`text-[9px] uppercase font-extrabold tracking-tight ${
                                  isSelected ? 'text-[#0F1E35]' : 'text-slate-400'
                                }`}
                              >
                                {w}
                              </span>
                              <span
                                className={`text-base font-black leading-none ${
                                  isSelected ? 'text-[#0F1E35]' : 'text-white'
                                }`}
                              >
                                {d.getDate()}
                              </span>
                              {isToday && !isSelected && (
                                <span className="w-1 h-1 rounded-full bg-[#F59E0B] absolute bottom-1.5" />
                              )}
                            </button>
                          );
                        }
                        return items;
                      })()}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setWeekOffset((prev) => Math.min(MAX_WEEK_OFFSET, prev + 1))}
                    disabled={weekOffset >= MAX_WEEK_OFFSET}
                    className={`w-8 h-16 flex items-center justify-center rounded-xl border border-white/10 bg-[#162642] shrink-0 transition-all cursor-pointer ${
                      weekOffset >= MAX_WEEK_OFFSET
                        ? 'opacity-25 pointer-events-none'
                        : 'text-white hover:bg-white/10 active:scale-95'
                    }`}
                    aria-label="Próxima semana"
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              </section>
            )}

            {/* 4º — Grade de Horários DIRETO NA TELA (Zero Bottom Sheets) */}
            {selectedServices.length > 0 && selectedDate && (
              <section
                ref={timeSectionRef}
                className="pt-1 animate-in fade-in slide-in-from-bottom-2 duration-200"
              >
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-extrabold text-slate-300 uppercase tracking-wider">
                    {staff.length > 1 ? '4. Horários Disponíveis' : '3. Horários Disponíveis'}
                  </span>
                  <span className="text-xs font-bold text-slate-400">
                    {formatFriendlyDate(selectedDate)}
                  </span>
                </div>

                {dateLoading ? (
                  <div className="grid grid-cols-4 gap-2">
                    {Array.from({ length: 8 }).map((_, idx) => (
                      <div
                        key={idx}
                        className="h-10 rounded-xl bg-white/5 animate-pulse border border-white/5"
                      />
                    ))}
                  </div>
                ) : availableSlots.length === 0 ? (
                  <div className="bg-[#162642] border border-white/10 rounded-2xl p-5 text-center space-y-3">
                    <div className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center mx-auto text-slate-400">
                      <Clock size={18} />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-white">
                        Nenhum horário livre para esta data
                      </p>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Para a duração de {totalDuration} min não há janelas livres neste dia.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={searchingNextAvailableDay}
                      onClick={handleFindNextAvailableDay}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#F59E0B] text-[#0F1E35] font-black text-xs hover:bg-[#F59E0B]/90 transition-all active:scale-95 cursor-pointer"
                    >
                      {searchingNextAvailableDay ? (
                        <>
                          <Loader2 size={14} className="animate-spin" />
                          <span>Buscando...</span>
                        </>
                      ) : (
                        <span>Procurar próximo dia com vaga →</span>
                      )}
                    </button>
                  </div>
                ) : (
                  <div>
                    {/* Seletor de Turno em Pílulas (Manhã | Tarde | Noite) */}
                    <div className="grid grid-cols-3 gap-2 mb-3">
                      {shiftsData.map((shift) => {
                        const count = shift.slots.length;
                        const isDisabled = count === 0;
                        const isSelected = activeShift === shift.key && !isDisabled;
                        return (
                          <button
                            key={shift.key}
                            type="button"
                            disabled={isDisabled}
                            onClick={() => setActiveShift(shift.key)}
                            className={`h-9 px-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1 border transition-all cursor-pointer ${
                              isDisabled
                                ? 'bg-[#162642]/40 border-white/5 text-slate-500 opacity-45 cursor-not-allowed'
                                : isSelected
                                ? 'bg-[#F59E0B]/15 border-[#F59E0B] text-[#F59E0B] shadow-[0_4px_12px_rgba(245,158,11,0.18)]'
                                : 'bg-[#162642] border-white/10 text-slate-300 hover:border-white/25'
                            }`}
                          >
                            <span className="truncate">
                              {shift.label} ({count})
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Grade 4 Colunas apenas com os horários do turno ativo (com filtro inteligente de 30 em 30 min quando > 12 horários) */}
                    {(() => {
                      const currentShiftSlots =
                        shiftsData.find((s) => s.key === activeShift)?.slots || [];
                      const allShiftSlotsSet = new Set(currentShiftSlots);
                      const hasManySlots = currentShiftSlots.length > 12;

                      // Quando houver > 12 horários e não estiver expandido:
                      // Exibe horários de 30 em 30 min (:00 e :30), MAIS horários :15/:45 cujo horário de 30 min anterior não esteja livre (para nunca esconder vagas úteis), MAIS o horário já selecionado
                      const primarySlots = hasManySlots
                        ? currentShiftSlots.filter((t) => {
                            if (t === selectedTime) return true;
                            const mins = toMin(t);
                            if (mins % 30 === 0) return true;
                            const prev30Str = toTimeStr(mins - 15);
                            return !allShiftSlotsSet.has(prev30Str);
                          })
                        : currentShiftSlots;

                      const displayedSlots =
                        hasManySlots && !showIntermediateSlots ? primarySlots : currentShiftSlots;
                      const hiddenCount = currentShiftSlots.length - primarySlots.length;

                      return (
                        <>
                          <div className="grid grid-cols-4 gap-2">
                            {displayedSlots.map((time) => {
                              const isSelected = selectedTime === time;
                              return (
                                <button
                                  key={time}
                                  type="button"
                                  onClick={() => setSelectedTime(time)}
                                  className={`h-11 rounded-xl text-sm font-extrabold transition-all active:scale-95 cursor-pointer ${
                                    isSelected
                                      ? 'bg-[#F59E0B] text-[#0F1E35] shadow-[0_4px_14px_rgba(245,158,11,0.35)]'
                                      : 'bg-[#162642] text-white border border-white/10 hover:border-[#F59E0B]/50 hover:bg-white/5'
                                  }`}
                                >
                                  {time}
                                </button>
                              );
                            })}
                          </div>

                          {hasManySlots && hiddenCount > 0 && (
                            <button
                              type="button"
                              onClick={() => setShowIntermediateSlots((prev) => !prev)}
                              className="mt-3 w-full py-2 px-3 rounded-xl bg-[#162642]/80 hover:bg-[#162642] border border-white/10 text-xs font-bold text-slate-300 hover:text-white flex items-center justify-center gap-1 whitespace-nowrap transition-colors cursor-pointer"
                            >
                              {showIntermediateSlots ? (
                                <span>Mostrar menos horários ▴</span>
                              ) : (
                                <span>
                                  + Ver mais {hiddenCount}{' '}
                                  {hiddenCount === 1 ? 'horário' : 'horários'} (de 15 em 15 min) ▾
                                </span>
                              )}
                            </button>
                          )}
                        </>
                      );
                    })()}
                  </div>
                )}

                {errorMessage && (
                  <p className="text-rose-400 font-bold text-xs mt-3 text-center bg-rose-500/10 border border-rose-500/20 rounded-xl py-2 px-3">
                    {errorMessage}
                  </p>
                )}
              </section>
            )}
          </div>
        )}

        {/* 2. PASSO 2 (step === 4): IDENTIFICAÇÃO EXPRESS COM MEMÓRIA */}
        {step === 4 && (
          <div className="space-y-3 animate-in fade-in slide-in-from-right-4 duration-200">
            {/* 1. Card de Resumo Estilo "Ticket / Ingresso" no Topo */}
            <div className="bg-[#162642] rounded-2xl border border-white/12 overflow-hidden shadow-[0_8px_28px_rgba(0,0,0,0.32)]">
              <div className="px-3.5 py-2.5 bg-white/[0.03] border-b border-white/10 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Sparkles size={14} className="text-[#F59E0B] shrink-0" />
                  <span className="text-xs font-extrabold uppercase tracking-wider text-white truncate">
                    Resumo da Reserva
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    scrollToDateOnBackRef.current = true;
                    setErrorMessage('');
                    setStep(1);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-[#0F1E35] border border-white/10 text-xs font-bold text-[#F59E0B] hover:border-[#F59E0B]/40 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                >
                  Trocar horário
                </button>
              </div>

              <div className="p-3.5 space-y-2 text-xs">
                <div className="flex items-start justify-between gap-3">
                  <span className="text-slate-400 font-semibold shrink-0">Serviço(s)</span>
                  <span className="text-white font-bold text-right">{serviceNamesLabel}</span>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <span className="text-slate-400 font-semibold shrink-0">Profissional</span>
                  <span className="text-white font-bold text-right">
                    {selectedStaff ? selectedStaff.name : 'Qualquer profissional disponível'}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <span className="text-slate-400 font-semibold shrink-0">Data e Horário</span>
                  <span className="text-white font-bold text-right">
                    {formatFriendlyDate(selectedDate)} • {selectedTime} às {estimatedEndTime}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-3 pt-2 border-t border-white/10">
                  <span className="text-slate-400 font-semibold">
                    Duração total: <strong className="text-slate-200">{totalDuration} min</strong>
                  </span>
                  <span className="text-base font-black text-[#F59E0B]">
                    {formatCurrency(totalPrice)}
                  </span>
                </div>
              </div>
            </div>

            {/* 2. Formulário Express com Auto-preenchimento */}
            <form
              id="booking-form"
              onSubmit={submitAppointment}
              className="bg-[#162642] rounded-2xl border border-white/10 p-3.5 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-extrabold text-white uppercase tracking-wider shrink-0">
                  Seus Dados
                </h2>
                {rememberedFromStorage && (
                  <div className="flex items-center gap-2 shrink-0 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/25 text-[11px] font-bold text-emerald-400 whitespace-nowrap">
                      ✓ Dados salvos
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setClientName('');
                        setClientPhone('');
                        setRememberedFromStorage(false);
                        try {
                          localStorage.removeItem(CLIENT_INFO_STORAGE_KEY);
                        } catch {}
                        setTimeout(() => {
                          nameInputRef.current?.focus();
                        }, 50);
                      }}
                      className="text-[11px] font-bold text-slate-400 hover:text-amber-400 underline transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Limpar
                    </button>
                  </div>
                )}
              </div>

              <div className="space-y-2.5">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">
                    Seu nome *
                  </label>
                  <div className="relative">
                    <User
                      size={16}
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                    <input
                      ref={nameInputRef}
                      type="text"
                      placeholder="Como gosta de ser chamado"
                      value={clientName}
                      onChange={handleNameChange}
                      className="w-full bg-[#0F1E35] border border-white/15 focus:border-[#F59E0B] rounded-xl h-11 pl-10 pr-4 text-sm text-white placeholder:text-slate-500 font-semibold outline-none transition-colors"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">
                    WhatsApp com DDD *
                  </label>
                  <div className="relative">
                    <Smartphone
                      size={16}
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                    <input
                      type="tel"
                      placeholder="(11) 99999-9999"
                      value={clientPhone}
                      onChange={handlePhoneChange}
                      className="w-full bg-[#0F1E35] border border-white/15 focus:border-[#F59E0B] rounded-xl h-11 pl-10 pr-4 text-sm text-white placeholder:text-slate-500 font-semibold outline-none transition-colors"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">
                    Observação (opcional)
                  </label>
                  <div className="relative">
                    <MessageSquare size={16} className="absolute left-3.5 top-2.5 text-slate-400" />
                    <textarea
                      placeholder="Ex: Degradê na zero, barba desenhada..."
                      value={observation}
                      onChange={(e) => setObservation(e.target.value)}
                      maxLength={200}
                      rows={2}
                      className="w-full bg-[#0F1E35] border border-white/15 focus:border-[#F59E0B] rounded-xl p-2.5 pl-10 text-sm text-white placeholder:text-slate-500 font-medium outline-none resize-none transition-colors"
                    />
                  </div>
                </div>
              </div>

              {errorMessage && (
                <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-300 text-xs font-bold text-center">
                  {errorMessage}
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full h-12 py-3 px-4 rounded-xl bg-[#F59E0B] hover:bg-[#F59E0B]/90 text-[#0F1E35] font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-[#F59E0B]/25 active:scale-[0.99] transition-all cursor-pointer disabled:opacity-50"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="animate-spin" size={18} />
                    <span>Confirmando reserva...</span>
                  </>
                ) : (
                  <>
                    <span>Confirmar Agendamento</span>
                    <Check size={18} strokeWidth={3} />
                  </>
                )}
              </button>
            </form>
          </div>
        )}

        {/* 4. PASSO 3 (step === 5): TELA DE SUCESSO VERDADEIRA E ACIONÁVEL */}
        {step === 5 && (
          <div className="animate-in zoom-in-95 duration-300 pt-[50px] pb-1 flex flex-col items-center text-center">
            <div className="w-16 h-16 bg-emerald-500/15 rounded-full flex items-center justify-center mb-2.5 border border-emerald-500/30">
              <div className="w-12 h-12 bg-emerald-500 rounded-full flex items-center justify-center text-[#0F1E35] shadow-[0_0_24px_rgba(16,185,129,0.4)]">
                <Check size={28} strokeWidth={3} />
              </div>
            </div>

            <h1 className="text-xl font-black text-white">Agendamento Confirmado!</h1>
            <p className="text-slate-300 text-xs mt-0.5 mb-3.5">
              Seu horário foi reservado na agenda do estabelecimento.
            </p>

            {/* Comprovante Completo */}
            <div className="w-full bg-[#162642] p-4 rounded-2xl border border-white/12 mb-3.5 text-left space-y-2.5 shadow-[0_8px_28px_rgba(0,0,0,0.3)]">
              <div className="flex items-center justify-between pb-2.5 border-b border-white/10">
                <div>
                  <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    Data e Horário
                  </p>
                  <p className="text-base font-black text-white mt-0.5">
                    {selectedDate.split('-').reverse().join('/')} às {selectedTime}
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-300 text-xs font-extrabold border border-emerald-500/25">
                  Reserva Ativa
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <p className="text-slate-400 font-semibold">Profissional</p>
                  <p className="text-white font-bold mt-0.5">
                    {assignedStaffName || selectedStaff?.name || profile.name}
                  </p>
                </div>
                <div>
                  <p className="text-slate-400 font-semibold">Cliente</p>
                  <p className="text-white font-bold mt-0.5 truncate">{clientName}</p>
                </div>
              </div>

              <div className="pt-2 border-t border-white/10 flex items-center justify-between text-xs">
                <div className="min-w-0 pr-2">
                  <p className="text-slate-400 font-semibold">Serviço(s)</p>
                  <p className="text-white font-bold mt-0.5">{serviceNamesLabel}</p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-slate-400 font-semibold">{totalDuration} min</p>
                  <p className="text-base font-black text-[#F59E0B] mt-0.5">
                    {formatCurrency(totalPrice)}
                  </p>
                </div>
              </div>

              {profile.address && (
                <div className="pt-2 border-t border-white/10 flex items-center gap-2 text-xs text-slate-300">
                  <MapPin size={14} className="text-[#F59E0B] shrink-0" />
                  <span className="truncate">{profile.address}</span>
                </div>
              )}

              {/* Ação secundária discreta para Cancelar / Desmarcar com confirmação em 2 cliques */}
              <div className="pt-2.5 border-t border-white/10">
                {confirmCancelBookingId === (lastCreatedBookingId || 'current') ? (
                  <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/25 space-y-2 text-center">
                    <p className="text-xs font-bold text-rose-200">
                      Tem certeza que deseja desmarcar este agendamento?
                    </p>
                    <div className="flex items-center justify-center gap-2">
                      <button
                        type="button"
                        disabled={isCancellingBooking}
                        onClick={() =>
                          handleCancelBooking({
                            id: lastCreatedBookingId,
                            date: selectedDate,
                            time: selectedTime,
                            clientPhone,
                          })
                        }
                        className="px-3.5 py-2 rounded-lg bg-rose-500 hover:bg-rose-400 text-white text-xs font-extrabold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        {isCancellingBooking ? (
                          <>
                            <Loader2 size={13} className="animate-spin" />
                            <span>Cancelando...</span>
                          </>
                        ) : (
                          <>
                            <Trash2 size={13} />
                            <span>Sim, cancelar reserva</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        disabled={isCancellingBooking}
                        onClick={() => setConfirmCancelBookingId(null)}
                        className="px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-slate-200 text-xs font-bold transition-colors cursor-pointer"
                      >
                        Manter horário
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmCancelBookingId(lastCreatedBookingId || 'current')}
                    className="w-full text-center text-xs font-semibold text-slate-400 hover:text-rose-400 transition-colors cursor-pointer"
                  >
                    Precisa desmarcar? <span className="underline">Cancelar agendamento</span>
                  </button>
                )}
              </div>
            </div>

            {/* Botões de Ação Pós-Agendamento */}
            <div className="space-y-2.5 w-full">
              <button
                type="button"
                onClick={() => {
                  const whatsappUrl = buildWhatsAppReceiptUrl({
                    shopPhone: profile.phone,
                    servicesLabel: serviceNamesLabel,
                    date: selectedDate,
                    time: selectedTime,
                    staffName: assignedStaffName || selectedStaff?.name || profile.name,
                    clientName: clientName.trim(),
                    totalPrice,
                  });
                  window.open(whatsappUrl, '_blank', 'noopener,noreferrer');
                }}
                className="w-full h-11 py-3 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#0F1E35] font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/25 active:scale-[0.99] transition-all cursor-pointer"
              >
                <Send size={16} className="shrink-0" />
                <span className="whitespace-nowrap truncate">Enviar comprovante no WhatsApp</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const calendarUrl = buildGoogleCalendarUrl({
                    servicesLabel: serviceNamesLabel,
                    shopName: profile.shop_name || profile.name,
                    date: selectedDate,
                    time: selectedTime,
                    duration: totalDuration,
                    staffName: assignedStaffName || selectedStaff?.name || profile.name,
                  });
                  window.open(calendarUrl, '_blank', 'noopener,noreferrer');
                }}
                className="w-full h-11 py-3 px-4 bg-[#162642] border border-white/12 rounded-xl text-white text-sm font-bold flex items-center justify-center gap-2 hover:bg-white/5 active:scale-[0.99] transition-all cursor-pointer"
              >
                <span className="whitespace-nowrap truncate">📅 Adicionar ao Google Agenda</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  scrollToDateOnBackRef.current = false;
                  setStep(1);
                  setSelectedServices(services.length === 1 ? [services[0]] : []);
                  setSelectedTime('');
                  setObservation('');
                  setErrorMessage('');
                }}
                className="w-full h-11 py-3 px-4 bg-transparent border border-white/20 rounded-xl text-slate-300 hover:text-white text-sm font-bold flex items-center justify-center hover:bg-white/5 active:scale-[0.99] transition-all cursor-pointer"
              >
                Fazer outro agendamento
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 5. BARRA FLUTUANTE INFERIOR DE RESUMO (Sticky Checkout Bar no Passo 1) */}
      {step === 1 && (
        <div className="fixed bottom-0 inset-x-0 z-40 bg-[#0F1E35]/95 backdrop-blur-md border-t border-white/10 p-3.5">
          <div className="max-w-[480px] mx-auto flex items-center justify-between gap-3">
            <div className="flex flex-col justify-center min-w-0 flex-1">
              {selectedServices.length === 0 ? (
                <p className="text-xs font-bold text-slate-300 leading-tight">
                  Selecione ao menos 1 serviço
                </p>
              ) : !selectedTime ? (
                <>
                  <p className="text-[11px] font-bold text-slate-200 truncate whitespace-nowrap">
                    {selectedServices.length}{' '}
                    {selectedServices.length === 1 ? 'serviço' : 'serviços'} • {totalDuration} min •{' '}
                    <span className="text-[#F59E0B]">{formatCurrency(totalPrice)}</span>
                  </p>
                  <p className="text-xs font-semibold text-slate-400 truncate">
                    Selecione um horário disponível
                  </p>
                </>
              ) : (
                <>
                  <p className="text-[11px] font-medium text-slate-300 truncate whitespace-nowrap">
                    {selectedServices.length}{' '}
                    {selectedServices.length === 1 ? 'serviço' : 'serviços'} • {totalDuration} min •{' '}
                    <span className="text-amber-400 font-semibold">
                      {formatFriendlyDate(selectedDate).split(',')[0]} às {selectedTime}
                    </span>
                  </p>
                  <p className="text-base font-extrabold text-white leading-tight">
                    Total: <span className="text-[#F59E0B]">{formatCurrency(totalPrice)}</span>
                  </p>
                </>
              )}
            </div>

            <button
              type="button"
              disabled={selectedServices.length === 0 || !selectedDate || !selectedTime}
              onClick={() => {
                setErrorMessage('');
                setStep(4);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`flex-shrink-0 px-4 h-11 rounded-xl font-black text-sm flex items-center justify-center gap-1.5 transition-all ${
                selectedServices.length > 0 && selectedDate && selectedTime
                  ? 'bg-[#F59E0B] text-[#0F1E35] shadow-[0_4px_16px_rgba(245,158,11,0.35)] active:scale-95 cursor-pointer'
                  : 'bg-white/10 text-white/40 opacity-50 cursor-not-allowed'
              }`}
            >
              {selectedServices.length > 0 && !selectedTime ? (
                <span>Escolha o horário</span>
              ) : (
                <>
                  <span>Continuar</span>
                  <ArrowRight size={16} />
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* MODAL DE CALENDÁRIO MENSAL (Com trava de 90 dias no futuro) */}
      {showCalendarModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
          onClick={() => setShowCalendarModal(false)}
        >
          <div
            className="bg-[#162642] border border-white/10 w-full max-w-sm mx-auto rounded-2xl p-4 max-h-[82vh] overflow-y-auto shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <button
                type="button"
                disabled={!canGoPrevMonth}
                onClick={() =>
                  setModalYearMonth((prev) => {
                    let m = prev.month - 1;
                    let y = prev.year;
                    if (m < 0) {
                      m = 11;
                      y--;
                    }
                    return { month: m, year: y };
                  })
                }
                className={`w-9 h-9 flex items-center justify-center rounded-full transition-colors cursor-pointer ${
                  canGoPrevMonth
                    ? 'text-white hover:bg-white/10 active:scale-95'
                    : 'text-white/20 pointer-events-none'
                }`}
              >
                <ChevronLeft size={18} />
              </button>

              <span className="font-black text-white text-sm uppercase tracking-wider">
                {(() => {
                  const dateStr = new Date(
                    modalYearMonth.year,
                    modalYearMonth.month,
                    1
                  ).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
                  return dateStr.charAt(0).toUpperCase() + dateStr.slice(1);
                })()}
              </span>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={!canGoNextMonth}
                  onClick={() =>
                    setModalYearMonth((prev) => {
                      let m = prev.month + 1;
                      let y = prev.year;
                      if (m > 11) {
                        m = 0;
                        y++;
                      }
                      return { month: m, year: y };
                    })
                  }
                  className={`w-9 h-9 flex items-center justify-center rounded-full transition-colors cursor-pointer ${
                    canGoNextMonth
                      ? 'text-white hover:bg-white/10 active:scale-95'
                      : 'text-white/20 pointer-events-none'
                  }`}
                >
                  <ChevronRight size={18} />
                </button>
                <button
                  type="button"
                  onClick={() => setShowCalendarModal(false)}
                  className="w-9 h-9 flex items-center justify-center text-slate-400 hover:bg-white/10 hover:text-white rounded-full transition-colors cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 mb-2">
              {['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'].map((d) => (
                <div key={d} className="text-center text-[10px] text-slate-400 font-bold">
                  {d}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-y-1.5">
              {(() => {
                const daysInMonth = new Date(
                  modalYearMonth.year,
                  modalYearMonth.month + 1,
                  0
                ).getDate();
                const firstDay = new Date(modalYearMonth.year, modalYearMonth.month, 1).getDay();

                const cells = [];
                for (let i = 0; i < firstDay; i++) {
                  cells.push(<div key={`empty-${i}`} />);
                }

                for (let i = 1; i <= daysInMonth; i++) {
                  const d = new Date(modalYearMonth.year, modalYearMonth.month, i);
                  d.setHours(0, 0, 0, 0);
                  const isPast = d.getTime() < calendarBounds.minDate.getTime();
                  const isBeyondMax = d.getTime() > calendarBounds.maxDate.getTime();
                  const isToday = d.getTime() === calendarBounds.minDate.getTime();
                  const dow = d.getDay();
                  const dayEntry = schedule.find((sch) => sch.day_of_week === dow);
                  const anyStaffOpen = staffAvailabilities.some(
                    (a) => a.day_of_week === dow && a.is_open
                  );
                  const isOpen = Boolean(dayEntry?.is_open || anyStaffOpen);
                  const isDisabled = isPast || isBeyondMax || !isOpen;

                  const dateStr = formatYMDLocal(d);
                  const isSelected = selectedDate === dateStr;
                  const isFull = fullDays.has(dateStr);

                  cells.push(
                    <div key={i} className="flex justify-center relative">
                      <button
                        type="button"
                        disabled={isDisabled}
                        onClick={() => {
                          if (dateStr !== selectedDate) {
                            setDateLoading(true);
                            setAvailableSlots([]);
                          }
                          setSelectedDate(dateStr);
                          setSelectedTime('');
                          setShowCalendarModal(false);

                          const diffTime = d.getTime() - calendarBounds.minDate.getTime();
                          const diffDays = Math.max(
                            0,
                            Math.floor(diffTime / (1000 * 60 * 60 * 24))
                          );
                          const offset = Math.floor(diffDays / 7);
                          setWeekOffset(Math.min(offset, MAX_WEEK_OFFSET));
                        }}
                        className={`w-10 h-10 rounded-full flex flex-col items-center justify-center relative transition-all cursor-pointer ${
                          isDisabled
                            ? 'text-white/20 pointer-events-none'
                            : isSelected
                            ? 'bg-[#F59E0B] text-[#0F1E35] font-black'
                            : isFull
                            ? 'opacity-40 text-slate-300'
                            : 'text-white hover:bg-white/10 active:scale-95 font-semibold'
                        }`}
                      >
                        <span className="text-sm">{i}</span>
                        {isToday && !isSelected && (
                          <span className="absolute bottom-1 w-1 h-1 rounded-full bg-[#F59E0B]" />
                        )}
                      </button>
                    </div>
                  );
                }
                return cells;
              })()}
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE AGENDAMENTO ATIVO SALVO NO APARELHO */}
      {showActiveBookingModal && nextActiveBooking && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
          onClick={() => setShowActiveBookingModal(false)}
        >
          <div
            className="bg-[#162642] border border-white/15 w-full max-w-sm mx-auto rounded-2xl p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h3 className="text-sm font-black text-white uppercase tracking-wider">
                  Meu Agendamento Ativo
                </h3>
                <p className="text-xs text-slate-400">{nextActiveBooking.shopName}</p>
              </div>
              <button
                type="button"
                onClick={() => setShowActiveBookingModal(false)}
                className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-slate-300 hover:text-white cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-400 font-semibold">Data e Hora</span>
                <span className="text-white font-black">
                  {nextActiveBooking.date.split('-').reverse().join('/')} às{' '}
                  {nextActiveBooking.time}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400 font-semibold">Profissional</span>
                <span className="text-white font-bold">{nextActiveBooking.staffName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400 font-semibold">Serviço(s)</span>
                <span className="text-white font-bold text-right max-w-[60%]">
                  {nextActiveBooking.servicesLabel}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-white/10">
                <span className="text-slate-400 font-semibold">Valor Total</span>
                <span className="text-[#F59E0B] font-black text-sm">
                  {formatCurrency(nextActiveBooking.totalPrice)}
                </span>
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  const whatsappUrl = buildWhatsAppReceiptUrl({
                    shopPhone: nextActiveBooking.shopPhone || profile.phone,
                    servicesLabel: nextActiveBooking.servicesLabel,
                    date: nextActiveBooking.date,
                    time: nextActiveBooking.time,
                    staffName: nextActiveBooking.staffName,
                    clientName: nextActiveBooking.clientName,
                    totalPrice: nextActiveBooking.totalPrice,
                  });
                  window.open(whatsappUrl, '_blank', 'noopener,noreferrer');
                }}
                className="w-full h-11 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#0F1E35] font-black text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Send size={14} className="shrink-0" />
                <span className="whitespace-nowrap truncate">Enviar comprovante no WhatsApp</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const calendarUrl = buildGoogleCalendarUrl({
                    servicesLabel: nextActiveBooking.servicesLabel,
                    shopName: nextActiveBooking.shopName,
                    date: nextActiveBooking.date,
                    time: nextActiveBooking.time,
                    duration: nextActiveBooking.totalDuration,
                    staffName: nextActiveBooking.staffName,
                  });
                  window.open(calendarUrl, '_blank', 'noopener,noreferrer');
                }}
                className="w-full h-10 px-4 rounded-xl bg-[#0F1E35] border border-white/10 text-white font-bold text-xs flex items-center justify-center gap-1.5 hover:bg-white/5 transition-colors cursor-pointer"
              >
                <span className="whitespace-nowrap truncate">📅 Adicionar ao Google Agenda</span>
              </button>

              {/* Ação de cancelamento em 2 cliques dentro do modal de agendamento ativo */}
              <div className="pt-2 border-t border-white/10">
                {confirmCancelBookingId === nextActiveBooking.id ? (
                  <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 space-y-2 text-center">
                    <p className="text-xs font-bold text-rose-200">
                      Deseja cancelar este agendamento?
                    </p>
                    <div className="flex items-center justify-center gap-2">
                      <button
                        type="button"
                        disabled={isCancellingBooking}
                        onClick={() =>
                          handleCancelBooking({
                            id: nextActiveBooking.id,
                            date: nextActiveBooking.date,
                            time: nextActiveBooking.time,
                            clientPhone: nextActiveBooking.clientPhone,
                          })
                        }
                        className="px-3 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-white text-xs font-extrabold flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        {isCancellingBooking ? (
                          <>
                            <Loader2 size={12} className="animate-spin" />
                            <span>Cancelando...</span>
                          </>
                        ) : (
                          <>
                            <Trash2 size={12} />
                            <span>Sim, cancelar</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        disabled={isCancellingBooking}
                        onClick={() => setConfirmCancelBookingId(null)}
                        className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-slate-200 text-xs font-bold transition-colors cursor-pointer"
                      >
                        Voltar
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmCancelBookingId(nextActiveBooking.id)}
                    className="w-full py-1.5 text-center text-xs font-semibold text-slate-400 hover:text-rose-400 transition-colors cursor-pointer"
                  >
                    Precisa desmarcar? <span className="underline">Cancelar agendamento</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
