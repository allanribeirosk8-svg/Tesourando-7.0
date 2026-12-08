import React, { useState, useRef, useMemo, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useStore, DEFAULT_DAY_CONFIG } from '../context/Store';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { supabaseService } from '../services/supabaseService';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { compressImage, formatDate, getTodayString, generateTimeSlots, formatCurrency, formatPhone, isValidPhone, validateBrazilianPhone, getOccupiedSlots, normalizePhone, normalizeTime, formatDateLong, capitalizeName, getInitials, getAvatarColor , calcOccupancySlots, formatProfessionalShortName, parseAppointmentClientInput, isPhoneLikeInput, ClientInputMode } from '../utils/helpers';
import { useSwipe } from '../hooks/useSwipe';
import { Onboarding } from '../components/Onboarding';
import { SetupWizard } from '../components/SetupWizard';
import { LoadingScreen } from '../components/LoadingScreen';
import { StaffConfigModal } from '../components/StaffConfigModal';
import { WorkScheduleModal } from '../components/WorkScheduleModal';
import { Customer, ServiceItem, Appointment, BarberProfile, Staff, AppNotification } from '../types';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence, Reorder } from 'motion/react';
import confetti from 'canvas-confetti';
import { 
  Calendar, 
  Ban, 
  X, 
  Plus, 
  User, 
  LogOut, 
  Settings2, 
  Settings,
  Moon,
  Sun,
  Users, 
  Scissors, 
  BarChart3, 
  Clock, 
  Check, 
  RotateCcw, 
  Trash2, 
  Edit3, 
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  ChevronsRight,
  ChevronsLeft,
  Search,
  UserPlus,
  Camera,
  AlertTriangle,
  Instagram,
  MapPin,
  Phone,
  Save,
  Lock,
  Unlock,
  ThumbsDown,
  Repeat,
  ArrowLeft,
  GripVertical,
  TrendingUp,
  TrendingDown,
  Zap,
  CheckCircle2,
  XCircle,
  Minus,
  DollarSign,
  Users2,
  Bell,
  Activity,
  Award,
  UserX,
  PieChart as PieChartIcon,
  LayoutDashboard,
  Pencil,
  Mail,
  Eye,
  EyeOff,
  Filter,
  Info,
  Wallet,
  Link2,
  Copy,
  Share2,
  ExternalLink,
  Building2,
  MoreVertical
} from 'lucide-react';
import { FaWhatsapp } from 'react-icons/fa';
import { CaixaView } from './CaixaView';
import NotificacoesPanel from '../components/NotificacoesPanel';
import { 
  ClientPhotosPreview, 
  ClientPhotosGallery, 
  ClientHistoryPreview, 
  ClientHistoryFull 
} from '../components/CustomerDetailModules';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  Cell,
  PieChart,
  Pie
} from 'recharts';

const calculateEndTime = (startTime: string, durationMinutes: number): string => {
  if (!startTime || !startTime.includes(':')) return '';
  const [h, m] = startTime.split(':').map(Number);
  if (isNaN(h) || isNaN(m)) return '';
  const totalMins = h * 60 + m + (durationMinutes || 30);
  const endH = Math.floor(totalMins / 60) % 24;
  const endM = totalMins % 60;
  return `${String(endH).padStart(2, '0')}:${String(endM).padStart(2, '0')}`;
};

const formatCompactDateLabel = (dateStr: string): string => {
  if (!dateStr) return '';
  const today = getTodayString();
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  const [, month, day] = parts;
  const ddmm = `${day}/${month}`;
  if (dateStr === today) {
    return `Hoje, ${ddmm}`;
  }
  const d = new Date(dateStr + 'T12:00:00');
  const weekdays = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  const wd = weekdays[d.getDay()] || '';
  return `${wd}, ${ddmm}`;
};

const useLockBodyScroll = (locked: boolean = true) => {
  useEffect(() => {
    if (!locked) return;
    const originalStyle = window.getComputedStyle(document.body).overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = originalStyle;
    };
  }, [locked]);
};

const WEEKDAYS = ["Domingo", "Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Sábado"];

interface SectionHeaderProps {
  title: string;
  count?: number;
  accent?: 'blue' | 'green' | 'gray' | 'purple';
}

const SectionHeader = ({ title, count, accent = 'blue' }: SectionHeaderProps) => {
  const isGreen = accent === 'green';
  const isPurple = accent === 'purple';
  const barColor = isGreen ? 'bg-[#48C78E]' : isPurple ? 'bg-[#8B7CFF]' : 'bg-[#F5A623]';
  const badgeColor = isGreen ? 'bg-[#48C78E] text-[#FFFFFF]' : isPurple ? 'bg-[#8B7CFF] text-[#FFFFFF]' : 'bg-[#F5A623] text-[#FFFFFF]';

  return (
    <div className="flex flex-row items-center">
      {/* Barra lateral */}
      <div className={`w-1 h-[18px] rounded-sm ${barColor} mr-2 transition-colors`} />

      {/* Título */}
      <span className={`text-[13px] font-bold tracking-[0.8px] uppercase ${isGreen ? 'text-[#48C78E]' : isPurple ? 'text-[#8B7CFF]' : 'text-[#1E1B4B]'}`}>
        {title}
      </span>

      {/* Badge de contagem */}
      {count !== undefined && (
        <span className={`${badgeColor} text-[11px] font-bold rounded-[10px] px-[7px] py-[2px] ml-2 leading-none transition-colors`}>
          {count}
        </span>
      )}
    </div>
  );
};

const PhotoActionSheet: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  onSelect: (source: 'camera' | 'gallery') => void;
}> = ({ isOpen, onClose, onSelect }) => {
  useLockBodyScroll();
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-[200] flex items-end justify-center bg-black/50 backdrop-blur-sm px-4 pb-8" onClick={onClose}>
      <motion.div 
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        className="w-full max-w-md bg-surface  rounded-3xl overflow-hidden shadow-2xl"
        onClick={e => e.stopPropagation()}
      >
        <div className="p-6 space-y-3">
          <h3 className="text-center text-xs font-black uppercase tracking-widest text-title mb-4">Adicionar Foto</h3>
          <button 
            onClick={() => onSelect('camera')}
            className="w-full h-14 bg-primary/40  rounded-2xl flex items-center justify-center gap-3 text-white  font-bold hover:bg-surface/80 transition-colors"
          >
            <Camera size={20} className="text-secondary" />
            Tirar foto agora
          </button>
          <button 
            onClick={() => onSelect('gallery')}
            className="w-full h-14 bg-primary/40  rounded-2xl flex items-center justify-center gap-3 text-white  font-bold hover:bg-surface/80 transition-colors"
          >
            <Plus size={20} className="text-secondary" />
            Escolher da galeria
          </button>
          <button 
            onClick={onClose}
            className="w-full h-14 bg-surface  text-title font-bold uppercase tracking-widest text-xs"
          >
            Cancelar
          </button>
        </div>
      </motion.div>
    </div>
  );
};

const PhotoDescriptionModal: React.FC<{
  isOpen: boolean;
  photo: string;
  onClose: () => void;
  onConfirm: (description: string) => void;
}> = ({ isOpen, photo, onClose, onConfirm }) => {
  useLockBodyScroll();
  const [description, setDescription] = useState('');
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-[300] flex items-end justify-center bg-black/50 backdrop-blur-sm px-4 pb-8" onClick={onClose}>
      <motion.div 
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        className="w-full max-w-md bg-surface  rounded-3xl overflow-hidden shadow-2xl flex flex-col max-h-[40vh]"
        onClick={e => e.stopPropagation()}
      >
        <div className="p-6 space-y-4">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-xl overflow-hidden border-2 border-title/30  shrink-0">
              <img src={photo} className="w-full h-full object-cover" alt="Preview" />
            </div>
            <div className="flex-1">
              <h3 className="text-xs font-black uppercase tracking-widest text-title">Descrição da Foto</h3>
              <p className="text-[10px] text-title ">Adicione um detalhe sobre este atendimento</p>
            </div>
          </div>
          
          <div className="space-y-2">
            <textarea 
              autoFocus
              placeholder="Ex: Degradê com franja"
              value={description}
              onChange={e => setDescription(e.target.value)}
              className="w-full bg-primary/40  border-none rounded-2xl p-4 text-sm text-white  focus:ring-2 ring-secondary h-20 resize-none"
            />
          </div>
          
          <div className="flex gap-3">
            <button onClick={onClose} className="flex-1 h-12 rounded-2xl text-title font-bold uppercase tracking-widest text-[10px] bg-primary/40 ">Cancelar</button>
            <button 
              onClick={() => onConfirm(description)}
              className="flex-1 h-12 bg-secondary text-white rounded-2xl font-black uppercase tracking-widest text-[10px] shadow-lg shadow-secondary/20"
            >
              Confirmar
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
};


