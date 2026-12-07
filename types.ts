import { Session } from '@supabase/supabase-js';

export interface Tenant {
  id: string;
  name: string;
  slug: string;
  logo?: string;
  businessPhone?: string;
  address?: string;
  instagram?: string;
  website?: string;
  createdAt?: string;
}

export type MembershipRole = 'owner' | 'admin' | 'staff';

export interface TenantContext {
  barbershopId: string;
  barbershopName: string;
  barbershopSlug: string;
  role: MembershipRole;
  staffProfileId: string | null;
  isOwner: boolean;
  logoUrl?: string | null;
}

export interface AuthContext {
  authenticatedUserId: string;
  contexts: TenantContext[];
  activeContext: TenantContext | null;
  status:
    | 'unauthenticated'
    | 'needs_onboarding'
    | 'needs_context_selection'
    | 'ready'
    | 'access_revoked'
    | 'inconsistent';
}

export type SetupMode = 'first_barbershop' | 'additional_barbershop';

export type ActiveContext =
  | {
      kind: 'owner' | 'admin' | 'staff';
      userId: string;
      barbershopId: string;
      membershipRole: MembershipRole;
      staffProfileId: string | null;
      barbershopName?: string;
    }
  | {
      kind: 'needs_onboarding';
      userId: string;
    }
  | {
      kind: 'multiple_contexts_not_supported';
      userId: string;
      contexts: Array<{
        barbershopId: string;
        barbershopName: string;
        role: MembershipRole;
        staffProfileId: string | null;
      }>;
    }
  | {
      kind: 'access_revoked';
      userId: string;
      reason: string;
    };

export interface TenantMember {
  tenantId: string;
  userId: string;
  role: MembershipRole;
  createdAt?: string;
}

export interface Staff {
  id: string;
  tenantId: string;
  barbershopId?: string;
  userId?: string | null;
  staffProfileId?: string | null;
  membershipRole?: MembershipRole;
  name: string;
  phone: string;
  photo?: string;
  status: 'active' | 'inactive';
  commissionRate: number; // e.g. 50 for 50%
  role?: MembershipRole;
  createdAt?: string;
}

export interface StaffService {
  staffId: string;
  serviceId: string;
  customPrice?: number;
  customCommissionRate?: number;
}

export interface StaffAvailability {
  id: string;
  staffId: string;
  dayOfWeek: number; // 0-6
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  breaks: string[]; // HH:MM
  isOpen: boolean;
  createdAt?: string;
}

export interface Commission {
  id: string;
  tenantId: string;
  staffId: string;
  appointmentId: string;
  serviceId: string;
  commissionRate: number;
  commissionAmount: number;
  status: 'pending' | 'paid';
  paidAt?: string;
  createdAt: string;
}

export interface ServiceItem {
  id: string;
  tenantId?: string; // Multi-tenant link
  name: string;
  price: number;
  duration: number; // in minutes
}

export interface Appointment {
  id: string;
  tenantId?: string; // Multi-tenant link
  staffId?: string;   // Staff assigned
  userId?: string;    // Auth user ID or owner ID
  clientName: string;
  phone: string; // Used as unique ID for customer tracking
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  service: string;
  price: number; // Snapshot of price at booking time
  duration: number; // Total duration in minutes
  observation?: string;
  status: 'pending' | 'completed' | 'no-show';
  createdAt: number;
  isExceptional?: boolean;
  exceptionalBy?: string | null;
  exceptionalAt?: string | null;
}

export interface Customer {
  id?: string;
  phone: string;
  phoneNormalized?: string;
  phone_normalized?: string;
  name: string;
  tenantId?: string; // Multi-tenant link
  barbershop_id?: string;
  barbershopId?: string;
  cutCount: number;
  noShowCount?: number;
  notes?: string;
  totalVisits?: number;
  totalSpent?: number;
  lastVisit?: string;
  createdAt?: string;
  updatedAt?: string;
  history: { date: string; time?: string; service: string; price?: number; status?: 'completed' | 'no-show' }[];
  photos: { url: string; description?: string; date: string }[];
  avatar?: string; // Base64
}

export interface DayConfig {
  start: string; // "09:00"
  end: string;   // "19:00"
  breaks: string[]; // Array of specific times that are disabled (e.g. ["12:00", "12:30"])
  isOpen: boolean;
}

export type DaySchedule = {
  enabled: boolean;
  open: string;
  close: string;
  breakStart: string | null;
  breakEnd: string | null;
};

export interface BarberProfile {
  // Personal
  name: string;
  personalPhone: string;
  photo?: string; // Base64
  
  // Business
  shopName: string;
  businessPhone: string;
  address?: string;
  logo?: string; // Base64
  description?: string;
  instagram?: string;
  website?: string;
  working_hours?: Record<string, DaySchedule>;
  onboarding_seen?: boolean;
  slug?: string;
}