const ConfiguracoesScreen: React.FC<{
  onOpenProfile: () => void;
  onOpenWeekly: () => void;
  onOpenStaff: () => void;
  onLogout: () => void;
}> = ({ onOpenProfile, onOpenWeekly, onOpenStaff, onLogout }) => {
  const { barberProfile, permissions, userRole, currentStaff, session, userContexts, switchBarbershopContext, activeTenant } = useStore();
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [showSwitchModal, setShowSwitchModal] = useState(false);
  const [isSwitching, setIsSwitching] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);

  const displayName = currentStaff?.name || barberProfile?.name || 'Profissional';
  const displayPhoto = currentStaff?.photo || barberProfile?.photo || barberProfile?.avatar || undefined;
  const displaySubtitle = currentStaff?.phone
    ? formatPhone(currentStaff.phone)
    : (barberProfile?.phone ? formatPhone(barberProfile.phone) : (barberProfile?.shopName || ''));

  const userEmail = session?.user?.email || (session?.user?.user_metadata?.email as string) || '';

  const shareUrl = barberProfile?.slug ? `${window.location.origin}/#/agendar/${barberProfile.slug}` : '';

  const handleCopy = () => {
    if (shareUrl) {
      navigator.clipboard.writeText(shareUrl);
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 2000);
    }
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Agende comigo!',
          text: `Agende seu horário com ${barberProfile?.shopName || barberProfile?.shop_name || displayName}`,
          url: shareUrl
        });
      } catch (e) {
        // user canceled share
      }
    } else {
      handleCopy();
    }
  };

  return (
    <>
      <div className="px-4 pt-4 pb-24 relative space-y-6">
        {/* Bloco 1: Perfil (0ms) */}
        <motion.button 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, delay: 0, ease: [0.22, 1, 0.36, 1] }}
          onClick={onOpenProfile}
          className="w-full bg-white/5 hover:bg-white/[0.07] rounded-2xl p-4 flex items-center gap-4 text-left transition-colors"
        >
          <div className="w-16 h-16 rounded-full flex items-center justify-center text-white font-bold text-xl shrink-0 overflow-hidden shadow-sm bg-primary">
            {displayPhoto ? (
              <img src={displayPhoto} alt={displayName} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
            ) : (
              getInitials(displayName)
            )}
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="text-lg font-bold text-white truncate">{displayName}</h2>
            <p className="text-sm text-title truncate">{displaySubtitle}</p>
            {userEmail && (
              <p className="text-xs text-white/60 truncate flex items-center gap-1.5 mt-1">
                <Mail size={13} className="text-secondary shrink-0" />
                <span className="truncate">{userEmail}</span>
              </p>
            )}
          </div>
          <ChevronRight size={20} className="text-title shrink-0" />
        </motion.button>

        {/* Bloco 2: Card "Meu Link de Agendamento" (50ms) */}
        {barberProfile?.slug && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
            className="relative overflow-hidden bg-gradient-to-br from-[#2A2760] to-[#1E1B4B] border border-white/10 rounded-2xl p-4 space-y-4 shadow-xl"
          >
            {/* Decoração de fundo */}
            <div className="absolute -right-8 -top-8 w-36 h-36 rounded-full bg-secondary/10 blur-2xl pointer-events-none" />
            
            <div className="flex items-center gap-3 relative z-10">
              <div className="w-9 h-9 rounded-xl bg-secondary/20 flex items-center justify-center">
                <Link2 size={16} className="text-secondary" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white tracking-wide">Meu Link de Agendamento</h3>
                <p className="text-[11px] text-white/40">Compartilhe com seus clientes</p>
              </div>
            </div>

            <div className="bg-black/20 border border-white/5 rounded-xl px-3 py-2.5 relative z-10">
              <span className="text-[11px] text-white/50 truncate select-all font-mono block">
                {shareUrl}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 relative z-10">
              <button
                onClick={handleCopy}
                className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-white/5 hover:bg-white/10 active:scale-95 text-xs font-semibold text-white transition-all border border-white/5"
              >
                <Copy size={14} className={linkCopied ? "text-green-400" : "text-white/70"} />
                <span>{linkCopied ? 'Copiado!' : 'Copiar'}</span>
              </button>

              <button
                onClick={handleShare}
                className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-white/5 hover:bg-white/10 active:scale-95 text-xs font-semibold text-white transition-all border border-white/5"
              >
                <Share2 size={14} className="text-white/70" />
                <span>Compartilhar</span>
              </button>

              <button
                onClick={() => window.open(shareUrl, '_blank')}
                className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-secondary/10 hover:bg-secondary/20 active:scale-95 text-xs font-semibold text-secondary transition-all border border-secondary/10"
              >
                <ExternalLink size={14} />
                <span>Abrir</span>
              </button>
            </div>
          </motion.div>
        )}

        {/* Bloco 3: Grupo CONTA, ESTABELECIMENTO e SESSÃO (100ms) */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
          className="space-y-6"
        >
          {/* Seção CONTA */}
          <div className="space-y-4">
            <h3 className="text-xs font-semibold tracking-[0.08em] text-title px-4">CONTA</h3>
            <div className="bg-surface rounded-2xl overflow-hidden flex flex-col">
              <button 
                onClick={onOpenProfile}
                className="flex items-center gap-3 p-4 min-h-[60px] active:bg-white/5 transition-colors border-b border-white/5"
              >
                <div className="w-9 h-9 rounded-full bg-secondary/10 flex items-center justify-center shrink-0">
                  <User size={18} className="text-secondary" />
                </div>
                <div className="flex-1 text-left">
                  <p className="text-base font-medium text-white">Meu Perfil</p>
                  <p className="text-xs text-title mt-0.5">Nome, foto, telefone</p>
                </div>
                <ChevronRight size={18} className="text-title shrink-0" />
              </button>
              {permissions?.canManageWeeklySchedule && (
                <button 
                  onClick={onOpenWeekly}
                  className="flex items-center gap-3 p-4 min-h-[60px] active:bg-white/5 transition-colors border-b border-white/5"
                >
                  <div className="w-9 h-9 rounded-full bg-secondary/10 flex items-center justify-center shrink-0">
                    <Calendar size={18} className="text-secondary" />
                  </div>
                  <div className="flex-1 text-left">
                    <p className="text-base font-medium text-white">Padrão Semanal</p>
                    <p className="text-xs text-title mt-0.5">Horários e dias de trabalho</p>
                  </div>
                  <ChevronRight size={18} className="text-title shrink-0" />
                </button>
              )}
              
              {permissions?.canManageStaff && (
                <button 
                  onClick={onOpenStaff}
                  className="flex items-center gap-3 p-4 min-h-[60px] active:bg-white/5 transition-colors"
                >
                  <div className="w-9 h-9 rounded-full bg-secondary/10 flex items-center justify-center shrink-0">
                    <Users size={18} className="text-secondary" />
                  </div>
                  <div className="flex-1 text-left">
                    <p className="text-base font-medium text-white">Gerenciar Equipe</p>
                    <p className="text-xs text-title mt-0.5">Profissionais, comissões e disponibilidade</p>
                  </div>
                  <ChevronRight size={18} className="text-title shrink-0" />
                </button>
              )}

              {userRole === 'staff' && (
                <button 
                  onClick={onOpenWeekly}
                  className="flex items-center gap-3 p-4 min-h-[60px] active:bg-white/5 transition-colors"
                >
                  <div className="w-9 h-9 rounded-full bg-secondary/10 flex items-center justify-center shrink-0">
                    <Clock size={18} className="text-secondary" />
                  </div>
                  <div className="flex-1 text-left">
                    <p className="text-base font-medium text-white">Minha Disponibilidade</p>
                    <p className="text-xs text-title mt-0.5">Configurar meus dias e horários de trabalho</p>
                  </div>
                  <ChevronRight size={18} className="text-title shrink-0" />
                </button>
              )}
            </div>
          </div>

          {/* Seção ESTABELECIMENTO / MULTI-TENANT */}
          {userContexts && userContexts.length > 1 && (
            <div className="space-y-4 mt-6">
              <h3 className="text-xs font-semibold tracking-[0.08em] text-title px-4">ESTABELECIMENTO</h3>
              <div className="bg-surface rounded-2xl overflow-hidden">
                <button 
                  onClick={() => setShowSwitchModal(true)}
                  className="w-full flex items-center gap-3 p-4 min-h-[60px] active:bg-white/5 transition-colors text-left"
                >
                  <div className="w-9 h-9 rounded-full bg-primary/20 flex items-center justify-center shrink-0 text-primary">
                    <Building2 size={18} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-base font-medium text-white truncate">
                      {barberProfile?.shopName || barberProfile?.shop_name || 'Trocar Barbearia'}
                    </p>
                    <p className="text-xs text-title mt-0.5">
                      Você tem acesso a {userContexts.length} estabelecimentos
                    </p>
                  </div>
                  <ChevronRight size={18} className="text-title shrink-0" />
                </button>
              </div>
            </div>
          )}

          {/* Seção SESSÃO */}
          <div className="space-y-4 mt-8">
            <h3 className="text-xs font-semibold tracking-[0.08em] text-title px-4">SESSÃO</h3>
            <button 
              onClick={() => setShowLogoutConfirm(true)}
              className="w-full bg-surface rounded-2xl p-4 min-h-[60px] flex items-center gap-3 active:bg-red-500/10 transition-colors"
            >
              <div className="w-9 h-9 rounded-full bg-red-500/10 flex items-center justify-center shrink-0">
                <LogOut size={18} className="text-red-500" />
              </div>
              <p className="text-base font-medium text-red-500">Sair da conta</p>
            </button>
          </div>

          {/* Rodapé */}
          <div className="pt-4 pb-8">
            <p className="text-xs text-title/50 text-center">Meu Corte v1.0.0</p>
          </div>
        </motion.div>
      </div>

      {/* Modal para Troca de Barbearia */}
      <AnimatePresence>
        {showSwitchModal && userContexts && (
          <div className="fixed inset-0 z-[300] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-[#1E1B4B] w-full max-w-md rounded-[2rem] p-6 shadow-2xl border border-white/10 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-white/10 pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-primary/20 flex items-center justify-center text-primary">
                    <Building2 size={20} />
                  </div>
                  <div>
                    <h3 className="text-base font-black text-white uppercase tracking-tight">Trocar Estabelecimento</h3>
                    <p className="text-xs text-title/70">Selecione a barbearia desejada</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowSwitchModal(false)}
                  className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center text-title/70 hover:text-white transition-colors"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="space-y-2 max-h-[50vh] overflow-y-auto pr-1">
                {userContexts.map((ctx) => {
                  const isCurrent = activeTenant?.id === ctx.barbershopId;
                  return (
                    <button
                      key={ctx.barbershopId}
                      disabled={isSwitching}
                      onClick={async () => {
                        if (isCurrent) {
                          setShowSwitchModal(false);
                          return;
                        }
                        setIsSwitching(true);
                        try {
                          await switchBarbershopContext(ctx.barbershopId);
                          setShowSwitchModal(false);
                        } finally {
                          setIsSwitching(false);
                        }
                      }}
                      className={`w-full p-4 rounded-2xl border text-left transition-all flex items-center justify-between ${
                        isCurrent
                          ? 'bg-primary/20 border-primary shadow-lg shadow-primary/10'
                          : 'bg-white/5 border-white/10 hover:bg-white/10'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-bold text-white truncate">{ctx.name}</p>
                          {isCurrent && (
                            <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-primary text-white shrink-0">
                              Atual
                            </span>
                          )}
                        </div>
                        <span className={`inline-block mt-1 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                          ctx.role === 'owner' ? 'bg-amber-500/20 text-amber-300' :
                          ctx.role === 'admin' ? 'bg-purple-500/20 text-purple-300' :
                          'bg-blue-500/20 text-blue-300'
                        }`}>
                          {ctx.role === 'owner' ? 'Proprietário' : ctx.role === 'admin' ? 'Administrador' : 'Profissional'}
                        </span>
                      </div>
                      <ChevronRight size={18} className="text-title/50 ml-2 shrink-0" />
                    </button>
                  );
                })}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showLogoutConfirm && (
          <div className="fixed inset-0 z-[300] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-surface w-full max-w-sm rounded-[2rem] p-6 shadow-2xl border border-white/10"
            >
              <h3 className="text-lg font-black text-white text-center uppercase tracking-tight mb-2">Sair da conta?</h3>
              <p className="text-sm text-title text-center mb-8">Você precisará fazer login novamente.</p>
              <div className="flex gap-3">
                <button 
                  onClick={() => setShowLogoutConfirm(false)}
                  className="flex-1 h-12 rounded-xl text-white font-bold text-sm bg-white/5 hover:bg-white/10 transition-colors"
                >
                  Cancelar
                </button>
                <button 
                  onClick={() => {
                    setShowLogoutConfirm(false);
                    onLogout();
                  }}
                  className="flex-1 h-12 rounded-xl text-white font-bold text-sm bg-red-500 hover:bg-red-600 transition-colors"
                >
                  Sair
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};


const useScrollDirection = () => {
  const [isVisible, setIsVisible] = useState(true);
  const lastScrollY = useRef(0);
  const inactivityTimer = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    const handleScroll = () => {
      const currentScrollY = window.scrollY;
      
      // Detectar fim da página
      const isAtBottom = 
        window.innerHeight + window.scrollY >= 
        document.body.offsetHeight - 10;

      if (isAtBottom) {
        setIsVisible(true);
        lastScrollY.current = currentScrollY;
        return;
      }

      // Detectar inatividade
      if (inactivityTimer.current) clearTimeout(inactivityTimer.current);
      inactivityTimer.current = setTimeout(() => {
        setIsVisible(true);
      }, 2000);

      // Show if scrolling up or at the top
      if (currentScrollY < lastScrollY.current || currentScrollY < 10) {
        setIsVisible(true);
      } 
      // Hide if scrolling down and not at the top
      else if (currentScrollY > lastScrollY.current && currentScrollY > 50) {
        setIsVisible(false);
      }
      
      lastScrollY.current = currentScrollY;
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (inactivityTimer.current) clearTimeout(inactivityTimer.current);
    };
  }, []);

  return isVisible;
};

const AuthScreen: React.FC<{ onAuthenticated: () => void, initialView?: 'login' | 'register' }> = ({ onAuthenticated, initialView = 'login' }) => {
  const [view, setView] = useState<'login' | 'register'>(initialView);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const mapError = (err: any) => {
    const message = err.message || '';
    if (message === 'Preencha todos os campos' || message === 'As senhas não coincidem') return message;
    if (message.includes('Invalid login credentials')) return 'E-mail ou senha incorretos';
    if (message.includes('User already registered')) return 'Este e-mail já possui uma conta';
    if (message.includes('Password should be at least 6 characters')) return 'A senha deve ter pelo menos 6 caracteres';
    return 'Ocorreu um erro. Tente novamente.';
  };

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');
    setSuccessMsg('');

    try {
      if (!isSupabaseConfigured()) {
        throw new Error('Supabase não configurado');
      }

      if (view === 'login') {
        if (!email || !password) throw new Error('Preencha todos os campos');
        const { error: loginErr } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (loginErr) throw loginErr;

        onAuthenticated();
      } else {
        if (!email || !password || !confirmPassword) throw new Error('Preencha todos os campos');
        if (password.length < 6) throw new Error('Password should be at least 6 characters');
        if (password !== confirmPassword) throw new Error('As senhas não coincidem');
        
        const { error: signUpErr } = await supabase.auth.signUp({ email, password });
        if (signUpErr) throw signUpErr;
        
        localStorage.setItem('tesourando_new_user', 'true');
        setSuccessMsg('Conta criada! Verifique seu e-mail para confirmar.');
        setTimeout(() => {
          setView('login');
          setSuccessMsg('');
          setPassword('');
          setConfirmPassword('');
        }, 2000);
      }
    } catch (err: any) {
      setError(mapError(err));
    } finally {
      setIsLoading(false);
    }
  };

  const toggleView = () => {
    setView(prev => prev === 'login' ? 'register' : 'login');
    setError('');
    setSuccessMsg('');
    setEmail('');
    setPassword('');
    setConfirmPassword('');
  };

  return (
    <div className="h-[100dvh] w-full flex flex-col relative overflow-hidden bg-secondary font-sans">
      
      {/* Parte laranja */}
      <div className="flex-[3] w-full flex items-center justify-center relative z-0">
        <div className="absolute inset-0 bg-gradient-to-b from-black/10 to-transparent pointer-events-none" />
        
        {/* Logo */}
        <div className="relative z-10 flex flex-col items-center justify-center">
          <img 
            src="/logo512.svg" 
            alt="Logo" 
            className="w-32 h-32 object-contain drop-shadow-[0_4px_8px_rgba(0,0,0,0.3)]" 
          />
        </div>
      </div>

      {/* Card branco */}
      <div className="flex-[5] w-full bg-white rounded-t-[2rem] relative z-10 px-6 pt-7 pb-4 flex flex-col justify-between shadow-[0_-10px_40px_rgba(0,0,0,0.15)] overflow-hidden">
        
        <AnimatePresence mode="wait">
          <motion.div
            key={view}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.3 }}
            className="flex-1 flex flex-col"
          >
            {/* Header / Titulo */}
            <div className="mb-4">
              <h2 className="text-[26px] leading-tight font-black text-[#1E1B4B] mb-1 tracking-tight">
                {view === 'login' ? 'Bem-vindo, Barbeiro 👋' : 'Criar nova conta 👋'}
              </h2>
              <p className="text-[#1E1B4B] opacity-70 text-sm font-medium">
                {view === 'login' ? 'Preencha seus dados para entrar na plataforma.' : 'Preencha os dados abaixo para se registrar.'}
              </p>
            </div>

            {/* Form */}
            <form onSubmit={handleAuth} className="flex-1 flex flex-col justify-between">
              <div className="flex flex-col gap-3">
                
                {/* Email Field */}
                <div className="relative group">
                  <div className="absolute left-4 top-1/2 -translate-y-1/2 text-[#1E1B4B] transition-colors">
                    <Mail size={20} />
                  </div>
                  <input 
                    type="email"
                    placeholder="E-mail"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    className="w-full bg-[#F5F5F8] border border-[rgba(30,27,75,0.2)] text-[#1E1B4B] placeholder:text-[#1E1B4B] placeholder:opacity-50 rounded-2xl h-14 pl-12 pr-4 focus:ring-2 focus:ring-secondary/50 focus:border-secondary/50 outline-none transition-all font-medium"
                    required
                  />
                </div>

                {/* Password Field */}
                <div className="relative group">
                  <div className="absolute left-4 top-1/2 -translate-y-1/2 text-[#1E1B4B] transition-colors">
                    <Lock size={20} />
                  </div>
                  <input 
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Senha"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    className="w-full bg-[#F5F5F8] border border-[rgba(30,27,75,0.2)] text-[#1E1B4B] placeholder:text-[#1E1B4B] placeholder:opacity-50 rounded-2xl h-14 pl-12 pr-12 focus:ring-2 focus:ring-secondary/50 focus:border-secondary/50 outline-none transition-all font-medium"
                    required
                  />
                  <button 
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-[#1E1B4B] hover:opacity-70 transition-colors p-1"
                  >
                    {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                  </button>
                </div>

                {/* Confirm Password (Register View) */}
                {view === 'register' && (
                  <motion.div 
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    className="relative group overflow-hidden mt-1"
                  >
                    <div className="absolute left-4 top-1/2 -translate-y-1/2 text-[#1E1B4B] transition-colors">
                      <Lock size={20} />
                    </div>
                    <input 
                      type={showPassword ? 'text' : 'password'}
                      placeholder="Confirmar Senha"
                      value={confirmPassword}
                      onChange={e => setConfirmPassword(e.target.value)}
                      className="w-full bg-[#F5F5F8] border border-[rgba(30,27,75,0.2)] text-[#1E1B4B] placeholder:text-[#1E1B4B] placeholder:opacity-50 rounded-2xl h-14 pl-12 pr-4 focus:ring-2 focus:ring-secondary/50 focus:border-secondary/50 outline-none transition-all font-medium"
                      required
                    />
                  </motion.div>
                )}
                
                {/* Esqueci minha senha link */}
                <div className="flex justify-end pt-1">
                  {view === 'login' && (
                    <button type="button" className="text-sm font-semibold text-[#1E1B4B] hover:opacity-80 transition-opacity">
                      Esqueci minha senha
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-col gap-3">
                {/* Warnings/Success */}
                <AnimatePresence>
                  {error && (
                    <motion.div 
                      initial={{ opacity: 0, y: -5 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -5 }}
                      className="bg-red-50 border border-red-200 text-red-600 rounded-2xl p-3 text-sm text-center font-semibold"
                    >
                      {error}
                    </motion.div>
                  )}
                  {successMsg && (
                    <motion.div 
                      initial={{ opacity: 0, y: -5 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -5 }}
                      className="bg-green-50 border border-green-200 text-green-600 rounded-2xl p-3 text-sm text-center font-semibold"
                    >
                      {successMsg}
                    </motion.div>
                  )}
                </AnimatePresence>
                <button 
                  type="submit" 
                  disabled={isLoading}
                  className="bg-[#1E1B4B] text-white hover:bg-[#1E1B4B]/90 disabled:opacity-70 disabled:cursor-not-allowed h-[56px] rounded-2xl font-bold w-full transition-all active:scale-[0.98] shadow-lg shadow-[#1E1B4B]/20 flex items-center justify-center text-[15px] mt-2"
                >
                  {isLoading ? (
                    <div className="flex items-center justify-center gap-2">
                      <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>{view === 'login' ? 'Entrando...' : 'Criando conta...'}</span>
                    </div>
                  ) : (
                    <span>{view === 'login' ? 'Entrar' : 'Registrar'}</span>
                  )}
                </button>

                <div className="text-center mt-1">
                  <p className="text-[#1E1B4B] text-sm font-medium">
                    {view === 'login' ? 'Não tem uma conta?' : 'Já possui uma conta?'}{' '}
                    <button 
                      type="button"
                      onClick={toggleView}
                      className="font-bold text-[#1E1B4B] hover:opacity-80 transition-opacity ml-1"
                    >
                      {view === 'login' ? 'Registrar' : 'Entrar'}
                    </button>
                  </p>
                </div>
              </div>
            </form>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
};

export const AdminApp: React.FC = () => {
  const { 
    barberProfile, 
    appointments, 
    session, 
    isLoading, 
    activeTenant,
    barbershop,
    updateBarberProfile, 
    reloadData, 
    resetStore, 
    permissions, 
    userRole,
    staff,
    currentStaff,
    activeStaffProfileId,
    notifications,
    realtimeNotificationToast,
    dismissRealtimeNotificationToast,
    markNotificationAsRead,
    markAllNotificationsAsRead,
    clearReadNotifications,
    deleteNotification,
    onboardingState,
    authContext,
    activeContext,
    userContexts,
    switchBarbershopContext
  } = useStore();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isSetupCompleting, setIsSetupCompleting] = useState(false);
  const [showMissingTenantNotice, setShowMissingTenantNotice] = useState(false);
  const [activeTab, setActiveTabState] = useState<'agenda' | 'clientes' | 'servicos' | 'caixa' | 'configuracoes'>('agenda');
  const [tabDirection, setTabDirection] = useState<number>(0);
  const mainScrollRef = useRef<HTMLElement>(null);
  const TAB_ORDER: Record<'clientes' | 'servicos' | 'agenda' | 'caixa' | 'configuracoes', number> = {
    clientes: 0,
    servicos: 1,
    agenda: 2,
    caixa: 3,
    configuracoes: 4,
  };

  const scrollSectionToTop = useCallback((behavior: ScrollBehavior = 'instant') => {
    const mainEl = mainScrollRef.current;
    if (mainEl) {
      mainEl.scrollTo?.({ top: 0, behavior });
      if (behavior === 'instant') mainEl.scrollTop = 0;
    }
    const agendaScrollEl = document.querySelector('[data-agenda-scroll="true"]') as HTMLElement | null;
    if (agendaScrollEl) {
      agendaScrollEl.scrollTo?.({ top: 0, behavior });
      if (behavior === 'instant') agendaScrollEl.scrollTop = 0;
    }
    window.scrollTo({ top: 0, behavior });
    if (behavior === 'instant' && document.documentElement) {
      document.documentElement.scrollTop = 0;
    }
  }, []);

  const setActiveTab = useCallback((nextTab: 'agenda' | 'clientes' | 'servicos' | 'caixa' | 'configuracoes') => {
    setActiveTabState(prev => {
      if (prev === nextTab) return prev;
      scrollSectionToTop('instant');
      const prevIdx = TAB_ORDER[prev] ?? 2;
      const nextIdx = TAB_ORDER[nextTab] ?? 2;
      setTabDirection(nextIdx > prevIdx ? 1 : -1);
      return nextTab;
    });
  }, [scrollSectionToTop]);
  const [selectedDate, setSelectedDate] = useState(getTodayString());
  const [externalAgendaTarget, setExternalAgendaTarget] = useState<{
    date: string;
    staffId?: string | null;
    timestamp: number;
  } | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showAddCustomerModal, setShowAddCustomerModal] = useState(false);
  const [showWeeklyModal, setShowWeeklyModal] = useState(false);
  const [showStaffModal, setShowStaffModal] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showCalendarModal, setShowCalendarModal] = useState(false);
  const [reschedulingApt, setReschedulingApt] = useState<Appointment | null>(null);
  const [targetCustomerPhone, setTargetCustomerPhone] = useState<string | null>(null);
  
  const [prefilledSlot, setPrefilledSlot] = useState<{ date: string; time: string; staffId?: string } | null>(null);
  const [isExceptionalMode, setIsExceptionalMode] = useState(false);
  const [prefilledCustomer, setPrefilledCustomer] = useState<Customer | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [bookingToast, setBookingToast] = useState<string | null>(null);
  const bookingToastTimerRef = useRef<number | null>(null);
  const [showSetup, setShowSetup] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(() => !localStorage.getItem('tesourando_onboarding_shown'));

  const viewerStaffId = useMemo(() => {
    const viewerUserId = session?.user?.id;
    const matched = staff.find((s) => s.userId === viewerUserId || s.id === viewerUserId);
    return matched?.id || currentStaff?.id || activeStaffProfileId || null;
  }, [staff, currentStaff?.id, activeStaffProfileId, session?.user?.id]);

  const handleNavigateFromNotification = useCallback(
    (notif: AppNotification) => {
      const rawMeta = { ...(notif.meta || {}), ...(notif.data || {}) };
      const aptId = rawMeta.appointment_id || rawMeta.appointmentId;
      let targetDate: string | undefined = rawMeta.date
        ? String(rawMeta.date).substring(0, 10)
        : undefined;
      let targetStaffId: string | null =
        notif.staffId || rawMeta.staff_id || rawMeta.staffId || null;

      if (aptId) {
        const matchedApt = appointments.find((a) => a.id === aptId);
        if (!targetDate && matchedApt?.date) {
          targetDate = matchedApt.date;
        }
        if (!targetStaffId && matchedApt?.staffId) {
          targetStaffId = matchedApt.staffId;
        }
      }

      setActiveTab('agenda');
      if (targetDate) {
        setSelectedDate(targetDate);
      }
      setExternalAgendaTarget({
        date: targetDate || selectedDate,
        staffId: targetStaffId,
        timestamp: Date.now(),
      });
    },
    [appointments, selectedDate, setActiveTab]
  );

  // NOVO: Notificações gerenciadas de forma global pela Store
  const [panelOpen, setPanelOpen] = useState(false);

  useEffect(() => {
    if (isAuthenticated && !isLoading) {
      const isNewUserFlag = localStorage.getItem('tesourando_new_user');
      if (isNewUserFlag === 'true') {
        if (onboardingState?.isStaffMember || onboardingState?.isComplete || userRole === 'staff' || onboardingState?.status === 'network_error') {
          localStorage.removeItem('tesourando_new_user');
          setShowSetup(false);
        } else if (onboardingState && !onboardingState.isStaffMember && !onboardingState.isComplete && onboardingState.status !== 'network_error') {
          setShowSetup(true);
          localStorage.removeItem('tesourando_new_user');
        }
      }
    }
  }, [isAuthenticated, isLoading, onboardingState, userRole]);

  useEffect(() => {
    let timer: any;
    if (!activeTenant?.id && isAuthenticated && session && !isLoggingOut && !isLoading && !isSetupCompleting) {
      timer = setTimeout(() => {
        setShowMissingTenantNotice(true);
      }, 700);
    } else {
      setShowMissingTenantNotice(false);
    }
    return () => clearTimeout(timer);
  }, [activeTenant?.id, isAuthenticated, session, isLoggingOut, isLoading, isSetupCompleting]);

  const handleCompleteSetup = async () => {
    setIsSetupCompleting(true);
    await reloadData(); // força rebusca e hidratação imediata da barbearia
    setShowSetup(false);
    setTimeout(() => {
      setIsSetupCompleting(false);
    }, 800);
  };

  useEffect(() => {
    if (isAuthenticated) {
      window.scrollTo(0, 0);
      setActiveTab('agenda');
      setSelectedDate(getTodayString());
    }
  }, [isAuthenticated, isLoading]);

  useEffect(() => {
    scrollSectionToTop('instant');
  }, [activeTab, scrollSectionToTop]);

  const [authInitialView, setAuthInitialView] = useState<'login' | 'register'>('login');

  const handleOnboardingComplete = async (action?: 'login' | 'register') => {
    localStorage.setItem('tesourando_onboarding_shown', 'true');
    setShowOnboarding(false);
    if (action === 'register') {
      setAuthInitialView('register');
    } else {
      setAuthInitialView('login');
    }
  };

  const [photoTargetPhone, setPhotoTargetPhone] = useState<string | null>(null);
  const [showPhotoActionSheet, setShowPhotoActionSheet] = useState(false);
  const [showPhotoDescription, setShowPhotoDescription] = useState(false);

  const isVisible = useScrollDirection();
  const isAnyModalOpen = showAddModal || showAddCustomerModal || showWeeklyModal || 
                         showProfileModal || showCalendarModal || 
                         !!reschedulingApt || showPhotoActionSheet || showPhotoDescription;
  
  const footerVisible = isVisible && !isAnyModalOpen;
  const [tempPhoto, setTempPhoto] = useState<string | null>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  const { updateCustomerPhoto } = useStore();

  const handleCameraClick = (phone: string) => {
    setPhotoTargetPhone(phone);
    setShowPhotoActionSheet(true);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.[0] && photoTargetPhone) {
      try {
        const base64 = await compressImage(e.target.files[0]);
        setTempPhoto(base64);
        setShowPhotoDescription(true);
      } catch (err) {
        console.error("Erro ao processar foto:", err);
      } finally {
        if (cameraInputRef.current) cameraInputRef.current.value = '';
        if (galleryInputRef.current) galleryInputRef.current.value = '';
      }
    }
  };

  const handleConfirmPhoto = async (description: string) => {
    if (tempPhoto && photoTargetPhone) {
      const targetPhone = photoTargetPhone;
      const photoBase64 = tempPhoto;
      setTempPhoto(null);
      setShowPhotoDescription(false);
      setPhotoTargetPhone(null);

      try {
        await updateCustomerPhoto(targetPhone, photoBase64, description);
        setSuccessMessage('Foto adicionada ao histórico!');
        setTimeout(() => setSuccessMessage(null), 3000);
      } catch (err) {
        console.error('[Agenda] Erro ao salvar foto do cliente:', err);
        setSuccessMessage('Foto salva localmente, mas houve erro ao sincronizar.');
        setTimeout(() => setSuccessMessage(null), 4000);
      }
    }
  };

  const pendingTodayCount = useMemo(() => {
    const today = getTodayString();
    return appointments.filter(a => a.date === today && a.status === 'pending').length;
  }, [appointments]);

  useEffect(() => {
    const checkSession = async () => {
      if (isSupabaseConfigured()) {
        const result = await supabase.auth.getSession();
        if (result?.data?.session) {
          setIsAuthenticated(true);
        }
      }
    };
    checkSession();

    if (isSupabaseConfigured()) {
      const authResult = supabase.auth.onAuthStateChange((_event, session) => {
        setIsAuthenticated(!!session);
      });

      return () => {
        if (authResult?.data?.subscription) {
          authResult.data.subscription.unsubscribe();
        }
      };
    }
  }, []);

  const handleLogout = async () => {
    setIsLoggingOut(true);
    setIsAuthenticated(false);
    resetStore();
    try {
      if (isSupabaseConfigured()) {
        await supabase.auth.signOut();
      }
    } catch (err) {
      console.error('[AUTH] Erro ao deslogar:', err);
    } finally {
      setIsLoggingOut(false);
    }
  };

  const handleNavigateToCustomer = (phone: string) => {
    setTargetCustomerPhone(phone);
    setActiveTab('clientes');
  };

  const openAddWithSlot = (date: string, time: string, isExceptional: boolean = false, staffId?: string) => {
    setPrefilledSlot({ date, time, staffId });
    setIsExceptionalMode(isExceptional);
    setShowAddModal(true);
  };

  const openAddForCustomer = (customer: Customer) => {
    setPrefilledCustomer(customer);
    setShowAddModal(true);
  };

  const getGreetingOnly = () => {
    const hour = new Date().getHours();
    if (hour >= 5 && hour < 12) return 'Bom dia,';
    if (hour >= 12 && hour < 18) return 'Boa tarde,';
    return 'Boa noite,';
  };

  const getGreetingEmoji = () => {
    const hour = new Date().getHours();
    if (hour >= 5 && hour < 12) return '☀️';
    if (hour >= 12 && hour < 18) return '👋';
    return '🌙';
  };

  const getGreeting = () => {
    const hour = new Date().getHours();
    const name = currentStaff?.name || authContext?.profile?.name || onboardingState?.profile?.name || (barberProfile?.name && barberProfile.name !== 'Barbeiro' ? barberProfile.name : (userRole === 'admin_owner' ? 'Proprietário' : 'Profissional'));
    if (hour >= 5 && hour < 12) return `Bom dia, ${name}! ☀️`;
    if (hour >= 12 && hour < 18) return `Boa tarde, ${name}! 👋`;
    return `Boa noite, ${name}! 🌙`;
  };

  // 1. Sem sessão / Efetuando logout / Tela de Login
  if (isLoggingOut || !isAuthenticated || !session) {
    if (showOnboarding) {
      return <Onboarding onComplete={handleOnboardingComplete} />;
    }
    return <AuthScreen onAuthenticated={() => setIsAuthenticated(true)} initialView={authInitialView} />;
  }

  // 2. Loading autenticado (apenas no carregamento inicial quando contexto/tenant ainda não estão em memória)
  if (isLoading && !activeTenant && !authContext && !onboardingState) {
    return <div className="fixed inset-0 bg-[#363062]" />;
  }

  // 3. Seleção entre múltiplas barbearias caso usuário pertença a várias
  if (authContext?.accessKind === 'multi_tenant_selection') {
    return (
      <div className="min-h-screen bg-[#1E1B4B] flex flex-col items-center justify-center p-4">
        <div className="w-full max-w-md bg-[#2A2760] border border-white/10 rounded-3xl p-6 shadow-2xl space-y-6">
          <div className="text-center space-y-2">
            <div className="w-14 h-14 rounded-2xl bg-secondary/20 flex items-center justify-center mx-auto text-secondary">
              <Building2 size={28} />
            </div>
            <h2 className="text-xl font-black text-white uppercase tracking-tight">Selecione o Estabelecimento</h2>
            <p className="text-xs text-white/60">Você faz parte de mais de uma barbearia. Escolha qual deseja acessar:</p>
          </div>

          <div className="space-y-3">
            {userContexts?.map((ctx) => (
              <button
                key={ctx.barbershopId}
                onClick={() => switchBarbershopContext(ctx.barbershopId)}
                className="w-full p-4 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-between text-left transition-all active:scale-95 group"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-white group-hover:text-secondary transition-colors truncate">
                    {ctx.name}
                  </p>
                  <span className={`inline-block mt-1 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                    ctx.role === 'owner' ? 'bg-amber-500/20 text-amber-300' :
                    ctx.role === 'admin' ? 'bg-purple-500/20 text-purple-300' :
                    'bg-blue-500/20 text-blue-300'
                  }`}>
                    {ctx.role === 'owner' ? 'Proprietário' : ctx.role === 'admin' ? 'Administrador' : 'Profissional'}
                  </span>
                </div>
                <ChevronRight size={18} className="text-white/40 group-hover:text-white transition-colors ml-2 shrink-0" />
              </button>
            ))}
          </div>

          <div className="pt-2">
            <button
              onClick={handleLogout}
              className="w-full py-3 rounded-xl text-xs font-bold text-red-400 bg-red-500/10 hover:bg-red-500/20 transition-all flex items-center justify-center gap-2"
            >
              <LogOut size={14} />
              <span>Sair da conta</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 4. Onboarding incompleto / SetupWizard
  // REGRA OBRIGATÓRIA: Erro de rede (network_error) NUNCA deve abrir SetupWizard.
  // Usuário com membership staff/admin e staff_profile válido NUNCA deve abrir SetupWizard.
  const shouldOpenSetup = showSetup || (onboardingState && 
    !onboardingState.isComplete && 
    onboardingState.status !== 'network_error' && 
    onboardingState.status !== 'no_session' && 
    !onboardingState.isStaffMember);

  if (shouldOpenSetup) {
    return (
      <SetupWizard 
        initialStep={onboardingState?.step || 1} 
        onComplete={handleCompleteSetup} 
      />
    );
  }

  // 5. Tenant válido / AdminApp (ou erro recuperável se tenant nulo)
  if (!activeTenant?.id) {
    if (!isAuthenticated || !session || isLoggingOut) {
      return <AuthScreen onAuthenticated={() => setIsAuthenticated(true)} initialView={authInitialView} />;
    }

    if (activeContext?.kind === 'multiple_contexts_not_supported') {
      return (
        <div className="h-[100dvh] flex flex-col items-center justify-center bg-[#1E1B4B] p-6 text-center text-white">
          <div className="max-w-md w-full bg-[#2A2456] rounded-2xl p-6 border border-white/10 shadow-xl space-y-4">
            <div className="w-12 h-12 rounded-full bg-amber-500/20 text-amber-400 flex items-center justify-center mx-auto">
              <AlertTriangle size={24} />
            </div>
            <h2 className="text-lg font-bold text-white">Múltiplas Barbearias Detectadas</h2>
            <p className="text-sm text-gray-300">
              Esta conta já está vinculada a outra barbearia. O suporte a múltiplas barbearias por usuário ainda está em implantação.
            </p>
            <div className="flex flex-col gap-2 pt-2">
              <button
                onClick={handleLogout}
                className="w-full py-3 bg-white/10 text-white font-medium rounded-xl hover:bg-white/15 transition-colors"
              >
                Sair da conta
              </button>
            </div>
          </div>
        </div>
      );
    }

    if (activeContext?.kind === 'access_revoked' || (authContext as any)?.status === 'access_revoked') {
      const revokedReason = (activeContext?.kind === 'access_revoked' ? activeContext.reason : undefined)
        || (authContext as any)?.inactiveReason
        || 'Seu perfil de profissional nesta barbearia está inativo no momento. Entre em contato com a administração da barbearia para solicitar sua reativação.';
      return (
        <div className="h-[100dvh] flex flex-col items-center justify-center bg-[#1E1B4B] p-6 text-center text-white">
          <div className="max-w-md w-full bg-[#2A2456] rounded-2xl p-6 border border-white/10 shadow-xl space-y-4">
            <div className="w-12 h-12 rounded-full bg-rose-500/20 text-rose-400 flex items-center justify-center mx-auto">
              <AlertTriangle size={24} />
            </div>
            <h2 className="text-lg font-bold text-white">Acesso Inativo</h2>
            <p className="text-sm text-gray-300">
              {revokedReason}
            </p>
            <div className="flex flex-col gap-2 pt-2">
              <button
                onClick={handleLogout}
                className="w-full py-3 bg-white/10 text-white font-medium rounded-xl hover:bg-white/15 transition-colors"
              >
                Sair da conta
              </button>
            </div>
          </div>
        </div>
      );
    }

    // Prevenção contra flash/piscada quando o tenant estiver sendo carregado, hidratado ou recém-finalizado
    if (isLoading || isSetupCompleting || !showMissingTenantNotice || authContext?.activeBarbershopId || barbershop?.id) {
      return <div className="fixed inset-0 bg-[#1E1B4B]" />;
    }
    return (
      <div className="h-[100dvh] flex flex-col items-center justify-center bg-[#1E1B4B] p-6 text-center text-white">
        <div className="max-w-md w-full bg-[#2A2456] rounded-2xl p-6 border border-white/10 shadow-xl space-y-4">
          <div className="w-12 h-12 rounded-full bg-amber-500/20 text-amber-400 flex items-center justify-center mx-auto">
            <AlertTriangle size={24} />
          </div>
          <h2 className="text-lg font-bold text-white">Contexto da barbearia não encontrado</h2>
          <p className="text-sm text-gray-300">
            Não encontramos a barbearia vinculada à sua conta. Conclua a configuração inicial ou recarregue os dados.
          </p>
          <div className="flex flex-col gap-2 pt-2">
            <button
              onClick={() => setShowSetup(true)}
              className="w-full py-3 bg-[#48C78E] text-[#1E1B4B] font-bold rounded-xl hover:bg-[#3db37d] transition-colors"
            >
              Configurar barbearia
            </button>
            <button
              onClick={() => reloadData()}
              className="w-full py-3 bg-white/10 text-white font-medium rounded-xl hover:bg-white/15 transition-colors"
            >
              Recarregar dados
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-[100dvh] flex flex-col bg-[#1E1B4B] relative overflow-hidden">
      <motion.header 
        className={`sticky top-0 z-[100] bg-[#1E1B4B] flex items-center justify-between ${
          activeTab === 'agenda'
            ? 'h-14 px-4 sm:px-6 pt-1'
            : activeTab === 'caixa'
              ? 'py-2.5 px-4 sm:px-6'
              : 'h-20 px-6'
        }`}
        initial={false}
        animate={{ 
          y: footerVisible ? 0 : -100,
          opacity: footerVisible ? 1 : 0
        }}
        transition={{ duration: 0.3, ease: "easeInOut" }}
      >
        {/* Left: Identity & Profile */}
        <div className="flex items-center gap-3">
          {activeTab === 'agenda' ? (
            (() => {
              const headerDisplayName = currentStaff?.name || authContext?.profile?.name || onboardingState?.profile?.name || (barberProfile?.name && barberProfile.name !== 'Barbeiro' ? barberProfile.name : (userRole === 'admin_owner' ? 'Proprietário' : 'Profissional'));
              const headerDisplayPhoto = currentStaff?.photo || authContext?.profile?.photo || onboardingState?.profile?.photo || (barberProfile?.photo || undefined);

              return (
                <div className="flex items-center gap-2.5">
                  {/* Foto de perfil compacta com ring colorido */}
                  <button
                    onClick={() => setShowProfileModal(true)}
                    className="relative flex-shrink-0"
                  >
                    <div className="w-10 h-10 rounded-full overflow-hidden border-2 border-secondary/30 shadow-md shadow-secondary/20 bg-surface/80 ">
                      {headerDisplayPhoto ? (
                        <img src={headerDisplayPhoto} alt={headerDisplayName}
                          className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <User size={18} className="text-secondary" />
                        </div>
                      )}
                    </div>
                    {/* Dot de status online */}
                    <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-[#3CB878] rounded-full border-2 border-white " />
                  </button>
                  {/* Texto em 2 linhas compacto */}
                  <div className="flex flex-col leading-tight">
                    <span className="text-[10px] font-normal text-white/65 uppercase tracking-[1.2px] leading-none">
                      {getGreetingOnly()}
                    </span>
                    <span className="text-[17px] font-bold text-white leading-tight mt-0.5">
                      {headerDisplayName} {getGreetingEmoji()}
                    </span>
                  </div>
                </div>
              );
            })()
          ) : (
            <button 
              onClick={() => setActiveTab('agenda')}
              className={`${activeTab === 'caixa' ? 'w-9 h-9' : 'w-10 h-10'} rounded-full bg-surface text-white flex items-center justify-center hover:bg-primary/40 transition-colors shadow-sm`}
              title="Voltar para Agenda"
            >
              <ArrowLeft size={activeTab === 'caixa' ? 18 : 20} />
            </button>
          )}
        </div>

        {/* Center: Title (Only for other tabs) */}
        {activeTab !== 'agenda' && (
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-center pointer-events-none">
            <h2 className="text-lg font-bold uppercase tracking-tight text-white ">
              {activeTab === 'clientes' ? 'Clientes' : activeTab === 'servicos' ? 'Serviços' : activeTab === 'configuracoes' ? 'Gestão' : activeTab === 'caixa' ? 'Financeiro' : 'Financeiro'}
            </h2>
          </div>
        )}

        {/* Right: Notifications */}
        <div className="flex items-center shrink-0">
          <button
            onClick={() => setPanelOpen(true)}
            className="relative p-2"
          >
            <Bell size={22} className="text-white" />
            {notifications.filter(n => !n.read).length > 0 && (
              <span className="absolute top-1 right-1 min-w-[18px] h-[18px] bg-[#F97316] rounded-full text-[10px] font-black text-white flex items-center justify-center px-1">
                {notifications.filter(n => !n.read).length > 99 ? '99+' : notifications.filter(n => !n.read).length}
              </span>
            )}
          </button>
        </div>
        
      </motion.header>

      <main ref={mainScrollRef} className={`relative flex-1 flex flex-col min-h-0 bg-[#1E1B4B] ${activeTab === 'agenda' ? 'overflow-hidden z-0' : activeTab === 'caixa' ? 'overflow-y-auto overflow-x-hidden' : 'overflow-y-auto overflow-x-hidden pb-[92px]'}`}>
        <motion.div
          key={activeTab}
          initial={activeTab === 'caixa' ? { opacity: 0 } : { opacity: 0, y: 8, x: tabDirection * 6 }}
          animate={activeTab === 'caixa' ? { opacity: 1 } : { opacity: 1, y: 0, x: 0 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className={`flex-1 flex flex-col w-full ${activeTab === 'agenda' ? 'min-h-0 overflow-hidden' : ''}`}
        >
          {activeTab === 'agenda' && (
              <AgendaView 
                  selectedDate={selectedDate}
                  setSelectedDate={setSelectedDate}
                  externalAgendaTarget={externalAgendaTarget}
                  onOpenCustomer={handleNavigateToCustomer} 
                  showWeeklyModal={showWeeklyModal}
                  setShowWeeklyModal={setShowWeeklyModal}
                  onReschedule={setReschedulingApt}
                  onAddInSlot={openAddWithSlot}
                  handleCameraClick={handleCameraClick}
                  onSuccess={(msg) => {
                    if (bookingToastTimerRef.current) {
                      window.clearTimeout(bookingToastTimerRef.current);
                    }
                    const formattedMsg = msg.startsWith('✓') ? msg : `✓ ${msg}`;
                    setBookingToast(formattedMsg);
                    bookingToastTimerRef.current = window.setTimeout(() => {
                      setBookingToast(null);
                    }, 2500);
                  }}
                  onNavigateToCaixa={() => setActiveTab('caixa')}
              />
          )}
          {activeTab === 'clientes' && (
            <CustomersView 
              initialPhone={targetCustomerPhone} 
              clearInitial={() => setTargetCustomerPhone(null)} 
              onNewAppointment={openAddForCustomer}
              onAddCustomer={() => setShowAddCustomerModal(true)}
              onSuccess={(msg) => {
                setSuccessMessage(msg);
                setTimeout(() => setSuccessMessage(null), 3000);
              }}
            />
          )}
          {activeTab === 'caixa' && <CaixaView />}
          {activeTab === 'configuracoes' && (
            <ConfiguracoesScreen 
              onOpenProfile={() => setShowProfileModal(true)} 
              onOpenWeekly={() => setShowWeeklyModal(true)} 
              onOpenStaff={() => setShowStaffModal(true)} 
              onLogout={handleLogout} 
            />
          )}
          {activeTab === 'servicos' && (
            <ServicesView 
              onSuccess={(msg) => {
                setSuccessMessage(msg);
                setTimeout(() => setSuccessMessage(null), 3000);
              }}
            />
          )}
        </motion.div>
      </main>

      {/* Banner Toast Flutuante de Notificação em Tempo Real (4s) */}
      <AnimatePresence>
        {realtimeNotificationToast && (
          <motion.div
            key={realtimeNotificationToast.id}
            initial={{ opacity: 0, y: -28, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -24, scale: 0.96 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            onClick={() => {
              const toastNotif = realtimeNotificationToast;
              dismissRealtimeNotificationToast();
              if (!toastNotif.read) {
                markNotificationAsRead(toastNotif.id);
              }
              handleNavigateFromNotification(toastNotif);
            }}
            className={`fixed top-3 left-1/2 -translate-x-1/2 z-[350] w-[calc(100%-1.5rem)] max-w-[420px] p-3.5 rounded-2xl border shadow-[0_12px_32px_rgba(0,0,0,0.45)] backdrop-blur-xl flex items-start gap-3 cursor-pointer ${
              realtimeNotificationToast.type === 'appointment_cancelled'
                ? 'bg-[#0F1E35]/95 border-rose-500/45'
                : 'bg-[#0F1E35]/95 border-[#F59E0B]/45'
            }`}
          >
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                realtimeNotificationToast.type === 'appointment_cancelled'
                  ? 'bg-rose-500/20 border-rose-500/35 text-rose-400'
                  : 'bg-[#F59E0B]/20 border-[#F59E0B]/35 text-[#F59E0B]'
              }`}
            >
              <Bell size={18} />
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-black text-white truncate">
                  {String(realtimeNotificationToast.title || '')
                    .replace(/^[\p{Emoji}\p{Emoji_Presentation}\uFE0F\s]+/u, '')
                    .trim() || realtimeNotificationToast.title}
                </p>
                <span className="text-[10px] font-extrabold text-[#F59E0B] shrink-0">
                  Ver na agenda →
                </span>
              </div>
              <p className="text-xs text-slate-200 font-semibold leading-snug mt-0.5 line-clamp-2">
                {realtimeNotificationToast.message}
              </p>
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                dismissRealtimeNotificationToast();
              }}
              className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors shrink-0"
              aria-label="Fechar aviso"
            >
              <X size={14} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Slim Toast Pós-Agendamento (2.5s no topo, 1 linha) */}
      <AnimatePresence>
        {bookingToast && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="fixed top-4 inset-x-4 z-[360] max-w-sm mx-auto pointer-events-none flex justify-center"
          >
            <div className="bg-emerald-500 text-slate-950 px-4 py-2.5 rounded-full shadow-[0_8px_24px_rgba(16,185,129,0.38)] border border-emerald-300/50 flex items-center gap-2 text-xs font-black tracking-tight whitespace-nowrap truncate">
              <span>{bookingToast}</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Success Toast */}
      <AnimatePresence>
        {successMessage && (
          <motion.div 
            initial={{ opacity: 0, y: 50, x: '-50%' }}
            animate={{ opacity: 1, y: 0, x: '-50%' }}
            exit={{ opacity: 0, y: 50, x: '-50%' }}
            className="fixed bottom-24 left-1/2 -translate-x-1/2 z-[300] bg-green-600 text-white px-6 py-4 rounded-2xl shadow-2xl flex items-center gap-3 font-black uppercase tracking-widest text-[10px]"
          >
            <div className="w-6 h-6 bg-surface/20 rounded-full flex items-center justify-center">
              <Check size={14} />
            </div>
            {successMessage}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modais Globais */}
      <AnimatePresence>
        {showSetup && !onboardingState?.isStaffMember && userRole !== 'staff' && (
          <SetupWizard onComplete={handleCompleteSetup} />
        )}

        {showWeeklyModal && (
          <WorkScheduleModal 
            isOpen={showWeeklyModal}
            onClose={() => setShowWeeklyModal(false)} 
            canChooseStaff={userRole === 'admin_owner' || userRole === 'admin'}
            onSuccess={(msg) => {
              setSuccessMessage(msg);
              setTimeout(() => setSuccessMessage(null), 3000);
            }}
          />
        )}

        {showStaffModal && (
          <StaffConfigModal onClose={() => setShowStaffModal(false)} />
        )}
      </AnimatePresence>

      {(showAddModal || reschedulingApt) && (
        <AddAppointmentModal 
          selectedDate={reschedulingApt ? reschedulingApt.date : (prefilledSlot?.date || getTodayString())} 
          selectedTime={reschedulingApt ? reschedulingApt.time : (prefilledSlot?.time || '')}
          prefilledStaffId={reschedulingApt ? reschedulingApt.staffId : prefilledSlot?.staffId}
          prefilledCustomer={prefilledCustomer}
          isExceptional={reschedulingApt ? Boolean(reschedulingApt.isExceptional || reschedulingApt.observation?.includes('[EXCEPCIONAL]')) : isExceptionalMode}
          editingAppointment={reschedulingApt}
          onClose={() => { 
            setShowAddModal(false); 
            setReschedulingApt(null);
            setPrefilledSlot(null); 
            setPrefilledCustomer(null);
            setIsExceptionalMode(false);
          }} 
          onSuccess={(savedTime?: string, isEdit?: boolean, isEncaixe?: boolean) => {
            if (bookingToastTimerRef.current) {
              window.clearTimeout(bookingToastTimerRef.current);
            }
            const targetTime = savedTime || reschedulingApt?.time || prefilledSlot?.time || '';
            const label = isEncaixe ? 'Encaixe' : 'Agendamento';
            if (isEdit) {
              setBookingToast(targetTime ? `✓ ${label} atualizado para ${targetTime}` : `✓ ${label} atualizado com sucesso`);
            } else {
              setBookingToast(targetTime ? `✓ ${label} salvo para ${targetTime}` : `✓ ${label} salvo com sucesso`);
            }
            bookingToastTimerRef.current = window.setTimeout(() => {
              setBookingToast(null);
            }, 2500);
          }}
        />
      )}
      {showAddCustomerModal && (
        <AddCustomerModal 
          onClose={() => setShowAddCustomerModal(false)}
          onSuccess={(msg) => {
            setSuccessMessage(msg);
            setTimeout(() => setSuccessMessage(null), 3000);
          }}
        />
      )}
      {showProfileModal && (
        <ProfileModal 
          onClose={() => setShowProfileModal(false)} 
          onSuccess={(msg) => {
            setSuccessMessage(msg);
            setTimeout(() => setSuccessMessage(null), 3000);
          }}
        />
      )}

      <motion.div 
        className="fixed bottom-0 left-0 w-full z-40 pointer-events-none"
        initial={false}
        animate={{ 
          y: footerVisible ? 0 : 100,
          opacity: footerVisible ? 1 : 0
        }}
        transition={{ duration: 0.3, ease: "easeInOut" }}
      >
          <nav className="bg-[#1E1B4B]/95 backdrop-blur-xl border-t border-white/10 pt-[8px] pb-[max(10px,env(safe-area-inset-bottom))] flex justify-between items-center h-[64px] pointer-events-auto px-2 relative z-50">
            {[
              { id: 'clientes', label: 'Clientes', icon: Users, ariaLabel: 'Ir para Clientes' },
              { id: 'servicos', label: 'Serviços', icon: Scissors, ariaLabel: 'Ir para Serviços' },
              { id: 'agenda', label: 'Agenda', icon: Calendar, ariaLabel: 'Ir para Agenda', isCenter: true },
              { id: 'caixa', label: 'Financeiro', icon: Wallet, ariaLabel: 'Ir para Financeiro' },
              { id: 'configuracoes', label: 'Gestão', icon: Settings, ariaLabel: 'Ir para Gestão' },
            ].filter(item => {
              if (item.id === 'caixa') {
                return permissions?.canViewCaixa;
              }
              return true;
            }).map((item) => {
              const isActive = activeTab === item.id;
              
              if (item.isCenter) {
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      if (isActive) {
                        scrollSectionToTop('smooth');
                      } else {
                        setActiveTab('agenda');
                      }
                    }}
                    className="flex flex-col items-center justify-start flex-1 h-[64px] transition-transform duration-[180ms] ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.92]"
                    aria-label={item.ariaLabel}
                    aria-current={isActive ? 'page' : undefined}
                  >
                    <div className={`bg-secondary rounded-full flex items-center justify-center -translate-y-2.5 relative transition-all duration-[200ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${isActive ? 'shadow-[0_6px_20px_rgba(249,148,23,0.6)] scale-[1.05] ring-2 ring-white/20' : 'shadow-[0_4px_16px_rgba(249,148,23,0.4)] opacity-90'}`} style={{ padding: '10px 12px' }}>
                      <item.icon size={26} className="text-white" />
                      {!isActive && pendingTodayCount > 0 && (
                        <div className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 text-white rounded-full flex items-center justify-center text-[8px] font-bold border-2 border-white ">
                          {pendingTodayCount}
                        </div>
                      )}
                    </div>
                    <span className={`font-semibold text-[12px] -mt-1 transition-colors duration-[180ms] ${isActive ? 'text-secondary' : 'text-white'}`}>
                      {item.label}
                    </span>
                  </button>
                );
              }
              
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    if (isActive) {
                      scrollSectionToTop('smooth');
                    } else {
                      setActiveTab(item.id as any);
                      if (item.id !== 'clientes') setTargetCustomerPhone(null);
                    }
                  }}
                  className="flex flex-col items-center justify-center flex-1 h-full min-h-[44px] transition-transform duration-[180ms] ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.88] active:opacity-75 relative"
                  aria-label={item.ariaLabel}
                  aria-current={isActive ? 'page' : undefined}
                >
                  <div className="relative mb-0.5 flex flex-col items-center justify-center pt-1">
                    <div
                      className={`w-1.5 h-1.5 rounded-full bg-secondary transition-all duration-[200ms] ease-[cubic-bezier(0.22,1,0.36,1)] absolute -top-1.5 ${
                        isActive ? 'opacity-100 scale-100 shadow-[0_0_8px_rgba(249,148,23,0.8)]' : 'opacity-0 scale-0'
                      }`}
                    />
                    <item.icon size={22} className={`transition-all duration-[200ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${isActive ? 'text-secondary -translate-y-[1px] scale-[1.06]' : 'text-white/40 scale-100'}`} />
                  </div>
                  <span className={`text-[12px] font-medium transition-colors duration-[200ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${isActive ? 'text-secondary font-semibold' : 'text-white/40'}`}>
                    {item.label}
                  </span>
                </button>
              );
            })}
          </nav>
      </motion.div>

      <input type="file" accept="image/*" capture="environment" ref={cameraInputRef} className="hidden" onChange={handleFileChange} />
      <input type="file" accept="image/*" ref={galleryInputRef} className="hidden" onChange={handleFileChange} />

      <NotificacoesPanel
        open={panelOpen}
        onClose={() => setPanelOpen(false)}
        notifications={notifications}
        onMarkRead={markNotificationAsRead}
        onMarkAllRead={markAllNotificationsAsRead}
        onClearRead={clearReadNotifications}
        onDelete={deleteNotification}
        onNavigateToAppointment={handleNavigateFromNotification}
        isOwner={userRole === 'admin_owner' || userRole === 'admin'}
        myStaffId={viewerStaffId}
        staffList={staff}
      />

      <AnimatePresence>
        {showPhotoActionSheet && (
          <PhotoActionSheet 
            isOpen={showPhotoActionSheet}
            onClose={() => setShowPhotoActionSheet(false)}
            onSelect={(source) => {
              setShowPhotoActionSheet(false);
              if (source === 'camera') cameraInputRef.current?.click();
              else galleryInputRef.current?.click();
            }}
          />
        )}
        {showPhotoDescription && tempPhoto && (
          <PhotoDescriptionModal 
            isOpen={showPhotoDescription}
            photo={tempPhoto}
            onClose={() => {
              setShowPhotoDescription(false);
              setTempPhoto(null);
              setPhotoTargetPhone(null);
            }}
            onConfirm={handleConfirmPhoto}
          />
        )}
      </AnimatePresence>
    </div>
  );
};

const CasinoRollingChar: React.FC<{
  char: string;
  isRolling: boolean;
}> = ({ char, isRolling }) => {
  const isDigit = char >= '0' && char <= '9';

  if (!isDigit || !isRolling) {
    return <span className="inline-block whitespace-pre tabular-nums">{char}</span>;
  }

  return (
    <motion.span
      key={char}
      initial={{ y: '55%', opacity: 0.45 }}
      animate={{ y: '0%', opacity: 1 }}
      transition={{ duration: 0.08, ease: 'easeOut' }}
      className="inline-block tabular-nums will-change-transform"
    >
      {char}
    </motion.span>
  );
};

const CasinoSlotCurrency: React.FC<{
  value: number;
  contextKey: string;
  shouldAnimateRef: React.MutableRefObject<boolean>;
  onAnimationStart?: (delta: number) => void;
  className?: string;
}> = ({ value, contextKey, shouldAnimateRef, onAnimationStart, className = '' }) => {
  // O texto exibido vem EXCLUSIVAMENTE de displayValue (inicializado apenas na montagem)
  const [displayValue, setDisplayValue] = useState<number>(() => value);
  const [isRolling, setIsRolling] = useState<boolean>(false);

  // Guarda o último valor estável renderizado na tela para partir estritamente dele no rAF
  const prevValueRef = useRef<number>(value);
  const prevContextRef = useRef<string>(contextKey);
  const rafRef = useRef<number | null>(null);
  const onAnimationStartRef = useRef(onAnimationStart);
  onAnimationStartRef.current = onAnimationStart;

  useEffect(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    // Se o usuário trocou de data, aba ou filtro de equipe, sincroniza imediatamente sem animar
    if (prevContextRef.current !== contextKey) {
      prevContextRef.current = contextKey;
      prevValueRef.current = value;
      setIsRolling(false);
      setDisplayValue(value);
      return;
    }

    const startVal = prevValueRef.current;
    const targetVal = value;

    if (Math.abs(targetVal - startVal) < 0.005) {
      if (displayValue !== targetVal) {
        setDisplayValue(targetVal);
      }
      setIsRolling(false);
      return;
    }

    // Só anima estilo cassino quando o valor subiu em decorrência de concluir atendimento
    if (targetVal > startVal && shouldAnimateRef.current) {
      const delta = targetVal - startVal;
      const duration = 750; // ~750ms fluido com curva easeOutExpo
      let startTime: number | null = null;

      const tick = (now: number) => {
        if (startTime === null) {
          startTime = now;
          setIsRolling(true);
          onAnimationStartRef.current?.(delta);
        }

        const elapsed = Math.max(0, now - startTime);
        const progress = Math.min(1, elapsed / duration);
        // Curva easeOutExpo: desaceleração progressiva sem jamais ultrapassar targetVal
        const eased = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress);
        const currentVal = Math.min(targetVal, Math.max(startVal, startVal + delta * eased));

        if (progress < 1) {
          prevValueRef.current = currentVal;
          setDisplayValue(currentVal);
          rafRef.current = requestAnimationFrame(tick);
        } else {
          prevValueRef.current = targetVal;
          setDisplayValue(targetVal);
          setIsRolling(false);
          rafRef.current = null;
        }
      };

      // Mantém displayValue congelado em startVal até o 1º frame do requestAnimationFrame
      rafRef.current = requestAnimationFrame(tick);

      return () => {
        if (rafRef.current !== null) {
          cancelAnimationFrame(rafRef.current);
          rafRef.current = null;
        }
      };
    }

    // Mudança que não veio de conclusão de atendimento (ex: estorno ou carga inicial do banco)
    prevValueRef.current = targetVal;
    setIsRolling(false);
    setDisplayValue(targetVal);
  }, [value, contextKey, shouldAnimateRef]);

  // Renderiza EXCLUSIVAMENTE a partir de displayValue (nunca da prop value diretamente)
  const formattedDisplay = useMemo(() => formatCurrency(displayValue), [displayValue]);

  return (
    <motion.span
      animate={isRolling ? { scale: [1, 1.07, 1] } : { scale: 1 }}
      transition={{ duration: 0.75, ease: 'easeOut' }}
      className={`inline-flex items-baseline origin-left tabular-nums overflow-hidden ${className}`}
    >
      {formattedDisplay.split('').map((char, idx) => (
        <CasinoRollingChar key={idx} char={char} isRolling={isRolling} />
      ))}
    </motion.span>
  );
};

const AgendaView: React.FC<{ 
    selectedDate: string;
    setSelectedDate: (date: string) => void;
    externalAgendaTarget?: { date: string; staffId?: string | null; timestamp: number } | null;
    onOpenCustomer: (phone: string) => void; 
    showWeeklyModal: boolean; 
    setShowWeeklyModal: (show: boolean) => void; 
    onReschedule: (apt: Appointment) => void;
    onAddInSlot: (date: string, time: string, isExceptional?: boolean, staffId?: string) => void;
    handleCameraClick: (phone: string) => void;
    onSuccess?: (msg: string) => void;
    onNavigateToCaixa?: () => void;
}> = ({ selectedDate, setSelectedDate, externalAgendaTarget, onOpenCustomer, showWeeklyModal, setShowWeeklyModal, onReschedule, onAddInSlot, handleCameraClick, onSuccess, onNavigateToCaixa }) => {
  const { appointments, finishAppointment, revertAppointment, deleteAppointment, blockedSlots, unblockedSlots, toggleSlotAvailability, toggleSlotUnblock, weeklySchedule, markNoShow, toggleWeeklyBreak, fetchAppointmentsByDate, staff, currentStaff, selectedStaffId, setSelectedStaffId, barberProfile, activeTenant, session, userRole } = useStore();
  const [isAgendaSwitching, setIsAgendaSwitching] = useState(false);
  
  // Context Switcher State (Minha agenda vs Equipe)
  const [agendaContext, setAgendaContext] = useState<'mine' | 'team'>('mine');
  const [teamFilter, setTeamFilter] = useState<'all' | string>('all');
  const [showTeamFilterModal, setShowTeamFilterModal] = useState(false);
  const [showTeamDropdown, setShowTeamDropdown] = useState(false);
  const isTeamMode = agendaContext === 'team';
  const prevAgendaKeyRef = useRef(`${selectedDate}|${agendaContext}|${teamFilter}`);

  // Deep linking: quando uma notificação é clicada para ver um agendamento na Agenda
  useEffect(() => {
    if (!externalAgendaTarget) return;
    const isOwner = userRole === 'admin_owner' || userRole === 'admin';
    if (!isOwner) return;

    const viewerUserId = session?.user?.id;
    const viewerStaff =
      staff.find((s) => s.userId === viewerUserId || s.id === viewerUserId) || currentStaff;
    const myStaffId = viewerStaff?.id;

    if (externalAgendaTarget.staffId) {
      if (myStaffId && externalAgendaTarget.staffId === myStaffId) {
        setAgendaContext('mine');
      } else {
        setAgendaContext('team');
        setTeamFilter(externalAgendaTarget.staffId);
      }
    }
  }, [externalAgendaTarget, userRole, staff, currentStaff, session?.user?.id]);

  useEffect(() => {
    let cancelled = false;
    setViewDate(new Date(selectedDate + 'T12:00:00'));
    const currentKey = `${selectedDate}|${agendaContext}|${teamFilter}`;

    if (prevAgendaKeyRef.current === currentKey) {
      fetchAppointmentsByDate(selectedDate);
      return;
    }
    prevAgendaKeyRef.current = currentKey;

    setIsAgendaSwitching(true);
    const minTimer = new Promise(r => setTimeout(r, 170));
    Promise.all([
      Promise.resolve(fetchAppointmentsByDate(selectedDate)).catch(() => {}),
      minTimer
    ]).finally(() => {
      if (!cancelled) setIsAgendaSwitching(false);
    });

    return () => {
      cancelled = true;
    };
  }, [selectedDate, agendaContext, teamFilter]);

  const [activeSlotMenu, setActiveSlotMenu] = useState<string | null>(null);
  const [activeCancelMenu, setActiveCancelMenu] = useState<string | null>(null);
  const [activeNoShowMenu, setActiveNoShowMenu] = useState<string | null>(null);
  const [activeFinishMenu, setActiveFinishMenu] = useState<string | null>(null);
  const [activeRevertMenu, setActiveRevertMenu] = useState<string | null>(null);
  const [activeUnlockMenu, setActiveUnlockMenu] = useState<string | null>(null);
  const [activeMoreMenuAptId, setActiveMoreMenuAptId] = useState<string | null>(null);
  const [moreMenuConfirmAction, setMoreMenuConfirmAction] = useState<'noshow' | 'cancel' | null>(null);
  const [expandedCompletedId, setExpandedCompletedId] = useState<string | null>(null);
  const [finishingId, setFinishingId] = useState<string | null>(null);
  const [weeklyUnlockSlot, setWeeklyUnlockSlot] = useState<string | null>(null);

  const fullStaffList = useMemo(() => {
    const tenantOwnerId = activeTenant?.id || barberProfile?.id || session?.user?.id;
    return staff.filter(s => s.status === 'active').sort((a, b) => {
      const aIsAdmin = (a.role === 'admin' || a.role === 'admin_owner' || a.userId === tenantOwnerId || a.id === tenantOwnerId) ? 1 : 0;
      const bIsAdmin = (b.role === 'admin' || b.role === 'admin_owner' || b.userId === tenantOwnerId || b.id === tenantOwnerId) ? 1 : 0;
      if (aIsAdmin !== bIsAdmin) {
        return bIsAdmin - aIsAdmin;
      }
      return (a.name || '').localeCompare(b.name || '');
    });
  }, [staff, activeTenant?.id, barberProfile?.id, session?.user?.id]);

  const totalTeamCount = useMemo(() => fullStaffList.length, [fullStaffList]);

  const selectedTeamMember = useMemo(() => {
    if (teamFilter === 'all') return null;
    return fullStaffList.find(s => s.id === teamFilter || s.userId === teamFilter) || null;
  }, [teamFilter, fullStaffList]);

  useEffect(() => {
    if (userRole && userRole !== 'admin_owner') {
      if (agendaContext !== 'mine') {
        setAgendaContext('mine');
      }
    }
    if (totalTeamCount < 2 && agendaContext !== 'mine') {
      setAgendaContext('mine');
    }
  }, [userRole, agendaContext, totalTeamCount]);

  useEffect(() => {
    const viewerUserId = session?.user?.id;
    const viewerStaff = staff.find(s => s.userId === viewerUserId || s.id === viewerUserId) || currentStaff;
    if (agendaContext === 'mine') {
      setSelectedStaffId(viewerStaff?.id || 'all');
    } else {
      setSelectedStaffId(teamFilter);
    }
  }, [agendaContext, teamFilter, staff, currentStaff, session?.user?.id, setSelectedStaffId]);

  const isAppointmentForContext = useCallback((a: Appointment) => {
    const viewerUserId = session?.user?.id;
    const isOwner = userRole === 'admin_owner' || userRole === 'admin';

    // Find viewer's staff profile if present
    const viewerStaff = staff.find(s => s.userId === viewerUserId || s.id === viewerUserId) || currentStaff;
    const viewerStaffId = viewerStaff?.id;

    if (!isOwner) {
      // Colaborador comum (role === 'staff'): SEMPRE visualiza apenas seus próprios agendamentos por staff_profiles.id
      if (!viewerStaffId) return false;
      return a.staffId === viewerStaffId;
    }

    // Modo Administrador / Proprietário
    if (agendaContext === 'mine') {
      // "Minha agenda" do admin: filtra exatamente pelo staff_profiles.id do admin
      if (!viewerStaffId) return false;
      return a.staffId === viewerStaffId;
    }

    // agendaContext === 'team'
    if (teamFilter === 'all') {
      // "Equipe > Todos": Agenda consolidada da barbearia
      return true;
    }

    // "Equipe > [profissional específico]"
    const targetStaff = staff.find(s => s.id === teamFilter || s.userId === teamFilter);
    const targetStaffId = targetStaff?.id || teamFilter;

    return a.staffId === targetStaffId;
  }, [agendaContext, teamFilter, userRole, session?.user?.id, currentStaff, staff]);

  // Inline Calendar States
  const [isCalendarExpanded, setIsCalendarExpanded] = useState(false);
  const [viewDate, setViewDate] = useState(new Date(selectedDate + 'T12:00:00'));
  const [viewMode, setViewMode] = useState<'days' | 'years'>('days');
  const [slideDirection, setSlideDirection] = useState(0);
  const [activeFilter, setActiveFilter] = useState<'todos' | 'agendados' | 'livres' | 'concluidos'>('todos');
  const [showFilterMenu, setShowFilterMenu] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);
  const [parallaxOffset, setParallaxOffset] = useState(0);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    
    const handleScroll = () => {
      const offset = Math.min(el.scrollTop, 100);
      setParallaxOffset(offset);
    };
    
    el.addEventListener('scroll', handleScroll);
    return () => el.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) {
      el.scrollTo?.({ top: 0, behavior: 'instant' });
      el.scrollTop = 0;
    }
    setParallaxOffset(0);
  }, [selectedDate, agendaContext, teamFilter, activeFilter]);

  useEffect(() => {
    if (showTeamFilterModal) {
      const originalStyle = window.getComputedStyle(document.body).overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = originalStyle;
      };
    }
  }, [showTeamFilterModal]);

  const getAppointmentsCount = (dateStr: string) => {
    return appointments.filter(a => a.date === dateStr && a.status === 'pending' && isAppointmentForContext(a)).length;
  };

  const getStaffAppointmentsCount = (memberId: string, memberUserId?: string, dateStr: string = selectedDate) => {
    return appointments.filter(a => {
      if (a.date !== dateStr || a.status !== 'pending') return false;
      return a.staffId === memberId || (memberUserId && a.staffId === memberUserId);
    }).length;
  };

  const formatMonthYear = (date: Date) => {
    const formatted = date.toLocaleString('pt-BR', { month: 'long', year: 'numeric' });
    return formatted.charAt(0).toUpperCase() + formatted.slice(1);
  };

  const weekDays = useMemo(() => {
    const current = new Date(selectedDate + 'T12:00:00');
    const day = current.getDay();
    // Monday is 1, Sunday is 0. Let's start week on Monday.
    const diff = current.getDate() - day + (day === 0 ? -6 : 1); 
    const monday = new Date(current.setDate(diff));
    
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      const dateStr = d.toISOString().split('T')[0];
      const dayOfWeek = d.getDay();
      const dayLabel = ["DOM", "SEG", "TER", "QUA", "QUI", "SEX", "SAB"][dayOfWeek];
      const dayNum = d.getDate().toString().padStart(2, '0');
      const hasAppointments = appointments.some(a => a.date === dateStr && isAppointmentForContext(a));
      const isOpen = weeklySchedule[dayOfWeek]?.isOpen;
      return { dateStr, dayLabel, dayNum, hasAppointments, isOpen };
    });
  }, [selectedDate, appointments, weeklySchedule, isAppointmentForContext]);

  const stats = useMemo(() => {
    const today = getTodayString();
    
    // Day stats for selectedDate
    const dayApts = appointments.filter(a => a.date === selectedDate && a.status === 'completed' && isAppointmentForContext(a));
    const dayRevenue = dayApts.reduce((sum, a) => sum + (a.price || 0), 0);
    
    // Week stats based on selectedDate's week
    const current = new Date(selectedDate + 'T12:00:00');
    const day = current.getDay();
    const diff = current.getDate() - day + (day === 0 ? -6 : 1);
    const monday = new Date(current.setDate(diff));
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    
    const mondayStr = monday.toISOString().split('T')[0];
    const sundayStr = sunday.toISOString().split('T')[0];
    
    const weekApts = appointments.filter(a => a.date >= mondayStr && a.date <= sundayStr && a.status === 'completed' && isAppointmentForContext(a));
    const weekRevenue = weekApts.reduce((sum, a) => sum + (a.price || 0), 0);

    // Labels
    const isToday = selectedDate === today;
    const dayLabel = isToday ? "HOJE" : new Date(selectedDate + 'T12:00:00').toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }).replace('.', '');
    
    // Check if selectedDate is in current week
    const now = new Date();
    const nowDay = now.getDay();
    const nowDiff = now.getDate() - nowDay + (nowDay === 0 ? -6 : 1);
    const currentMonday = new Date(now.setDate(nowDiff));
    const currentMondayStr = currentMonday.toISOString().split('T')[0];
    
    const isCurrentWeek = mondayStr === currentMondayStr;
    const weekLabel = isCurrentWeek ? "SEMANA" : `${monday.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }).replace('.', '')} - ${sunday.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }).replace('.', '')}`;
    
    return {
      dayCount: dayApts.length,
      dayRevenue,
      weekCount: weekApts.length,
      weekRevenue,
      dayLabel,
      weekLabel
    };
  }, [appointments, selectedDate, isAppointmentForContext]);

  const navigateWeek = (direction: 'prev' | 'next') => {
    setSlideDirection(direction === 'next' ? 1 : -1);
    const d = new Date(selectedDate + 'T12:00:00');
    d.setDate(d.getDate() + (direction === 'next' ? 7 : -7));
    setSelectedDate(d.toISOString().split('T')[0]);
  };

  const handleAgendaSwipeLeft = () => {
    if (isCalendarExpanded) {
      if (viewMode !== 'days') return;
      setSlideDirection(1);
      setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 1));
    } else {
      navigateWeek('next');
    }
  };

  const handleAgendaSwipeRight = () => {
    if (isCalendarExpanded) {
      if (viewMode !== 'days') return;
      const newDate = new Date(viewDate.getFullYear(), viewDate.getMonth() - 1, 1);
      if (newDate.getFullYear() >= 2026) {
        setSlideDirection(-1);
        setViewDate(newDate);
      }
    } else {
      navigateWeek('prev');
    }
  };

  const agendaSwipeHandlers = useSwipe(handleAgendaSwipeLeft, handleAgendaSwipeRight);

  const closeAllMenus = useCallback(() => {
    setActiveSlotMenu(null);
    setActiveCancelMenu(null);
    setActiveNoShowMenu(null);
    setActiveFinishMenu(null);
    setActiveRevertMenu(null);
    setActiveUnlockMenu(null);
  }, []);

  // Outside click detection
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (!target.closest('.menu-container') && !target.closest('.slot-trigger') && !target.closest('.menu-trigger')) {
        closeAllMenus();
      }
    };

    if (activeSlotMenu || activeCancelMenu || activeNoShowMenu || activeFinishMenu || activeRevertMenu || activeUnlockMenu) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [activeSlotMenu, activeCancelMenu, activeNoShowMenu, activeFinishMenu, activeRevertMenu, activeUnlockMenu, closeAllMenus]);

  const [casinoSpinState, setCasinoSpinState] = useState<{
    key: number;
    addedPrice: number;
    active: boolean;
  }>({
    key: 0,
    addedPrice: 0,
    active: false,
  });
  const casinoTimerRef = useRef<number | null>(null);
  const shouldAnimateCasinoRef = useRef<boolean>(false);
  const casinoTriggeredForFinishRef = useRef<boolean>(false);
  const pendingAddedPriceRef = useRef<number>(0);

  useEffect(() => {
    return () => {
      if (casinoTimerRef.current) {
        window.clearTimeout(casinoTimerRef.current);
      }
    };
  }, []);

  const triggerCasinoJackpotOnRafStart = useCallback((delta: number) => {
    if (casinoTriggeredForFinishRef.current) return;
    casinoTriggeredForFinishRef.current = true;

    const effectiveAdded = pendingAddedPriceRef.current > 0 ? pendingAddedPriceRef.current : delta;
    if (casinoTimerRef.current) {
      window.clearTimeout(casinoTimerRef.current);
    }
    const spinId = Date.now();
    setCasinoSpinState({
      key: spinId,
      addedPrice: effectiveAdded,
      active: true,
    });
    casinoTimerRef.current = window.setTimeout(() => {
      shouldAnimateCasinoRef.current = false;
      setCasinoSpinState((prev) => (prev.key === spinId ? { ...prev, active: false } : prev));
    }, 1250);

    // Dispara confetes sincronizado exatamente com o 1º frame do requestAnimationFrame
    confetti({
      particleCount: 100,
      spread: 70,
      origin: { y: 0.7 },
      colors: ['#F99417', '#3CB878', '#ffffff'],
      zIndex: 100,
    });
  }, []);

  const handleFinish = async (id: string) => {
    const targetApt = appointments.find((a) => a.id === id);
    const addedPrice = Number(targetApt?.price || 0);

    shouldAnimateCasinoRef.current = true;
    casinoTriggeredForFinishRef.current = false;
    pendingAddedPriceRef.current = addedPrice;

    setFinishingId(id);
    try {
      await finishAppointment(id);
      // Caso o atendimento tenha valor R$ 0,00 (sem delta numérico), ainda dispara os confetes após confirmar
      if (!casinoTriggeredForFinishRef.current && addedPrice <= 0) {
        triggerCasinoJackpotOnRafStart(0);
      }
    } catch (err: any) {
      shouldAnimateCasinoRef.current = false;
      console.error("[handleFinish] Erro ao finalizar atendimento no servidor:", err);
      alert(err?.message || "Erro ao finalizar atendimento no servidor.");
    } finally {
      setFinishingId(null);
    }
  };

  useLockBodyScroll(!!weeklyUnlockSlot);

  const dayOfWeek = new Date(selectedDate + 'T12:00:00').getDay();
  const dateBlockedSlots = blockedSlots[selectedDate] || [];
  const dayConfig = weeklySchedule[dayOfWeek];
  const currentDayAppointments = useMemo(() => {
    return appointments.filter(a => {
      const isDateMatch = a.date === selectedDate;
      if (!isDateMatch) return false;
      return isAppointmentForContext(a);
    });
  }, [appointments, selectedDate, isAppointmentForContext]);

  const parseTimeToMinutes = useCallback((timeStr: string) => {
    const [h, m] = normalizeTime(timeStr).split(':').map(Number);
    return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
  }, []);

  const isEncaixeApt = useCallback((apt?: Appointment | null) => {
    return Boolean(apt && (apt.isExceptional || apt.observation?.includes('[EXCEPCIONAL]')));
  }, []);

  const baseDaySlots = useMemo(() => {
    if (!dayConfig?.isOpen) return [];
    return generateTimeSlots(dayConfig.start, dayConfig.end).map(s => normalizeTime(s));
  }, [dayConfig]);

  const pendingDayAppointments = useMemo(() => {
    return currentDayAppointments.filter(a => a.status !== 'completed' && a.status !== 'no-show');
  }, [currentDayAppointments]);

  const generatedSlots = useMemo(() => {
    const pendingTimes = pendingDayAppointments.map(a => normalizeTime(a.time));
    const allSlots = Array.from(new Set([...baseDaySlots, ...pendingTimes]));
    return allSlots.sort((a, b) => a.localeCompare(b));
  }, [baseDaySlots, pendingDayAppointments]);

  const isPast = (time: string) => {
    const today = getTodayString();
    if (selectedDate < today) return true;
    if (selectedDate > today) return false;
    const [h, m] = time.split(':').map(Number);
    const now = new Date();
    const slotDate = new Date();
    slotDate.setHours(h, m, 0, 0);
    return slotDate < now;
  };

  type AgendaTimelineItem =
    | { kind: 'appointments'; slot: string; appointments: Appointment[] }
    | { kind: 'slot'; slot: string };

  const activeSlots = useMemo<AgendaTimelineItem[]>(() => {
    const baseSet = new Set(baseDaySlots);
    const rows: AgendaTimelineItem[] = [];

    for (const slot of generatedSlots) {
      const startingPending = pendingDayAppointments
        .filter(a => normalizeTime(a.time) === slot)
        .sort((a, b) => {
          const encDiff = (isEncaixeApt(a) ? 1 : 0) - (isEncaixeApt(b) ? 1 : 0);
          if (encDiff !== 0) return encDiff;
          return (a.createdAt || 0) - (b.createdAt || 0);
        });

      if (startingPending.length > 0) {
        rows.push({ kind: 'appointments', slot, appointments: startingPending });
        continue;
      }

      if (!baseSet.has(slot)) continue;

      const slotMin = parseTimeToMinutes(slot);
      const isCoveredByAnyApt = currentDayAppointments.some(a => {
        const startMin = parseTimeToMinutes(a.time);
        const endMin = startMin + (a.duration || 30);
        return slotMin >= startMin && slotMin < endMin;
      });

      if (isCoveredByAnyApt) continue;
      if (isPast(slot)) continue;

      rows.push({ kind: 'slot', slot });
    }

    return rows;
  }, [generatedSlots, baseDaySlots, pendingDayAppointments, currentDayAppointments, selectedDate, parseTimeToMinutes, isEncaixeApt]);

  const completedAppointments = useMemo(() => {
    return currentDayAppointments
      .filter(a => a.status === 'completed' || a.status === 'no-show')
      .sort((a, b) => b.time.localeCompare(a.time));
  }, [currentDayAppointments]);

  return (
    <div className="flex-1 flex flex-col relative z-0 bg-[#363062] min-h-0">
      <div className="bg-[#1E1B4B] pt-0.5 pb-3 px-4 relative z-10 w-full shrink-0">
        <motion.div
          {...agendaSwipeHandlers}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.18, delay: 0, ease: [0.22, 1, 0.36, 1] }}
          className="overflow-hidden"
        >
        {/* Integrated Compact Calendar Header */}
        <div className="flex flex-col items-center relative">
          <div className="flex items-center justify-center w-full relative h-6">
            {/* Left aligned previous month button (when expanded) */}
            <div className="absolute left-2">
              {isCalendarExpanded && (
                <button 
                  onClick={() => {
                    const newDate = new Date(viewDate.getFullYear(), viewDate.getMonth() - 1, 1);
                    if (newDate.getFullYear() >= 2026) {
                      setSlideDirection(-1);
                      setViewDate(newDate);
                    }
                  }}
                  className={`p-1 hover:bg-surface/80 rounded-full transition-colors ${isTeamMode ? 'text-[#8B7CFF]' : 'text-secondary'}`}
                >
                  <ChevronLeft size={16} />
                </button>
              )}
            </div>

            {/* Centered Month/Year button */}
            <button 
              onClick={() => {
                if (isCalendarExpanded) {
                  if (viewMode === 'years') setViewMode('days');
                  else setIsCalendarExpanded(false);
                } else {
                  setIsCalendarExpanded(true);
                  setViewDate(new Date(selectedDate + 'T12:00:00'));
                  setViewMode('days');
                }
              }}
              className="flex items-center gap-1 px-2.5 py-0.5 hover:bg-primary/40 rounded-lg transition-colors z-10"
            >
              <span className="text-[12px] font-bold text-white/90 tracking-wide">
                {formatMonthYear(viewDate)}
              </span>
              <motion.div
                animate={{ rotate: isCalendarExpanded ? 180 : 0 }}
                transition={{ duration: 0.3 }}
              >
                <ChevronRight size={13} className={`${isTeamMode ? 'text-[#8B7CFF]' : 'text-secondary'} rotate-90 transition-colors`} />
              </motion.div>
            </button>

            {/* Right aligned next month button OR Hoje button */}
            <div className="absolute right-2 flex items-center gap-2">
              <AnimatePresence>
                {!isCalendarExpanded && selectedDate !== getTodayString() && (
                  <motion.button 
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.8 }}
                    transition={{ duration: 0.2 }}
                    onClick={() => {
                      setSelectedDate(getTodayString());
                      setViewDate(new Date(getTodayString() + 'T12:00:00'));
                    }}
                    className={`px-2.5 h-5 rounded-full text-white text-[9px] font-bold uppercase tracking-widest transition-colors flex items-center gap-1 ${
                      isTeamMode ? 'bg-[#8B7CFF] hover:bg-[#7A6AE6]' : 'bg-secondary hover:bg-amber-600'
                    }`}
                  >
                    <RotateCcw size={9} strokeWidth={3} />
                    Hoje
                  </motion.button>
                )}
              </AnimatePresence>
              {isCalendarExpanded && (
                <button 
                  onClick={() => {
                    setSlideDirection(1);
                    setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 1));
                  }}
                  className={`p-1 hover:bg-surface/80 rounded-full transition-colors ${isTeamMode ? 'text-[#8B7CFF]' : 'text-secondary'}`}
                >
                  <ChevronRight size={16} />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Inline Calendar Content */}
        <AnimatePresence mode="wait">
          {isCalendarExpanded && (
            <motion.div
              key={viewMode === 'days' ? `days-${viewDate.getMonth()}-${viewDate.getFullYear()}` : 'years'}
              initial={{ height: 0, opacity: 0, x: slideDirection * 20 }}
              animate={{ height: 'auto', opacity: 1, x: 0 }}
              exit={{ height: 0, opacity: 0, x: -slideDirection * 20 }}
              transition={{ duration: 0.3, ease: "easeInOut" }}
              className="overflow-hidden bg-surface  px-4"
            >
              {viewMode === 'days' ? (
                <div className="pb-3">
                  <div className="grid grid-cols-7 gap-1 mb-1">
                    {['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sab', 'Dom'].map((d) => (
                      <div key={d} className="h-6 flex items-center justify-center text-[9px] font-black text-title uppercase">{d}</div>
                    ))}
                  </div>
                  <div className="grid grid-cols-7 gap-1">
                    {(() => {
                      const daysInMonth = new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 0).getDate();
                      const firstDayOfMonth = new Date(viewDate.getFullYear(), viewDate.getMonth(), 1).getDay();
                      const offset = firstDayOfMonth === 0 ? 6 : firstDayOfMonth - 1;
                      
                      const days = [];
                      // Previous month days
                      const prevMonthLastDay = new Date(viewDate.getFullYear(), viewDate.getMonth(), 0).getDate();
                      for (let i = offset - 1; i >= 0; i--) {
                        const d = prevMonthLastDay - i;
                        const date = new Date(viewDate.getFullYear(), viewDate.getMonth() - 1, d);
                        const dateStr = date.toISOString().split('T')[0];
                        const count = getAppointmentsCount(dateStr);
                        days.push(
                          <div key={`prev-${d}`} className="h-9 flex items-center justify-center relative opacity-20">
                            <span className="text-[11px] font-bold text-title">{d}</span>
                            {count > 0 && (
                              <div className="absolute top-0.5 right-0.5 w-3 h-3 bg-[#8A98A8] text-white rounded-full flex items-center justify-center text-[6px] font-bold">
                                {count > 9 ? '9+' : count}
                              </div>
                            )}
                          </div>
                        );
                      }
                      
                      // Current month days
                      for (let d = 1; d <= daysInMonth; d++) {
                        const date = new Date(viewDate.getFullYear(), viewDate.getMonth(), d);
                        const dateStr = date.toISOString().split('T')[0];
                        const isSelected = dateStr === selectedDate;
                        const isToday = dateStr === getTodayString();
                        const dayOfWeek = date.getDay();
                        const isClosed = !weeklySchedule[dayOfWeek]?.isOpen;
                        const count = getAppointmentsCount(dateStr);
                        
                        days.push(
                          <button
                            key={d}
                            onClick={() => {
                              setSelectedDate(dateStr);
                              setIsCalendarExpanded(false);
                            }}
                            className={`h-9 w-full flex-col rounded-xl flex items-center justify-center text-[12px] font-bold transition-all relative
                              ${isSelected 
                                ? (isTeamMode ? 'bg-[#8B7CFF] text-white shadow-[0_0_0_2px_#1E1B4B,0_0_0_4px_#8B7CFF]' : 'bg-secondary text-white shadow-[0_0_0_2px_#1E1B4B,0_0_0_4px_#F99417]') 
                                : isToday 
                                  ? (isTeamMode ? 'bg-[#8B7CFF]/25 text-white ring-1 ring-[#8B7CFF]/50' : 'bg-secondary/25 text-white ring-1 ring-secondary/50') 
                                  : isClosed 
                                    ? 'text-muted line-through ' 
                                    : 'hover:bg-primary/40 bg-surface text-white '}`}
                          >
                            <span>{d}</span>
                            {isToday && <div className={`w-1 h-1 rounded-full mt-0.5 ${isSelected ? 'bg-white' : (isTeamMode ? 'bg-[#8B7CFF]' : 'bg-secondary')}`}></div>}
                            {count > 0 && (
                              <div className={`absolute top-0.5 right-0.5 w-3.5 h-3.5 rounded-full flex items-center justify-center text-[7px] font-black bg-white shadow-sm border border-black/5 ${isTeamMode ? 'text-[#8B7CFF]' : 'text-[#F99417]'}`}>
                                {count > 9 ? '9+' : count}
                              </div>
                            )}
                          </button>
                        );
                      }

                      // Next month days
                      const remaining = 42 - days.length;
                      for (let d = 1; d <= remaining; d++) {
                        const date = new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, d);
                        const dateStr = date.toISOString().split('T')[0];
                        const count = getAppointmentsCount(dateStr);
                        days.push(
                          <div key={`next-${d}`} className="h-9 flex items-center justify-center relative opacity-20">
                            <span className="text-[11px] font-bold text-title">{d}</span>
                            {count > 0 && (
                              <div className="absolute top-0.5 right-0.5 w-3 h-3 bg-[#8A98A8] text-white rounded-full flex items-center justify-center text-[6px] font-bold">
                                {count > 9 ? '9+' : count}
                              </div>
                            )}
                          </div>
                        );
                      }
                      
                      return days;
                    })()}
                  </div>
                </div>
              ) : (
                <div className="pb-4 grid grid-cols-3 gap-2">
                  {Array.from({ length: 9 }, (_, i) => 2026 + i).map(year => (
                    <button
                      key={year}
                      onClick={() => {
                        setViewDate(new Date(year, viewDate.getMonth(), 1));
                        setViewMode('days');
                      }}
                      className={`h-11 rounded-xl flex items-center justify-center font-bold text-sm transition-all
                        ${viewDate.getFullYear() === year ? (isTeamMode ? 'bg-[#8B7CFF] text-white shadow-sm' : 'bg-secondary text-white shadow-sm') : 'bg-primary/40  text-white  hover:bg-[#E2E8F0]'}`}
                    >
                      {year}
                    </button>
                  ))}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Compact Weekly Selector */}
        {!isCalendarExpanded && (
          <div className="flex items-center mx-0 mt-1 py-1.5 px-1.5 rounded-2xl bg-white/[0.08]">
            <button 
              onClick={() => navigateWeek('prev')}
              className="w-7 h-8 flex items-center justify-center text-white/50 hover:text-white transition-colors"
            >
              <ChevronLeft size={18} />
            </button>
            
            <AnimatePresence mode="wait">
              <motion.div
                key={weekDays[0]?.dateStr}
                initial={{ opacity: 0, x: slideDirection * 15 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -slideDirection * 15 }}
                transition={{ duration: 0.2 }}
                className="flex-1 flex justify-between gap-1"
              >
                {weekDays.map((day) => {
                  const isSelected = day.dateStr === selectedDate;
                  const isToday = day.dateStr === getTodayString();
                  const isClosed = !day.isOpen;
                  const count = getAppointmentsCount(day.dateStr);
                  
                  return (
                    <button
                      key={day.dateStr}
                      onClick={() => setSelectedDate(day.dateStr)}
                      className={`flex-1 flex flex-col items-center justify-center rounded-xl transition-all py-1 relative
                        ${isSelected 
                          ? (isTeamMode ? 'bg-[#8B7CFF] text-white shadow-[0_0_0_2px_#1E1B4B,0_0_0_4px_#8B7CFF]' : 'bg-secondary text-white shadow-[0_0_0_2px_#1E1B4B,0_0_0_4px_#F99417]') 
                          : isToday 
                            ? (isTeamMode ? 'bg-[#8B7CFF]/25 text-white ring-1 ring-[#8B7CFF]/50' : 'bg-secondary/25 text-white ring-1 ring-secondary/50') 
                            : isClosed
                              ? 'text-white/30 line-through '
                              : 'hover:bg-white/5 text-white/80'}`}
                    >
                      <span className={`text-[9px] font-bold uppercase tracking-tighter leading-none
                        ${isSelected ? 'text-white/80' : isToday ? 'text-white/90' : isClosed ? 'line-through' : 'text-white/60'}`}>
                        {day.dayLabel}
                      </span>
                      <span className={`text-[13px] font-black flex flex-col items-center leading-tight mt-0.5
                        ${isSelected ? 'text-white' : isToday ? 'text-white' : isClosed ? 'text-white/30 ' : 'text-white '}`}>
                        <span>{day.dayNum}</span>
                        {isToday && <div className={`w-1 h-1 rounded-full mt-0.5 ${isSelected ? 'bg-white' : (isTeamMode ? 'bg-[#8B7CFF]' : 'bg-secondary')}`}></div>}
                      </span>
                      {count > 0 && (
                        <div className={`absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full flex items-center justify-center text-[8px] font-black bg-white shadow-sm border border-black/5 ${isTeamMode ? 'text-[#8B7CFF]' : 'text-[#F99417]'}`}>
                          {count > 9 ? '9+' : count}
                        </div>
                      )}
                    </button>
                  );
                })}
              </motion.div>
            </AnimatePresence>

            <button 
              onClick={() => navigateWeek('next')}
              className="w-7 h-8 flex items-center justify-center text-white/50 hover:text-white transition-colors"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        )}

        {/* Slim Segmented Control Switcher: Minha agenda | Equipe (h-9) com pílula deslizante suave */}
        {userRole === 'admin_owner' && totalTeamCount >= 2 && (
          <div className="relative grid grid-cols-2 p-1 bg-[#161F33] border border-white/10 rounded-full w-full items-center mt-2 h-9 overflow-hidden">
            {/* Indicador deslizante suave */}
            <motion.div
              initial={false}
              animate={{
                x: agendaContext === 'team' ? '100%' : '0%',
              }}
              transition={{
                type: 'spring',
                stiffness: 400,
                damping: 32,
                mass: 0.8,
              }}
              className={`absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-full pointer-events-none transition-colors duration-300 ${
                agendaContext === 'team'
                  ? 'bg-[#8B7CFF] shadow-md shadow-[#8B7CFF]/30'
                  : 'bg-gradient-to-r from-amber-500 to-orange-500 shadow-md shadow-amber-500/20'
              }`}
            />
            <button
              type="button"
              onClick={() => {
                setAgendaContext('mine');
                setShowTeamDropdown(false);
              }}
              className={`relative z-10 w-full h-7 rounded-full flex items-center justify-center gap-1.5 transition-colors duration-200 bg-transparent ${
                agendaContext === 'mine'
                  ? 'text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <User className="w-3.5 h-3.5 shrink-0" />
              <span className="text-[11px] font-bold tracking-wide uppercase whitespace-nowrap leading-none">Minha Agenda</span>
            </button>
            {(() => {
              const totalTeamPendingCount = appointments.filter(a => a.date === selectedDate && a.status === 'pending').length;
              return (
                <button
                  type="button"
                  onClick={() => {
                    setAgendaContext('team');
                    setTeamFilter('all');
                    setShowTeamDropdown(false);
                  }}
                  className={`relative z-10 w-full h-7 rounded-full flex items-center justify-center gap-1.5 transition-colors duration-200 bg-transparent ${
                    agendaContext === 'team'
                      ? 'text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Users className="w-3.5 h-3.5 shrink-0" />
                  <span className="text-[11px] font-bold tracking-wide uppercase whitespace-nowrap leading-none">Equipe</span>
                  {totalTeamPendingCount > 0 && (
                    <span className={`min-w-[16px] h-[16px] px-1 rounded-full flex items-center justify-center text-[9px] font-black leading-none shadow-sm transition-colors duration-200 ${
                      agendaContext === 'team'
                        ? 'bg-white text-[#8B7CFF]'
                        : 'bg-[#8B7CFF]/20 text-[#8B7CFF] border border-[#8B7CFF]/30'
                    }`}>
                      {totalTeamPendingCount > 99 ? '99+' : totalTeamPendingCount}
                    </span>
                  )}
                </button>
              );
            })()}
          </div>
        )}
        </motion.div>

      {/* Compact Summary Cards ("Hoje" and "Semana Atual") */}
      <div className="w-full px-0 mt-2 mb-0">
        <div 
          className="grid grid-cols-2 gap-2.5 items-stretch max-w-lg mx-auto"
          style={{
            opacity: Math.max(0, 1 - (parallaxOffset / 100)),
            pointerEvents: parallaxOffset > 50 ? 'none' : 'auto',
            transition: 'opacity 0.15s ease-out'
          }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 6 }}
            animate={
              casinoSpinState.active
                ? { opacity: 1, scale: [1, 1.035, 0.99, 1.015, 1], y: 0 }
                : { opacity: 1, scale: 1, y: 0 }
            }
            transition={{ duration: casinoSpinState.active ? 0.85 : 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="h-full flex flex-col"
          >
            <button 
              onClick={onNavigateToCaixa}
              className={`w-full h-full rounded-2xl p-3 flex flex-col justify-between ${
                isTeamMode 
                  ? 'bg-[#8B7CFF] shadow-[0_4px_14px_rgba(139,124,255,0.28)]' 
                  : 'bg-[#F99417] shadow-[0_4px_12px_rgba(0,0,0,0.18)]'
              } ${
                casinoSpinState.active
                  ? 'ring-2 ring-yellow-300 shadow-[0_0_24px_rgba(250,204,21,0.75)]'
                  : ''
              } relative overflow-hidden group text-left active:scale-[0.97] transition-all duration-200`}
            >
              {/* Feixe de luz Jackpot estilo Cassino */}
              <AnimatePresence>
                {casinoSpinState.active && (
                  <motion.div
                    key={`shimmer-day-${casinoSpinState.key}`}
                    initial={{ x: '-130%', opacity: 0.95 }}
                    animate={{ x: '220%', opacity: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.95, ease: 'easeInOut' }}
                    className="absolute inset-y-0 w-20 bg-gradient-to-r from-transparent via-white/45 to-transparent -skew-x-12 pointer-events-none z-20"
                  />
                )}
              </AnimatePresence>

              {/* Decoração — círculo translúcido sutil */}
              <div className="absolute -right-6 -top-6 w-24 h-24 rounded-full pointer-events-none"
                 style={{ background: 'radial-gradient(circle, rgba(255,255,255,0.14) 0%, transparent 70%)' }}
              />
              
              {/* Linha 1 (Topo): Label à esquerda + Badge discreto de atendimentos à direita */}
              <div className="flex items-center justify-between gap-1 w-full relative z-10">
                <span className="text-[10px] font-bold text-white/80 uppercase tracking-[1px] leading-none truncate">
                  {stats.dayLabel}
                </span>
                <motion.span
                  key={`day-count-${casinoSpinState.key}`}
                  initial={{ scale: 1 }}
                  animate={casinoSpinState.active ? { scale: [1, 1.28, 0.95, 1] } : { scale: 1 }}
                  transition={{ duration: 0.55 }}
                  className="text-[10px] font-bold text-white/95 bg-black/15 px-1.5 py-0.5 rounded-md leading-none shrink-0"
                >
                  {stats.dayCount} atend.
                </motion.span>
              </div>

              {/* Linha 2 (Base): Valor principal com rolo estilo Cassino */}
              <div className="relative z-10 mt-1 flex items-baseline">
                <CasinoSlotCurrency
                  value={stats.dayRevenue}
                  contextKey={`${selectedDate}|${agendaContext}|${teamFilter}`}
                  shouldAnimateRef={shouldAnimateCasinoRef}
                  onAnimationStart={triggerCasinoJackpotOnRafStart}
                  className={`text-lg font-extrabold leading-tight ${
                    casinoSpinState.active
                      ? 'text-yellow-100 drop-shadow-[0_0_10px_rgba(255,255,255,0.75)]'
                      : 'text-white'
                  }`}
                />
                <AnimatePresence>
                  {casinoSpinState.active && casinoSpinState.addedPrice > 0 && (
                    <motion.span
                      key={`delta-day-${casinoSpinState.key}`}
                      initial={{ opacity: 0, y: 6, scale: 0.75 }}
                      animate={{ opacity: [0, 1, 1, 0], y: [6, 0, -2, -6], scale: [0.75, 1.05, 1, 0.92] }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 1.35, times: [0, 0.18, 0.78, 1], ease: 'easeOut' }}
                      className="ml-1.5 text-[10px] font-black text-[#0F1E35] bg-yellow-300 px-1.5 py-0.5 rounded-full shadow-md whitespace-nowrap pointer-events-none z-20 shrink-0"
                    >
                      +{formatCurrency(casinoSpinState.addedPrice)}
                    </motion.span>
                  )}
                </AnimatePresence>
              </div>
              <DollarSign size={36} className="text-white/10 absolute right-2 bottom-1 pointer-events-none transition-transform group-hover:scale-110 duration-500" />
            </button>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 6 }}
            animate={
              casinoSpinState.active
                ? { opacity: 1, scale: [1, 1.035, 0.99, 1.015, 1], y: 0 }
                : { opacity: 1, scale: 1, y: 0 }
            }
            transition={{ duration: casinoSpinState.active ? 0.9 : 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="h-full flex flex-col"
          >
            <button 
              onClick={onNavigateToCaixa}
              className={`w-full h-full bg-white/[0.08] rounded-2xl p-3 flex flex-col justify-between shadow-[0_4px_12px_rgba(0,0,0,0.18)] border ${
                casinoSpinState.active
                  ? 'border-emerald-400/70 ring-2 ring-emerald-400/60 shadow-[0_0_24px_rgba(16,185,129,0.45)] bg-emerald-500/15'
                  : 'border-white/5'
              } relative overflow-hidden group text-left active:scale-[0.97] transition-all duration-200`}
            >
              {/* Feixe de luz Jackpot estilo Cassino */}
              <AnimatePresence>
                {casinoSpinState.active && (
                  <motion.div
                    key={`shimmer-week-${casinoSpinState.key}`}
                    initial={{ x: '-130%', opacity: 0.9 }}
                    animate={{ x: '220%', opacity: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 1.0, delay: 0.06, ease: 'easeInOut' }}
                    className="absolute inset-y-0 w-20 bg-gradient-to-r from-transparent via-emerald-300/35 to-transparent -skew-x-12 pointer-events-none z-20"
                  />
                )}
              </AnimatePresence>

              {/* Linha 1 (Topo): Label à esquerda + Badge discreto de atendimentos à direita */}
              <div className="flex items-center justify-between gap-1 w-full relative z-10">
                <span className="text-[10px] font-bold text-white/70 uppercase tracking-tight whitespace-nowrap leading-none">
                  {stats.weekLabel}
                </span>
                <motion.span
                  key={`week-count-${casinoSpinState.key}`}
                  initial={{ scale: 1 }}
                  animate={casinoSpinState.active ? { scale: [1, 1.28, 0.95, 1] } : { scale: 1 }}
                  transition={{ duration: 0.55, delay: 0.05 }}
                  className="text-[10px] font-bold text-white/80 bg-white/10 px-1.5 py-0.5 rounded-md leading-none shrink-0"
                >
                  {stats.weekCount} atend.
                </motion.span>
              </div>

              {/* Linha 2 (Base): Valor principal com rolo estilo Cassino */}
              <div className="relative z-10 mt-1 flex items-baseline">
                <CasinoSlotCurrency
                  value={stats.weekRevenue}
                  contextKey={`${selectedDate}|${agendaContext}|${teamFilter}`}
                  shouldAnimateRef={shouldAnimateCasinoRef}
                  onAnimationStart={triggerCasinoJackpotOnRafStart}
                  className={`text-lg font-extrabold leading-tight ${
                    casinoSpinState.active
                      ? 'text-emerald-300 drop-shadow-[0_0_10px_rgba(52,211,153,0.65)]'
                      : 'text-[#FFFFFF]'
                  }`}
                />
                <AnimatePresence>
                  {casinoSpinState.active && casinoSpinState.addedPrice > 0 && (
                    <motion.span
                      key={`delta-week-${casinoSpinState.key}`}
                      initial={{ opacity: 0, y: 6, scale: 0.75 }}
                      animate={{ opacity: [0, 1, 1, 0], y: [6, 0, -2, -6], scale: [0.75, 1.05, 1, 0.92] }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 1.35, delay: 0.05, times: [0, 0.18, 0.78, 1], ease: 'easeOut' }}
                      className="ml-1.5 text-[10px] font-black text-[#0F1E35] bg-emerald-400 px-1.5 py-0.5 rounded-full shadow-md whitespace-nowrap pointer-events-none z-20 shrink-0"
                    >
                      +{formatCurrency(casinoSpinState.addedPrice)}
                    </motion.span>
                  )}
                </AnimatePresence>
              </div>
              <DollarSign size={36} className="text-secondary/5 absolute right-2 bottom-1 pointer-events-none transition-transform group-hover:scale-110 duration-500" />
            </button>
          </motion.div>
        </div>
      </div>
      </div>

      <motion.div 
        ref={scrollRef}
        data-agenda-scroll="true"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: -parallaxOffset }}
        transition={{
          opacity: { delay: 0.09, duration: 0.24, ease: [0.22, 1, 0.36, 1] },
          y: parallaxOffset > 0
            ? { duration: 0.15, ease: 'easeOut' }
            : { delay: 0.09, duration: 0.24, ease: [0.22, 1, 0.36, 1] }
        }}
        style={{
          marginBottom: `-${parallaxOffset}px`,
        }}
        className="flex-1 bg-[#F5F5F8] rounded-t-[28px] mt-0 pt-0 px-4 shadow-[0_-4px_16px_rgba(0,0,0,0.1)] pb-28 relative z-10 min-h-0 overflow-y-auto"
      >
        <div className="space-y-3">
        <div className="sticky top-0 z-20 bg-[#F5F5F8] pt-3.5 pb-2 -mx-4 px-4 flex items-center relative justify-between gap-2">
          <motion.div
            key={agendaContext}
            initial={{ opacity: 0, x: agendaContext === 'team' ? 12 : -12 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="flex items-center min-w-0"
          >
            {agendaContext === 'mine' ? (
              activeFilter !== 'concluidos' && (
                <SectionHeader 
                  title="Minha Agenda" 
                  count={currentDayAppointments.filter(a => a.status === 'pending').length} 
                  accent="blue" 
                />
              )
            ) : (
              <div className="flex items-center min-w-0">
                <div className="w-1 h-[18px] rounded-sm bg-[#8B7CFF] mr-2 shrink-0" />
                <button
                  type="button"
                  onClick={() => {
                    setShowTeamDropdown(!showTeamDropdown);
                    setShowFilterMenu(false);
                  }}
                  className="flex items-center gap-1.5 px-2.5 h-8 rounded-full bg-[#8B7CFF]/12 hover:bg-[#8B7CFF]/20 border border-[#8B7CFF]/30 text-[#1E1B4B] transition-all active:scale-95 min-w-0 max-w-[225px] sm:max-w-[280px]"
                >
                  {teamFilter === 'all' ? (
                    <Users size={13} className="text-[#8B7CFF] shrink-0" />
                  ) : (
                    <Scissors size={13} className="text-[#8B7CFF] shrink-0" />
                  )}
                  <span className="text-[11px] font-extrabold tracking-wide uppercase text-[#1E1B4B] truncate">
                    {teamFilter === 'all'
                      ? 'Equipe: Todos'
                      : `Equipe: ${formatProfessionalShortName(selectedTeamMember?.name || 'Profissional')}`}
                  </span>
                  <span className="bg-[#8B7CFF] text-white text-[10px] font-black rounded-full px-1.5 py-0.5 leading-none shrink-0">
                    {currentDayAppointments.filter(a => a.status === 'pending').length}
                  </span>
                  <ChevronDown
                    size={13}
                    className={`text-[#8B7CFF] shrink-0 transition-transform duration-200 ${showTeamDropdown ? 'rotate-180' : ''}`}
                  />
                </button>
              </div>
            )}
          </motion.div>
          
          <div className="flex items-center gap-2 ml-auto shrink-0">
            <button
              onClick={() => {
                setShowFilterMenu(!showFilterMenu);
                setShowTeamDropdown(false);
              }}
              className={`flex items-center gap-1.5 px-3 h-7 rounded-full text-[11px] font-bold uppercase tracking-widest transition-all ${
                activeFilter === 'agendados' ? 'bg-[#1E1B4B] text-white shadow-md' :
                activeFilter === 'livres' ? 'bg-white text-[#1E1B4B] border border-[#1E1B4B] shadow-md' :
                activeFilter === 'concluidos' ? 'bg-[#48C78E] text-white shadow-md' :
                'bg-[#1E1B4B]/10 text-[#1E1B4B]/50'
              }`}
            >
              <Filter size={12} />
              {activeFilter === 'todos' ? 'Filtrar' : activeFilter === 'agendados' ? 'Agendados' : activeFilter === 'livres' ? 'Horários Livres' : 'Concluídos'}
              {activeFilter !== 'todos' && <X size={11} onClick={(e) => { e.stopPropagation(); setActiveFilter('todos'); }} />}
            </button>
          </div>

          {/* Popover Seletor de Profissional da Equipe (Direto no Cabeçalho Branco) */}
          {showTeamDropdown && agendaContext === 'team' && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setShowTeamDropdown(false)} />
              <div className="absolute left-4 top-12 z-30 bg-white rounded-2xl shadow-xl overflow-hidden border border-[#1E1B4B]/10 w-64 max-h-72 overflow-y-auto py-1">
                {(() => {
                  const totalPendingCount = appointments.filter(a => a.date === selectedDate && a.status === 'pending').length;
                  return (
                    <button
                      type="button"
                      onClick={() => {
                        setTeamFilter('all');
                        setShowTeamDropdown(false);
                      }}
                      className={`w-full px-3.5 py-2.5 text-left text-[12px] font-bold flex items-center justify-between gap-2 transition-colors ${
                        teamFilter === 'all' ? 'bg-[#8B7CFF]/10 text-[#1E1B4B]' : 'text-[#1E1B4B] hover:bg-[#F5F5F8]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                          teamFilter === 'all' ? 'bg-[#8B7CFF] text-white' : 'bg-[#8B7CFF]/15 text-[#8B7CFF]'
                        }`}>
                          <Users size={14} />
                        </div>
                        <span className="truncate font-extrabold">Todos da Equipe</span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-[10px] font-black px-1.5 py-0.5 rounded-full bg-[#8B7CFF]/15 text-[#8B7CFF]">
                          {totalPendingCount}
                        </span>
                        {teamFilter === 'all' && <Check size={14} className="text-[#8B7CFF]" />}
                      </div>
                    </button>
                  );
                })()}

                <div className="border-t border-slate-100 my-1" />

                {fullStaffList.map((member) => {
                  const isSelected = teamFilter === member.id || teamFilter === member.userId;
                  const isSelf = (
                    member.id === session?.user?.id ||
                    member.userId === session?.user?.id
                  );
                  const tenantOwnerId = activeTenant?.id || barberProfile?.id || session?.user?.id;
                  const isOwner = (
                    member.role === 'admin' || 
                    member.role === 'admin_owner' || 
                    member.id === tenantOwnerId || 
                    member.userId === tenantOwnerId
                  );
                  const memberPhoto = member.photo || (isSelf ? currentStaff?.photo : undefined) || (isOwner ? barberProfile?.photo : undefined);
                  const shortName = formatProfessionalShortName(member.name);
                  const memberCount = getStaffAppointmentsCount(member.id, member.userId);

                  return (
                    <button
                      key={member.id}
                      type="button"
                      onClick={() => {
                        setTeamFilter(member.id);
                        setShowTeamDropdown(false);
                      }}
                      className={`w-full px-3.5 py-2.5 text-left text-[12px] font-semibold flex items-center justify-between gap-2 transition-colors ${
                        isSelected ? 'bg-[#8B7CFF]/10 text-[#1E1B4B]' : 'text-[#1E1B4B] hover:bg-[#F5F5F8]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {memberPhoto ? (
                          <img src={memberPhoto} alt={member.name} className="w-7 h-7 rounded-full object-cover shrink-0 border border-slate-200" referrerPolicy="no-referrer" />
                        ) : (
                          <div className="w-7 h-7 rounded-full bg-[#8B7CFF] text-white text-[11px] font-black flex items-center justify-center shrink-0">
                            {member.name.charAt(0).toUpperCase()}
                          </div>
                        )}
                        <span className="truncate font-bold">
                          {shortName}
                          {isSelf && <span className="ml-1 text-[#8B7CFF] font-black text-[10px]">(Você)</span>}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-[10px] font-black px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-600">
                          {memberCount}
                        </span>
                        {isSelected && <Check size={14} className="text-[#8B7CFF]" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          )}
          
          {showFilterMenu && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setShowFilterMenu(false)} />
              <div className="absolute right-4 top-12 z-30 bg-white rounded-2xl shadow-xl overflow-hidden border border-[#1E1B4B]/10 w-44">
                {[
                  { value: 'todos', label: 'Todos' },
                  { value: 'agendados', label: 'Agendados' },
                  { value: 'livres', label: 'Horários Livres' },
                  { value: 'concluidos', label: 'Concluídos' }
                ].map(opt => (
                  <button
                    key={opt.value}
                    onClick={() => { setActiveFilter(opt.value as any); setShowFilterMenu(false); }}
                    className="w-full px-4 py-3 text-left text-[13px] font-semibold text-[#1E1B4B] hover:bg-[#F5F5F8] flex items-center justify-between"
                  >
                    {opt.label}
                    {activeFilter === opt.value && <Check size={14} className={isTeamMode ? "text-[#8B7CFF]" : "text-[#F99417]"} />}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        {activeFilter !== 'todos' && (
          <div className={`flex items-center justify-between rounded-xl px-3 py-2 mb-2 ${
            isTeamMode ? 'bg-[#8B7CFF]/10 text-[#6B5CF6]' : 'bg-[#F99417]/10 text-[#B7620A]'
          }`}>
            <span className="text-[11px] font-bold uppercase tracking-widest">
              ⚠ Exibindo apenas: {activeFilter === 'agendados' ? 'Agendados' : activeFilter === 'livres' ? 'Horários Livres' : 'Concluídos'}
            </span>
            <button onClick={() => setActiveFilter('todos')} className={`text-[11px] font-black underline ${
              isTeamMode ? 'text-[#8B7CFF]' : 'text-[#F99417]'
            }`}>
              Limpar
            </button>
          </div>
        )}

        {isAgendaSwitching ? (
          <div className="grid grid-cols-1 gap-3 pt-1">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={`agenda-skeleton-${idx}`}
                className="bg-white rounded-2xl p-3.5 border border-slate-200/70 shadow-sm flex items-center gap-3 min-h-[60px]"
              >
                <div className="w-14 h-7 rounded-xl bg-slate-200/70 animate-pulse shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-3.5 w-36 rounded-md bg-slate-200/70 animate-pulse" />
                  <div className="h-2.5 w-24 rounded-md bg-slate-200/60 animate-pulse" />
                </div>
                <div className="w-8 h-8 rounded-full bg-slate-200/70 animate-pulse shrink-0" />
              </div>
            ))}
          </div>
        ) : (!dayConfig?.isOpen && currentDayAppointments.length === 0) ? (
            <div className="bg-surface  p-12 rounded-[2rem] border-2 border-dashed border-title/30  text-center space-y-3 ">
                <div className="w-12 h-12 bg-primary/40  rounded-full flex items-center justify-center mx-auto text-title">
                    <Lock size={24} />
                </div>
                <p className="text-title  font-bold text-sm uppercase tracking-widest">Fechado hoje</p>
            </div>
        ) : (
            <motion.div
                key={`agenda-slots-${agendaContext}`}
                initial={{ opacity: 0, x: agendaContext === 'team' ? 14 : -14 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                className="grid grid-cols-1 gap-3"
            >
                {activeSlots.length === 0 && dayConfig?.isOpen && currentDayAppointments.filter(a => a.status === 'pending').length === 0 && (
                  <div className="py-10 flex flex-col items-center gap-3 text-center">
                    <div className="w-12 h-12 rounded-full bg-[#1E1B4B]/10 flex items-center justify-center">
                      <Check size={24} className="text-[#48C78E]" />
                    </div>
                    <p className="text-[13px] font-bold text-[#1E1B4B]/50 uppercase tracking-widest">
                      Expediente encerrado
                    </p>
                    <p className="text-[11px] text-[#1E1B4B]/35">
                      Todos os horários passaram ou foram concluídos
                    </p>
                  </div>
                )}
                {activeFilter !== 'concluidos' && activeSlots.map((item) => {
                    const slot = item.slot;
                    const isManualBlocked = dateBlockedSlots.some(s => normalizeTime(s) === slot);
                    const isManualUnblocked = (unblockedSlots[selectedDate] || []).some(s => normalizeTime(s) === slot);
                    const isWeeklyBreak = (dayConfig?.breaks || []).some(b => normalizeTime(b) === slot);
                    const isBlocked = (isWeeklyBreak && !isManualUnblocked) || isManualBlocked;

                    if (item.kind === 'slot') {
                        if (activeFilter === 'agendados') return null;
                        if (activeFilter === 'livres' && isBlocked) return null;

                        const past = isPast(slot);
                        const isQuickActionOpen = activeSlotMenu === slot;
                        const isUnlockOpen = activeUnlockMenu === slot;

                        if (isBlocked) {
                             return (
                                <div key={slot} className="relative">
                                    <div 
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            if (isManualBlocked) {
                                                const next = isUnlockOpen ? null : slot;
                                                closeAllMenus();
                                                setActiveUnlockMenu(next);
                                            } else {
                                                setWeeklyUnlockSlot(slot);
                                            }
                                        }}
                                        className="bg-red-50/20 border border-red-100/50 p-3 rounded-2xl flex items-center justify-between opacity-70 cursor-pointer min-h-[44px]"
                                    >
                                        <div className="text-lg font-black text-title w-14">{slot}</div>
                                        <div className="flex flex-col items-end flex-1 pr-4">
                                            <div className="flex items-center gap-1.5 text-red-400">
                                                {!isManualBlocked && isWeeklyBreak && <Repeat size={12} className="animate-pulse" />}
                                                <span className="text-[9px] font-black uppercase tracking-widest">
                                                    {!isManualBlocked && isWeeklyBreak ? 'BLOQUEADO PELO PADRÃO SEMANAL' : 'BLOQUEADO'}
                                                </span>
                                            </div>
                                            {!isManualBlocked && isWeeklyBreak && (
                                                <span className="text-[8px] text-title font-bold uppercase tracking-tighter">Regra Recorrente</span>
                                            )}
                                        </div>
                                        <div className="w-10 h-10 flex items-center justify-center text-red-200">
                                            <Lock size={20} />
                                        </div>
                                    </div>
                                    <div 
                                        aria-hidden={!isUnlockOpen}
                                        onClick={(e) => e.stopPropagation()}
                                        style={{ backgroundColor: '#2D2856' }}
                                        className={`menu-container absolute inset-0 bg-surface rounded-2xl flex items-center justify-between gap-2 px-3 shadow-lg transition-opacity duration-150 ease-out ${
                                            isUnlockOpen ? 'opacity-100 pointer-events-auto z-20' : 'opacity-0 pointer-events-none -z-10'
                                        }`}
                                    >
                                        <p className="text-white text-[9px] font-black uppercase tracking-wider truncate">Horário bloqueado</p>
                                        <div className="flex items-center gap-1.5 shrink-0">
                                            <button 
                                                type="button"
                                                onClick={(e) => { e.stopPropagation(); setActiveUnlockMenu(null); onAddInSlot(selectedDate, slot, true); }}
                                                className="h-8 px-2.5 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-[10px] font-black uppercase tracking-wider shadow-lg transition-colors cursor-pointer flex items-center gap-1"
                                            >
                                                <Zap size={11} className="fill-white" />
                                                <span>Encaixe</span>
                                            </button>
                                            <button 
                                                type="button"
                                                onClick={(e) => { e.stopPropagation(); toggleSlotAvailability(selectedDate, slot); setActiveUnlockMenu(null); onSuccess?.('Horário liberado para hoje!'); }}
                                                className="h-8 px-2.5 bg-green-500 hover:bg-green-600 text-white rounded-xl text-[10px] font-black uppercase tracking-wider shadow-lg transition-colors cursor-pointer"
                                            >
                                                Liberar
                                            </button>
                                            <button 
                                                type="button"
                                                onClick={(e) => { e.stopPropagation(); setActiveUnlockMenu(null); }}
                                                className="w-8 h-8 bg-primary hover:bg-primary/80 text-white rounded-xl flex items-center justify-center transition-colors cursor-pointer"
                                                aria-label="Fechar"
                                            >
                                                <X size={15} />
                                            </button>
                                        </div>
                                    </div>
                                </div>
                             );
                        }

                        return (
                            <div key={slot} className={`relative mb-2 h-[56px] rounded-xl overflow-hidden shadow-[0_2px_6px_rgba(30,27,75,0.06)] flex flex-row items-stretch ${past ? 'opacity-40 grayscale pointer-events-none' : 'cursor-pointer group'}`}>
                                <div 
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        const next = isQuickActionOpen ? null : slot;
                                        closeAllMenus();
                                        setActiveSlotMenu(next);
                                    }} 
                                    className="slot-trigger flex-1 flex flex-row items-center px-4 bg-white hover:bg-gray-50 transition-colors outline-none focus:outline-none active:outline-none"
                                >
                                    <div className="text-[16px] font-bold text-[#1E1B4B] w-14 shrink-0">{slot}</div>
                                    <div className="flex items-center gap-2 text-[#1E1B4B]/35 font-normal text-[13px] ml-2.5 transition-colors group-hover:text-[#1E1B4B]/50">
                                        <div className="w-5 h-5 rounded-full border border-dashed border-[#1E1B4B]/35 flex items-center justify-center">
                                            <Plus size={12} strokeWidth={2} />
                                        </div>
                                        Livre
                                    </div>
                                </div>
                                
                                <div 
                                    aria-hidden={!isQuickActionOpen}
                                    onClick={(e) => e.stopPropagation()}
                                    className={`menu-container absolute top-0 bottom-0 right-0 left-[calc(3.5rem+1rem)] bg-surface/90 backdrop-blur-md shadow-lg rounded-r-2xl flex items-stretch overflow-hidden border-y-2 border-r-2 border-title/30 transition-opacity duration-150 ease-out ${
                                        isQuickActionOpen ? 'opacity-100 pointer-events-auto z-50' : 'opacity-0 pointer-events-none -z-10'
                                    }`}
                                >
                                    <button 
                                        type="button"
                                        onClick={(e) => { e.stopPropagation(); toggleSlotAvailability(selectedDate, slot); setActiveSlotMenu(null); }}
                                        className="flex-[0.75] flex flex-col items-center justify-center gap-1 bg-[#E53935] hover:bg-[#D32F2F] text-white transition-colors"
                                    >
                                        <Ban size={16} />
                                        <span className="text-[10px] font-bold uppercase">Bloquear</span>
                                    </button>
                                    <button 
                                        type="button"
                                        onClick={(e) => { e.stopPropagation(); onAddInSlot(selectedDate, slot); setActiveSlotMenu(null); }}
                                        className="flex-[1.25] flex flex-col items-center justify-center gap-1 bg-[#F5A623] hover:bg-[#E89B20] text-white transition-colors"
                                    >
                                        <Calendar size={16} />
                                        <span className="text-[10px] font-bold uppercase">Agendar</span>
                                    </button>
                                    <button 
                                        type="button"
                                        onClick={(e) => { e.stopPropagation(); setActiveSlotMenu(null); }}
                                        className="w-10 flex items-center justify-center text-white bg-[#1E1B4B] hover:bg-[#2A265E] transition-colors"
                                    >
                                        <X size={20} />
                                    </button>
                                </div>
                            </div>
                        );
                    }

                    if (activeFilter === 'livres') return null;

                    const isStackedSlot = item.appointments.length > 1;

                    return (
                        <div key={`slot-group-${slot}`} className={isStackedSlot ? 'flex flex-col gap-2' : 'contents'}>
                            {item.appointments.map((apt) => {
                                const isActuallyCompleted = apt.status === 'completed';
                                const isNoShow = apt.status === 'no-show';
                                const isFinishing = finishingId === apt.id;
                                const isEncaixeOpen = isEncaixeApt(apt) && !isActuallyCompleted && !isNoShow;

                                const isFinishOpen = activeFinishMenu === apt.id;
                                const isRevertOpen = activeRevertMenu === apt.id;

                                const aptDuration = apt.duration || 30;
                                const aptEndTime = calculateEndTime(apt.time, aptDuration);
                                const aptStartMin = parseTimeToMinutes(apt.time);
                                const aptEndMin = aptStartMin + aptDuration;

                                // Detecta se este encaixe sobrepõe outro atendimento ativo do mesmo profissional
                                const overlappedApt = isEncaixeOpen
                                    ? pendingDayAppointments.find((other) => {
                                        if (other.id === apt.id) return false;
                                        if (apt.staffId && other.staffId && other.staffId !== apt.staffId) return false;
                                        const oStart = parseTimeToMinutes(other.time);
                                        const oEnd = oStart + (other.duration || 30);
                                        return aptStartMin < oEnd && aptEndMin > oStart;
                                      })
                                    : undefined;

                                const cleanPhoneDigits = (apt.phone || '').replace(/\D/g, '');
                                const hasValidWhatsapp = cleanPhoneDigits.length >= 10;
                                const whatsappHref = hasValidWhatsapp
                                  ? `https://api.whatsapp.com/send?phone=${cleanPhoneDigits.startsWith('55') && cleanPhoneDigits.length >= 12 ? cleanPhoneDigits : `55${cleanPhoneDigits}`}`
                                  : '';
                                const cleanObs = apt.observation ? apt.observation.replace(/^\[EXCEPCIONAL\]\s*/i, '').trim() : '';

                                return (
                                    <div 
                                        key={apt.id} 
                                        onClick={() => {
                                            closeAllMenus();
                                            setActiveMoreMenuAptId(apt.id);
                                            setMoreMenuConfirmAction(null);
                                        }}
                                        style={
                                            isEncaixeOpen
                                                ? { background: 'linear-gradient(135deg, #3C2415 0%, #2B1A16 100%)' }
                                                : { backgroundColor: '#2D2856' }
                                        }
                                        className={`relative rounded-2xl min-h-[72px] overflow-hidden flex items-center justify-between px-3.5 py-3 gap-2.5 cursor-pointer transition-all active:scale-[0.99] ${
                                            isEncaixeOpen
                                                ? 'border border-amber-500/50 shadow-[0_4px_16px_rgba(120,53,15,0.34)]'
                                                : `bg-surface shadow-[0_4px_14px_rgba(0,0,0,0.38)] border border-white/5 ${
                                                    isActuallyCompleted
                                                        ? 'border-l-4 border-l-emerald-500 opacity-80'
                                                        : isNoShow
                                                        ? 'border-l-4 border-l-amber-400 opacity-70'
                                                        : 'border-l-4 border-l-[#F59E0B]'
                                                  }`
                                        }`}
                                    >
                                        {/* Esquerda: Horário + Duração + Cliente + Serviço/Preço */}
                                        <div className="flex-1 min-w-0 flex flex-col gap-1">
                                            {/* Linha 1: Horário inicial em destaque + janela de término/duração + Selo Encaixe */}
                                            <div className="flex items-center gap-1.5 flex-wrap">
                                                <span className={`text-base font-black tracking-tight leading-none tabular-nums ${
                                                    isActuallyCompleted
                                                        ? 'text-emerald-300'
                                                        : isNoShow
                                                        ? 'text-amber-300'
                                                        : isEncaixeOpen
                                                        ? 'text-amber-100'
                                                        : 'text-white'
                                                }`}>
                                                    {apt.time}
                                                </span>
                                                <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-md whitespace-nowrap leading-none tabular-nums ${
                                                    isEncaixeOpen
                                                        ? 'text-amber-100/90 bg-amber-950/60 border border-amber-500/30'
                                                        : 'text-slate-300 bg-white/10 border border-white/10'
                                                }`}>
                                                    até {aptEndTime} • {aptDuration} min
                                                </span>
                                                {isNoShow && (
                                                    <span className="bg-amber-500/20 text-amber-300 text-[9px] font-black px-1.5 py-0.5 rounded-md uppercase tracking-wider shrink-0">
                                                        FALTA
                                                    </span>
                                                )}
                                                {isEncaixeOpen && (
                                                    <span className="inline-flex items-center gap-0.5 bg-amber-500/25 text-amber-200 border border-amber-400/45 text-[9px] font-black px-1.5 py-0.5 rounded-md uppercase tracking-wider shrink-0">
                                                        <Zap size={9} className="fill-amber-300 text-amber-300" />
                                                        Encaixe
                                                    </span>
                                                )}
                                            </div>

                                            {/* Linha 2: Nome do Cliente (+ indicador discreto de sobreposição quando aplicável) */}
                                            <div className="flex items-center gap-1.5 min-w-0 mt-0.5">
                                                <span className={`text-[15px] font-bold truncate tracking-tight leading-snug ${isActuallyCompleted ? 'text-emerald-200/80' : isNoShow ? 'text-amber-200/80' : 'text-white'}`}>
                                                    {capitalizeName(apt.clientName)}
                                                </span>
                                            </div>

                                            {/* Linha 3: Serviço + Preço em Alto Contraste (WCAG AA) */}
                                            <div className="flex items-center gap-1.5 flex-wrap text-xs leading-snug">
                                                {isActuallyCompleted ? (
                                                    <span className="font-bold text-emerald-400">Atendimento Finalizado ✨</span>
                                                ) : isNoShow ? (
                                                    <span className="font-bold text-amber-400">Falta Registrada</span>
                                                ) : (
                                                    <>
                                                        <span className={`font-semibold truncate max-w-[165px] ${isEncaixeOpen ? 'text-amber-100/90' : 'text-slate-200'}`}>
                                                            {apt.service}
                                                        </span>
                                                        <span className="text-white/30">•</span>
                                                        <span className="text-emerald-400 font-bold whitespace-nowrap tabular-nums">
                                                            {formatCurrency(apt.price || 0)}
                                                        </span>
                                                        {overlappedApt && (
                                                            <>
                                                                <span className="text-amber-400/40">·</span>
                                                                <span className="text-[10px] font-bold text-amber-300/95 whitespace-nowrap">
                                                                    Sobrepõe {overlappedApt.time}
                                                                </span>
                                                            </>
                                                        )}
                                                    </>
                                                )}
                                            </div>

                                            {cleanObs && (
                                                <p className={`text-[11px] italic truncate mt-0.5 ${isActuallyCompleted ? 'text-emerald-300/40 line-through' : isNoShow ? 'text-amber-300/40 line-through' : isEncaixeOpen ? 'text-amber-200/80' : 'text-slate-300/85'}`}>
                                                    Obs: {cleanObs}
                                                </p>
                                            )}
                                        </div>

                                        {/* Direita: Apenas 3 controles ergonômicos amplos (40x40px / w-10 h-10) */}
                                        <div className="flex items-center gap-1.5 shrink-0">
                                            {/* 1. Botão WhatsApp (se tiver telefone válido) */}
                                            {hasValidWhatsapp && (
                                                <button
                                                    type="button"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        window.open(whatsappHref, '_blank', 'noopener,noreferrer');
                                                    }}
                                                    className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-400 border border-emerald-500/25 hover:bg-emerald-500/25 active:scale-95 flex items-center justify-center transition-all shrink-0"
                                                    title="Conversar no WhatsApp"
                                                    aria-label="Conversar no WhatsApp"
                                                >
                                                    <span className="flex items-center justify-center">
                                                        <FaWhatsapp size={18} />
                                                    </span>
                                                </button>
                                            )}

                                            {/* 2. Botão Principal Concluir (✓) */}
                                            <button
                                                type="button"
                                                disabled={isFinishing}
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    if (isActuallyCompleted || isNoShow) {
                                                        const next = isRevertOpen ? null : apt.id;
                                                        closeAllMenus();
                                                        setActiveRevertMenu(next);
                                                    } else {
                                                        const next = isFinishOpen ? null : apt.id;
                                                        closeAllMenus();
                                                        setActiveFinishMenu(next);
                                                    }
                                                }}
                                                className={`menu-trigger w-10 h-10 rounded-xl flex items-center justify-center transition-all shrink-0 active:scale-95 ${
                                                    isActuallyCompleted
                                                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 hover:bg-emerald-500/30'
                                                        : isNoShow
                                                        ? 'bg-amber-500/20 text-amber-300 border border-amber-400/30 hover:bg-amber-500/30'
                                                        : isEncaixeOpen
                                                        ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 font-black shadow-md shadow-amber-900/40'
                                                        : 'bg-[#F59E0B] hover:bg-amber-400 text-slate-950 font-black shadow-md shadow-amber-500/25'
                                                }`}
                                                title={(isActuallyCompleted || isNoShow) ? 'Retornar atendimento' : 'Concluir atendimento'}
                                                aria-label={(isActuallyCompleted || isNoShow) ? 'Retornar atendimento' : 'Concluir atendimento'}
                                            >
                                                {(isActuallyCompleted || isNoShow) ? <RotateCcw size={18} /> : <Check size={20} strokeWidth={3} />}
                                            </button>

                                            {/* 3. Botão Mais Opções (⋮) */}
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    closeAllMenus();
                                                    setActiveMoreMenuAptId(apt.id);
                                                    setMoreMenuConfirmAction(null);
                                                }}
                                                className={`w-10 h-10 rounded-xl active:scale-95 flex items-center justify-center transition-all shrink-0 ${
                                                    isEncaixeOpen
                                                        ? 'bg-amber-950/60 hover:bg-amber-900/60 border border-amber-400/25 text-amber-100'
                                                        : 'bg-white/5 hover:bg-white/15 border border-white/10 text-slate-200'
                                                }`}
                                                title="Mais opções"
                                                aria-label="Mais opções"
                                            >
                                                <MoreVertical size={18} />
                                            </button>
                                        </div>

                                        {/* Confirmação Inline de Conclusão (SIM / NÃO) */}
                                        <div 
                                            aria-hidden={!isFinishOpen}
                                            onClick={(e) => e.stopPropagation()}
                                            style={{ backgroundColor: '#1E1B4B' }}
                                            className={`menu-container absolute inset-0 rounded-2xl flex items-center justify-between gap-2 px-3.5 shadow-lg transition-opacity duration-150 ease-out border border-emerald-400/30 ${
                                                isFinishOpen ? 'opacity-100 pointer-events-auto z-20' : 'opacity-0 pointer-events-none -z-10'
                                            }`}
                                        >
                                            <div className="min-w-0 flex-1">
                                                <p className="text-white text-xs font-extrabold truncate">
                                                    Finalizar <span className="text-emerald-400">{formatCurrency(apt.price || 0)}</span>?
                                                </p>
                                                <p className="text-[10px] text-slate-300 truncate">
                                                    {capitalizeName(apt.clientName)}
                                                </p>
                                            </div>
                                            <div className="flex items-center gap-2 shrink-0">
                                                <button 
                                                    type="button"
                                                    onClick={(e) => { 
                                                        e.stopPropagation();
                                                        setActiveFinishMenu(null); 
                                                        handleFinish(apt.id); 
                                                    }}
                                                    className="h-10 px-4 bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-xl text-xs font-black uppercase tracking-wider shadow-lg transition-colors cursor-pointer"
                                                >
                                                    Sim
                                                </button>
                                                <button 
                                                    type="button"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        setActiveFinishMenu(null);
                                                    }}
                                                    className="h-10 px-3.5 bg-white/10 hover:bg-white/15 text-white rounded-xl text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
                                                >
                                                    Não
                                                </button>
                                            </div>
                                        </div>

                                        {/* Confirmação Inline de Retorno */}
                                        <div 
                                            aria-hidden={!isRevertOpen}
                                            onClick={(e) => e.stopPropagation()}
                                            style={{ backgroundColor: '#1E1B4B' }}
                                            className={`menu-container absolute inset-0 rounded-2xl flex items-center justify-between gap-2 px-3.5 shadow-lg transition-opacity duration-150 ease-out border border-amber-400/30 ${
                                                isRevertOpen ? 'opacity-100 pointer-events-auto z-20' : 'opacity-0 pointer-events-none -z-10'
                                            }`}
                                        >
                                            <p className="text-white text-xs font-extrabold flex-1">Retornar atendimento?</p>
                                            <div className="flex items-center gap-2 shrink-0">
                                                <button 
                                                    type="button"
                                                    onClick={(e) => { 
                                                        e.stopPropagation();
                                                        setActiveRevertMenu(null); 
                                                        revertAppointment(apt.id); 
                                                        onSuccess?.('✓ Atendimento retornado para a agenda');
                                                    }}
                                                    className="h-10 px-4 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl text-xs font-black uppercase tracking-wider shadow-lg transition-colors cursor-pointer"
                                                >
                                                    Sim
                                                </button>
                                                <button 
                                                    type="button"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        setActiveRevertMenu(null);
                                                    }}
                                                    className="h-10 px-3.5 bg-white/10 hover:bg-white/15 text-white rounded-xl text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
                                                >
                                                    Não
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    );
                })}
            </motion.div>
        )}

        {/* Atalho Unificado de Encaixe / Fora do Expediente */}
        {activeFilter !== 'concluidos' && (
          <div className="my-3">
              <button
                  type="button"
                  onClick={() => onAddInSlot(selectedDate, '', true)}
                  className="w-full min-h-[50px] border-[1.5px] border-dashed border-[#D97706] rounded-xl bg-[#D97706]/[0.09] py-3 px-4 flex flex-row items-center text-left cursor-pointer hover:bg-[#D97706]/[0.14] active:scale-[0.99] transition-all"
              >
                  <Zap size={18} className="text-[#D97706] fill-[#D97706] mr-2.5 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] font-bold text-[#9A4A06] leading-tight">
                        Fazer Encaixe / Fora do Expediente
                    </div>
                    <div className="text-[11px] font-medium text-[#9A4A06]/75 leading-tight mt-0.5 truncate">
                        Sobrepor horário, pausa ou após o fechamento
                    </div>
                  </div>
                  <ChevronRight size={16} className="text-[#9A4A06] ml-2 shrink-0" />
              </button>
          </div>
        )}

        {/* Completed Section */}
        {(activeFilter === 'todos' || activeFilter === 'concluidos') && completedAppointments.length > 0 && (
            <div className="mt-8 space-y-4">
                <SectionHeader title="Concluídos" count={completedAppointments.length} accent="green" />

                <div className="space-y-1.5">
                    {completedAppointments.map((apt) => {
                        const isExpanded = expandedCompletedId === apt.id;
                        const isNoShow = apt.status === 'no-show';
                        const isRevertOpen = activeRevertMenu === apt.id;

                        return (
                            <div 
                                key={apt.id}
                                className={`rounded-[12px] shadow-[0_2px_6px_rgba(0,0,0,0.06)] overflow-hidden transition-colors duration-300 border-l-[4px] ${
                                    isNoShow
                                        ? 'bg-[#F5A623]/[0.06] border-[#F5A623]'
                                        : 'bg-[#48C78E]/[0.06] border-[#48C78E]'
                                }`}
                            >
                                {/* Accordion Header */}
                                <div 
                                    onClick={() => setExpandedCompletedId(isExpanded ? null : apt.id)}
                                    className="p-[14px] flex items-center justify-between cursor-pointer hover:bg-black/5 transition-colors"
                                >
                                    <div className="flex items-center gap-2.5 min-w-0">
                                        <span className={`text-[14px] font-bold shrink-0 ${isNoShow ? 'text-[#B7620A]' : 'text-[#1E1B4B]'}`}>
                                            {apt.time}
                                        </span>
                                        <div className="flex items-center gap-1.5 min-w-0">
                                            <span className={`text-[14px] font-semibold truncate ${isNoShow ? 'text-[#B7620A]' : 'text-[#1E1B4B]'}`}>
                                                {capitalizeName(apt.clientName)}
                                                <span className={`text-[12px] font-normal ml-1 ${isNoShow ? 'text-[#B7620A]/70' : 'text-[#1E1B4B]/70'}`}>
                                                    ({apt.service})
                                                </span>
                                            </span>
                                            {!isNoShow && <Check size={16} className="text-[#48C78E] shrink-0" />}
                                        </div>
                                        {isNoShow && (
                                            <span className="text-[10px] font-black px-1.5 py-0.5 rounded-full bg-[#F5A623]/20 text-[#B7620A] uppercase tracking-widest shrink-0">
                                                FALTA
                                            </span>
                                        )}
                                    </div>
                                    <ChevronRight 
                                        size={18} 
                                        className={`text-[#1E1B4B]/30 transition-transform duration-300 ${isExpanded ? 'rotate-90' : ''}`} 
                                    />
                                </div>

                                {/* Accordion Content */}
                                <AnimatePresence>
                                    {isExpanded && (
                                        <motion.div
                                            initial={{ height: 0, opacity: 0 }}
                                            animate={{ height: 'auto', opacity: 1 }}
                                            exit={{ height: 0, opacity: 0 }}
                                            transition={{ duration: 0.3, ease: 'easeInOut' }}
                                        >
                                            <div className="px-4 pb-3 pt-1.5 border-t border-title/10 relative">
                                                <div className="flex items-center justify-between bg-transparent py-2 w-full">
                                                    <div className="flex gap-3">
                                                        <button 
                                                            type="button"
                                                            disabled={isNoShow}
                                                            onClick={(e) => { e.stopPropagation(); handleCameraClick(apt.phone); }}
                                                            className={`w-10 h-10 flex items-center justify-center transition-colors rounded-full ${isNoShow ? 'bg-[#1E1B4B]/[0.04] text-[#1E1B4B]/20 grayscale' : 'bg-[#1E1B4B]/[0.08] text-[#1E1B4B]/50 hover:bg-[#1E1B4B]/[0.12]'}`}
                                                            title="Foto"
                                                        >
                                                            <Camera size={18} />
                                                        </button>

                                                        <button 
                                                            type="button"
                                                            onClick={(e) => { e.stopPropagation(); onOpenCustomer(apt.phone); }}
                                                            className="w-10 h-10 flex items-center justify-center rounded-full transition-colors bg-[#1E1B4B]/[0.08] text-[#1E1B4B]/50 hover:bg-[#1E1B4B]/[0.12]"
                                                            title="Cliente"
                                                        >
                                                            <User size={18} />
                                                        </button>
                                                    </div>

                                                    <div className="flex-1 flex justify-end">
                                                        <button 
                                                            type="button"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                const next = isRevertOpen ? null : apt.id;
                                                                closeAllMenus();
                                                                setActiveRevertMenu(next);
                                                            }}
                                                            className="menu-trigger flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-semibold transition-colors bg-[#1E1B4B] text-[#FFFFFF] hover:bg-[#1E1B4B]/90 cursor-pointer"
                                                        >
                                                            <RotateCcw size={14} />
                                                            <span>Retornar</span>
                                                        </button>
                                                    </div>
                                                </div>

                                                {/* Revert Menu Overlay */}
                                                <div 
                                                    aria-hidden={!isRevertOpen}
                                                    onClick={(e) => e.stopPropagation()}
                                                    style={{ backgroundColor: '#2D2856' }}
                                                    className={`menu-container absolute inset-0 bg-surface flex items-center justify-center gap-3 px-4 shadow-lg transition-opacity duration-150 ease-out ${
                                                        isRevertOpen ? 'opacity-100 pointer-events-auto z-20' : 'opacity-0 pointer-events-none -z-10'
                                                    }`}
                                                >
                                                    <p className="text-white text-[9px] font-black uppercase tracking-widest flex-1">Retornar atendimento?</p>
                                                    <div className="flex gap-2">
                                                        <button 
                                                            type="button"
                                                            onClick={(e) => { 
                                                                e.stopPropagation();
                                                                setActiveRevertMenu(null); 
                                                                revertAppointment(apt.id); 
                                                                onSuccess?.('✓ Atendimento retornado para a agenda');
                                                            }}
                                                            className="h-8 px-4 bg-secondary hover:bg-secondary/80 text-white rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg transition-colors cursor-pointer"
                                                        >
                                                            Sim
                                                        </button>
                                                        <button 
                                                            type="button"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                setActiveRevertMenu(null);
                                                            }}
                                                            className="h-8 px-4 bg-primary hover:bg-primary/80 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-colors cursor-pointer"
                                                        >
                                                            Não
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        </motion.div>
                                    )}
                                </AnimatePresence>
                            </div>
                        );
                    })}
                </div>
            </div>
        )}
      </div>
      </motion.div>

      {/* Decision Modal for Weekly Unlock */}
      <AnimatePresence>
        {weeklyUnlockSlot && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setWeeklyUnlockSlot(null)}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[190]"
            />
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-surface w-[90%] max-w-sm rounded-[32px] shadow-2xl p-8 relative z-[200] border border-white/20 text-center space-y-6"
            >
              <div className="w-16 h-16 bg-surface/80 rounded-full flex items-center justify-center mx-auto text-secondary">
                <Repeat size={32} />
              </div>
              <div className="space-y-2">
                <h3 className="text-lg font-black text-white uppercase tracking-tighter">Liberar Horário</h3>
                <p className="text-sm text-white font-medium">Como deseja liberar este horário das <span className="font-bold text-white">{weeklyUnlockSlot}</span>?</p>
              </div>
              
              <div className="space-y-2.5">
                <button 
                  type="button"
                  onClick={() => {
                    const slotToSqueeze = weeklyUnlockSlot;
                    setWeeklyUnlockSlot(null);
                    onAddInSlot(selectedDate, slotToSqueeze, true);
                  }}
                  className="w-full min-h-[48px] px-4 py-2.5 bg-amber-600 hover:bg-amber-500 text-white rounded-2xl font-black uppercase tracking-wider text-[11px] shadow-lg shadow-amber-900/30 flex items-center justify-center gap-2 transition-all"
                >
                  <Zap size={15} className="fill-white shrink-0" />
                  <span>Fazer Encaixe às {weeklyUnlockSlot}</span>
                </button>
                <button 
                  type="button"
                  onClick={() => {
                    toggleSlotUnblock(selectedDate, weeklyUnlockSlot);
                    setWeeklyUnlockSlot(null);
                    onSuccess?.('Liberado apenas para hoje!');
                  }}
                  className="w-full h-12 bg-surface/80 text-white rounded-2xl font-black uppercase tracking-widest text-[10px] hover:bg-surface transition-all border border-white/10"
                >
                  Liberar apenas para hoje
                </button>
                <button 
                  type="button"
                  onClick={() => {
                    toggleWeeklyBreak(dayOfWeek, weeklyUnlockSlot);
                    setWeeklyUnlockSlot(null);
                    onSuccess?.('Removido do padrão semanal!');
                  }}
                  className="w-full h-12 bg-secondary text-white rounded-2xl font-black uppercase tracking-widest text-[10px] shadow-lg shadow-secondary/20 hover:bg-secondary transition-all"
                >
                  Remover do padrão semanal
                </button>
                <button 
                  type="button"
                  onClick={() => setWeeklyUnlockSlot(null)}
                  className="w-full py-2 text-title font-black uppercase tracking-widest text-[9px] hover:text-white transition-colors"
                >
                  Cancelar
                </button>
              </div>
            </motion.div>
          </div>
        )}

        {showTeamFilterModal && (
          <div 
            className="fixed inset-0 z-[300] flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4"
            onClick={() => setShowTeamFilterModal(false)}
          >
            <motion.div
              initial={{ y: "100%", opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: "100%", opacity: 0 }}
              transition={{ type: "spring", damping: 28, stiffness: 300 }}
              className="w-full max-w-md bg-[#1B1B2F] border-t sm:border border-white/15 rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col max-h-[85vh] sm:max-h-[80vh] overflow-hidden"
              onClick={e => e.stopPropagation()}
            >
              {/* Mobile handle indicator */}
              <div className="w-12 h-1 bg-white/20 rounded-full mx-auto mt-2.5 mb-0.5 sm:hidden shrink-0" />

              {/* Modal Handle Header */}
              <div className="p-4 sm:p-5 pb-3 border-b border-white/10 flex items-center justify-between bg-black/20 shrink-0">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-[#8B7CFF]/20 text-[#8B7CFF] flex items-center justify-center font-bold shrink-0">
                    <Users size={18} />
                  </div>
                  <div>
                    <h3 className="text-sm font-extrabold text-white">Selecionar Profissional</h3>
                    <p className="text-[11px] text-white/60">Filtre a agenda da equipe por membro</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowTeamFilterModal(false)}
                  className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 text-white/70 hover:text-white flex items-center justify-center transition-colors shrink-0"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Members Content - Scrollable container with flex-1 min-h-0 and generous bottom padding */}
              <div className="p-4 space-y-3 overflow-y-auto flex-1 min-h-0 touch-pan-y overscroll-contain pb-20">
                {/* Option: Todos os Profissionais (Full Width) */}
                {(() => {
                  const totalPendingCount = appointments.filter(a => a.date === selectedDate && a.status === 'pending').length;
                  return (
                    <button
                      onClick={() => {
                        setTeamFilter('all');
                        setShowTeamFilterModal(false);
                      }}
                      className={`w-full p-3.5 rounded-2xl flex items-center justify-between gap-3 text-left transition-all min-h-[52px] active:scale-[0.98] border ${
                        teamFilter === 'all'
                          ? 'bg-[#8B7CFF] text-white font-bold shadow-lg shadow-[#8B7CFF]/25 ring-1 ring-[#8B7CFF] border-[#8B7CFF]'
                          : 'bg-white/5 hover:bg-white/10 text-white/90 border-white/10'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-sm shrink-0 ${
                          teamFilter === 'all' ? 'bg-white/20 text-white' : 'bg-white/10 text-[#8B7CFF]'
                        }`}>
                          <Users size={18} />
                        </div>
                        <div>
                          <span className="font-extrabold text-sm block">Todos os Profissionais</span>
                          <span className={`text-[11px] block ${teamFilter === 'all' ? 'text-white/80' : 'text-white/50'}`}>
                            Visualizar agenda completa ({fullStaffList.length})
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {totalPendingCount > 0 && (
                          <div className={`min-w-[20px] h-5 px-1.5 rounded-full flex items-center justify-center text-[10px] font-black bg-white shadow-sm border border-black/5 ${
                            isTeamMode ? 'text-[#8B7CFF]' : 'text-[#F99417]'
                          }`}>
                            {totalPendingCount > 99 ? '99+' : totalPendingCount}
                          </div>
                        )}
                        {teamFilter === 'all' && (
                          <div className="w-6 h-6 rounded-full bg-white text-[#8B7CFF] flex items-center justify-center shrink-0 shadow">
                            <Check size={14} strokeWidth={3} />
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })()}

                {/* Section Header */}
                <div className="pt-1">
                  <span className="text-[10px] font-black uppercase tracking-widest text-white/40 px-1">
                    Equipe ({fullStaffList.length})
                  </span>
                </div>

                {/* Compact 2-Column Grid for Mobile Professionals */}
                <div className="grid grid-cols-2 gap-2.5">
                  {fullStaffList.map((member) => {
                    const isSelected = teamFilter === member.id || teamFilter === member.userId;
                    const isSelf = (
                      member.id === session?.user?.id ||
                      member.userId === session?.user?.id
                    );
                    const tenantOwnerId = activeTenant?.id || barberProfile?.id || session?.user?.id;
                    const isOwner = (
                      member.role === 'admin' || 
                      member.role === 'admin_owner' || 
                      member.id === tenantOwnerId || 
                      member.userId === tenantOwnerId
                    );
                    const memberPhoto = member.photo || (isSelf ? currentStaff?.photo : undefined) || (isOwner ? barberProfile?.photo : undefined);
                    const shortName = formatProfessionalShortName(member.name);
                    const memberCount = getStaffAppointmentsCount(member.id, member.userId);

                    return (
                      <button
                        key={member.id}
                        onClick={() => {
                          setTeamFilter(member.id);
                          setShowTeamFilterModal(false);
                        }}
                        className={`relative p-3 rounded-2xl flex items-center gap-2 text-left transition-all min-h-[60px] active:scale-[0.97] border ${
                          isSelected
                            ? 'bg-[#1E1B4B] border-[#8B7CFF] text-white shadow-lg shadow-[#8B7CFF]/20 ring-1 ring-[#8B7CFF]'
                            : 'bg-white/5 hover:bg-white/10 text-white/90 border-white/10'
                        }`}
                      >
                        {/* Avatar */}
                        <div className="w-9 h-9 rounded-xl overflow-hidden bg-white/10 flex items-center justify-center shrink-0 border border-white/10">
                          {memberPhoto ? (
                            <img src={memberPhoto} alt={member.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                          ) : (
                            <div className="w-full h-full bg-[#8B7CFF] text-white text-xs font-black flex items-center justify-center">
                              {member.name.charAt(0).toUpperCase()}
                            </div>
                          )}
                        </div>

                        {/* Professional Name Info */}
                        <div className="min-w-0 flex-1">
                          <span className="font-extrabold text-xs text-white block truncate leading-tight">
                            {shortName}
                          </span>
                          {isSelf ? (
                            <span className="text-[10px] font-black uppercase text-[#8B7CFF] tracking-wider block truncate mt-0.5">
                              Você
                            </span>
                          ) : (
                            <span className="text-[10px] text-white/50 block truncate mt-0.5">
                              {member.role === 'admin' || member.role === 'admin_owner' ? 'Admin' : 'Equipe'}
                            </span>
                          )}
                        </div>

                        {/* Right Indicators: Appointment Count Badge and Checkmark */}
                        <div className="flex items-center gap-1.5 shrink-0">
                          {memberCount > 0 && (
                            <div className={`min-w-[18px] h-[18px] px-1 rounded-full flex items-center justify-center text-[10px] font-black bg-white shadow-sm border border-black/5 ${
                              isTeamMode ? 'text-[#8B7CFF]' : 'text-[#F99417]'
                            }`}>
                              {memberCount > 9 ? '9+' : memberCount}
                            </div>
                          )}
                          {isSelected && (
                            <div className="w-4 h-4 rounded-full bg-[#8B7CFF] text-white flex items-center justify-center shrink-0 shadow">
                              <Check size={11} strokeWidth={3.5} />
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {activeMoreMenuAptId && (() => {
              const targetApt = appointments.find(a => a.id === activeMoreMenuAptId);
              if (!targetApt) return null;
              const aptDur = targetApt.duration || 30;
              const aptEnd = calculateEndTime(targetApt.time, aptDur);
              const isAptCompleted = targetApt.status === 'completed';
              const isAptNoShow = targetApt.status === 'no-show';
              const digits = (targetApt.phone || '').replace(/\D/g, '');
              const hasPhone = digits.length >= 10;
              const waUrl = hasPhone
                ? `https://api.whatsapp.com/send?phone=${digits.startsWith('55') && digits.length >= 12 ? digits : `55${digits}`}`
                : '';

              return (
                <motion.div
                  key={`action-sheet-${targetApt.id}`}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.18 }}
                  className="fixed inset-0 z-[350] flex items-end justify-center bg-black/75 backdrop-blur-sm"
                  onClick={() => {
                    setActiveMoreMenuAptId(null);
                    setMoreMenuConfirmAction(null);
                  }}
                >
                  <motion.div
                    initial={{ y: '100%' }}
                    animate={{ y: 0 }}
                    exit={{ y: '100%' }}
                    transition={{ type: 'spring', damping: 28, stiffness: 320 }}
                    onClick={(e) => e.stopPropagation()}
                    className="w-full max-w-md mx-auto rounded-t-3xl bg-[#0F1E35] border-t border-white/15 p-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] shadow-2xl flex flex-col"
                  >
                    {/* Alça de arraste */}
                    <div className="w-10 h-1 rounded-full bg-white/20 mx-auto mb-3" />

                    {/* Header do Action Sheet */}
                    <div className="flex items-start justify-between gap-3 pb-3 mb-3 border-b border-white/10">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-black text-amber-400">
                            {targetApt.time} – {aptEnd}
                          </span>
                          <span className="text-[11px] font-semibold text-slate-300 bg-white/10 px-2 py-0.5 rounded-md">
                            {aptDur} min
                          </span>
                          {!isAptCompleted && !isAptNoShow && isEncaixeApt(targetApt) && (
                            <span className="inline-flex items-center gap-0.5 bg-amber-500/25 text-amber-200 border border-amber-400/45 text-[9px] font-black px-1.5 py-0.5 rounded-md uppercase tracking-wider">
                              <Zap size={9} className="fill-amber-300 text-amber-300" />
                              Encaixe
                            </span>
                          )}
                        </div>
                        <h3 className="text-base font-extrabold text-white truncate mt-1">
                          {capitalizeName(targetApt.clientName)}
                        </h3>
                        <p className="text-xs font-semibold text-slate-300 truncate mt-0.5">
                          {targetApt.service} • <span className="text-emerald-400 font-bold">{formatCurrency(targetApt.price || 0)}</span>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveMoreMenuAptId(null);
                          setMoreMenuConfirmAction(null);
                        }}
                        className="w-10 h-10 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white flex items-center justify-center shrink-0 transition-colors"
                        aria-label="Fechar menu"
                      >
                        <X size={20} />
                      </button>
                    </div>

                    {/* Grid 2x2 no topo: Cliente, Foto, Editar, WhatsApp */}
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        disabled={!targetApt.phone}
                        onClick={() => {
                          const phoneToOpen = targetApt.phone;
                          setActiveMoreMenuAptId(null);
                          setMoreMenuConfirmAction(null);
                          if (phoneToOpen) onOpenCustomer(phoneToOpen);
                        }}
                        className={`min-h-[46px] px-3 py-2.5 rounded-xl border flex items-center gap-2.5 text-left transition-all ${
                          !targetApt.phone
                            ? 'bg-white/[0.03] border-white/5 text-slate-500 opacity-50 cursor-not-allowed'
                            : 'bg-white/5 hover:bg-white/10 border-white/10 text-white active:scale-[0.98]'
                        }`}
                      >
                        <div className="w-8 h-8 rounded-lg bg-sky-500/15 text-sky-400 flex items-center justify-center shrink-0">
                          <User size={17} />
                        </div>
                        <div className="min-w-0">
                          <span className="text-xs font-bold block truncate">Cliente</span>
                          <span className="text-[10px] text-slate-400 block truncate">
                            {targetApt.phone ? 'Ver ficha' : 'Sem telefone'}
                          </span>
                        </div>
                      </button>

                      <button
                        type="button"
                        disabled={isAptNoShow || !targetApt.phone}
                        onClick={() => {
                          const phoneForPhoto = targetApt.phone;
                          setActiveMoreMenuAptId(null);
                          setMoreMenuConfirmAction(null);
                          if (phoneForPhoto) handleCameraClick(phoneForPhoto);
                        }}
                        className={`min-h-[46px] px-3 py-2.5 rounded-xl border flex items-center gap-2.5 text-left transition-all ${
                          isAptNoShow || !targetApt.phone
                            ? 'bg-white/[0.03] border-white/5 text-slate-500 opacity-50 cursor-not-allowed'
                            : 'bg-white/5 hover:bg-white/10 border-white/10 text-white active:scale-[0.98]'
                        }`}
                      >
                        <div className="w-8 h-8 rounded-lg bg-violet-500/15 text-violet-400 flex items-center justify-center shrink-0">
                          <Camera size={17} />
                        </div>
                        <div className="min-w-0">
                          <span className="text-xs font-bold block truncate">Foto</span>
                          <span className="text-[10px] text-slate-400 block truncate">Salvar corte</span>
                        </div>
                      </button>

                      <button
                        type="button"
                        disabled={isAptCompleted || isAptNoShow}
                        onClick={() => {
                          setActiveMoreMenuAptId(null);
                          setMoreMenuConfirmAction(null);
                          onReschedule(targetApt);
                        }}
                        className={`min-h-[46px] px-3 py-2.5 rounded-xl border flex items-center gap-2.5 text-left transition-all ${
                          isAptCompleted || isAptNoShow
                            ? 'bg-white/[0.03] border-white/5 text-slate-500 opacity-50 cursor-not-allowed'
                            : 'bg-white/5 hover:bg-white/10 border-white/10 text-white active:scale-[0.98]'
                        }`}
                      >
                        <div className="w-8 h-8 rounded-lg bg-amber-500/15 text-amber-400 flex items-center justify-center shrink-0">
                          <Edit3 size={17} />
                        </div>
                        <div className="min-w-0">
                          <span className="text-xs font-bold block truncate">Editar</span>
                          <span className="text-[10px] text-slate-400 block truncate">Horário / serviço</span>
                        </div>
                      </button>

                      <button
                        type="button"
                        disabled={!hasPhone}
                        onClick={() => {
                          if (!hasPhone) return;
                          setActiveMoreMenuAptId(null);
                          setMoreMenuConfirmAction(null);
                          window.open(waUrl, '_blank', 'noopener,noreferrer');
                        }}
                        className={`min-h-[46px] px-3 py-2.5 rounded-xl border flex items-center gap-2.5 text-left transition-all ${
                          !hasPhone
                            ? 'bg-white/[0.03] border-white/5 text-slate-500 opacity-50 cursor-not-allowed'
                            : 'bg-emerald-500/10 hover:bg-emerald-500/20 border-emerald-500/25 text-white active:scale-[0.98]'
                        }`}
                      >
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${hasPhone ? 'bg-emerald-500/20 text-emerald-400' : 'bg-white/5 text-slate-500'}`}>
                          <span className="flex items-center justify-center">
                            <FaWhatsapp size={17} />
                          </span>
                        </div>
                        <div className="min-w-0">
                          <span className={`text-xs font-bold block truncate ${hasPhone ? 'text-emerald-300' : 'text-slate-500'}`}>WhatsApp</span>
                          <span className={`text-[10px] block truncate ${hasPhone ? 'text-emerald-400/80' : 'text-slate-500'}`}>
                            {hasPhone ? 'Enviar mensagem' : 'Sem telefone'}
                          </span>
                        </div>
                      </button>
                    </div>

                    {/* Atalho direto de Encaixe no mesmo horário (para agendamentos em aberto) */}
                    {!isAptCompleted && !isAptNoShow && (
                      <button
                        type="button"
                        onClick={() => {
                          const targetDate = targetApt.date;
                          const targetTime = targetApt.time;
                          const targetStaffId = targetApt.staffId;
                          setActiveMoreMenuAptId(null);
                          setMoreMenuConfirmAction(null);
                          onAddInSlot(targetDate, targetTime, true, targetStaffId);
                        }}
                        className="mt-2.5 w-full min-h-[46px] px-3.5 py-2.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-200 flex items-center justify-between gap-2.5 transition-all active:scale-[0.98]"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-8 h-8 rounded-lg bg-amber-500/25 text-amber-300 flex items-center justify-center shrink-0">
                            <Zap size={16} className="fill-amber-300" />
                          </div>
                          <div className="min-w-0 text-left">
                            <span className="text-xs font-extrabold text-amber-100 block truncate">
                              Encaixar neste horário ({targetApt.time})
                            </span>
                            <span className="text-[10px] text-amber-200/80 block truncate">
                              Adicionar outro cliente sobrepondo este horário
                            </span>
                          </div>
                        </div>
                        <ChevronRight size={16} className="text-amber-300 shrink-0" />
                      </button>
                    )}

                    {/* Divisor sutil + Linha inferior de ações de exceção/perigo em 2 colunas */}
                    {!isAptCompleted && !isAptNoShow && (
                      <>
                        <div className="border-t border-white/10 my-3" />
                        <div>
                          {moreMenuConfirmAction === 'noshow' ? (
                            <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 space-y-2.5">
                              <p className="text-xs font-bold text-amber-200 text-center">
                                Confirmar falta de {capitalizeName(targetApt.clientName)}?
                              </p>
                              <div className="grid grid-cols-2 gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    markNoShow(targetApt.id);
                                    setActiveMoreMenuAptId(null);
                                    setMoreMenuConfirmAction(null);
                                    onSuccess?.('✓ Falta registrada na agenda');
                                  }}
                                  className="min-h-[44px] rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs uppercase tracking-wider transition-colors"
                                >
                                  Confirmar Falta
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setMoreMenuConfirmAction(null)}
                                  className="min-h-[44px] rounded-xl bg-white/10 hover:bg-white/15 text-white font-bold text-xs uppercase tracking-wider transition-colors"
                                >
                                  Voltar
                                </button>
                              </div>
                            </div>
                          ) : moreMenuConfirmAction === 'cancel' ? (
                            <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/30 space-y-2.5">
                              <p className="text-xs font-bold text-rose-200 text-center">
                                Deseja realmente excluir este agendamento?
                              </p>
                              <div className="grid grid-cols-2 gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    deleteAppointment(targetApt.id);
                                    setActiveMoreMenuAptId(null);
                                    setMoreMenuConfirmAction(null);
                                    onSuccess?.('✓ Agendamento excluído da agenda');
                                  }}
                                  className="min-h-[44px] rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-black text-xs uppercase tracking-wider transition-colors"
                                >
                                  Sim, Excluir
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setMoreMenuConfirmAction(null)}
                                  className="min-h-[44px] rounded-xl bg-white/10 hover:bg-white/15 text-white font-bold text-xs uppercase tracking-wider transition-colors"
                                >
                                  Voltar
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="grid grid-cols-2 gap-2.5">
                              <button
                                type="button"
                                onClick={() => setMoreMenuConfirmAction('noshow')}
                                className="min-h-[44px] px-3 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/25 text-amber-300 font-bold text-xs flex items-center justify-center gap-2 transition-colors active:scale-[0.98]"
                              >
                                <AlertTriangle size={15} className="text-amber-400 shrink-0" />
                                <span className="truncate">Registrar falta</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setMoreMenuConfirmAction('cancel')}
                                className="min-h-[44px] px-3 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-rose-400 font-bold text-xs flex items-center justify-center gap-2 transition-colors active:scale-[0.98]"
                              >
                                <Trash2 size={15} className="text-rose-400 shrink-0" />
                                <span className="truncate">Excluir</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </>
                    )}
                  </motion.div>
                </motion.div>
              );
            })()}
          </AnimatePresence>,
          document.body
        )}
    </div>
  );
};

const AddCustomerModal: React.FC<{ onClose: () => void, onSuccess: (msg: string) => void }> = ({ onClose, onSuccess }) => {
  useLockBodyScroll();
  const { addCustomer, customers } = useStore();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [errors, setErrors] = useState<{name?: boolean, phone?: boolean}>({});
  const [phoneErrorMsg, setPhoneErrorMsg] = useState<string | null>(null);
  const [showErrorMsg, setShowErrorMsg] = useState(false);
  const [duplicateError, setDuplicateError] = useState<string | null>(null);
  const [isValidating, setIsValidating] = useState(false);
  const validatingPromiseRef = useRef<Promise<void> | null>(null);

  const checkDuplicate = async (phoneToCheck: string) => {
    const rawDigits = phoneToCheck.replace(/\D/g, '');
    if (!rawDigits) {
      setPhoneErrorMsg(null);
      setDuplicateError(null);
      return;
    }

    const validation = validateBrazilianPhone(phoneToCheck);
    if (!validation.valid) {
      setPhoneErrorMsg(validation.message);
      setDuplicateError(null);
      return;
    }

    setPhoneErrorMsg(null);
    const normalized = validation.normalized;
    
    // 1. Checar primeiro no estado local de clientes
    const existingLocal = (Object.values(customers) as Customer[]).find(c => {
      const cNorm = c.phoneNormalized || normalizePhone(c.phone);
      return cNorm === normalized;
    }) || customers[normalized];

    if (existingLocal) {
      setDuplicateError(`Este número já está cadastrado para o cliente ${existingLocal.name}.`);
      return;
    }

    if (!isSupabaseConfigured()) {
      setDuplicateError(null);
      return;
    }
    
    setIsValidating(true);
    const promise = (async () => {
      try {
        const existing = await supabaseService.checkDuplicateCustomer(normalized) as { name: string } | null;
        if (existing) {
          setDuplicateError(`Este número já está cadastrado para o cliente ${existing.name}.`);
        } else {
          setDuplicateError(null);
        }
      } catch (error) {
        console.error('Error checking duplicate:', error);
      } finally {
        setIsValidating(false);
        validatingPromiseRef.current = null;
      }
    })();
    validatingPromiseRef.current = promise;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = validateBrazilianPhone(phone);
    const newErrors = {
      name: !name.trim(),
      phone: !val.valid
    };
    setErrors(newErrors);

    if (!val.valid) {
      setPhoneErrorMsg(val.message);
    } else {
      setPhoneErrorMsg(null);
    }
    
    // Aguarda validação assíncrona se estiver em andamento
    if (validatingPromiseRef.current) {
      await validatingPromiseRef.current;
    }

    if (newErrors.name || !val.valid || duplicateError) {
      setShowErrorMsg(true);
      return;
    }

    try {
      await addCustomer({
        name: capitalizeName(name),
        phone,
        cutCount: 0,
        history: [],
        photos: []
      });
      onSuccess('Cliente cadastrado com sucesso!');
      onClose();
    } catch (error: any) {
      const errorMsg = error?.message || 'Já existe um cliente cadastrado com este número.';
      setDuplicateError(errorMsg);
      setShowErrorMsg(true);
    }
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-surface/40 backdrop-blur-md animate-in fade-in">
      <div className="bg-surface  w-full max-w-[95%] sm:max-w-sm rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] relative border border-white/20 ">
        <header className="p-6 border-b border-title/20  flex justify-between items-center shrink-0 bg-surface  sticky top-0 z-10">
            <h2 className="text-lg font-bold text-white  uppercase tracking-tight">Novo Cliente</h2>
            <button onClick={onClose} className="w-10 h-10 rounded-full bg-surface/80  text-title flex items-center justify-center hover:bg-surface :bg-primary transition-colors">
              <X size={20} />
            </button>
        </header>
        
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
          <div className="p-6 space-y-4 overflow-y-auto flex-1 min-h-0">
            <Input 
              label="Nome Completo" 
              value={name} 
              onChange={e => { setName(e.target.value); setErrors(prev => ({...prev, name: false})); setShowErrorMsg(false); }} 
              placeholder="Ex: Allan Ribeiro" 
              requiredField
              error={errors.name}
            />
            <div className="space-y-1">
              <Input 
                label="Telefone / WhatsApp" 
                value={phone} 
                onChange={e => { 
                  setPhone(formatPhone(e.target.value)); 
                  setErrors(prev => ({...prev, phone: false})); 
                  setShowErrorMsg(false); 
                  setPhoneErrorMsg(null);
                  setDuplicateError(null);
                }} 
                onBlur={() => checkDuplicate(phone)}
                placeholder="(00) 00000-0000" 
                maxLength={15} 
                requiredField
                error={errors.phone || !!duplicateError || !!phoneErrorMsg}
                className={(duplicateError || phoneErrorMsg) ? 'border-red-500 ring-red-500' : ''}
              />
              {phoneErrorMsg && (
                <p className="text-red-500 text-[11px] font-bold ml-1 animate-in slide-in-from-top-1">
                  {phoneErrorMsg}
                </p>
              )}
              {duplicateError && (
                <p className="text-red-500 text-[11px] font-bold ml-1 animate-in slide-in-from-top-1">
                  {duplicateError}
                </p>
              )}
            </div>
          </div>
          
          <footer className="p-6 border-t border-title/20  shrink-0 bg-surface  sticky bottom-0 z-10 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
            {showErrorMsg && !duplicateError && !phoneErrorMsg && <p className="text-red-500 text-[13px] font-bold text-center mb-4">Preencha todos os campos obrigatórios corretamente</p>}
            <Button 
              type="submit" 
              fullWidth 
              disabled={!!duplicateError || !!phoneErrorMsg}
              className="h-14 font-black uppercase tracking-widest shadow-xl shadow-secondary/20 disabled:opacity-50 disabled:shadow-none"
            >
              {isValidating ? 'Validando...' : 'Cadastrar Cliente'}
            </Button>
          </footer>
        </form>
      </div>
    </div>
  );
};

const AddAppointmentModal: React.FC<{ 
  selectedDate: string; 
  selectedTime?: string; 
  prefilledStaffId?: string;
  prefilledCustomer?: Customer | null;
  isExceptional?: boolean;
  editingAppointment?: Appointment | null;
  onClose: () => void;
  onSuccess?: (savedTime?: string, isEdit?: boolean, isEncaixe?: boolean) => void;
}> = ({
  selectedDate: initialDate,
  selectedTime: initialTime,
  prefilledStaffId,
  prefilledCustomer,
  isExceptional = false,
  editingAppointment = null,
  onClose,
  onSuccess
}) => {
  useLockBodyScroll();
  const {
    addAppointment,
    updateAppointment,
    appointments,
    weeklySchedule,
    blockedSlots,
    unblockedSlots,
    services,
    customers,
    addCustomer,
    staff,
    currentStaff,
    barberProfile,
    selectedStaffId,
    activeTenant,
    userRole,
    session
  } = useStore();

  const isEditing = Boolean(editingAppointment?.id);

  const getRoundedCurrentTime = () => {
    const now = new Date();
    const minutes = now.getMinutes();
    const roundedMinutes = Math.round(minutes / 15) * 15;
    const d = new Date(now.getTime());
    d.setMinutes(roundedMinutes);
    d.setSeconds(0);
    return d.toTimeString().substring(0, 5);
  };

  const isAdmin = userRole === 'admin_owner' || userRole === 'admin';
  const activeStaffMembers = useMemo(() => staff.filter(s => s.status === 'active'), [staff]);
  const myStaff = useMemo(
    () =>
      activeStaffMembers.find(s => s.userId === session?.user?.id || s.id === session?.user?.id) ||
      (currentStaff?.status === 'active' ? currentStaff : null),
    [activeStaffMembers, session?.user?.id, currentStaff]
  );
  const initialStaffId = useMemo(() => {
    if (editingAppointment?.staffId) {
      return editingAppointment.staffId;
    }
    if (!isAdmin) {
      return (currentStaff?.status === 'active' ? currentStaff.id : '') || myStaff?.id || '';
    }
    if (prefilledStaffId) {
      const prefilledMember = activeStaffMembers.find(s => s.id === prefilledStaffId || s.userId === prefilledStaffId);
      if (prefilledMember) return prefilledMember.id;
    }
    if (selectedStaffId && selectedStaffId !== 'all') {
      const selectedMember = activeStaffMembers.find(s => s.id === selectedStaffId || s.userId === selectedStaffId);
      if (selectedMember) return selectedMember.id;
    }
    return (currentStaff?.status === 'active' ? currentStaff.id : '') || myStaff?.id || activeStaffMembers[0]?.id || '';
  }, [editingAppointment?.staffId, prefilledStaffId, isAdmin, currentStaff, myStaff, selectedStaffId, activeStaffMembers]);

  // Resolver cliente inicial quando estamos editando um agendamento existente
  const initialResolvedCustomer = useMemo<Customer | null>(() => {
    if (prefilledCustomer) return prefilledCustomer;
    if (!editingAppointment) return null;
    const normPhone = normalizePhone(editingAppointment.phone || '');
    const digits = (editingAppointment.phone || '').replace(/\D/g, '');
    if (normPhone || digits.length >= 10) {
      const found = (Object.values(customers) as Customer[]).find(c => {
        const cNorm = c.phoneNormalized || normalizePhone(c.phone || '');
        const cDigits = (c.phone || '').replace(/\D/g, '');
        return (cNorm && cNorm === normPhone) || (digits && cDigits === digits);
      });
      if (found) return found;
    }
    return {
      phone: editingAppointment.phone || '',
      name: editingAppointment.clientName || 'Cliente',
      cutCount: 0,
      history: [],
      photos: []
    };
  }, [prefilledCustomer, editingAppointment, customers]);

  // Resolver serviços iniciais quando estamos editando um agendamento existente
  const initialServiceIds = useMemo<string[]>(() => {
    if (!editingAppointment?.service) return [];
    const tokens = editingAppointment.service
      .split(/[,+]/)
      .map(s => s.trim().toLowerCase())
      .filter(Boolean);
    const matched = services
      .filter(s => tokens.includes(s.name.trim().toLowerCase()))
      .map(s => s.id);
    if (matched.length > 0) return matched;
    const partialMatched = services
      .filter(s =>
        tokens.some(t => s.name.toLowerCase().includes(t) || t.includes(s.name.toLowerCase()))
      )
      .map(s => s.id);
    return partialMatched.length > 0 ? partialMatched : (services[0]?.id ? [services[0].id] : []);
  }, [editingAppointment?.service, services]);

  const cleanInitialObs = useMemo(() => {
    if (!editingAppointment?.observation) return '';
    return editingAppointment.observation.replace(/^\[EXCEPCIONAL\]\s*/i, '').trim();
  }, [editingAppointment?.observation]);

  const [isEncaixeMode, setIsEncaixeMode] = useState<boolean>(() =>
    Boolean(
      editingAppointment
        ? editingAppointment.isExceptional || editingAppointment.observation?.includes('[EXCEPCIONAL]')
        : isExceptional
    )
  );
  const [searchTerm, setSearchTerm] = useState('');
  const [searchError, setSearchError] = useState<string | null>(null);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(initialResolvedCustomer);
  const [isNewCustomer, setIsNewCustomer] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [isDateTimeExpanded, setIsDateTimeExpanded] = useState<boolean>(() => {
    if (editingAppointment) return false;
    return !initialTime;
  });
  const [showObservation, setShowObservation] = useState<boolean>(() => Boolean(cleanInitialObs));

  const [formData, setFormData] = useState({
    name: editingAppointment?.clientName || prefilledCustomer?.name || '',
    phone: editingAppointment?.phone || prefilledCustomer?.phone || '',
    date: editingAppointment?.date || initialDate,
    time: editingAppointment?.time
      ? normalizeTime(editingAppointment.time)
      : initialTime
      ? normalizeTime(initialTime)
      : isExceptional
      ? getRoundedCurrentTime()
      : '',
    serviceIds: initialServiceIds,
    observation: cleanInitialObs,
    staffId: initialStaffId
  });

  const [duplicateCustomer, setDuplicateCustomer] = useState<Customer | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const effectiveStaffId = useMemo(() => {
    return isAdmin
      ? (formData.staffId || (currentStaff?.status === 'active' ? currentStaff.id : '') || (myStaff?.status === 'active' ? myStaff.id : '') || activeStaffMembers[0]?.id || '')
      : ((currentStaff?.status === 'active' ? currentStaff.id : '') || (myStaff?.status === 'active' ? myStaff.id : ''));
  }, [isAdmin, formData.staffId, currentStaff, myStaff, activeStaffMembers]);

  // Modo de busca explícito
  const inputMode: ClientInputMode = useMemo(() => {
    return isPhoneLikeInput(searchTerm) ? 'phone' : 'name';
  }, [searchTerm]);

  // Filter customers based on search term and inputMode
  const filteredCustomers = useMemo(() => {
    const trimmed = searchTerm.trim();
    if (trimmed.length < 1) return [];

    const allCustomers = Object.values(customers) as Customer[];

    if (inputMode === 'name') {
      const termLower = trimmed.toLowerCase();
      return allCustomers
        .filter(c => (c.name || '').toLowerCase().includes(termLower))
        .slice(0, 5);
    }

    const rawDigits = trimmed.replace(/\D/g, '');
    if (rawDigits.length < 2 || rawDigits.length > 11) return [];

    if (rawDigits.length === 10 || rawDigits.length === 11) {
      const normSearch = normalizePhone(rawDigits);
      return allCustomers
        .filter(c => {
          const cDigits = (c.phone || '').replace(/\D/g, '');
          const cNorm = normalizePhone(c.phone || '');
          return cDigits === rawDigits || (cNorm && cNorm === normSearch);
        })
        .slice(0, 5);
    }

    return allCustomers
      .filter(c => {
        const cDigits = (c.phone || '').replace(/\D/g, '');
        const cNorm = normalizePhone(c.phone || '');
        return cDigits.includes(rawDigits) || cNorm.includes(rawDigits);
      })
      .slice(0, 5);
  }, [customers, searchTerm, inputMode]);

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setSubmitError(null);

    if (!value) {
      setSearchTerm('');
      setSearchError(null);
      setShowDropdown(false);
      return;
    }

    if (isPhoneLikeInput(value)) {
      const digits = value.replace(/\D/g, '');
      if (digits.length > 11) {
        setSearchError('O telefone pode ter no máximo 11 dígitos com DDD.');
        setShowDropdown(true);
        return;
      }
      setSearchError(null);
      setSearchTerm(formatPhone(digits));
      setShowDropdown(true);
    } else {
      setSearchError(null);
      setSearchTerm(value);
      setShowDropdown(true);
    }
  };

  const handleSearchPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pastedText = e.clipboardData.getData('text');
    if (isPhoneLikeInput(pastedText)) {
      const digits = pastedText.replace(/\D/g, '');
      if (digits.length > 11) {
        e.preventDefault();
        setSearchError('O telefone informado possui mais de 11 dígitos.');
        setShowDropdown(true);
      }
    }
  };

  const handleSelectCustomer = (customer: Customer) => {
    setSelectedCustomer(customer);
    setFormData(prev => ({
      ...prev,
      name: capitalizeName(customer.name),
      phone: customer.phone || ''
    }));
    setSearchTerm('');
    setSearchError(null);
    setShowDropdown(false);
    setIsNewCustomer(false);
    setDuplicateCustomer(null);
    setSubmitError(null);
  };

  const handleStartNewCustomer = () => {
    const trimmed = searchTerm.trim();
    const digits = trimmed.replace(/\D/g, '');
    const isPhone = isPhoneLikeInput(trimmed) && digits.length >= 8;

    setIsNewCustomer(true);
    setSelectedCustomer(null);
    setFormData(prev => ({
      ...prev,
      name: !isPhone && trimmed ? capitalizeName(trimmed) : '',
      phone: isPhone ? formatPhone(digits.slice(0, 11)) : ''
    }));
    setSearchTerm('');
    setSearchError(null);
    setShowDropdown(false);
    setDuplicateCustomer(null);
    setSubmitError(null);
  };

  const clearSelectedCustomer = () => {
    setSelectedCustomer(null);
    setIsNewCustomer(false);
    setDuplicateCustomer(null);
    setSubmitError(null);
    setFormData(prev => ({
      ...prev,
      name: '',
      phone: ''
    }));
  };

  // Detect existing customer by normalized phone digits when typing new customer phone
  const handleNewCustomerPhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    const digits = raw.replace(/\D/g, '');
    if (digits.length > 11) return;

    const formatted = digits.length > 0 ? formatPhone(digits) : '';
    setFormData(prev => ({ ...prev, phone: formatted }));
    setSubmitError(null);

    if (digits.length === 10 || digits.length === 11) {
      const norm = normalizePhone(digits);
      const existing = (Object.values(customers) as Customer[]).find(c => {
        const cNorm = c.phoneNormalized || normalizePhone(c.phone || '');
        const cDigits = (c.phone || '').replace(/\D/g, '');
        return (cNorm && cNorm === norm) || cDigits === digits;
      });
      setDuplicateCustomer(existing || null);
    } else {
      setDuplicateCustomer(null);
    }
  };

  const dayOfWeek = new Date(formData.date + 'T12:00:00').getDay();
  const dayConfig = weeklySchedule[dayOfWeek];
  const generatedSlots = useMemo(
    () => (dayConfig?.isOpen ? generateTimeSlots(dayConfig.start, dayConfig.end) : []),
    [dayConfig]
  );

  const isWithinRegularHours = useMemo(() => {
    if (!formData.time || !dayConfig?.isOpen) return false;
    const normalized = normalizeTime(formData.time);
    return generatedSlots.includes(normalized);
  }, [formData.time, generatedSlots, dayConfig]);

  const isSlotPast = useCallback(
    (slot: string) => {
      if (
        isEditing &&
        editingAppointment &&
        formData.date === editingAppointment.date &&
        normalizeTime(slot) === normalizeTime(editingAppointment.time)
      ) {
        return false;
      }
      const today = getTodayString();
      if (formData.date < today) return true;
      if (formData.date > today) return false;
      const [h, m] = slot.split(':').map(Number);
      const now = new Date();
      const slotDate = new Date();
      slotDate.setHours(h, m, 0, 0);
      return slotDate < now;
    },
    [formData.date, isEditing, editingAppointment]
  );

  const toggleService = (id: string) => {
    setFormData(prev => ({
      ...prev,
      serviceIds: prev.serviceIds.includes(id)
        ? prev.serviceIds.filter(sid => sid !== id)
        : [...prev.serviceIds, id]
    }));
    setSubmitError(null);
  };

  const selectedServices = useMemo(
    () => services.filter(s => formData.serviceIds.includes(s.id)),
    [services, formData.serviceIds]
  );
  const totalPrice = useMemo(
    () => selectedServices.reduce((sum, s) => sum + s.price, 0),
    [selectedServices]
  );
  const totalDuration = useMemo(
    () => selectedServices.reduce((sum, s) => sum + (s.duration || 30), 0),
    [selectedServices]
  );
  const effectiveDuration = totalDuration > 0 ? totalDuration : 30;
  const computedEndTime = useMemo(
    () => (formData.time ? calculateEndTime(formData.time, effectiveDuration) : ''),
    [formData.time, effectiveDuration]
  );

  // Continuous Duration Anti-Overbooking: combine staff's active appointments (ignoring editingAppointment.id) + manual blocked slots + weekly breaks
  const unavailableSlots = useMemo(() => {
    const occupied = new Set<string>();

    // 1. Active appointments for the selected professional on this date (ignoring own appointment when editing)
    appointments
      .filter(a => {
        if (editingAppointment?.id && a.id === editingAppointment.id) return false;
        if (a.date !== formData.date) return false;
        if (a.status === 'cancelled' || a.status === 'no-show') return false;
        if (effectiveStaffId && a.staffId && a.staffId !== effectiveStaffId) return false;
        return true;
      })
      .forEach(a => {
        const slots = getOccupiedSlots(normalizeTime(a.time), a.duration || 30);
        slots.forEach(s => occupied.add(normalizeTime(s)));
      });

    // 2. Manual blocked slots & recurring weekly breaks (unless manually unblocked for this date)
    const manualBlockedForDate = (blockedSlots[formData.date] || []).map(s => normalizeTime(s));
    const manualUnblockedForDate = new Set((unblockedSlots[formData.date] || []).map(s => normalizeTime(s)));
    const weeklyBreaksForDay = (dayConfig?.breaks || []).map(b => normalizeTime(b));

    manualBlockedForDate.forEach(s => occupied.add(s));
    weeklyBreaksForDay.forEach(b => {
      if (!manualUnblockedForDate.has(b)) {
        occupied.add(b);
      }
    });

    return occupied;
  }, [appointments, editingAppointment?.id, formData.date, effectiveStaffId, blockedSlots, unblockedSlots, dayConfig]);

  const isSlotAvailableForDuration = useCallback(
    (slot: string, durationMins: number) => {
      const normSlot = normalizeTime(slot);
      if (unavailableSlots.has(normSlot)) return false;
      const requiredSlots = getOccupiedSlots(normSlot, durationMins || 30);
      return requiredSlots.every(s => {
        const normS = normalizeTime(s);
        return generatedSlots.includes(normS) && !unavailableSlots.has(normS);
      });
    },
    [unavailableSlots, generatedSlots]
  );

  const visibleTimeSlots = useMemo(
    () => generatedSlots.filter(slot => !isSlotPast(slot)),
    [generatedSlots, isSlotPast]
  );

  const parseModalTimeToMinutes = useCallback((timeStr: string) => {
    const [h, m] = normalizeTime(timeStr).split(':').map(Number);
    return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
  }, []);

  const exceedsMidnight = useMemo(() => {
    if (!formData.time) return false;
    const startMin = parseModalTimeToMinutes(formData.time);
    return startMin + effectiveDuration > 24 * 60;
  }, [formData.time, effectiveDuration, parseModalTimeToMinutes]);

  const overlappingAppointments = useMemo(() => {
    if (!formData.time) return [];
    const startMin = parseModalTimeToMinutes(formData.time);
    const endMin = startMin + effectiveDuration;
    return appointments.filter(a => {
      if (editingAppointment?.id && a.id === editingAppointment.id) return false;
      if (a.date !== formData.date) return false;
      if (a.status === 'cancelled' || a.status === 'no-show') return false;
      if (effectiveStaffId && a.staffId && a.staffId !== effectiveStaffId) return false;
      const aStart = parseModalTimeToMinutes(a.time);
      const aEnd = aStart + (a.duration || 30);
      return startMin < aEnd && endMin > aStart;
    });
  }, [appointments, editingAppointment?.id, formData.date, formData.time, effectiveDuration, effectiveStaffId, parseModalTimeToMinutes]);

  const isSelectedTimeAvailable = useMemo(() => {
    if (!formData.time) return false;
    if (exceedsMidnight) return false;
    if (isEncaixeMode) {
      return true;
    }
    if (isSlotPast(formData.time)) return false;
    return isSlotAvailableForDuration(formData.time, effectiveDuration);
  }, [formData.time, exceedsMidnight, isEncaixeMode, isSlotPast, isSlotAvailableForDuration, effectiveDuration]);

  // Validation states for Smart CTA
  const phoneDigits = (formData.phone || '').replace(/\D/g, '');
  const isPhoneValidOrEmpty = useMemo(() => {
    if (phoneDigits.length === 0) return true; // Optional for walk-in
    return validateBrazilianPhone(formData.phone).valid;
  }, [phoneDigits.length, formData.phone]);

  const hasValidClient = Boolean(formData.name.trim()) && isPhoneValidOrEmpty;
  const hasValidServices = formData.serviceIds.length > 0;
  const canSubmit = hasValidClient && hasValidServices && isSelectedTimeAvailable && !isSubmitting;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (!formData.name.trim()) {
      setSubmitError('Informe o nome do cliente.');
      return;
    }

    if (phoneDigits.length > 0) {
      const val = validateBrazilianPhone(formData.phone);
      if (!val.valid) {
        setSubmitError(val.message || 'WhatsApp inválido. Digite DDD + número ou deixe em branco.');
        return;
      }
    }

    if (formData.serviceIds.length === 0) {
      setSubmitError('Selecione pelo menos um serviço.');
      return;
    }

    if (!formData.time || !isSelectedTimeAvailable) {
      setIsDateTimeExpanded(true);
      if (exceedsMidnight) {
        setSubmitError('O horário somado à duração ultrapassa a meia-noite (00:00). Escolha um horário anterior.');
      } else {
        setSubmitError(
          formData.time
            ? `O horário ${formData.time} não comporta ${effectiveDuration} min contínuos livres. Escolha outro horário ou ative o Modo Encaixe.`
            : 'Selecione um horário disponível.'
        );
      }
      return;
    }

    if (!effectiveStaffId) {
      setSubmitError('Profissional não identificado.');
      return;
    }

    setIsSubmitting(true);
    try {
      let existingLinkedCustomer: Customer | null = selectedCustomer;
      if (!existingLinkedCustomer && phoneDigits.length >= 10) {
        const norm = normalizePhone(phoneDigits);
        existingLinkedCustomer =
          (Object.values(customers) as Customer[]).find(c => {
            const cNorm = c.phoneNormalized || normalizePhone(c.phone || '');
            const cDigits = (c.phone || '').replace(/\D/g, '');
            return (cNorm && cNorm === norm) || cDigits === phoneDigits;
          }) || null;
      }

      const finalClientName = capitalizeName(formData.name.trim());
      const finalPhone = phoneDigits.length > 0 ? formData.phone : '';
      const finalServiceStr = selectedServices.map(s => s.name).join(', ');
      const finalObs = formData.observation.trim();

      if (isEditing && editingAppointment) {
        await updateAppointment(editingAppointment.id, {
          clientName: finalClientName,
          phone: finalPhone,
          staffId: effectiveStaffId,
          date: formData.date,
          time: normalizeTime(formData.time),
          service: finalServiceStr,
          price: totalPrice,
          duration: totalDuration,
          observation: finalObs,
          isExceptional: isEncaixeMode
        });
      } else {
        await addAppointment(
          {
            id: '',
            tenantId: activeTenant?.id || undefined,
            staffId: effectiveStaffId,
            clientName: finalClientName,
            phone: finalPhone,
            date: formData.date,
            time: formData.time,
            service: finalServiceStr,
            price: totalPrice,
            duration: totalDuration,
            observation: finalObs,
            status: 'pending',
            isExceptional: isEncaixeMode,
            createdAt: Date.now()
          },
          isEncaixeMode,
          formData.serviceIds
        );
      }

      if (isNewCustomer && !existingLinkedCustomer) {
        try {
          await addCustomer({
            phone: finalPhone,
            name: finalClientName,
            cutCount: 0,
            history: [],
            photos: []
          });
        } catch (custErr) {
          console.warn('[NewAppointment] Cliente já vinculado ou salvo:', custErr);
        }
      }

      const savedTime = normalizeTime(formData.time);
      onClose();
      onSuccess?.(savedTime, isEditing, isEncaixeMode);
    } catch (err: any) {
      console.error('[AppointmentModal] Erro ao salvar agendamento:', err);
      setSubmitError(err?.message || 'Erro ao processar agendamento.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const modalContent = (
    <div className="fixed inset-0 z-[350]">
      {/* Backdrop */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 bg-black/75 backdrop-blur-sm z-[350]"
      />

      {/* Bottom Sheet Mobile-First Adaptável ao Teclado (92dvh, acima da barra de navegação) */}
      <motion.div
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={{ type: 'spring', damping: 30, stiffness: 320 }}
        className="fixed inset-x-0 bottom-0 z-[355] w-full max-w-md mx-auto h-[92dvh] max-h-[92dvh] rounded-t-3xl bg-[#0F1E35] border-t border-white/10 flex flex-col overflow-hidden shadow-2xl"
      >
        {/* 1. HEADER FIXO (shrink-0) */}
        <header className={`shrink-0 px-4 pt-2.5 pb-3 border-b transition-colors duration-200 ${
          isEncaixeMode ? 'border-amber-500/30 bg-[#1B181E]' : 'border-white/10 bg-[#0F1E35]'
        }`}>
          <div className="w-10 h-1 rounded-full bg-white/20 mx-auto mb-2.5" />
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {isEncaixeMode ? (
                <div className="w-8 h-8 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-300 shrink-0">
                  <Zap size={16} className="fill-amber-300" />
                </div>
              ) : isEditing ? (
                <div className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center text-amber-400 shrink-0">
                  <Edit3 size={16} />
                </div>
              ) : (
                <div className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center text-amber-400 shrink-0">
                  <Calendar size={16} />
                </div>
              )}
              <div className="min-w-0">
                <h2 className="text-base font-extrabold text-white tracking-tight truncate leading-tight">
                  {isEditing
                    ? (isEncaixeMode ? 'Editar Encaixe' : 'Editar Agendamento')
                    : isEncaixeMode
                    ? 'Novo Encaixe'
                    : 'Novo Agendamento'}
                </h2>
                {isEncaixeMode && (
                  <p className="text-[10px] font-bold text-amber-300/90 leading-tight truncate">
                    Sobreposição e fora do expediente liberados
                  </p>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-10 h-10 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white flex items-center justify-center transition-colors shrink-0"
              aria-label="Fechar"
            >
              <X size={20} />
            </button>
          </div>
        </header>

        {/* 2. CORPO ROLÁVEL (flex-1 overflow-y-auto px-4 py-3 space-y-4) */}
        <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0 overflow-hidden">
          <div className="flex-1 overflow-y-auto px-4 py-3 space-y-4 overscroll-contain">
            {/* SEÇÃO 1: PÍLULA RESUMO COMPACTA DE DATA E HORÁRIO + INTERRUPTOR MODO ENCAIXE */}
            <div className={`rounded-2xl border p-3 space-y-3 transition-colors duration-200 ${
              isEncaixeMode
                ? 'bg-[#3C2415]/45 border-amber-500/40'
                : 'bg-white/[0.04] border-white/10'
            }`}>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-sm shrink-0">📅</span>
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-white truncate">
                      {formatCompactDateLabel(formData.date)}{' '}
                      <span className="text-amber-400 tabular-nums">
                        • {formData.time ? `${formData.time} – ${computedEndTime}` : 'Escolha o horário'}
                      </span>
                    </p>
                    <p className="text-[11px] text-slate-300/80 font-medium">
                      Duração estimada: {effectiveDuration} min
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsDateTimeExpanded(prev => !prev)}
                  className="min-h-[38px] px-3 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/35 text-amber-300 text-xs font-bold shrink-0 transition-colors"
                >
                  {isDateTimeExpanded ? 'Fechar' : 'Alterar'}
                </button>
              </div>

              {/* Switch Ergonômico: Modo Encaixe (min-h 48px) */}
              <button
                type="button"
                role="switch"
                aria-checked={isEncaixeMode}
                onClick={() => {
                  const nextMode = !isEncaixeMode;
                  setIsEncaixeMode(nextMode);
                  setSubmitError(null);
                  if (nextMode && !formData.time) {
                    setFormData(prev => ({ ...prev, time: getRoundedCurrentTime() }));
                  }
                }}
                className={`w-full min-h-[50px] px-3 py-2 rounded-xl border flex items-center justify-between gap-2.5 text-left transition-colors duration-200 active:scale-[0.99] ${
                  isEncaixeMode
                    ? 'bg-amber-500/15 border-amber-400/45'
                    : 'bg-white/[0.03] hover:bg-white/[0.06] border-white/10'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                    isEncaixeMode
                      ? 'bg-amber-500/25 text-amber-300'
                      : 'bg-white/5 text-slate-400'
                  }`}>
                    <Zap size={16} className={isEncaixeMode ? 'fill-amber-300' : ''} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className={`text-xs font-extrabold block leading-tight ${isEncaixeMode ? 'text-amber-100' : 'text-white'}`}>
                      Modo Encaixe
                    </span>
                    <span className={`text-[10px] font-medium block leading-snug mt-0.5 ${isEncaixeMode ? 'text-amber-200/85' : 'text-slate-400'}`}>
                      {isEncaixeMode
                        ? 'Ignora choques e expediente • Reserva o horário no link público'
                        : 'Ative para sobrepor clientes, pausas ou fora do expediente'}
                    </span>
                  </div>
                </div>
                <div
                  className={`w-11 h-6 rounded-full p-0.5 flex items-center shrink-0 transition-colors duration-200 ${
                    isEncaixeMode ? 'bg-amber-500' : 'bg-white/15'
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-full bg-white shadow-sm transition-transform duration-200 ${
                      isEncaixeMode ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </div>
              </button>

              {/* Aviso Informativo de Sobreposição no Modo Encaixe (não bloqueante) */}
              {isEncaixeMode && formData.time && !exceedsMidnight && overlappingAppointments.length > 0 && (
                <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-400/35 flex items-start gap-2">
                  <Zap size={14} className="text-amber-300 fill-amber-300 shrink-0 mt-0.5" />
                  <p className="text-[11px] font-semibold text-amber-100 leading-snug">
                    Encaixe sobreposto: coincide com{' '}
                    <strong>
                      {overlappingAppointments
                        .slice(0, 2)
                        .map(a => `${capitalizeName(a.clientName)} (${a.time})`)
                        .join(' e ')}
                      {overlappingAppointments.length > 2 ? ` +${overlappingAppointments.length - 2}` : ''}
                    </strong>
                    . Os cards aparecerão empilhados na agenda.
                  </p>
                </div>
              )}

              {/* Alerta de Limite de Meia-Noite */}
              {formData.time && exceedsMidnight && (
                <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/35 flex items-start gap-2">
                  <XCircle size={15} className="text-rose-400 shrink-0 mt-0.5" />
                  <p className="text-[11px] font-semibold text-rose-200 leading-snug">
                    Este horário com duração de <strong>{effectiveDuration} min</strong> ultrapassa a meia-noite (00:00). Escolha um horário anterior.
                  </p>
                </div>
              )}

              {/* Alerta em Tempo Real de Conflito de Duração Contínua (com atalho 1-toque para Modo Encaixe) */}
              {!isEncaixeMode && formData.time && !exceedsMidnight && !isSelectedTimeAvailable && (
                <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/35 space-y-2">
                  <div className="flex items-start gap-2">
                    <AlertTriangle size={15} className="text-rose-400 shrink-0 mt-0.5" />
                    <p className="text-[11px] font-semibold text-rose-200 leading-snug">
                      O horário <strong>{formData.time}</strong> não possui <strong>{effectiveDuration} min</strong> livres contínuos (colide com outro cliente, bloqueio ou fim do expediente).
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setIsEncaixeMode(true);
                      setSubmitError(null);
                    }}
                    className="w-full min-h-[38px] px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/45 text-amber-200 text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Zap size={13} className="fill-amber-300 text-amber-300" />
                    <span>Ativar Modo Encaixe para {formData.time}</span>
                  </button>
                </div>
              )}

              {/* Seletor Expandido: Data + Horário Manual (Encaixe) + Grade de Horários em 4 Colunas */}
              {isDateTimeExpanded && (
                <div className="pt-2 border-t border-white/10 space-y-3">
                  <div>
                    <label className="text-[11px] font-bold uppercase tracking-wider text-slate-300 block mb-1.5">
                      Data do Atendimento
                    </label>
                    <div className="relative">
                      <input
                        type="date"
                        value={formData.date}
                        min={getTodayString()}
                        onChange={e => {
                          setFormData(prev => ({ ...prev, date: e.target.value }));
                          setSubmitError(null);
                        }}
                        className="w-full h-11 bg-white/5 border border-white/15 text-white rounded-xl px-3.5 pr-10 text-sm font-semibold focus:outline-none focus:border-amber-400 [&::-webkit-calendar-picker-indicator]:opacity-0 [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:w-full [&::-webkit-calendar-picker-indicator]:cursor-pointer"
                      />
                      <Calendar
                        size={16}
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                      />
                    </div>
                  </div>

                  {isEncaixeMode && (
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-[11px] font-bold uppercase tracking-wider text-amber-200">
                          Horário Livre (Qualquer Horário)
                        </label>
                        <span className="text-[10px] text-amber-300/80 font-semibold">
                          Ex: 14:15 ou 20:30
                        </span>
                      </div>
                      <input
                        type="time"
                        value={formData.time}
                        onChange={e => {
                          setFormData(prev => ({ ...prev, time: e.target.value }));
                          setSubmitError(null);
                        }}
                        className="w-full h-11 bg-amber-950/40 border border-amber-400/40 text-white rounded-xl px-3.5 text-sm font-bold focus:outline-none focus:border-amber-300"
                      />
                    </div>
                  )}

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                        {isEncaixeMode
                          ? 'Ou toque em um horário da grade'
                          : `Horários Disponíveis (${effectiveDuration} min)`}
                      </label>
                      <span className="text-[10px] text-slate-400 font-semibold">
                        Toque para escolher
                      </span>
                    </div>

                    {(isEncaixeMode ? generatedSlots : visibleTimeSlots).length === 0 ? (
                      <div className="p-3 rounded-xl bg-white/5 border border-white/10 text-center text-xs text-slate-400 font-medium">
                        {isEncaixeMode
                          ? 'Dia sem grade fixa — use o campo de horário livre acima.'
                          : 'Nenhum horário disponível nesta data.'}
                      </div>
                    ) : (
                      <div className="grid grid-cols-4 gap-2 max-h-48 overflow-y-auto pr-0.5">
                        {(isEncaixeMode ? generatedSlots : visibleTimeSlots).map(slot => {
                          const available = isSlotAvailableForDuration(slot, effectiveDuration);
                          const isSelected = normalizeTime(formData.time) === normalizeTime(slot);
                          const isDisabled = !isEncaixeMode && !available;
                          return (
                            <button
                              key={slot}
                              type="button"
                              disabled={isDisabled}
                              onClick={() => {
                                setFormData(prev => ({ ...prev, time: slot }));
                                setSubmitError(null);
                                setIsDateTimeExpanded(false);
                              }}
                              className={`min-h-[42px] rounded-xl text-xs font-bold transition-all flex flex-col items-center justify-center leading-tight tabular-nums ${
                                isSelected && (!isDisabled)
                                  ? 'bg-amber-500 text-slate-950 border border-amber-300 font-black shadow-md shadow-amber-500/20'
                                  : isDisabled
                                  ? 'bg-white/[0.02] border border-white/5 text-slate-600 line-through opacity-45 cursor-not-allowed'
                                  : isEncaixeMode && !available
                                  ? 'bg-amber-500/10 border border-amber-500/35 text-amber-200 hover:bg-amber-500/20 active:scale-95'
                                  : 'bg-white/5 border border-white/10 text-slate-200 hover:bg-white/10 active:scale-95'
                              }`}
                            >
                              <span>{slot}</span>
                              {isEncaixeMode && !available && (
                                <span className={`text-[8px] font-black uppercase tracking-tight ${isSelected ? 'text-slate-900' : 'text-amber-300/80'}`}>
                                  Ocup.
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* SEÇÃO 2: FLUXO RÁPIDO DE CLIENTE (Walk-in / Encaixe sem Fricção) */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                  Cliente <span className="text-amber-400">*</span>
                </label>
                {!selectedCustomer && !isNewCustomer && (
                  <button
                    type="button"
                    onClick={handleStartNewCustomer}
                    className="text-xs font-bold text-amber-400 hover:text-amber-300 flex items-center gap-1 py-0.5 px-1.5 rounded-lg bg-amber-500/10 border border-amber-400/25 transition-colors"
                  >
                    <Plus size={13} strokeWidth={2.5} />
                    <span>Criar novo cliente</span>
                  </button>
                )}
              </div>

              {!selectedCustomer && !isNewCustomer ? (
                <div className="space-y-2">
                  <div className="relative">
                    <Search
                      size={16}
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                    />
                    <input
                      type="text"
                      value={searchTerm}
                      onChange={handleSearchChange}
                      onPaste={handleSearchPaste}
                      onFocus={() => setShowDropdown(true)}
                      placeholder="Buscar por nome ou WhatsApp..."
                      className="w-full h-11 pl-10 pr-9 rounded-xl bg-white/5 border border-white/15 text-sm font-medium text-white placeholder:text-slate-400 focus:outline-none focus:border-amber-400 transition-colors"
                    />
                    {searchTerm && (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchTerm('');
                          setSearchError(null);
                        }}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-white/10 text-slate-300 flex items-center justify-center"
                      >
                        <X size={13} />
                      </button>
                    )}
                  </div>

                  {searchError && (
                    <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-center gap-2 text-xs text-rose-200 font-medium">
                      <AlertTriangle size={14} className="text-rose-400 shrink-0" />
                      <span>{searchError}</span>
                    </div>
                  )}

                  {/* Lista inline de sugestões + botão sempre acessível de Criar novo cliente */}
                  {showDropdown && (filteredCustomers.length > 0 || searchTerm.trim().length > 0) && (
                    <div className="rounded-2xl bg-[#162844] border border-white/15 overflow-hidden divide-y divide-white/10 shadow-lg">
                      {filteredCustomers.map(customer => (
                        <button
                          key={customer.id || customer.phone || customer.name}
                          type="button"
                          onClick={() => handleSelectCustomer(customer)}
                          className="w-full min-h-[48px] px-3.5 py-2.5 flex items-center gap-3 hover:bg-white/10 transition-colors text-left"
                        >
                          <div className="w-9 h-9 rounded-full bg-amber-500/20 border border-amber-400/30 flex items-center justify-center overflow-hidden shrink-0 text-amber-300 font-bold text-xs">
                            {customer.avatar ? (
                              <img
                                src={customer.avatar}
                                alt={customer.name}
                                className="w-full h-full object-cover"
                                referrerPolicy="no-referrer"
                              />
                            ) : (
                              getInitials(customer.name || 'C')
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-bold text-white truncate">
                              {capitalizeName(customer.name)}
                            </p>
                            <p className="text-xs text-slate-300 truncate">
                              {customer.phone ? formatPhone(customer.phone) : 'Cliente sem telefone'}
                            </p>
                          </div>
                          <span className="text-[11px] font-bold text-amber-400 shrink-0">
                            Selecionar
                          </span>
                        </button>
                      ))}

                      <button
                        type="button"
                        onClick={handleStartNewCustomer}
                        className="w-full min-h-[46px] px-3.5 py-2.5 flex items-center gap-2.5 bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 transition-colors text-left"
                      >
                        <div className="w-8 h-8 rounded-xl bg-amber-500/20 flex items-center justify-center shrink-0">
                          <UserPlus size={16} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-extrabold uppercase tracking-wide">
                            + Criar novo cliente
                          </p>
                          {searchTerm.trim() && (
                            <p className="text-[11px] text-amber-200/90 truncate">
                              Usar &ldquo;{capitalizeName(searchTerm.trim())}&rdquo;
                            </p>
                          )}
                        </div>
                      </button>
                    </div>
                  )}
                </div>
              ) : selectedCustomer ? (
                /* Card compacto do cliente selecionado */
                <div className="p-3 rounded-2xl bg-amber-500/15 border border-amber-400/35 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-full bg-amber-500/25 border border-amber-400/40 flex items-center justify-center overflow-hidden shrink-0 text-amber-300 font-black text-xs">
                      {selectedCustomer.avatar ? (
                        <img
                          src={selectedCustomer.avatar}
                          alt={selectedCustomer.name}
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        getInitials(selectedCustomer.name || 'C')
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold text-white truncate">
                        {capitalizeName(formData.name)}
                      </p>
                      <p className="text-xs text-amber-200/90 truncate">
                        {formData.phone ? formatPhone(formData.phone) : 'Sem WhatsApp cadastrado'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={clearSelectedCustomer}
                    className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 flex items-center justify-center shrink-0 transition-colors"
                    aria-label="Trocar cliente"
                  >
                    <X size={16} />
                  </button>
                </div>
              ) : (
                /* Formulário enxuto de Novo Cliente (Walk-in / Balcão com WhatsApp Opcional e salvamento automático) */
                <div className="p-3 rounded-2xl bg-white/[0.04] border border-white/15 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-400 block leading-tight">
                        Novo Cliente
                      </span>
                      <span className="text-[10px] text-slate-400 block leading-tight mt-0.5">
                        Salvo automaticamente
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={clearSelectedCustomer}
                      className="min-h-[34px] px-2.5 py-1 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-slate-200 hover:text-white flex items-center gap-1 shrink-0 transition-colors"
                    >
                      <span>← Buscar existente</span>
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    <div>
                      <label className="text-[11px] font-semibold text-slate-300 block mb-1">
                        Nome do cliente <span className="text-amber-400">*</span>
                      </label>
                      <input
                        type="text"
                        value={formData.name}
                        onChange={e => {
                          setFormData(prev => ({ ...prev, name: e.target.value }));
                          setSubmitError(null);
                        }}
                        placeholder="Ex: João Silva"
                        autoFocus
                        className="w-full h-11 px-3.5 rounded-xl bg-white/5 border border-white/15 text-sm font-semibold text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                      />
                    </div>

                    <div>
                      <label className="text-[11px] font-semibold text-slate-300 block mb-1">
                        WhatsApp <span className="text-slate-400 font-normal">(opcional para encaixe/balcão)</span>
                      </label>
                      <input
                        type="tel"
                        value={formData.phone}
                        onChange={handleNewCustomerPhoneChange}
                        placeholder="(00) 00000-0000"
                        maxLength={16}
                        className="w-full h-11 px-3.5 rounded-xl bg-white/5 border border-white/15 text-sm font-semibold text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                      />
                    </div>

                    {duplicateCustomer && (
                      <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-400/35 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-[11px] font-bold text-amber-200 truncate">
                            WhatsApp já cadastrado: {capitalizeName(duplicateCustomer.name)}
                          </p>
                          <p className="text-[10px] text-amber-300/80">
                            Toque ao lado para vincular ao cliente existente
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleSelectCustomer(duplicateCustomer)}
                          className="min-h-[36px] px-3 rounded-lg bg-amber-500 text-slate-950 text-xs font-black shrink-0"
                        >
                          Vincular
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* SEÇÃO 3: SERVIÇOS COM PREÇO, DURAÇÃO E ALTO CONTRASTE (grid-cols-2 gap-2) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                  Serviços <span className="text-amber-400">*</span>
                </label>
                {selectedServices.length > 0 && (
                  <span className="text-xs font-extrabold text-emerald-400">
                    {selectedServices.length} {selectedServices.length === 1 ? 'selecionado' : 'selecionados'} • {formatCurrency(totalPrice)}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                {services.map(s => {
                  const isSelected = formData.serviceIds.includes(s.id);
                  const sDuration = s.duration || 30;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => toggleService(s.id)}
                      className={`min-h-[56px] p-2.5 rounded-xl border text-left flex items-start justify-between gap-1.5 transition-all active:scale-[0.98] ${
                        isSelected
                          ? 'border-amber-400 bg-amber-500/20 text-white shadow-[0_0_14px_rgba(245,158,11,0.16)]'
                          : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-white leading-tight line-clamp-1">
                          {s.name}
                        </p>
                        <p className={`text-[11px] font-semibold mt-1 whitespace-nowrap ${
                          isSelected ? 'text-amber-300' : 'text-slate-400'
                        }`}>
                          {sDuration} min • {formatCurrency(s.price)}
                        </p>
                      </div>
                      <div
                        className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                          isSelected
                            ? 'bg-amber-400 text-slate-950'
                            : 'border border-white/20 bg-white/5'
                        }`}
                      >
                        {isSelected && <Check size={12} strokeWidth={3.5} />}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* SEÇÃO 4: PROFISSIONAL EM PÍLULAS CLICÁVEIS (Sem <select> nativo) */}
            {isAdmin && activeStaffMembers.length > 1 && (
              <div className="space-y-2">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-300 block">
                  Profissional
                </label>
                <div className={`grid gap-2 ${activeStaffMembers.length >= 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
                  {activeStaffMembers.map((member: any) => {
                    const isSelected = effectiveStaffId === member.id;
                    const tenantOwnerId = activeTenant?.id || barberProfile?.id || session?.user?.id;
                    const isOwner =
                      member.role === 'admin' ||
                      member.role === 'admin_owner' ||
                      member.id === tenantOwnerId ||
                      member.userId === tenantOwnerId;
                    const memberPhoto =
                      member.photo ||
                      (member.id === currentStaff?.id ? currentStaff?.photo : undefined) ||
                      (isOwner ? barberProfile?.photo : undefined);

                    return (
                      <button
                        key={member.id}
                        type="button"
                        onClick={() => {
                          setFormData(prev => ({ ...prev, staffId: member.id }));
                          setSubmitError(null);
                        }}
                        className={`min-h-[44px] px-2.5 py-2 rounded-xl border flex items-center gap-2 text-left transition-all active:scale-[0.98] ${
                          isSelected
                            ? 'border-amber-400 bg-amber-500/20 text-white shadow-sm'
                            : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        <div className="w-7 h-7 rounded-lg overflow-hidden bg-white/10 flex items-center justify-center shrink-0 text-xs font-black text-white">
                          {memberPhoto ? (
                            <img
                              src={memberPhoto}
                              alt={member.name}
                              className="w-full h-full object-cover"
                              referrerPolicy="no-referrer"
                            />
                          ) : (
                            (member.name || 'P').charAt(0).toUpperCase()
                          )}
                        </div>
                        <span className="text-xs font-bold truncate flex-1">
                          {formatProfessionalShortName(member.name)}
                        </span>
                        {isSelected && (
                          <Check size={13} strokeWidth={3} className="text-amber-400 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* SEÇÃO 5: OBSERVAÇÃO SOB DEMANDA */}
            <div>
              {!showObservation && !formData.observation ? (
                <button
                  type="button"
                  onClick={() => setShowObservation(true)}
                  className="min-h-[40px] px-3 py-2 rounded-xl border border-dashed border-white/15 hover:border-white/30 text-xs font-semibold text-slate-300 hover:text-white flex items-center gap-1.5 transition-colors"
                >
                  <Plus size={14} />
                  <span>Adicionar observação (opcional)</span>
                </button>
              ) : (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                      Observação <span className="text-slate-400 font-normal lowercase">(opcional)</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setFormData(prev => ({ ...prev, observation: '' }));
                        setShowObservation(false);
                      }}
                      className="text-[11px] text-slate-400 hover:text-white"
                    >
                      Remover
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    value={formData.observation}
                    onChange={e => setFormData(prev => ({ ...prev, observation: e.target.value }))}
                    placeholder="Algum detalhe sobre o corte ou preferência..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400 resize-none"
                  />
                </div>
              )}
            </div>
          </div>

          {/* 3. RODAPÉ FIXO (shrink-0 p-4 border-t border-white/10 bg-[#0F1E35]) */}
          <footer className={`shrink-0 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] border-t transition-colors duration-200 ${
            isEncaixeMode ? 'border-amber-500/30 bg-[#1B181E]' : 'border-white/10 bg-[#0F1E35]'
          }`}>
            {submitError && (
              <p className="text-rose-400 text-xs font-bold text-center mb-2.5 leading-snug">
                {submitError}
              </p>
            )}
            <button
              type="submit"
              disabled={!canSubmit}
              className={`w-full min-h-[50px] px-4 rounded-2xl text-sm font-black tracking-tight flex items-center justify-center gap-2 transition-all ${
                canSubmit
                  ? isEncaixeMode
                    ? 'bg-gradient-to-r from-[#D97706] to-[#B45309] hover:from-[#F59E0B] hover:to-[#D97706] text-white shadow-lg shadow-amber-900/40 active:scale-[0.98]'
                    : 'bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 shadow-lg shadow-amber-500/25 active:scale-[0.98]'
                  : 'bg-white/10 text-slate-300 border border-white/10 opacity-40 cursor-not-allowed'
              }`}
            >
              {isSubmitting ? (
                <span>Salvando...</span>
              ) : canSubmit ? (
                <>
                  {isEncaixeMode && <Zap size={15} className="fill-white shrink-0" />}
                  <span className="truncate">
                    {isEditing
                      ? (isEncaixeMode ? 'Salvar Encaixe' : 'Salvar alterações')
                      : isEncaixeMode
                      ? 'Confirmar Encaixe'
                      : 'Confirmar'}{' '}
                    • {formData.time}–{computedEndTime} • {formatCurrency(totalPrice)}
                  </span>
                </>
              ) : exceedsMidnight ? (
                <span>Ultrapassa meia-noite (00:00)</span>
              ) : formData.time && hasValidServices && !isSelectedTimeAvailable ? (
                <span>Horário indisponível ({effectiveDuration} min)</span>
              ) : (
                <span>Selecione cliente e serviço</span>
              )}
            </button>
          </footer>
        </form>
      </motion.div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
};

const MyBookingLink: React.FC<{ slug: string; shopName?: string }> = ({ slug, shopName }) => {
  const [copied, setCopied] = React.useState(false);
  const link = `${window.location.origin}${window.location.pathname}#/agendar/${slug}`;

  const handleCopy = async () => {
    await navigator.clipboard.writeText(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleShare = async () => {
    if (navigator.share) {
      await navigator.share({
        title: 'Agende comigo!',
        text: `Agende seu horário com ${shopName || 'meu salão'}`,
        url: link,
      });
    } else {
      handleCopy();
    }
  };

  return (
    <div className="bg-surface rounded-2xl border border-white/8 p-4 mb-4">
      <div className="flex items-center gap-2 mb-3">
        <Link2 className="w-4 h-4 text-secondary" />
        <span className="text-sm font-bold text-white">Meu Link de Agendamento</span>
      </div>
      <div className="bg-background rounded-xl px-3 py-2.5 mb-3 border border-white/10">
        <p className="text-xs text-white/50 truncate">{link}</p>
      </div>
      <div className="flex gap-2">
        <button onClick={handleCopy}
          className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-semibold border border-white/10 text-white hover:bg-white/5 transition-all active:scale-95">
          {copied ? <><Check className="w-3.5 h-3.5 text-secondary" /> Copiado!</> : <><Copy className="w-3.5 h-3.5" /> Copiar</>}
        </button>
        <button onClick={handleShare}
          className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-semibold bg-secondary/15 border border-secondary/30 text-secondary hover:bg-secondary/20 transition-all active:scale-95">
          <Share2 className="w-3.5 h-3.5" /> Compartilhar
        </button>
        <button onClick={() => window.open(link, '_blank')}
          className="w-10 flex items-center justify-center py-2.5 rounded-xl text-xs font-semibold border border-white/10 text-white/50 hover:bg-white/5 transition-all active:scale-95">
          <ExternalLink className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};

const ProfileModal: React.FC<{ 
    onClose: () => void;
    onSuccess?: (msg: string) => void;
}> = ({ onClose, onSuccess }) => {
    useLockBodyScroll();
    const { barberProfile, updateBarberProfile, userRole, currentStaff, updateStaff, session } = useStore();
    const isStaff = userRole === 'staff';

    const initialName = isStaff
      ? (currentStaff?.name || '')
      : (barberProfile.name || '');
    const initialPhone = isStaff
      ? (currentStaff?.phone || '')
      : (barberProfile.personalPhone || barberProfile.phone || '');
    const initialPhoto = isStaff
      ? (currentStaff?.photo || '')
      : (barberProfile.photo || '');

    const [formData, setFormData] = useState<BarberProfile>(() => {
      if (isStaff) {
        return {
          name: initialName,
          personalPhone: initialPhone,
          phone: initialPhone,
          photo: initialPhoto,
          shopName: '',
          businessPhone: '',
          address: '',
          logo: '',
          description: '',
          instagram: '',
          website: '',
          slug: ''
        };
      }
      return {
        ...barberProfile,
        name: initialName,
        personalPhone: initialPhone,
        phone: initialPhone,
        photo: initialPhoto
      };
    });

    const [modalTab, setModalTab] = useState<'personal' | 'business'>('personal');
    const logoInputRef = useRef<HTMLInputElement>(null);
    const photoInputRef = useRef<HTMLInputElement>(null);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
          if (isStaff) {
            const staffId = currentStaff?.id || session?.user?.id;
            if (staffId) {
              await updateStaff(staffId, {
                name: formData.name,
                phone: formData.personalPhone,
                photo: formData.photo !== undefined ? formData.photo : null
              });
            }
            onSuccess?.('Perfil atualizado com sucesso!');
            onClose();
          } else {
            await updateBarberProfile(formData);
            onSuccess?.('Perfil atualizado com sucesso!');
            onClose();
          }
        } catch (err: any) {
          console.error('[PROFILE_SUBMIT_ERROR]', err);
        }
    };

    const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files?.[0]) {
            const base64 = await compressImage(e.target.files[0]);
            setFormData(prev => ({ ...prev, logo: base64 }));
        }
    };

    const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files?.[0]) {
            const base64 = await compressImage(e.target.files[0]);
            setFormData(prev => ({ ...prev, photo: base64 }));
        }
    };

    return (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-surface/40 backdrop-blur-md animate-in fade-in">
            <div className="bg-surface w-full max-w-[95%] sm:max-w-sm rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh] relative border border-title/30 ">
                <header className="p-6 border-b border-title/30 flex justify-between items-center shrink-0 bg-surface sticky top-0 z-10">
                    <div>
                        <h2 className="text-lg font-bold text-white uppercase tracking-tight">Meu Perfil</h2>
                        <p className="text-[10px] text-title font-medium uppercase tracking-widest">{isStaff ? 'Seus Dados de Acesso' : 'Personalize seu Aplicativo'}</p>
                    </div>
                    <button onClick={onClose} className="w-10 h-10 rounded-full bg-primary/40 flex items-center justify-center text-title hover:bg-primary/40 :bg-surface transition-colors">
                      <X size={20} />
                    </button>
                </header>
                
                {!isStaff && (
                  <div className="flex border-b border-title/30 shrink-0 bg-surface sticky top-[88px] z-10">
                     <button onClick={() => setModalTab('personal')} className={`flex-1 py-3 text-[10px] font-black uppercase tracking-widest transition-colors ${modalTab === 'personal' ? 'text-secondary border-b-2 border-secondary' : 'text-title'}`}>Pessoal</button>
                     <button onClick={() => setModalTab('business')} className={`flex-1 py-3 text-[10px] font-black uppercase tracking-widest transition-colors ${modalTab === 'business' ? 'text-secondary border-b-2 border-secondary' : 'text-title'}`}>Negócio</button>
                  </div>
                )}
                
                <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
                  <div className="p-6 overflow-y-auto space-y-6 flex-1 min-h-0">
                      {isStaff || modalTab === 'personal' ? (
                        <div className="space-y-4">
                          <div className="flex flex-col items-center gap-3">
                              <div onClick={() => photoInputRef.current?.click()} className="w-20 h-20 rounded-full bg-primary/40 border-2 border-dashed border-title/30 flex items-center justify-center overflow-hidden cursor-pointer">
                                  {formData.photo ? <img src={formData.photo} className="w-full h-full object-cover" alt="Foto" /> : <User size={32} className="text-title" />}
                              </div>
                              <input type="file" ref={photoInputRef} className="hidden" accept="image/*" onChange={handlePhotoUpload} />
                              <p className="text-[10px] font-bold text-title uppercase tracking-widest">Sua Foto de Perfil</p>
                          </div>
                          <Input label="Seu Nome" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} />
                          <Input label="Telefone Pessoal" value={formData.personalPhone} onChange={e => setFormData({...formData, personalPhone: formatPhone(e.target.value)})} maxLength={15} />
                          {session?.user?.email && (
                            <div className="space-y-1.5">
                              <label className="text-[11px] font-bold text-title uppercase tracking-wider flex items-center justify-between">
                                <span className="flex items-center gap-1.5">
                                  <Mail size={13} className="text-secondary" />
                                  E-mail de Login da Conta
                                </span>
                                <span className="text-[10px] text-green-400 font-bold">Ativo</span>
                              </label>
                              <div className="w-full bg-black/20 text-white/80 rounded-xl py-3 px-4 border border-white/10 text-sm font-mono truncate select-all">
                                {session.user.email}
                              </div>
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="space-y-4">
                          <div className="flex flex-col items-center gap-3">
                              <div onClick={() => logoInputRef.current?.click()} className="w-20 h-20 rounded-2xl bg-primary/40 border-2 border-dashed border-title/30 flex items-center justify-center overflow-hidden cursor-pointer">
                                  {formData.logo ? <img src={formData.logo} className="w-full h-full object-cover" alt="Logo" /> : <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-title" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>}
                              </div>
                              <input type="file" ref={logoInputRef} className="hidden" accept="image/*" onChange={handleLogoUpload} />
                          </div>
                          
                          {/* Meu Link de Agendamento */}
                          {barberProfile.slug && (
                            <MyBookingLink slug={barberProfile.slug} shopName={barberProfile.shopName} />
                          )}

                          <Input label="Nome da Barbearia" value={formData.shopName} onChange={e => setFormData({...formData, shopName: e.target.value})} />
                          <Input label="Endereço" value={formData.address || ''} onChange={e => setFormData({...formData, address: e.target.value})} />
                          <Input label="Instagram (@)" value={formData.instagram || ''} onChange={e => setFormData({...formData, instagram: e.target.value})} />
                        </div>
                      )}
                  </div>
                  
                  <footer className="p-6 border-t border-title/30 shrink-0 bg-surface sticky bottom-0 z-10 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
                    <Button type="submit" fullWidth className="h-14 font-black uppercase tracking-widest shadow-xl shadow-secondary/20">
                      Salvar Perfil
                    </Button>
                  </footer>
                </form>
            </div>
        </div>
    );
};

const ServicesView: React.FC<{ onSuccess?: (msg: string) => void }> = ({ onSuccess }) => {
  const { services, addService, removeService, updateService, reorderServices, permissions } = useStore();
  const [formData, setFormData] = useState({ name: '', price: '', duration: '30' });
  const [errors, setErrors] = useState({ name: '', price: '' });
  const [editingService, setEditingService] = useState<ServiceItem | null>(null);
  
  // States for the bottom sheet form
  const [editFormData, setEditFormData] = useState({ name: '', price: '', duration: '30' });
  const [editErrors, setEditErrors] = useState({ name: '', price: '' });

  const durationOptions = useMemo(() => {
    const options = [];
    for (let i = 15; i <= 480; i += 15) {
      const hours = Math.floor(i / 60);
      const mins = i % 60;
      let label = `${i} min`;
      if (hours > 0) {
        label = `${hours}h${mins > 0 ? ` ${mins}min` : ''}`;
      }
      options.push({ value: i.toString(), label });
    }
    return options;
  }, []);

  const formatCurrencyInput = (value: string) => {
    const digits = value.replace(/\D/g, '');
    if (!digits) return '';
    const number = parseInt(digits) / 100;
    return number.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  };

  const handlePriceChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const formatted = formatCurrencyInput(e.target.value);
    setFormData({ ...formData, price: formatted });
    if (errors.price) setErrors(prev => ({ ...prev, price: '' }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    const newErrors = { name: '', price: '' };
    let hasError = false;

    if (!formData.name.trim()) {
      newErrors.name = 'Informe o nome do serviço';
      hasError = true;
    }

    const numericPrice = parseInt(formData.price.replace(/\D/g, '')) / 100;
    if (!formData.price || numericPrice <= 0) {
      newErrors.price = 'Informe um preço válido';
      hasError = true;
    }

    if (hasError) {
      setErrors(newErrors);
      return;
    }
    
    const duration = parseInt(formData.duration);
    
    if (duration % 15 !== 0) {
      alert("A duração deve ser múltipla de 15 minutos.");
      return;
    }
    
    const serviceData = { 
      id: crypto.randomUUID(), 
      name: formData.name, 
      price: numericPrice,
      duration: duration
    };
    
    addService(serviceData);
    onSuccess?.('Serviço adicionado com sucesso!');

    setFormData({ name: '', price: '', duration: '30' });
    setErrors({ name: '', price: '' });
  };

  const startEditing = (s: ServiceItem) => {
    setEditFormData({ 
      name: s.name, 
      price: s.price.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }), 
      duration: s.duration.toString() 
    });
    setEditErrors({ name: '', price: '' });
    setEditingService(s);
  };

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingService) return;
    
    const newErrors = { name: '', price: '' };
    let hasError = false;

    if (!editFormData.name.trim()) {
      newErrors.name = 'Informe o nome do serviço';
      hasError = true;
    }

    const numericPrice = parseInt(editFormData.price.replace(/\D/g, '')) / 100;
    if (!editFormData.price || numericPrice <= 0) {
      newErrors.price = 'Informe um preço válido';
      hasError = true;
    }

    if (hasError) {
      setEditErrors(newErrors);
      return;
    }
    
    const duration = parseInt(editFormData.duration);
    
    if (duration % 15 !== 0) {
      alert("A duração deve ser múltipla de 15 minutos.");
      return;
    }
    
    const serviceData = { 
      id: editingService.id, 
      name: editFormData.name, 
      price: numericPrice,
      duration: duration
    };
    
    updateService(serviceData);
    onSuccess?.('Serviço atualizado com sucesso!');
    setEditingService(null);
  };

  return (
    <div className="min-h-full bg-transparent px-4 pt-5 pb-28 space-y-6">
      {permissions?.canManageServices && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, delay: 0, ease: [0.22, 1, 0.36, 1] }}
          className="bg-surface p-4 rounded-3xl space-y-3"
        >
          <h2 className="font-semibold text-sm text-white  uppercase tracking-widest">Novo Serviço</h2>
          <form onSubmit={handleSubmit} className="space-y-3">
            <Input 
              inputClassName="bg-primary/60 border-white/10 text-white placeholder:text-muted"
              label="Nome do Serviço" 
              placeholder="Ex: Corte de Cabelo"
              value={formData.name} 
              onChange={e => {
                setFormData({...formData, name: e.target.value});
                if (errors.name) setErrors(prev => ({ ...prev, name: '' }));
              }} 
              errorMessage={errors.name}
            />
            <div className="flex gap-3">
              <div className="flex-1">
                <Input 
                  inputClassName="bg-primary/60 border-white/10 text-white placeholder:text-muted"
                  label="Preço" 
                  placeholder="R$ 0,00"
                  value={formData.price} 
                  onChange={handlePriceChange} 
                  errorMessage={errors.price}
                />
              </div>
              <div className="flex-1 flex flex-col gap-1">
                <label className="text-[10px] font-bold text-title  ml-1 uppercase tracking-widest">Duração</label>
                <select 
                  value={formData.duration} 
                  onChange={e => setFormData({...formData, duration: e.target.value})}
                  className="w-full px-4 py-2.5 rounded-xl border border-title/30  bg-surface  text-white  text-sm focus:outline-none focus:ring-2 focus:ring-secondary/20 transition-colors h-[42px]"
                >
                  {durationOptions.map(opt => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
              </div>
            </div>
            <Button type="submit" fullWidth className="h-11">Adicionar Serviço</Button>
          </form>
        </motion.div>
      )}

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, delay: 0.07, ease: [0.22, 1, 0.36, 1] }}
        className="pt-2"
      >
        <div className="flex items-center gap-4 mb-4">
          <div className="h-px flex-1 bg-title/30 "></div>
          <h3 className="text-[10px] font-black text-title border-white/10 uppercase tracking-[0.2em]">Serviços Cadastrados</h3>
          <div className="h-px flex-1 bg-title/30 "></div>
        </div>

        {permissions?.canManageServices ? (
          <Reorder.Group axis="y" values={services} onReorder={reorderServices} className="flex flex-col">
            <AnimatePresence initial={false}>
              {services.map((s, idx) => (
                <Reorder.Item 
                  key={s.id}
                  value={s}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: -16, transition: { duration: 0.16 } }}
                  transition={{ duration: 0.2, delay: Math.min(idx, 6) * 0.03, ease: [0.22, 1, 0.36, 1] }}
                  className="bg-surface p-3 flex items-center gap-3 group border-b border-white/5 last:border-0"
                >
                  <div className="cursor-grab active:cursor-grabbing text-title  hover:text-title transition-colors shrink-0">
                    <GripVertical size={20} />
                  </div>
                  
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-white  text-base truncate">{s.name}</p>
                    <p className="text-secondary  font-medium text-xs">
                      {formatCurrency(s.price)} | {s.duration} min
                    </p>
                  </div>
                  
                  <div className="flex gap-1">
                    <button 
                      onClick={() => startEditing(s)} 
                      className="p-2 text-title hover:text-secondary transition-colors"
                    >
                      <Edit3 size={18} />
                    </button>
                    <button 
                      onClick={() => removeService(s.id)} 
                      className="p-2 text-red-300 hover:text-red-500 transition-colors"
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                </Reorder.Item>
              ))}
            </AnimatePresence>
          </Reorder.Group>
        ) : (
          <div className="flex flex-col">
            <AnimatePresence initial={false}>
              {services.map((s, idx) => (
                <motion.div 
                  key={s.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: -16 }}
                  transition={{ duration: 0.2, delay: Math.min(idx, 6) * 0.03, ease: [0.22, 1, 0.36, 1] }}
                  className="bg-surface p-4 flex items-center justify-between border-b border-white/5 last:border-0 rounded-2xl mb-2"
                >
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-white text-base truncate">{s.name}</p>
                    <p className="text-secondary font-medium text-xs mt-0.5">
                      {formatCurrency(s.price)} | {s.duration} min
                    </p>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}
      </motion.div>

      <AnimatePresence>
        {editingService && (
          <div className="fixed inset-0 z-[300] flex items-end sm:items-center justify-center sm:p-4">
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }} 
              onClick={() => setEditingService(null)}
              className="absolute inset-0 bg-surface/40 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ y: '100%', opacity: 1 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: '100%', opacity: 0 }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
              drag="y"
              dragConstraints={{ top: 0 }}
              dragElastic={0.2}
              onDragEnd={(e, info) => {
                if (info.offset.y > 100) setEditingService(null);
              }}
              className="w-full max-w-lg bg-surface  rounded-t-3xl sm:rounded-3xl shadow-2xl relative flex flex-col max-h-[90vh]"
            >
              <div className="w-12 h-1.5 bg-title/30  rounded-full mx-auto my-3 shrink-0" />
              <div className="px-6 flex justify-between items-center pb-2 shrink-0">
                <h2 className="text-lg font-bold text-white ">Editar Serviço</h2>
                <button 
                  onClick={() => setEditingService(null)}
                  className="w-8 h-8 flex items-center justify-center rounded-full bg-primary/40  text-title hover:bg-primary/40 :bg-surface transition-colors"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="p-6 overflow-y-auto">
                <form id="edit-service-form" onSubmit={handleEditSubmit} className="space-y-4">
                  <Input 
            inputClassName="bg-primary/60 border-white/10 text-white placeholder:text-muted"
            label="Nome do Serviço" 
                    placeholder="Ex: Corte de Cabelo"
                    value={editFormData.name} 
                    onChange={e => {
                      setEditFormData({...editFormData, name: e.target.value});
                      if (editErrors.name) setEditErrors(prev => ({ ...prev, name: '' }));
                    }} 
                    errorMessage={editErrors.name}
                  />
                  <div className="flex gap-3">
                    <div className="flex-1">
                      <Input 
                inputClassName="bg-primary/60 border-white/10 text-white placeholder:text-muted"
                label="Preço" 
                        placeholder="R$ 0,00"
                        value={editFormData.price} 
                        onChange={(e) => {
                          const formatted = formatCurrencyInput(e.target.value);
                          setEditFormData({ ...editFormData, price: formatted });
                          if (editErrors.price) setEditErrors(prev => ({ ...prev, price: '' }));
                        }} 
                        errorMessage={editErrors.price}
                      />
                    </div>
                    <div className="flex-1 flex flex-col gap-1">
                      <label className="text-[10px] font-bold text-title  ml-1 uppercase tracking-widest">Duração</label>
                      <select 
                        value={editFormData.duration} 
                        onChange={e => setEditFormData({...editFormData, duration: e.target.value})}
                        className="w-full px-4 py-2.5 rounded-xl border border-title/30  bg-surface  text-white  text-sm focus:outline-none focus:ring-2 focus:ring-secondary/20 transition-colors h-[42px]"
                      >
                        {durationOptions.map(opt => (
                          <option key={opt.value} value={opt.value}>{opt.label}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                </form>
              </div>
              <div className="p-6 border-t border-title/30  shrink-0">
                <Button fullWidth form="edit-service-form" type="submit" className="h-12 shadow-md">
                  Salvar Alterações
                </Button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

const CustomersView: React.FC<{ 
  initialPhone: string | null; 
  clearInitial: () => void;
  onNewAppointment: (customer: Customer) => void;
  onAddCustomer: () => void;
  onSuccess?: (msg: string) => void;
}> = ({ initialPhone, clearInitial, onNewAppointment, onAddCustomer, onSuccess }) => {
  const { customers, isLoading: isStoreLoading } = useStore();
  const [selectedPhone, setSelectedPhone] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  const liveCustomer = selectedPhone ? customers[normalizePhone(selectedPhone)] : null;

  React.useEffect(() => {
    const normalized = initialPhone ? normalizePhone(initialPhone) : null;
    if (normalized && customers[normalized]) {
      setSelectedPhone(normalized);
      clearInitial();
    }
  }, [initialPhone, customers, clearInitial]);

  React.useEffect(() => {
    const mainEl = document.querySelector('main');
    if (mainEl) {
      mainEl.scrollTo?.({ top: 0, behavior: 'instant' });
      mainEl.scrollTop = 0;
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [selectedPhone]);

  if (liveCustomer) return (
    <CustomerDetail 
      customer={liveCustomer} 
      onBack={() => setSelectedPhone(null)} 
      onPhoneChange={(newPhone) => setSelectedPhone(normalizePhone(newPhone))}
      onNewAppointment={onNewAppointment}
      onSuccess={onSuccess}
    />
  );
  const customerList = (Object.values(customers) as Customer[]).filter(c => {
    if (!searchTerm) return true;
    
    const searchLower = searchTerm.trim().toLowerCase();
    const searchDigits = searchTerm.replace(/\D/g, '');
    const customerDigits = c.phone.replace(/\D/g, '');
    
    const nameMatch = c.name.toLowerCase().includes(searchLower);
    
    // Only match phone if search term has numbers
    const hasNumbers = /\d/.test(searchTerm);
    const phoneMatch = hasNumbers && (
      customerDigits.includes(searchDigits) || 
      c.phone.includes(searchTerm)
    );
    
    return nameMatch || phoneMatch;
  });

  return (
    <div className="px-4 pt-5 pb-24 space-y-4 relative min-h-full flex-1">
      <motion.div
        initial={{ opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
        className="space-y-2"
      >
        <Input label="Buscar Cliente" placeholder="Nome ou telefone..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} inputClassName="bg-surface border-white/10 text-white placeholder:text-muted shadow-[0_2px_8px_rgba(0,0,0,0.3)]" />
        <p className="text-[10px] text-title uppercase tracking-widest font-bold px-1 mb-1">
          {searchTerm 
            ? `${customerList.length} ${customerList.length === 1 ? 'resultado' : 'resultados'} para "${searchTerm}"`
            : `${customerList.length} ${customerList.length === 1 ? 'cliente cadastrado' : 'clientes cadastrados'}`
          }
        </p>
      </motion.div>

      {isStoreLoading ? (
        <div className="flex flex-col gap-2">
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={`customer-skeleton-${idx}`}
              className="bg-white/5 animate-pulse rounded-2xl px-4 py-3 flex items-center gap-3 h-16"
            >
              <div className="w-9 h-9 rounded-full bg-white/10 shrink-0 mr-3" />
              <div className="flex-1 space-y-2">
                <div className="h-3.5 w-36 rounded bg-white/10" />
                <div className="h-2.5 w-24 rounded bg-white/10" />
              </div>
              <div className="w-8 h-8 rounded-full bg-white/10 shrink-0 ml-2" />
            </div>
          ))}
        </div>
      ) : customerList.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          className="bg-surface p-12 rounded-[2rem] border-2 border-dashed border-title/30 text-center space-y-3"
        >
          <div className="w-12 h-12 bg-primary/40 rounded-full flex items-center justify-center mx-auto text-title">
            <UserX size={24} />
          </div>
          <p className="text-title font-bold text-sm uppercase tracking-widest">Nenhum cliente encontrado</p>
        </motion.div>
      ) : (
        <div className="flex flex-col gap-2">
          {customerList.map((cust, idx) => {
            return (
              <motion.div 
                key={cust.phone}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.2,
                  delay: Math.min(idx, 7) * 0.03,
                  ease: [0.22, 1, 0.36, 1]
                }}
                onClick={() => setSelectedPhone(normalizePhone(cust.phone))} 
                className="bg-surface rounded-2xl px-4 py-3 flex items-center gap-3 h-16 cursor-pointer"
              >
                <div className={`w-9 h-9 rounded-full ${getAvatarColor(cust.name)} flex items-center justify-center text-white font-bold text-[13px] shrink-0 shadow-sm overflow-hidden mr-3`}>
                  {cust.avatar ? (
                    <img src={cust.avatar} className="w-full h-full object-cover" alt={cust.name} referrerPolicy="no-referrer" />
                  ) : (
                    getInitials(cust.name)
                  )}
                </div>
                
                <div className="flex-1 min-w-0 flex flex-col justify-center">
                  <h3 className="font-semibold text-white  text-sm truncate leading-tight">
                    {capitalizeName(cust.name)}
                  </h3>
                  <p className="text-xs text-title  leading-tight">
                    {cust.phone}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0 ml-2">
                  {cust.cutCount === 0 && (
                    <div className="bg-green-50  px-1.5 py-0.5 rounded-md border border-green-100 ">
                      <span className="text-[9px] text-green-600  font-black uppercase tracking-widest">NOVO</span>
                    </div>
                  )}
                  
                  <a 
                    href={`https://wa.me/55${cust.phone.replace(/\D/g, '')}`} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="w-8 h-8 rounded-full bg-[#25D366] flex items-center justify-center text-white hover:scale-110 transition-transform"
                  >
                    <FaWhatsapp size={18} />
                  </a>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* FAB renderizado fora do container com transform para posicionamento fixed estável */}
      {typeof document !== 'undefined' && createPortal(
        <motion.button 
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 0.85, scale: 1 }}
          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          onClick={onAddCustomer}
          className="fixed bottom-24 right-5 z-40 w-14 h-14 bg-secondary text-white rounded-full shadow-2xl flex items-center justify-center hover:bg-secondary active:scale-90 transition-transform pointer-events-auto"
        >
          <Plus size={28} strokeWidth={3} />
        </motion.button>,
        document.body
      )}
    </div>
  );
};

const CustomerDetail: React.FC<{ 
  customer: Customer; 
  onBack: () => void;
  onPhoneChange?: (newPhone: string) => void;
  onNewAppointment: (customer: Customer) => void;
  onSuccess?: (msg: string) => void;
}> = ({ customer, onBack, onPhoneChange, onNewAppointment, onSuccess }) => {
  const { updateCustomerPhoto, updateCustomerAvatar, updateCustomer } = useStore();
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState(customer.name);
  const [editPhone, setEditPhone] = useState(customer.phone);

  useEffect(() => {
    if (!isEditing) {
      setEditName(customer.name);
      setEditPhone(customer.phone);
    }
  }, [customer.name, customer.phone, isEditing]);
  
  const [showActionSheet, setShowActionSheet] = useState(false);
  const [showDescription, setShowDescription] = useState(false);
  const [tempPhoto, setTempPhoto] = useState<string | null>(null);
  const [photoType, setPhotoType] = useState<'avatar' | 'history'>('history');

  // Local state for history and photos to avoid "disappearing" issue
  const [localHistory, setLocalHistory] = useState(customer.history || []);
  const [localPhotos, setLocalPhotos] = useState(customer.photos || []);
  const [isLoadingData, setIsLoadingData] = useState(false);

  // Estados para abrir as Bottom Sheets de Fotos e Histórico Completos
  const [isGalleryOpen, setIsGalleryOpen] = useState(false);
  const [isHistoryFullOpen, setIsHistoryFullOpen] = useState(false);

  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  const buscarDadosDoCliente = useCallback(async () => {
    if (!isSupabaseConfigured()) return;

    setIsLoadingData(true);
    try {
      const result = await supabase.auth.getSession();
      const session = result?.data?.session;
      if (!session) return;

      const ctx = await supabaseService.resolveTenantContext(session.user.id);
      const barbershopId = ctx.barbershopId || undefined;

      // 1. Buscar histórico de agendamentos (independente da busca de fotos)
      try {
        const fetchedAppointments = await supabaseService.getCustomerAppointments(customer.phone, barbershopId);

        const actualCutCount = fetchedAppointments.filter(a => a.status === 'completed').length;
        const actualNoShowCount = fetchedAppointments.filter(a => a.status === 'no-show').length;

        if (actualCutCount !== customer.cutCount || actualNoShowCount !== (customer.noShowCount || 0)) {
          updateCustomer(customer.phone, { cutCount: actualCutCount, noShowCount: actualNoShowCount });
        }

        const normalizedHistory = fetchedAppointments.map(apt => ({
          date: apt.date,
          time: apt.time,
          service: apt.service,
          price: apt.price,
          status: apt.status
        }));
        setLocalHistory(normalizedHistory);
      } catch (aptError) {
        console.error("Erro ao buscar histórico de agendamentos do cliente:", aptError);
      }

      // 2. Buscar fotos do cliente (compatível com customer_id/photo_url e schema legado)
      try {
        const fetchedPhotos = await supabaseService.getCustomerPhotos({
          customerId: customer.id,
          customerPhone: customer.phone,
          barbershopId
        });

        setLocalPhotos(prev => {
          // Mescla fotos do banco com eventuais fotos recém-adicionadas localmente ainda em sincronização
          const seen = new Set<string>();
          const merged: Array<{ url: string; description?: string; date: string }> = [];

          const appendUnique = (list: Array<{ url: string; description?: string; date: string }>) => {
            for (const p of list) {
              if (!p?.url) continue;
              const key = `${p.url.slice(0, 120)}_${p.date || ''}`;
              if (!seen.has(key)) {
                seen.add(key);
                merged.push(p);
              }
            }
          };

          appendUnique(fetchedPhotos);
          appendUnique(customer.photos || []);
          if (fetchedPhotos.length === 0) {
            appendUnique(prev);
          }

          return merged;
        });
      } catch (photoError) {
        console.error("Erro ao buscar fotos do cliente:", photoError);
      }
    } catch (error) {
      console.error("Erro ao buscar dados do cliente:", error);
    } finally {
      setIsLoadingData(false);
    }
  }, [customer.id, customer.phone]);

  useEffect(() => {
    setLocalPhotos(customer.photos || []);
    setLocalHistory(customer.history || []);
    buscarDadosDoCliente();
  }, [customer.phone, buscarDadosDoCliente]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      try {
        const compressedBase64 = await compressImage(e.target.files[0]);
        setTempPhoto(compressedBase64);
        setShowDescription(true);
      } catch (err) {
        console.error("Erro ao processar foto do cliente:", err);
      } finally {
        e.target.value = '';
      }
    }
  };

  const handleConfirmPhoto = async (description: string) => {
    if (tempPhoto) {
      const photoBase64 = tempPhoto;
      setTempPhoto(null);
      setShowDescription(false);

      if (photoType === 'avatar') {
        updateCustomerAvatar(customer.phone, photoBase64);
        onSuccess?.('Avatar atualizado!');
      } else {
        // Update local state immediately for real-time feel
        const newPhoto = {
          url: photoBase64,
          description: description || '',
          date: new Date().toISOString().substring(0, 10)
        };
        setLocalPhotos(prev => [newPhoto, ...prev]);

        try {
          await updateCustomerPhoto(customer.phone, photoBase64, description);
          onSuccess?.('Foto adicionada ao histórico!');
        } catch (err) {
          console.error('[CustomerDetailView] Erro ao salvar foto no servidor:', err);
          onSuccess?.('Foto adicionada localmente, mas houve erro ao sincronizar.');
        }
      }
    }
  };

  const [editError, setEditError] = useState<string | null>(null);

  const handleSaveEdit = async () => {
    setEditError(null);
    if (!editName.trim()) {
      setEditError('Nome é obrigatório.');
      return;
    }
    if (!isValidPhone(editPhone)) {
      setEditError('Telefone inválido. Digite o DDD + número (10 ou 11 dígitos).');
      return;
    }

    const oldPhone = customer.phone;
    try {
      await updateCustomer(oldPhone, { name: editName, phone: editPhone });
      if (normalizePhone(editPhone) !== normalizePhone(oldPhone)) {
        onPhoneChange?.(editPhone);
      }
      setIsEditing(false);
      onSuccess?.('Dados atualizados!');
    } catch (err: any) {
      setEditError(err?.message || 'Erro ao atualizar dados do cliente.');
    }
  };

  const handleCancelEdit = () => {
    setEditName(customer.name);
    setEditPhone(customer.phone);
    setEditError(null);
    setIsEditing(false);
  };
  const [showNoShows, setShowNoShows] = useState(false);
  
  const appointmentsData = localHistory.filter(h => h.status !== 'no-show');
  const lastVisit = appointmentsData.length > 0 ? formatDate(appointmentsData[0].date) : null;
  const totalRevenue = appointmentsData.reduce((sum, h) => sum + (h.price || 0), 0);

  return (
    <div className="animate-fade-in pb-28">
      <div className="bg-surface rounded-3xl mx-4 mt-4 mb-6 p-4 relative overflow-hidden">
        <button 
          onClick={() => isEditing ? handleCancelEdit() : setIsEditing(true)}
          className="absolute top-4 right-4 w-8 h-8 bg-primary/40 text-title rounded-full flex items-center justify-center hover:bg-primary/40 transition-colors z-10"
        >
          {isEditing ? <X size={14} /> : <Edit3 size={14} />}
        </button>

        <div className="flex flex-row items-start gap-4 mb-4">
          <div className="relative group shrink-0">
            <div className={`w-16 h-16 rounded-2xl ${getAvatarColor(customer.phone)} flex items-center justify-center text-white font-black text-2xl overflow-hidden`}>
              {customer.avatar ? (
                <img src={customer.avatar} className="w-full h-full object-cover" alt={customer.name} />
              ) : (
                getInitials(customer.name)
              )}
            </div>
            <button 
              onClick={() => { setPhotoType('avatar'); setShowActionSheet(true); }}
              className="absolute bottom-0 right-0 w-6 h-6 bg-secondary text-white rounded-full flex items-center justify-center shadow-md ring-2 ring-surface hover:bg-secondary transition-colors"
            >
              <Camera size={12} />
            </button>
          </div>

          <div className="flex-1 min-w-0 pr-8">
            {isEditing ? (
              <div className="space-y-3">
                <input 
                  type="text" 
                  value={editName} 
                  onChange={e => { setEditName(e.target.value); setEditError(null); }}
                  className="w-full bg-primary/40 border-none rounded-xl p-2 text-sm font-bold text-white"
                  placeholder="Nome do cliente"
                />
                <input 
                  type="tel" 
                  value={editPhone} 
                  onChange={e => { setEditPhone(formatPhone(e.target.value)); setEditError(null); }}
                  maxLength={15}
                  className={`w-full bg-primary/40 border-none rounded-xl p-2 text-sm text-title ${editError ? 'ring-1 ring-red-500' : ''}`}
                  placeholder="Telefone"
                />
                {editError && (
                  <p className="text-red-500 text-[11px] font-bold animate-in slide-in-from-top-1">
                    {editError}
                  </p>
                )}
                <Button fullWidth onClick={handleSaveEdit} className="h-8 rounded-xl bg-green-600 text-xs py-0">Salvar</Button>
              </div>
            ) : (
              <>
                <h2 className="text-[18px] font-black text-white leading-tight truncate">{capitalizeName(customer.name)}</h2>
                <div className="flex items-center gap-1 mt-0.5">
                  <CheckCircle2 size={11} className="text-secondary" />
                  <span className="text-[11px] font-bold text-secondary uppercase tracking-wide">
                    Cliente desde {localHistory.length > 0 ? localHistory[localHistory.length - 1].date.substring(0, 4) : new Date().getFullYear()}
                  </span>
                </div>

                <div className="border-t border-white/10 my-2.5" />

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Phone size={13} className="text-white/40" />
                    <span className="text-[13px] text-white/70 font-medium">{formatPhone(customer.phone)}</span>
                  </div>
                  <button 
                    onClick={() => window.open(`https://wa.me/55${customer.phone.replace(/\D/g, '')}`)}
                    className="w-8 h-8 rounded-xl bg-[#25D366]/15 flex items-center justify-center shrink-0 text-[#25D366]"
                  >
                    <FaWhatsapp size={16} />
                  </button>
                </div>

                <div className="flex items-center gap-2 mt-1.5">
                  <Calendar size={13} className="text-white/40" />
                  <span className="text-[12px] text-white/50 font-medium truncate">
                    Última visita: {lastVisit || 'Nenhuma visita ainda'}
                  </span>
                </div>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-col w-full">
          <div className="flex justify-center gap-2 w-full">
            <div className="bg-secondary/20 text-secondary border border-secondary/30 rounded-2xl flex-1 py-2 flex flex-col items-center justify-center min-h-[60px]">
              <span className="font-black text-xl leading-none">{customer.cutCount}</span>
              <span className="text-[8px] uppercase font-black tracking-widest opacity-80 mt-1">Cortes</span>
            </div>
            <div 
              onClick={() => (customer.noShowCount || 0) > 0 && setShowNoShows(!showNoShows)}
              className={`rounded-2xl border flex-1 py-2 flex flex-col items-center justify-center min-h-[60px] transition-all ${(customer.noShowCount || 0) > 0 ? 'bg-amber-500/20 text-amber-300 border-amber-400/20 cursor-pointer' : 'bg-primary/40 text-title border-title/30'}`}
            >
              <span className="font-black text-xl leading-none">{customer.noShowCount || 0}</span>
               <span className="text-[8px] uppercase font-black tracking-widest opacity-80 mt-1">Faltas</span>
            </div>
            <div className="bg-green-500/10 text-green-400 border border-green-500/20 rounded-2xl flex-1 py-2 flex flex-col items-center justify-center min-h-[60px]">
              <span className="font-black text-sm leading-none">{formatCurrency(totalRevenue)}</span>
              <span className="text-[8px] uppercase font-black tracking-widest opacity-80 mt-1">Total</span>
            </div>
          </div>
          <AnimatePresence>
            {showNoShows && localHistory.filter(h => h.status === 'no-show').length > 0 && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden"
              >
                <div className="bg-red-500/10 rounded-xl px-3 py-2 mt-2 text-[11px] text-red-300 text-left">
                  {localHistory.filter(h => h.status === 'no-show').map((apt, i) => (
                    <div key={i}>• {formatDate(apt.date)} — {apt.service}</div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Seção Compacta de Fotos e Histórico de Acompanhamento */}
      <div className="space-y-6 mt-4">
        <ClientPhotosPreview 
          localPhotos={localPhotos}
          isLoading={isLoadingData}
          onAddPhotoClick={() => { setPhotoType('history'); setShowActionSheet(true); }}
          onViewAllClick={() => setIsGalleryOpen(true)}
        />

        <ClientHistoryPreview 
          localHistory={localHistory}
          isLoading={isLoadingData}
          onViewAllClick={() => setIsHistoryFullOpen(true)}
        />
        
        {/* Inputs de arquivo ocultos para uploader de foto */}
        <input type="file" accept="image/*" capture="environment" ref={cameraInputRef} className="hidden" onChange={handleFileChange} />
        <input type="file" accept="image/*" ref={galleryInputRef} className="hidden" onChange={handleFileChange} />
      </div>

      <div className="fixed bottom-0 left-0 right-0 px-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-3 bg-[#1E1B4B] z-50">
        <button 
          onClick={() => onNewAppointment(customer)}
          className="w-full h-14 bg-secondary text-white font-black uppercase tracking-widest rounded-2xl shadow-lg shadow-secondary/30 flex items-center justify-center gap-2 active:scale-95 transition-all"
        >
          <Calendar size={20} />
          Novo Agendamento
        </button>
      </div>

      <AnimatePresence>
        {showActionSheet && (
          <PhotoActionSheet 
            isOpen={showActionSheet}
            onClose={() => setShowActionSheet(false)}
            onSelect={(source) => {
              setShowActionSheet(false);
              if (source === 'camera') cameraInputRef.current?.click();
              else galleryInputRef.current?.click();
            }}
          />
        )}
        {showDescription && tempPhoto && (
          <PhotoDescriptionModal 
            isOpen={showDescription}
            photo={tempPhoto}
            onClose={() => {
              setShowDescription(false);
              setTempPhoto(null);
            }}
            onConfirm={handleConfirmPhoto}
          />
        )}
        {/* Modal de Galeria Completa de Fotos com Cursor-based pagination */}
        {isGalleryOpen && (
          <ClientPhotosGallery 
            isOpen={isGalleryOpen}
            onClose={() => setIsGalleryOpen(false)}
            customerPhone={customer.phone}
            customerName={customer.name}
            localPhotos={localPhotos}
          />
        )}
        {/* Modal de Histórico Completo de Atendimentos com Offset/Cursor pagination */}
        {isHistoryFullOpen && (
          <ClientHistoryFull 
            isOpen={isHistoryFullOpen}
            onClose={() => setIsHistoryFullOpen(false)}
            customerPhone={customer.phone}
            customerName={customer.name}
            localHistory={localHistory}
          />
        )}
      </AnimatePresence>
    </div>
  );
};

const InfoTooltip = ({ text }: { text: string }) => {
  const [open, setOpen] = useState(false);
  const [side, setSide] = useState<'left' | 'right'>('right');
  const btnRef = useRef<HTMLButtonElement>(null);
  
  const handleOpen = () => {
    if (btnRef.current) {
      const rect = btnRef.current.getBoundingClientRect();
      setSide(rect.left < window.innerWidth / 2 ? 'right' : 'left');
    }
    setOpen(v => !v);
  };
  
  return (
    <div className="relative inline-flex flex-shrink-0">
      <button ref={btnRef} onClick={handleOpen}
        className="text-title  text-[11px] leading-none p-0.5 outline-none hover:text-secondary transition-colors">
        <Info size={12} />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className={`absolute z-50 top-5 ${side === 'right' ? 'left-0' : 'right-0'}
            bg-surface text-white text-[11px] rounded-xl p-3 w-[170px] shadow-xl leading-relaxed`}>
            {text}
          </div>
        </>
      )}
    </div>
  );
};

const TodayScheduleList: React.FC<{ appointments: Appointment[], date: string }> = ({ appointments, date }) => {
  const todayApts = appointments
    .filter(a => a.date === date)
    .sort((a, b) => a.time.localeCompare(b.time));

  return (
    <div className="bg-surface p-5 rounded-[2rem] ">
      <h4 className="text-[10px] font-bold uppercase tracking-widest text-title mb-4 text-center">
        {date === getTodayString() ? 'Sua agenda de hoje' : `Agenda de ${formatDateShort(date)}`}
      </h4>
      <div className="space-y-3">
        {todayApts.length > 0 ? (
          todayApts.map((apt, idx) => {
            const status: 'finished' | 'no-show' | 'scheduled' =
              apt.status === 'completed' ? 'finished'
              : apt.status === 'no-show' ? 'no-show'
              : 'scheduled';
            return (
              <div key={idx} className="flex items-center justify-between gap-2 bg-surface  rounded-2xl px-4 py-3 border border-title/30 ">
                <span className="text-xs font-mono text-title w-10 flex-shrink-0">{apt.time}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-white  truncate">{apt.clientName}</p>
                  <p className="text-[11px] text-title truncate">{apt.service}</p>
                </div>
                <div className="flex flex-col items-end gap-1 flex-shrink-0">
                  <span className={`text-sm font-bold
                    ${status === 'finished' ? 'text-green-500' : ''}
                    ${status === 'scheduled' ? 'text-title' : ''}
                    ${status === 'no-show' ? 'line-through text-title opacity-50' : ''}
                  `}>
                    {formatCurrency(apt.price ?? 0)}
                  </span>
                  {status === 'no-show' && (
                    <span className="text-[10px] font-semibold text-red-400 bg-red-50  px-2 py-0.5 rounded-full">
                      - Falta
                    </span>
                  )}
                  {status === 'scheduled' && (
                    <span className="text-[10px] font-semibold text-title bg-primary/40  px-2 py-0.5 rounded-full">
                      Agendado
                    </span>
                  )}
                  {status === 'finished' && (
                    <span className="text-[10px] font-semibold text-green-500 bg-green-50  px-2 py-0.5 rounded-full">
                      ✓ Concluído
                    </span>
                  )}
                </div>
              </div>
            );
          })
        ) : (
          <div className="flex flex-col items-center justify-center p-6 text-center text-title">
            <Calendar size={24} className="mb-2 opacity-30" strokeWidth={1.5} />
            <p className="text-xs font-medium">Nenhum atendimento neste dia</p>
          </div>
        )}
      </div>
    </div>
  );
};


const formatDateShort = (dateStr: string): string => {
  const [y, m, d] = dateStr.split('-').map(Number);
  const months = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
  return `${d} ${months[m - 1]}`;
};

const ReportsView: React.FC = () => {
  const { appointments, customers, weeklySchedule, services } = useStore();
  const [period, setPeriod] = useState<'dia' | 'semana' | 'mes' | 'ano'>('dia');
  const [currentDate, setCurrentDate] = useState(new Date());
  const [showSelector, setShowSelector] = useState(false);
  const [viewDate, setViewDate] = useState(new Date());
  const [viewMode, setViewMode] = useState<'days' | 'years'>('days');
  const [slideDirection, setSlideDirection] = useState(0);

  const handleReportsSwipeLeft = () => {
    if (viewMode !== 'days') return;
    setSlideDirection(1);
    setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 1));
  };

  const handleReportsSwipeRight = () => {
    if (viewMode !== 'days') return;
    setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() - 1, 1));
    setSlideDirection(-1);
  };

  const reportsSwipeHandlers = useSwipe(handleReportsSwipeLeft, handleReportsSwipeRight);

  const getRange = (p: 'dia' | 'semana' | 'mes' | 'ano', date: Date) => {
    const d = new Date(date);
    if (p === 'dia') {
      const s = d.toISOString().split('T')[0];
      return { start: s, end: s };
    }
    if (p === 'semana') {
      const start = new Date(d);
      const day = d.getDay();
      const diff = d.getDate() - day + (day === 0 ? -6 : 1);
      start.setDate(diff);
      start.setHours(0, 0, 0, 0);
      const end = new Date(start);
      end.setDate(start.getDate() + 6);
      end.setHours(23, 59, 59, 999);
      return { start: start.toISOString().split('T')[0], end: end.toISOString().split('T')[0] };
    }
    if (p === 'mes') {
      const start = new Date(d.getFullYear(), d.getMonth(), 1);
      const end = new Date(d.getFullYear(), d.getMonth() + 1, 0);
      return { start: start.toISOString().split('T')[0], end: end.toISOString().split('T')[0] };
    }
    if (p === 'ano') {
      const start = new Date(d.getFullYear(), 0, 1);
      const end = new Date(d.getFullYear(), 11, 31);
      return { start: start.toISOString().split('T')[0], end: end.toISOString().split('T')[0] };
    }
    return { start: '', end: '' };
  };

  const getPreviousRange = (p: 'dia' | 'semana' | 'mes' | 'ano', date: Date) => {
    const d = new Date(date);
    if (p === 'dia') {
      d.setDate(d.getDate() - 1);
    } else if (p === 'semana') {
      d.setDate(d.getDate() - 7);
    } else if (p === 'mes') {
      d.setMonth(d.getMonth() - 1);
    } else if (p === 'ano') {
      d.setFullYear(d.getFullYear() - 1);
    }
    return getRange(p, d);
  };

  const currentRange = getRange(period, currentDate);
  const previousRange = getPreviousRange(period, currentDate);

  const stats = useMemo(() => {
    const filterApts = (range: { start: string, end: string }) => 
      appointments.filter(a => a.date >= range.start && a.date <= range.end);

    const currentApts = filterApts(currentRange);
    const previousApts = filterApts(previousRange);

    const calcMetrics = (apts: Appointment[]) => {
      const completed = apts.filter(a => a.status === 'completed');
      const revenueApts = apts.filter(a => a.status === 'completed');
      const noShows = apts.filter(a => a.status === 'no-show');
      
      const count = completed.length;
      const revenue = revenueApts.reduce((sum, a) => sum + (a.price || 0), 0);
      const ticket = count > 0 ? revenue / count : 0;
      const noShowRate = (count + noShows.length) > 0 ? (noShows.length / (count + noShows.length)) * 100 : 0;
      
      return { count, revenue, ticket, noShowRate, apts };
    };

    const current = calcMetrics(currentApts);
    const previous = calcMetrics(previousApts);

    // Chart Data
    let chartData: any[] = [];
    let chartTitle = "";
    if (period === 'dia') {
      chartTitle = "Sua agenda de hoje";
      for (let h = 8; h <= 20; h++) {
        const hourStr = h.toString().padStart(2, '0');
        const count = current.apts.filter(a => a.status === 'completed' && a.time.startsWith(hourStr)).length;
        chartData.push({ name: `${h}h`, value: count });
      }
    } else if (period === 'semana') {
      chartTitle = "Dias da semana";
      const dayNames = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sab', 'Dom'];
      const start = new Date(currentRange.start + 'T12:00:00');
      for (let i = 0; i < 7; i++) {
        const d = new Date(start);
        d.setDate(start.getDate() + i);
        const dateStr = d.toISOString().split('T')[0];
        const count = current.apts.filter(a => a.status === 'completed' && a.date === dateStr).length;
        chartData.push({ name: dayNames[i], value: count });
      }
    } else if (period === 'mes') {
      chartTitle = "Semanas do mês";
      const start = new Date(currentRange.start + 'T12:00:00');
      const end = new Date(currentRange.end + 'T12:00:00');
      let week = 1;
      let curr = new Date(start);
      while (curr <= end) {
        const wStart = new Date(curr);
        const wEnd = new Date(curr);
        wEnd.setDate(curr.getDate() + 6);
        const count = current.apts.filter(a => a.status === 'completed' && a.date >= wStart.toISOString().split('T')[0] && a.date <= wEnd.toISOString().split('T')[0]).length;
        chartData.push({ name: `Sem ${week}`, value: count });
        curr.setDate(curr.getDate() + 7);
        week++;
      }
    } else if (period === 'ano') {
      chartTitle = "Meses do ano";
      const months = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
      for (let m = 0; m < 12; m++) {
        const count = current.apts.filter(a => {
          const aptDate = new Date(a.date + 'T12:00:00');
          return a.status === 'completed' && aptDate.getMonth() === m;
        }).length;
        chartData.push({ name: months[m], value: count });
      }
    }

    // Clientes Tab Data
    const clientStats: Record<string, { name: string, count: number, spent: number, noShows: number }> = {};
    current.apts.forEach(a => {
      if (!clientStats[a.phone]) {
        clientStats[a.phone] = { name: a.clientName, count: 0, spent: 0, noShows: 0 };
      }
      if (a.status === 'completed') {
        clientStats[a.phone].count++;
        clientStats[a.phone].spent += (a.price || 0);
      } else if (a.status === 'no-show') {
        clientStats[a.phone].noShows++;
      }
    });

    const topClients = Object.values(clientStats)
      .sort((a, b) => b.spent - a.spent)
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    const newClients = Object.keys(clientStats).filter(phone => {
      const firstApt = appointments.find(a => a.phone === phone);
      return firstApt && firstApt.date >= currentRange.start && firstApt.date <= currentRange.end;
    }).length;

    const returningClients = Object.values(clientStats).filter(c => c.count > 1).length;
    const totalClientsWithApts = Object.keys(clientStats).filter(phone => {
      return current.apts.some(a => a.phone === phone && a.status === 'completed');
    }).length;
    const returnRate = totalClientsWithApts > 0 ? (returningClients / totalClientsWithApts) * 100 : 0;

    // Serviços Tab Data
    const serviceStats: Record<string, { count: number, revenue: number }> = {};
    current.apts.forEach(a => {
      if (a.status === 'completed') {
        if (!serviceStats[a.service]) {
          serviceStats[a.service] = { count: 0, revenue: 0 };
        }
        serviceStats[a.service].count++;
        serviceStats[a.service].revenue += (a.price || 0);
      }
    });

    const topServices = Object.entries(serviceStats)
      .map(([name, s]) => ({ name, ...s, ticket: s.count > 0 ? s.revenue / s.count : 0 }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);

    return {
      current,
      previous,
      chartData,
      chartTitle,
      topClients,
      newClients,
      returnRate,
      topServices,
      totalCustomers: totalClientsWithApts
    };
  }, [appointments, period, currentDate, currentRange, previousRange]);

  const occupancyRatio = useMemo(() => {
    if (!services || !weeklySchedule) return 0;
    
    // Buscar a menor duração entre todos os serviços do catálogo
    const minServiceDuration = services.reduce(
      (min, s) => Math.min(min, s.duration ?? 30),
      Infinity
    );
    const minDuration = minServiceDuration === Infinity ? 30 : minServiceDuration;

    let globalTotal = 0;
    let globalOccupied = 0;

    const processDay = (dateStr: string, config: any) => {
      if (!config?.isOpen) return;

      const toMin = (t: string) => {
        const [h, m] = t.split(':').map(Number);
        return h * 60 + m;
      };

      const workStart = toMin(config.start);
      const workEnd = toMin(config.end);
      
      const dayAppointments = appointments
        .filter(a => a.date === dateStr && a.status !== 'canceled' && a.status !== 'no-show')
        .map(a => ({
           time: a.time,
           duration: a.duration ?? (services.find(s => s.name === a.service)?.duration ?? 30),
        }));
        
      const { occupiedSlots, totalSlots } = calcOccupancySlots(
        dayAppointments,
        workStart,
        workEnd,
        15, // SLOT_SIZE
        minDuration
      );

      globalTotal += totalSlots;
      globalOccupied += occupiedSlots;
    };

    if (period === 'dia') {
       const dateStr = currentDate.toISOString().split('T')[0];
       const dayOfWeek = currentDate.getDay();
       processDay(dateStr, weeklySchedule[dayOfWeek]);
    } else {
       const start = new Date(currentRange.start + 'T12:00:00');
       const end = new Date(currentRange.end + 'T12:00:00');
       let curr = new Date(start);
       while (curr <= end) {
         const dateStr = curr.toISOString().split('T')[0];
         const dayOfWeek = curr.getDay();
         processDay(dateStr, weeklySchedule[dayOfWeek]);
         curr.setDate(curr.getDate() + 1);
       }
    }
    
    if (globalTotal === 0) return 0;
    return Math.min(globalOccupied / globalTotal, 1);
  }, [weeklySchedule, currentDate, currentRange, period, appointments, services]);

  const renderComparison = (current: number, previous: number) => {
    if (previous === 0) return <p className="text-[9px] text-[#9CA3AF] mt-0.5">✦ Primeiro registro neste período</p>;
    const diff = ((current - previous) / previous) * 100;
    const isUp = diff > 0;
    
    const absDiff = Math.abs(diff).toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 1 });

    if (diff === 0) return <p className="text-[9px] text-title mt-0.5">Mesmo que o período anterior</p>;
    
    return (
      <p className={`flex items-center gap-1 font-bold text-sm ${isUp ? 'text-green-500' : 'text-red-500'}`}>
        {isUp ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
        {absDiff}%
      </p>
    );
  };

  const renderAlertCard = () => {
    const { noShowRate } = stats.current;
    const { returnRate } = stats;
    let alertType: 'red' | 'yellow' | 'green' | null = null;
    let message = "";
    
    const periodLabelMap = {
      dia: 'do dia anterior',
      semana: 'da semana anterior',
      mes: 'do mês anterior',
      ano: 'do ano anterior'
    };
    const periodLabel = periodLabelMap[period];

    if (noShowRate > 20) {
      alertType = 'red';
      message = "Taxa de faltas alta neste período";
    } else if (returnRate < 30 && period !== 'dia') {
      alertType = 'yellow';
      message = "Poucos clientes retornando";
    } else if (stats.current.revenue > stats.previous.revenue * 1.3 && stats.previous.revenue > 0) {
      alertType = 'green';
      const diff = ((stats.current.revenue - stats.previous.revenue) / stats.previous.revenue) * 100;
      message = `Faturamento ${diff.toFixed(0)}% acima ${periodLabel}`;
    }

    if (!alertType) return null;

    const colors = {
      red: 'bg-red-50 text-red-600 border-red-200   ',
      yellow: 'bg-amber-50 text-amber-600 border-amber-200   ',
      green: 'bg-green-50 text-green-600 border-green-200   ',
    };
    
    const icons = {
      red: <AlertTriangle size={16} />,
      yellow: <AlertTriangle size={16} />,
      green: <TrendingUp size={16} />
    };

    return (
      <div className={`p-4 rounded-[1.25rem] border flex items-center gap-3 ${colors[alertType]}`}>
        <div className="shrink-0">{icons[alertType]}</div>
        <p className="text-xs font-bold leading-tight">{message}</p>
      </div>
    );
  };

  const formatPeriodDisplay = () => {
    const monthsShort = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
    const monthsFull = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
    
    if (period === 'dia') {
      return `${currentDate.getDate()} de ${monthsShort[currentDate.getMonth()]}. ${currentDate.getFullYear()}`;
    }
    if (period === 'semana') {
      const start = new Date(currentRange.start + 'T12:00:00');
      const end = new Date(currentRange.end + 'T12:00:00');
      return `${start.getDate()}–${end.getDate()} ${monthsShort[start.getMonth()]}. ${start.getFullYear()}`;
    }
    if (period === 'mes') {
      return `${monthsFull[currentDate.getMonth()]} ${currentDate.getFullYear()}`;
    }
    if (period === 'ano') {
      return currentDate.getFullYear().toString();
    }
    return '';
  };

  const renderCalendar = () => {
    if (viewMode === 'years') {
      const currentYear = new Date().getFullYear();
      const years = [];
      for (let y = 2026; y <= currentYear + 2; y++) {
        years.push(y);
      }

      return (
        <div className="p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold text-white ">Selecionar Ano</h4>
            <button onClick={() => setViewMode('days')} className="text-[10px] font-bold text-secondary">Voltar</button>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {years.map(year => (
              <button
                key={year}
                onClick={() => {
                  setViewDate(new Date(year, viewDate.getMonth(), 1));
                  setViewMode('days');
                }}
                className={`h-10 rounded-xl flex items-center justify-center text-[11px] font-bold transition-all
                  ${viewDate.getFullYear() === year ? 'bg-secondary text-white shadow-sm' : 'bg-primary/40  text-white  hover:bg-surface/80'}`}
              >
                {year}
              </button>
            ))}
          </div>
        </div>
      );
    }

    const daysInMonth = new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 0).getDate();
    const firstDayOfMonth = new Date(viewDate.getFullYear(), viewDate.getMonth(), 1).getDay();
    const offset = firstDayOfMonth; // 0 is Sunday
    
    const days = [];
    const prevMonthLastDay = new Date(viewDate.getFullYear(), viewDate.getMonth(), 0).getDate();
    
    // Previous month
    for (let i = offset - 1; i >= 0; i--) {
      days.push(<div key={`prev-${i}`} className="h-8 flex items-center justify-center opacity-20 text-[10px] font-bold text-title">{prevMonthLastDay - i}</div>);
    }
    
    // Current month
    for (let d = 1; d <= daysInMonth; d++) {
      const date = new Date(viewDate.getFullYear(), viewDate.getMonth(), d);
      const dateStr = date.toISOString().split('T')[0];
      const isSelected = period === 'dia' && dateStr === currentDate.toISOString().split('T')[0];
      const isWeekSelected = period === 'semana' && dateStr >= currentRange.start && dateStr <= currentRange.end;
      const isToday = dateStr === getTodayString();
      const isBefore2026 = date.getFullYear() < 2026;

      days.push(
        <button
          key={d}
          disabled={isBefore2026 && (period === 'semana' || period === 'mes')}
          onClick={() => {
            setCurrentDate(date);
            setShowSelector(false);
          }}
          className={`h-8 w-full rounded-lg flex items-center justify-center text-[11px] font-bold transition-all relative
            ${isSelected || isWeekSelected ? 'bg-secondary text-white shadow-sm' : isToday ? 'bg-surface/80   text-secondary' : 'hover:bg-primary/40 :bg-surface text-white '}
            ${isBefore2026 && (period === 'semana' || period === 'mes') ? 'opacity-20 cursor-not-allowed' : ''}`}
        >
          {d}
        </button>
      );
    }
    
    // Next month
    const remaining = 42 - days.length;
    for (let d = 1; d <= remaining; d++) {
      days.push(<div key={`next-${d}`} className="h-8 flex items-center justify-center opacity-20 text-[10px] font-bold text-title">{d}</div>);
    }

    return (
      <div {...reportsSwipeHandlers} className="p-4 space-y-4 overflow-hidden">
        <div className="flex items-center justify-between">
          <button onClick={handleReportsSwipeRight} className="p-1 text-title hover:text-secondary">
            <ChevronLeft size={16} />
          </button>
          <button 
            onClick={() => setViewMode('years')}
            className="text-xs font-bold text-white hover:text-secondary transition-colors"
          >
            {(() => {
              const str = viewDate.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
              return str.charAt(0).toUpperCase() + str.slice(1);
            })()}
          </button>
          <button onClick={handleReportsSwipeLeft} className="p-1 text-title hover:text-secondary">
            <ChevronRight size={16} />
          </button>
        </div>
        <AnimatePresence mode="wait">
          <motion.div
            key={`month-${viewDate.getTime()}`}
            initial={{ opacity: 0, x: slideDirection * 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -slideDirection * 20 }}
            transition={{ duration: 0.2 }}
          >
            <div className="grid grid-cols-7 gap-1">
              {['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((d, i) => (
                <div key={i} className="h-8 flex items-center justify-center text-[9px] font-black text-title uppercase">{d}</div>
              ))}
              {days}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    );
  };

  const renderMonthGrid = () => {
    const months = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

    return (
      <div className="p-4 space-y-4">
        <div className="flex items-center justify-between">
          <button onClick={() => setViewDate(new Date(viewDate.getFullYear() - 1, viewDate.getMonth(), 1))} className="p-1 text-title hover:text-secondary">
            <ChevronLeft size={16} />
          </button>
          <span className="text-xs font-bold text-white ">
            {viewDate.getFullYear()}
          </span>
          <button onClick={() => setViewDate(new Date(viewDate.getFullYear() + 1, viewDate.getMonth(), 1))} className="p-1 text-title hover:text-secondary">
            <ChevronRight size={16} />
          </button>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {months.map((m, idx) => {
            const isSelected = currentDate.getMonth() === idx && currentDate.getFullYear() === viewDate.getFullYear();
            const isBefore2026 = viewDate.getFullYear() < 2026;

            return (
              <button
                key={m}
                disabled={isBefore2026}
                onClick={() => {
                  setCurrentDate(new Date(viewDate.getFullYear(), idx, 1));
                  setShowSelector(false);
                }}
                className={`h-10 rounded-xl flex items-center justify-center text-[11px] font-bold transition-all
                  ${isSelected ? 'bg-secondary text-white shadow-sm' : 'bg-primary/40  text-white  hover:bg-surface/80'}
                  ${isBefore2026 ? 'opacity-20 cursor-not-allowed' : ''}`}
              >
                {m}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  const renderYearGrid = () => {
    const currentYear = new Date().getFullYear();
    const years = [];
    for (let y = 2026; y <= currentYear + 1; y++) {
      years.push(y);
    }

    return (
      <div className="p-4 grid grid-cols-3 gap-2">
        {years.map(year => (
          <button
            key={year}
            onClick={() => {
              setCurrentDate(new Date(year, 0, 1));
              setShowSelector(false);
            }}
            className={`h-10 rounded-xl flex items-center justify-center text-[11px] font-bold transition-all
              ${currentDate.getFullYear() === year ? 'bg-secondary text-white shadow-sm' : 'bg-primary/40  text-white  hover:bg-surface/80'}`}
          >
            {year}
          </button>
        ))}
      </div>
    );
  };

  const handleChipClick = (targetPeriod: 'dia' | 'semana' | 'mes' | 'ano') => {
    if (period === targetPeriod) {
      setShowSelector(!showSelector);
    } else {
      setPeriod(targetPeriod);
      setCurrentDate(new Date());
      setShowSelector(false);
    }
  };

  const isCurrentDateSelected = getRange(period, currentDate).start === getRange(period, new Date()).start;

  return (
    <div className="px-4 pt-5 pb-24 space-y-4">
      {/* Chips de período — sempre 4, sempre visíveis */}
      <div className="sticky top-0 bg-primary/40  z-10 pt-2 pb-3 relative">
        <div className="grid grid-cols-4 gap-1 w-full relative z-20 bg-surface/50 p-1 rounded-2xl ">
          {/* Chip Hoje/Data — dinâmico */}
          <button
            onClick={() => {
              if (period === 'dia') {
                setShowSelector(v => !v);
              } else {
                setPeriod('dia');
                setShowSelector(true);
              }
            }}
            className={`py-2 px-1 rounded-xl text-xs font-semibold text-center transition-all truncate ${period === 'dia' ? 'bg-surface text-secondary' : 'bg-transparent text-title shadow-none border-none'}`}
          >
            {period === 'dia' && !isCurrentDateSelected
              ? `${formatDateShort(currentDate.toISOString().split('T')[0])} ▾`
              : period === 'dia' ? 'Hoje ▾' : 'Hoje'}
          </button>
          
          {/* Chips fixos */}
          {(['semana', 'mes', 'ano'] as const).map((p, i) => (
            <button key={p}
              onClick={() => {
                if (period === p) {
                  setShowSelector(v => !v);
                } else {
                  setPeriod(p);
                  setShowSelector(true);
                }
              }}
              className={`py-2 px-1 rounded-xl text-xs font-semibold text-center transition-all ${period === p ? 'bg-surface text-secondary' : 'bg-transparent text-title shadow-none border-none'}`}
            >
              {period === p
                ? `${['Semana', 'Mês', 'Ano'][i]} ▾`
                : ['Semana', 'Mês', 'Ano'][i]}
            </button>
          ))}
        </div>
        
        {/* Calendário colapsável — aparece ABAIXO dos chips sem empurrar layout */}
        <AnimatePresence>
          {showSelector && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="absolute left-0 right-0 z-10 w-full overflow-hidden bg-surface  rounded-3xl shadow-[0_10px_25px_rgba(0,0,0,0.1)] mt-2 border border-title/30 "
            >
              {(period === 'dia' || period === 'semana') && renderCalendar()}
              {period === 'mes' && renderMonthGrid()}
              {period === 'ano' && renderYearGrid()}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Hero card faturamento */}
      <div className="bg-surface p-5 rounded-[2rem] flex flex-col items-center justify-center relative">
        <div className="absolute top-4 right-4">
          <InfoTooltip text="Total recebido pelos atendimentos concluídos no período" />
        </div>
        <h3 className="text-[10px] font-bold uppercase tracking-widest text-title  mb-2">Faturamento</h3>
        <p className="text-[32px] font-black text-white  tracking-tighter leading-none mb-3">
          {formatCurrency(stats.current.revenue)}
        </p>
        <div className="flex items-center justify-center">
            {renderComparison(stats.current.revenue, stats.previous.revenue)}
        </div>
        
        <div className="w-full mt-6 space-y-1.5 relative">
          <div className="flex justify-between items-center px-1">
            <div className="flex items-center gap-1">
              <span className="text-[9px] font-bold uppercase tracking-widest text-title">Ocupação</span>
              <InfoTooltip text="Percentual dos seus horários disponíveis que foram agendados no período." />
            </div>
            <span className="text-[10px] font-black text-secondary bg-surface/80   px-2 py-0.5 rounded-full">
               {Math.round(occupancyRatio * 100)}%
            </span>
          </div>
          <div className="h-2 w-full bg-surface/80  rounded-full overflow-hidden">
             <div className="h-full bg-secondary rounded-full transition-all duration-1000 ease-out" style={{ width: `${Math.round(occupancyRatio * 100)}%` }} />
          </div>
        </div>
      </div>

      {/* 3 chips compactos */}
      <div className="grid grid-cols-3 gap-2">
         <div className="bg-surface p-3 py-4 rounded-2xl flex flex-col justify-center relative">
            <div className="flex items-start justify-between w-full mb-1">
               <p className="text-[10px] uppercase tracking-widest font-bold leading-tight text-title">
                 Ticket<br />Médio
               </p>
               <InfoTooltip text="Valor médio cobrado por atendimento no período." />
            </div>
            <p className="text-base font-black text-white  mt-1 text-center">{formatCurrency(stats.current.ticket)}</p>
         </div>
         <div className="bg-surface p-3 py-4 rounded-2xl flex flex-col justify-center relative">
            <div className="flex items-start justify-between w-full mb-1">
               <p className="text-[10px] uppercase tracking-widest font-bold leading-tight text-title">
                 Novos<br />Clientes
               </p>
               <InfoTooltip text="Clientes que vieram pela primeira vez no período" />
            </div>
            <p className="text-base font-black text-white  mt-1 text-center">{stats.newClients}</p>
         </div>
         <div className="bg-surface p-3 py-4 rounded-2xl flex flex-col justify-center relative">
            <div className="flex items-start justify-between w-full mb-1">
               <p className="text-[10px] uppercase tracking-widest font-bold leading-tight text-title">
                 Faltas<br /><span>&nbsp;</span>
               </p>
               <InfoTooltip text="Clientes que agendaram e não compareceram" />
            </div>
            <p className="text-base font-black text-[#EF4444] mt-1 text-center">{stats.current.noShowRate.toFixed(1)}%</p>
         </div>
      </div>

      {renderAlertCard()}

      {/* Gráfico / Agenda de hoje */}
      {period === 'dia' ? (
        <TodayScheduleList appointments={appointments} date={currentDate.toISOString().split('T')[0]} />
      ) : (
        <div className="bg-surface p-5 rounded-[2rem] relative">
          <h4 className="text-[10px] font-bold uppercase tracking-widest text-title  mb-4 text-center">
            {stats.chartTitle}
          </h4>
          <div className="h-[200px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.chartData} margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#8683A1" />
                <XAxis 
                  dataKey="name" 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fontSize: 9, fontWeight: 700, fill: "#8683A1" }}
                  dy={10}
                />
                <Tooltip 
                  cursor={{ fill: 'rgba(245, 158, 11, 0.08)', radius: 6 }}
                  content={({ active, payload, label }) => {
                    if (!active || !payload || !payload.length) return null;
                    const count = Number(payload[0]?.value ?? 0);
                    return (
                      <div className="bg-[#0F1E35]/95 backdrop-blur-md border border-amber-500/30 rounded-xl px-3 py-2 shadow-xl pointer-events-none">
                        {label && <p className="text-[11px] font-medium text-slate-400 mb-0.5">{label}</p>}
                        <p className="text-sm font-bold text-white">
                          {count} {count === 1 ? 'atendimento' : 'atendimentos'}
                        </p>
                      </div>
                    );
                  }}
                />
                <Bar
                  dataKey="value"
                  radius={[4, 4, 0, 0]}
                  barSize={24}
                  activeBar={{ fill: '#F59E0B', stroke: '#FBBF24', strokeWidth: 1 }}
                >
                  {stats.chartData.map((entry, index) => {
                    const max = Math.max(...stats.chartData.map(d => d.value));
                    const isMax = entry.value === max && max > 0;
                    return (
                      <Cell 
                        key={`cell-${index}`} 
                        fill="#F99417"
                        fillOpacity={isMax ? 1 : 0.3}
                      />
                    );
                  })}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Top 5 Clientes */}
      {period !== 'dia' && (
        <div className="bg-surface p-5 rounded-[2rem] ">
          <h4 className="text-[10px] font-bold uppercase tracking-widest text-title mb-4 text-center">Top 5 Clientes</h4>
          <div className="space-y-4">
            {stats.topClients.length > 0 ? stats.topClients.map((client, idx) => (
              <div key={idx} className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center text-white font-bold text-xs shrink-0 ${getAvatarColor(client.name)}`}>
                  {getInitials(client.name)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-white  truncate leading-tight">{client.name}</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <p className="text-[10px] font-medium text-title">{client.count} visitas</p>
                    <span className="w-1 h-1 bg-title/30  rounded-full"></span>
                    <p className="text-[10px] font-bold text-green-500">{formatCurrency(client.spent)}</p>
                  </div>
                </div>
                {client.noShows > 0 && (
                  <div className="bg-red-50 text-red-500   px-2.5 py-1 rounded-full text-[9px] font-bold shrink-0">
                    {client.noShows} faltas
                  </div>
                )}
              </div>
            )) : (
              <p className="text-center text-title text-xs py-4 font-medium">Nenhum cliente no período</p>
            )}
          </div>
        </div>
      )}

      {/* Ranking de Serviços */}
      <div className="bg-surface p-5 rounded-[2rem] ">
        <h4 className="text-[10px] font-bold uppercase tracking-widest text-title mb-4 text-center">Ranking de Serviços</h4>
        <div className="space-y-5">
          {stats.topServices.length > 0 ? stats.topServices.map((service, idx) => {
            const maxRevenue = Math.max(...stats.topServices.map(s => s.revenue));
            const percentage = maxRevenue > 0 ? (service.revenue / maxRevenue) * 100 : 0;
            return (
              <div key={idx} className="space-y-1.5 relative">
                <div className="flex justify-between items-center text-sm">
                  <span className="font-bold text-white  truncate pr-2">{service.name}</span>
                  <span className="font-black text-secondary shrink-0">{formatCurrency(service.revenue)}</span>
                </div>
                <div className="flex justify-between items-center text-[10px] text-title mb-1 font-medium">
                  <span>{service.count} atendimentos</span>
                </div>
                <div className="w-full h-1.5 bg-surface/80  rounded-full overflow-hidden">
                  <div className="h-full bg-secondary rounded-full transition-all duration-1000" style={{ width: `${percentage}%` }} />
                </div>
              </div>
            );
          }) : (
            <p className="text-center text-title text-xs py-4 font-medium">Nenhum serviço no período</p>
          )}
        </div>
      </div>
    </div>
  );
};