export type AccessKind =
  | 'owner_needs_barbershop'
  | 'owner_ready'
  | 'admin_ready'
  | 'staff_ready'
  | 'multi_tenant_selection'
  | 'no_membership'
  | 'access_revoked';

export interface UserBarbershopContext {
  barbershop: Barbershop;
  role: 'owner' | 'admin' | 'staff';
  staffProfile?: Staff | null;
}

export interface AuthContextResult {
  userId: string | null;
  profile: BarberProfile | null;
  memberships: BarbershopMember[];
  ownedBarbershops: Barbershop[];
  userContexts: UserBarbershopContext[];
  activeMembership: BarbershopMember | null;
  activeBarbershopId: string | null;
  activeBarbershop: Barbershop | null;
  staffProfile: Staff | null;
  accessKind: AccessKind;
}

export interface OnboardingState {
  userId: string;
  isAuthenticated: boolean;
  hasProfile: boolean;
  profile: BarberProfile | null;
  hasBarbershop: boolean;
  barbershop: Barbershop | null;
  hasOwnerMembership: boolean;
  isStaffMember: boolean;
  status: 'no_session' | 'needs_profile' | 'needs_barbershop' | 'needs_membership' | 'needs_completion' | 'complete' | 'network_error';
  isComplete: boolean;
  step: number;
  membership?: BarbershopMember | null;
  staffProfile?: Staff | null;
}

export interface Transaction {
  id: string;
  tenantId?: string; // Multi-tenant link
  staffId?: string;  // Staff linked to transaction (e.g. commission or sale)
  type: 'income' | 'expense';
  amount: number;
  description?: string;
  category: 'tip' | 'product' | 'walk_in' | 'rent' | 'supply' | 'equipment' | 'fee' | 'other';
  date: string; // YYYY-MM-DD
  linkedAppointmentId?: string;
  paymentMethod?: 'cash' | 'pix' | 'credit' | 'debit';
  createdAt: number;
}

export type AppointmentTransactionResult = {
  transaction: Transaction;
  alreadyExisted: boolean;
};

export interface AppState {
  transactions: Transaction[];
  appointments: Appointment[];
  customers: Record<string, Customer>;
  blockedSlots: Record<string, string[]>; // date -> [times] manually blocked for a specific date
  unblockedSlots: Record<string, string[]>; // date -> [times] manually unblocked for a specific date
  weeklySchedule: Record<number, DayConfig>; // 0-6 (day of week) -> Config
  services: ServiceItem[];
  barberProfile: BarberProfile;
  session: Session | null;
  isLoading: boolean;
  onboardingState: OnboardingState | null;
  checkOnboardingState: () => Promise<OnboardingState>;
  
  // Multi-tenant & Multi-staff state extensions
  activeContext: ActiveContext | null;
  authenticatedUserId: string | null;
  activeBarbershopId: string | null;
  activeMembershipRole: MembershipRole | null;
  activeStaffProfileId: string | null;
  activeTenant: Tenant | null;
  authContext: AuthContext | null;
  authContextResult: AuthContextResult | null;
  userContexts: UserBarbershopContext[];
  switchBarbershopContext: (barbershopId: string) => Promise<void>;
  selectActiveContext: (barbershopId: string) => Promise<void>;
  openContextSelector: () => void;
  staff: Staff[];
  currentStaff: Staff | null;
  userRole: MembershipRole | null;
  permissions: {
    canManageStaff: boolean;
    canManageServices: boolean;
    canManageTenantProfile: boolean;
    canViewCaixa: boolean;
    canManageCaixa: boolean;
    canManageWeeklySchedule: boolean;
    canManageAppointments: boolean;
    canManageCustomers: boolean;
  };
  selectedStaffId: string | 'all';
  setSelectedStaffId: (id: string | 'all') => void;
  addStaff: (s: Omit<Staff, 'id' | 'tenantId'>) => Promise<void>;
  createStaffDirectly: (params: {
    email: string;
    password: string;
    role?: 'staff' | 'admin';
    name: string;
    phone?: string;
    photo?: string;
    commissionRate?: number;
    barbershopId?: string;
  }) => Promise<any>;
  updateStaff: (id: string, updates: Partial<Staff>) => Promise<void>;
  deleteStaff: (id: string) => Promise<void>;
  removeStaffFromBarbershop: (params: { staffProfileId: string; staffUserId?: string | null; barbershopId: string }) => Promise<void>;
  reactivateStaff: (staffProfileId: string, barbershopId?: string) => Promise<void>;
  getStaffAvailability: (staffId: string) => Promise<StaffAvailability[]>;
  saveStaffAvailability: (availabilities: Omit<StaffAvailability, 'id'>[]) => Promise<void>;
  
  addAppointment: (apt: Appointment, isExceptional?: boolean, serviceIds?: string[]) => Promise<Appointment>;
  updateAppointment: (id: string, updates: Partial<Appointment>) => Promise<void> | void;
  finishAppointment: (id: string) => Promise<void>;
  revertAppointment: (id: string) => Promise<void>;
  markNoShow: (id: string) => Promise<void>;
  updateCustomerPhoto: (phone: string, base64Photo: string, description?: string) => void;
  updateCustomerAvatar: (phone: string, base64Photo: string) => void;
  updateCustomer: (phone: string, updates: Partial<Customer>) => void;
  deleteAppointment: (id: string) => void;
  toggleSlotAvailability: (date: string, time: string) => void;
  toggleSlotUnblock: (date: string, time: string) => void;
  updateDayConfig: (day: number, config: Partial<DayConfig>) => void;
  toggleWeeklyBreak: (day: number, time: string) => void;
  addService: (service: ServiceItem) => void;
  removeService: (id: string) => void;
  updateService: (service: ServiceItem) => void;
  updateBarberProfile: (profile: BarberProfile) => void;
  addCustomer: (customer: Customer) => void;
  reorderServices: (services: ServiceItem[]) => void;
  addTransaction: (t: Omit<Transaction, 'id' | 'createdAt'>) => Promise<AppointmentTransactionResult | void>;
  deleteTransaction: (id: string) => Promise<void>;
  resetStore: () => void;
  loadTransactions: (startDate: string, endDate: string) => Promise<void>;
  reloadData: () => Promise<void>;
  
  // Notifications extensions
  notifications: AppNotification[];
  realtimeNotificationToast: AppNotification | null;
  dismissRealtimeNotificationToast: () => void;
  addNotification: (notification: Omit<AppNotification, 'id' | 'createdAt' | 'read'>) => Promise<void>;
  markNotificationAsRead: (id: string) => Promise<void>;
  markAllNotificationsAsRead: () => Promise<void>;
  clearReadNotifications: () => Promise<void>;
  deleteNotification: (id: string) => Promise<void>;

  // Barbershop management state and operations
  barbershop: Barbershop | null;
  barbershopMembers: BarbershopMember[];
  barbershopInvites: BarbershopInvite[];
  createBarbershop: (name: string) => Promise<void>;
  createInvite: (email: string, role?: 'staff' | 'admin') => Promise<void>;
  acceptInvite: (token: string) => Promise<void>;
}

export interface Barbershop {
  id: string;
  ownerId: string;
  name: string;
  slug: string;
  phone?: string;
  businessPhone?: string;
  address?: string;
  logo?: string;
  description?: string;
  instagram?: string;
  website?: string;
  createdAt: string;
}

export interface BarbershopMember {
  barbershopId: string;
  userId: string;
  role: 'owner' | 'staff' | 'admin';
  joinedAt?: string;
  name?: string;
  phone?: string;
  photo?: string;
}

export interface BarbershopInvite {
  id: string;
  barbershopId: string;
  email: string;
  role: 'staff' | 'admin';
  token: string;
  expiresAt: string;
  acceptedAt?: string | null;
  invitedBy: string;
  createdAt: string;
}

export interface AppNotification {
  id: string;
  tenantId: string; // Multi-tenant link (barbershop_id)
  staffId?: string | null; // Targeted staff_profiles.id or null for general
  title: string;
  message: string;
  type:
    | 'new_appointment'
    | 'appointment_created'
    | 'appointment_confirmed'
    | 'appointment_cancelled'
    | 'appointment_reminder'
    | 'no_show_alert'
    | 'pending_close_alert'
    | 'operational_action'
    | string;
  read: boolean;
  createdAt: number;
  priority?: 'high' | 'medium' | 'low';
  expiresAt?: number | null;
  groupKey?: string | null;
  groupCount?: number;
  data?: {
    appointment_id?: string;
    appointmentId?: string;
    client_name?: string;
    clientName?: string;
    client_phone?: string;
    clientPhone?: string;
    staff_id?: string | null;
    staffId?: string | null;
    staff_name?: string | null;
    staffName?: string | null;
    service_name?: string;
    serviceName?: string;
    price?: number;
    date?: string;
    time?: string;
    [key: string]: any;
  };
  meta?: {
    appointment_id?: string;
    appointmentId?: string;
    clientId?: string;
    client_name?: string;
    clientName?: string;
    client_phone?: string;
    clientPhone?: string;
    staff_id?: string | null;
    staffId?: string | null;
    staff_name?: string | null;
    staffName?: string | null;
    service_name?: string;
    serviceName?: string;
    price?: number;
    date?: string;
    time?: string;
    actionType?: string;
    lastGroupUpdate?: number;
    [key: string]: any;
  };
}

