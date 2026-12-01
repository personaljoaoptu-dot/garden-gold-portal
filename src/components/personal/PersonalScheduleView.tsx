import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import { scheduleStorage } from '../../lib/scheduleStorage';
import { ScheduleSession, ScheduleColor } from '../../types';
import { openWhatsAppUrl } from '../../utils/whatsappUtils';
import { Modal } from '../common/Modal';
import {
  CalendarDays,
  Clock,
  Plus,
  Lock,
  Sparkles,
  CheckCircle2,
  XCircle,
  Edit2,
  Trash2,
  ChevronLeft,
  ChevronRight,
  MessageCircle,
  Search,
  LayoutGrid,
  List,
  Repeat,
  Calendar as CalendarIcon,
  User,
  AlertTriangle,
  MapPin,
  Cloud,
  Smartphone
} from 'lucide-react';

const DAYS_ORDER = [
  { day: 1, short: 'Seg', full: 'Segunda-feira' },
  { day: 2, short: 'Ter', full: 'Terça-feira' },
  { day: 3, short: 'Qua', full: 'Quarta-feira' },
  { day: 4, short: 'Qui', full: 'Quinta-feira' },
  { day: 5, short: 'Sex', full: 'Sexta-feira' },
  { day: 6, short: 'Sáb', full: 'Sábado' },
  { day: 0, short: 'Dom', full: 'Domingo' }
];

const COLOR_STYLES: Record<ScheduleColor, {
  label: string;
  bar: string;
  bg: string;
  border: string;
  badge: string;
  dot: string;
}> = {
  gold: {
    label: 'Dourado',
    bar: 'bg-amber-500',
    bg: 'bg-amber-50/50',
    border: 'border-amber-200',
    badge: 'bg-amber-100 text-amber-900',
    dot: 'bg-amber-500'
  },
  emerald: {
    label: 'Verde',
    bar: 'bg-emerald-500',
    bg: 'bg-emerald-50/50',
    border: 'border-emerald-200',
    badge: 'bg-emerald-100 text-emerald-900',
    dot: 'bg-emerald-500'
  },
  sky: {
    label: 'Azul',
    bar: 'bg-sky-500',
    bg: 'bg-sky-50/50',
    border: 'border-sky-200',
    badge: 'bg-sky-100 text-sky-900',
    dot: 'bg-sky-500'
  },
  purple: {
    label: 'Roxo',
    bar: 'bg-purple-500',
    bg: 'bg-purple-50/50',
    border: 'border-purple-200',
    badge: 'bg-purple-100 text-purple-900',
    dot: 'bg-purple-500'
  },
  rose: {
    label: 'Rosa',
    bar: 'bg-rose-500',
    bg: 'bg-rose-50/50',
    border: 'border-rose-200',
    badge: 'bg-rose-100 text-rose-900',
    dot: 'bg-rose-500'
  }
};

function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getMondayOfWeek(baseDate: Date, weekOffset: number): Date {
  const d = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate());
  const jsDay = d.getDay(); // 0=Dom..6=Sab
  const diffToMonday = jsDay === 0 ? -6 : 1 - jsDay;
  d.setDate(d.getDate() + diffToMonday + weekOffset * 7);
  return d;
}

function addMinutesToTime(time: string, minutes: number): string {
  const [h, m] = time.split(':').map(Number);
  if (isNaN(h) || isNaN(m)) return time;
  const total = h * 60 + m + minutes;
  const endH = Math.floor(total / 60) % 24;
  const endM = total % 60;
  return `${String(endH).padStart(2, '0')}:${String(endM).padStart(2, '0')}`;
}

function timeToMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

const SHORT_MONTHS = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
const QUICK_LOCATIONS = ['Garden Gold', 'Condomínio', 'Domicílio', 'Online', 'Outra Academia'];

export const PersonalScheduleView: React.FC = () => {
  const { user } = useAuth();
  const { students } = useData();

  const [sessions, setSessions] = useState<ScheduleSession[]>([]);
  const [cloudSynced, setCloudSynced] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);

  const today = useMemo(() => new Date(), []);
  const todayISO = useMemo(() => toISODate(today), [today]);

  const [weekOffset, setWeekOffset] = useState(0);
  const [selectedDateISO, setSelectedDateISO] = useState<string>(todayISO);
  const [viewMode, setViewMode] = useState<'day' | 'week'>('day');
  const [searchTerm, setSearchTerm] = useState('');

  // Modal de criação / edição
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSession, setEditingSession] = useState<ScheduleSession | null>(null);
  const [linkedStudentId, setLinkedStudentId] = useState<string | undefined>(undefined);
  const [studentNameInput, setStudentNameInput] = useState('');
  const [studentPhoneInput, setStudentPhoneInput] = useState('');
  const [locationInput, setLocationInput] = useState('');
  const [isRecurring, setIsRecurring] = useState(true);
  const [selectedDays, setSelectedDays] = useState<number[]>([1]);
  const [specificDate, setSpecificDate] = useState(todayISO);
  const [startTime, setStartTime] = useState('07:00');
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [notes, setNotes] = useState('');
  const [color, setColor] = useState<ScheduleColor>('gold');
  const [saving, setSaving] = useState(false);

  // Carrega a agenda privada deste personal
  useEffect(() => {
    if (!user?.id) return;
    let mounted = true;
    setLoading(true);
    scheduleStorage.list(user.id).then(res => {
      if (mounted) {
        setSessions(res.sessions);
        setCloudSynced(res.cloudSynced);
        setLoading(false);
      }
    });
    return () => {
      mounted = false;
    };
  }, [user?.id]);

  // Datas da semana exibida (Segunda a Domingo)
  const weekDays = useMemo(() => {
    const monday = getMondayOfWeek(today, weekOffset);
    return DAYS_ORDER.map((meta, idx) => {
      const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + idx);
      return {
        ...meta,
        date: d,
        iso: toISODate(d),
        dayNumber: d.getDate(),
        monthShort: SHORT_MONTHS[d.getMonth()],
        isToday: toISODate(d) === todayISO
      };
    });
  }, [today, weekOffset, todayISO]);

  const weekRangeLabel = useMemo(() => {
    const first = weekDays[0];
    const last = weekDays[6];
    if (first.monthShort === last.monthShort) {
      return `${first.dayNumber} a ${last.dayNumber} de ${last.monthShort} ${last.date.getFullYear()}`;
    }
    return `${first.dayNumber} ${first.monthShort} – ${last.dayNumber} ${last.monthShort} ${last.date.getFullYear()}`;
  }, [weekDays]);

  // Retorna as sessões de uma data específica (YYYY-MM-DD)
  const getSessionsForDate = (dateISO: string, dayOfWeek: number): ScheduleSession[] => {
    const q = searchTerm.trim().toLowerCase();
    return sessions
      .filter(s => {
        const matchesDate = s.is_recurring
          ? s.day_of_week === dayOfWeek
          : s.specific_date === dateISO;
        if (!matchesDate) return false;
        if (!q) return true;
        return (
          s.student_name.toLowerCase().includes(q) ||
          (s.location && s.location.toLowerCase().includes(q)) ||
          (s.notes && s.notes.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => a.start_time.localeCompare(b.start_time));
  };

  const selectedDayInfo = useMemo(() => {
    const found = weekDays.find(d => d.iso === selectedDateISO);
    if (found) return found;
    return weekDays[0];
  }, [weekDays, selectedDateISO]);

  // Ajusta o dia selecionado quando muda de semana
  const handleChangeWeek = (newOffset: number) => {
    setWeekOffset(newOffset);
    if (newOffset === 0) {
      setSelectedDateISO(todayISO);
    } else {
      const monday = getMondayOfWeek(today, newOffset);
      setSelectedDateISO(toISODate(monday));
    }
  };

  // Estatísticas do topo
  const todaySessions = useMemo(
    () => getSessionsForDate(todayISO, today.getDay()),
    [sessions, todayISO, today, searchTerm]
  );

  const todayCompletedCount = useMemo(
    () => todaySessions.filter(s => (s.completed_dates || []).includes(todayISO)).length,
    [todaySessions, todayISO]
  );

  const nextTodaySession = useMemo(() => {
    const nowMin = new Date().getHours() * 60 + new Date().getMinutes();
    return todaySessions.find(s => {
      const isDone = (s.completed_dates || []).includes(todayISO);
      const isMissed = (s.missed_dates || []).includes(todayISO);
      return !isDone && !isMissed && timeToMinutes(s.start_time) + s.duration_minutes >= nowMin;
    });
  }, [todaySessions, todayISO]);

  const weeklyStats = useMemo(() => {
    let totalSessions = 0;
    let totalMinutes = 0;
    weekDays.forEach(wd => {
      const list = getSessionsForDate(wd.iso, wd.day);
      totalSessions += list.length;
      totalMinutes += list.reduce((sum, s) => sum + (s.duration_minutes || 60), 0);
    });
    const hours = Math.floor(totalMinutes / 60);
    const mins = totalMinutes % 60;
    return {
      totalSessions,
      hoursLabel: mins > 0 ? `${hours}h${String(mins).padStart(2, '0')}` : `${hours}h`
    };
  }, [weekDays, sessions, searchTerm]);

  // Detecção gentil de sobreposição de horário no modal
  const conflictingSession = useMemo(() => {
    if (!isModalOpen) return null;
    const newStart = timeToMinutes(startTime);
    const newEnd = newStart + durationMinutes;

    return sessions.find(s => {
      if (editingSession && s.id === editingSession.id) return false;
      const sameDay = isRecurring
        ? s.is_recurring && selectedDays.includes(s.day_of_week)
        : (!s.is_recurring && s.specific_date === specificDate) ||
          (s.is_recurring && s.day_of_week === new Date(`${specificDate}T12:00:00`).getDay());
      if (!sameDay) return false;

      const sStart = timeToMinutes(s.start_time);
      const sEnd = sStart + (s.duration_minutes || 60);
      return newStart < sEnd && newEnd > sStart;
    }) || null;
  }, [isModalOpen, sessions, editingSession, isRecurring, selectedDays, specificDate, startTime, durationMinutes]);

  const openCreateModal = (presetDay?: number, presetDateISO?: string) => {
    setEditingSession(null);
    setLinkedStudentId(undefined);
    setStudentNameInput('');
    setStudentPhoneInput('');
    setLocationInput('');
    setIsRecurring(true);
    setSelectedDays([presetDay !== undefined ? presetDay : selectedDayInfo.day]);
    setSpecificDate(presetDateISO || selectedDayInfo.iso);
    setStartTime('07:00');
    setDurationMinutes(60);
    setNotes('');
    setColor('gold');
    setIsModalOpen(true);
  };

  const openEditModal = (session: ScheduleSession) => {
    setEditingSession(session);
    setLinkedStudentId(session.student_id);
    setStudentNameInput(session.student_name);
    setStudentPhoneInput(session.student_phone || '');
    setLocationInput(session.location || '');
    setIsRecurring(session.is_recurring);
    setSelectedDays([session.day_of_week]);
    setSpecificDate(session.specific_date || selectedDayInfo.iso);
    setStartTime(session.start_time);
    setDurationMinutes(session.duration_minutes || 60);
    setNotes(session.notes || '');
    setColor(session.color || 'gold');
    setIsModalOpen(true);
  };

  const handlePickGardenStudent = (studentId: string) => {
    const st = students.find(s => s.id === studentId);
    if (!st) return;
    setLinkedStudentId(st.id);
    setStudentNameInput(st.full_name);
    setStudentPhoneInput(st.phone || '');
    if (!locationInput.trim()) {
      setLocationInput('Garden Gold');
    }
  };

  const toggleDaySelection = (day: number) => {
    if (editingSession) {
      setSelectedDays([day]);
      return;
    }
    setSelectedDays(prev =>
      prev.includes(day)
        ? prev.length > 1
          ? prev.filter(d => d !== day)
          : prev
        : [...prev, day]
    );
  };

  const handleSaveSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.id) return;

    const finalName = studentNameInput.trim();
    const finalPhone = studentPhoneInput.trim();
    const finalLocation = locationInput.trim();
    const finalStudentId = linkedStudentId;

    if (!finalName) return;

    setSaving(true);
    try {
      if (editingSession) {
        const dayOfWeek = isRecurring
          ? selectedDays[0]
          : new Date(`${specificDate}T12:00:00`).getDay();

        const updated: ScheduleSession = {
          ...editingSession,
          student_id: finalStudentId,
          student_name: finalName,
          student_phone: finalPhone || undefined,
          day_of_week: dayOfWeek,
          start_time: startTime,
          duration_minutes: durationMinutes,
          is_recurring: isRecurring,
          specific_date: isRecurring ? undefined : specificDate,
          location: finalLocation || undefined,
          notes: notes.trim() || undefined,
          color
        };
        const res = await scheduleStorage.update(user.id, updated);
        setSessions(res.sessions);
        setCloudSynced(res.cloudSynced);
      } else {
        const now = new Date().toISOString();
        if (isRecurring) {
          const newItems: ScheduleSession[] = selectedDays.map((day, i) => ({
            id: `sch-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
            personal_id: user.id,
            student_id: finalStudentId,
            student_name: finalName,
            student_phone: finalPhone || undefined,
            day_of_week: day,
            start_time: startTime,
            duration_minutes: durationMinutes,
            is_recurring: true,
            location: finalLocation || undefined,
            notes: notes.trim() || undefined,
            color,
            completed_dates: [],
            missed_dates: [],
            created_at: now
          }));
          const res = await scheduleStorage.createMany(user.id, newItems);
          setSessions(res.sessions);
          setCloudSynced(res.cloudSynced);
        } else {
          const dayOfWeek = new Date(`${specificDate}T12:00:00`).getDay();
          const newItem: ScheduleSession = {
            id: `sch-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            personal_id: user.id,
            student_id: finalStudentId,
            student_name: finalName,
            student_phone: finalPhone || undefined,
            day_of_week: dayOfWeek,
            start_time: startTime,
            duration_minutes: durationMinutes,
            is_recurring: false,
            specific_date: specificDate,
            location: finalLocation || undefined,
            notes: notes.trim() || undefined,
            color,
            completed_dates: [],
            missed_dates: [],
            created_at: now
          };
          const res = await scheduleStorage.createMany(user.id, [newItem]);
          setSessions(res.sessions);
          setCloudSynced(res.cloudSynced);
        }
      }
      setIsModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (session: ScheduleSession, dateISO: string, target: 'completed' | 'missed') => {
    if (!user?.id) return;
    const completed = new Set(session.completed_dates || []);
    const missed = new Set(session.missed_dates || []);

    if (target === 'completed') {
      if (completed.has(dateISO)) {
        completed.delete(dateISO);
      } else {
        completed.add(dateISO);
        missed.delete(dateISO);
      }
    } else {
      if (missed.has(dateISO)) {
        missed.delete(dateISO);
      } else {
        missed.add(dateISO);
        completed.delete(dateISO);
      }
    }

    const updated: ScheduleSession = {
      ...session,
      completed_dates: Array.from(completed),
      missed_dates: Array.from(missed)
    };
    const res = await scheduleStorage.update(user.id, updated);
    setSessions(res.sessions);
    setCloudSynced(res.cloudSynced);
  };

  const handleDeleteSession = async (session: ScheduleSession) => {
    if (!user?.id) return;
    if (!window.confirm(`Remover o horário das ${session.start_time} com ${session.student_name}?`)) return;
    const res = await scheduleStorage.remove(user.id, session.id);
    setSessions(res.sessions);
    setCloudSynced(res.cloudSynced);
  };

  const handleWhatsAppConfirm = (session: ScheduleSession) => {
    const linkedStudent = session.student_id ? students.find(st => st.id === session.student_id) : undefined;
    const phone = linkedStudent?.phone || session.student_phone;
    if (!phone) {
      alert(`O aluno ${session.student_name} não possui telefone cadastrado. Edite o horário para adicionar o WhatsApp.`);
      return;
    }
    const locationText = session.location ? ` (${session.location})` : '';
    const msg = `Olá ${session.student_name.split(' ')[0]}! Passando para confirmar nosso treino às ${session.start_time}${locationText}. Te espero lá! 💪`;
    openWhatsAppUrl(phone, msg);
  };

  const selectedDaySessions = useMemo(
    () => getSessionsForDate(selectedDayInfo.iso, selectedDayInfo.day),
    [sessions, selectedDayInfo, searchTerm]
  );

  return (
    <div className="space-y-3 sm:space-y-4 max-w-5xl mx-auto">
      {/* Cabeçalho Compacto da Agenda Privada (mesma proporção no celular e computador) */}
      <div className="relative overflow-hidden rounded-2xl sm:rounded-3xl bg-gradient-to-r from-garden-dark via-garden-charcoal to-garden-black p-3.5 sm:p-5 text-white shadow-lg">
        <div className="flex items-start sm:items-center justify-between gap-2.5">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gold-500/20 border border-gold-400/40 text-gold-300 text-[10px] font-extrabold">
                <Sparkles className="w-3 h-3" />
                <span>Bônus</span>
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-[10px] font-bold">
                <Lock className="w-2.5 h-2.5" />
                <span>Privada</span>
              </span>
              {cloudSynced !== null && (
                <span
                  title={
                    cloudSynced
                      ? 'Sincronizada na nuvem entre computador e celular'
                      : 'Salva neste aparelho (aguardando tabela de nuvem no Supabase)'
                  }
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                    cloudSynced
                      ? 'bg-sky-500/15 border-sky-400/30 text-sky-300'
                      : 'bg-amber-500/15 border-amber-400/30 text-amber-200'
                  }`}
                >
                  {cloudSynced ? <Cloud className="w-2.5 h-2.5" /> : <Smartphone className="w-2.5 h-2.5" />}
                  <span>{cloudSynced ? 'Nuvem' : 'Local'}</span>
                </span>
              )}
            </div>

            <h1 className="text-base sm:text-xl font-extrabold tracking-tight flex items-center gap-2">
              <CalendarDays className="w-4 h-4 sm:w-5 sm:h-5 text-gold-400 shrink-0" />
              <span className="truncate">Minha Agenda</span>
            </h1>

            <p className="text-[11px] sm:text-xs text-gray-300 leading-snug">
              Alunos da Garden, domicílio, condomínio ou online.{' '}
              <strong className="text-white">A academia não tem acesso.</strong>
            </p>
          </div>

          <button
            type="button"
            onClick={() => openCreateModal()}
            className="px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl gold-gradient text-garden-black text-[11px] sm:text-xs font-black shadow-gold-sm hover:brightness-105 active:scale-95 transition flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4 stroke-[3]" />
            <span>Agendar</span>
          </button>
        </div>

        {/* Mini Indicadores Horizontais (3 colunas lado a lado tanto no celular quanto no PC) */}
        <div className="grid grid-cols-3 gap-1.5 sm:gap-3 mt-3 pt-3 border-t border-white/10">
          <div className="bg-white/5 border border-white/10 rounded-xl p-2 sm:p-3 flex items-center gap-2">
            <div className="hidden sm:flex w-8 h-8 rounded-lg bg-gold-500/20 text-gold-400 items-center justify-center shrink-0">
              <CalendarIcon className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <span className="text-[9px] sm:text-[10px] uppercase tracking-wider text-gray-400 font-bold block">
                Hoje
              </span>
              <span className="text-xs sm:text-sm font-extrabold text-white block truncate">
                {todaySessions.length} aula(s)
                {todaySessions.length > 0 && (
                  <span className="text-[10px] font-semibold text-emerald-400 ml-1">
                    ({todayCompletedCount}✓)
                  </span>
                )}
              </span>
            </div>
          </div>

          <div className="bg-white/5 border border-white/10 rounded-xl p-2 sm:p-3 flex items-center gap-2">
            <div className="hidden sm:flex w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-400 items-center justify-center shrink-0">
              <Clock className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <span className="text-[9px] sm:text-[10px] uppercase tracking-wider text-gray-400 font-bold block">
                Próximo
              </span>
              {nextTodaySession ? (
                <span className="text-xs sm:text-sm font-extrabold text-white truncate block">
                  {nextTodaySession.start_time} {nextTodaySession.student_name.split(' ')[0]}
                </span>
              ) : (
                <span className="text-[11px] sm:text-xs font-semibold text-gray-400 truncate block">
                  {todaySessions.length > 0 ? 'Finalizado' : 'Livre'}
                </span>
              )}
            </div>
          </div>

          <div className="bg-white/5 border border-white/10 rounded-xl p-2 sm:p-3 flex items-center gap-2">
            <div className="hidden sm:flex w-8 h-8 rounded-lg bg-sky-500/20 text-sky-400 items-center justify-center shrink-0">
              <Repeat className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <span className="text-[9px] sm:text-[10px] uppercase tracking-wider text-gray-400 font-bold block">
                Semana
              </span>
              <span className="text-xs sm:text-sm font-extrabold text-white block truncate">
                {weeklyStats.totalSessions}{' '}
                <span className="text-[10px] sm:text-xs font-semibold text-gold-300">
                  ({weeklyStats.hoursLabel})
                </span>
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Barra Compacta de Semana, Alternador Dia/Semana e Faixa Seg-Dom */}
      <div className="p-3 sm:p-4 rounded-2xl sm:rounded-3xl bg-white border border-gray-100 shadow-card space-y-2.5 sm:space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Navegação Semanal */}
          <div className="flex items-center gap-1 sm:gap-1.5">
            <button
              type="button"
              onClick={() => handleChangeWeek(weekOffset - 1)}
              className="p-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 text-gray-600 transition cursor-pointer"
              title="Semana anterior"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => handleChangeWeek(0)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                weekOffset === 0
                  ? 'bg-gold-50 border-gold-300 text-gold-900'
                  : 'border-gray-200 text-gray-600 hover:bg-gray-50'
              }`}
            >
              Hoje
            </button>
            <button
              type="button"
              onClick={() => handleChangeWeek(weekOffset + 1)}
              className="p-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 text-gray-600 transition cursor-pointer"
              title="Próxima semana"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
            <span className="text-[11px] sm:text-xs font-extrabold text-garden-dark ml-0.5 truncate">
              {weekRangeLabel}
            </span>
          </div>

          {/* Busca + Alternador Dia / Semana */}
          <div className="flex items-center gap-1.5 w-full sm:w-auto justify-between sm:justify-end">
            <div className="relative flex-1 sm:flex-initial">
              <Search className="w-3 h-3 absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Filtrar..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="w-full sm:w-40 pl-7 pr-2.5 py-1.5 rounded-lg border border-gray-200 text-[11px] outline-none focus:ring-2 focus:ring-gold-500"
              />
            </div>

            <div className="inline-flex bg-gray-100 p-0.5 rounded-lg shrink-0">
              <button
                type="button"
                onClick={() => setViewMode('day')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold flex items-center gap-1 transition cursor-pointer ${
                  viewMode === 'day'
                    ? 'bg-white text-garden-dark shadow-2xs'
                    : 'text-gray-500 hover:text-gray-800'
                }`}
              >
                <List className="w-3 h-3" />
                <span>Dia</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('week')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold flex items-center gap-1 transition cursor-pointer ${
                  viewMode === 'week'
                    ? 'bg-white text-garden-dark shadow-2xs'
                    : 'text-gray-500 hover:text-gray-800'
                }`}
              >
                <LayoutGrid className="w-3 h-3" />
                <span>Semana</span>
              </button>
            </div>
          </div>
        </div>

        {/* Faixa de Dias da Semana (Seg a Dom) */}
        <div className="grid grid-cols-7 gap-1 sm:gap-2">
          {weekDays.map(wd => {
            const count = getSessionsForDate(wd.iso, wd.day).length;
            const isSelected = viewMode === 'day' && selectedDayInfo.iso === wd.iso;

            return (
              <button
                key={wd.iso}
                type="button"
                onClick={() => {
                  setSelectedDateISO(wd.iso);
                  setViewMode('day');
                }}
                className={`py-1.5 px-0.5 sm:p-2.5 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center gap-0.5 ${
                  isSelected
                    ? 'bg-garden-dark text-white border-garden-dark shadow-sm'
                    : wd.isToday
                    ? 'bg-gold-50/90 border-gold-300 text-garden-dark hover:bg-gold-100/70'
                    : 'bg-gray-50/70 border-gray-100 text-gray-700 hover:bg-gray-100/70'
                }`}
              >
                <span className={`text-[9px] sm:text-[10px] font-bold uppercase ${isSelected ? 'text-gold-300' : 'text-gray-400'}`}>
                  {wd.short}
                </span>
                <span className={`text-xs sm:text-sm font-black leading-none ${isSelected ? 'text-white' : 'text-gray-900'}`}>
                  {wd.dayNumber}
                </span>
                <span className={`text-[8px] sm:text-[9px] font-extrabold px-1.5 rounded-full ${
                  count > 0
                    ? isSelected
                      ? 'bg-gold-500 text-garden-black'
                      : 'bg-amber-100 text-amber-900'
                    : isSelected
                    ? 'text-gray-400'
                    : 'text-gray-300'
                }`}>
                  {count > 0 ? `${count}` : '·'}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Conteúdo Principal: Visão do Dia OU Grade Semanal */}
      {loading ? (
        <div className="p-8 rounded-2xl bg-white border border-gray-100 shadow-card text-center text-xs text-gray-400">
          Carregando sua agenda privada...
        </div>
      ) : viewMode === 'day' ? (
        <div className="p-3.5 sm:p-5 rounded-2xl sm:rounded-3xl bg-white border border-gray-100 shadow-card space-y-3">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-gray-100">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h2 className="text-sm sm:text-base font-extrabold text-garden-dark truncate">
                  {selectedDayInfo.full}, {selectedDayInfo.dayNumber} {selectedDayInfo.monthShort}
                </h2>
                {selectedDayInfo.isToday && (
                  <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded-full bg-gold-100 text-gold-900 border border-gold-300">
                    Hoje
                  </span>
                )}
              </div>
              <p className="text-[11px] text-gray-400">
                {selectedDaySessions.length === 0
                  ? 'Nenhum treino agendado'
                  : `${selectedDaySessions.length} horário(s) agendado(s)`}
              </p>
            </div>

            <button
              type="button"
              onClick={() => openCreateModal(selectedDayInfo.day, selectedDayInfo.iso)}
              className="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-[11px] font-extrabold flex items-center gap-1 transition cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>Adicionar</span>
            </button>
          </div>

          {selectedDaySessions.length === 0 ? (
            <div className="py-6 px-3 text-center rounded-2xl border border-dashed border-gray-200 bg-gray-50/50 space-y-2">
              <div className="w-9 h-9 mx-auto rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
                <CalendarDays className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-xs sm:text-sm font-extrabold text-gray-800">
                  Dia livre na sua agenda
                </h3>
                <p className="text-[11px] text-gray-500 max-w-xs mx-auto mt-0.5">
                  Cadastre horários fixos (ex: Seg/Qua/Sex às 07:00) ou aulas avulsas.
                </p>
              </div>
              <button
                type="button"
                onClick={() => openCreateModal(selectedDayInfo.day, selectedDayInfo.iso)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl gold-gradient text-garden-black text-xs font-extrabold shadow-gold-sm hover:brightness-105 transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Agendar Horário</span>
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              {selectedDaySessions.map(session => {
                const style = COLOR_STYLES[session.color || 'gold'];
                const endTime = addMinutesToTime(session.start_time, session.duration_minutes || 60);
                const isCompleted = (session.completed_dates || []).includes(selectedDayInfo.iso);
                const isMissed = (session.missed_dates || []).includes(selectedDayInfo.iso);

                return (
                  <div
                    key={session.id}
                    className={`relative rounded-xl sm:rounded-2xl border p-2.5 sm:p-3.5 pl-3.5 sm:pl-4 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 overflow-hidden ${
                      isCompleted
                        ? 'bg-emerald-50/50 border-emerald-200'
                        : isMissed
                        ? 'bg-rose-50/40 border-rose-200 opacity-80'
                        : `${style.bg} ${style.border}`
                    }`}
                  >
                    {/* Barra lateral colorida */}
                    <div
                      className={`absolute left-0 top-0 bottom-0 w-1 sm:w-1.5 ${
                        isCompleted ? 'bg-emerald-500' : isMissed ? 'bg-rose-400' : style.bar
                      }`}
                    />

                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                      {/* Bloco de Horário */}
                      <div className="px-2 sm:px-2.5 py-1.5 rounded-lg sm:rounded-xl bg-white border border-gray-200/80 text-center shrink-0 min-w-[66px] sm:min-w-[76px] shadow-2xs">
                        <span className="text-xs sm:text-sm font-black text-gray-900 block leading-tight">
                          {session.start_time}
                        </span>
                        <span className="text-[9px] sm:text-[10px] font-semibold text-gray-400 block">
                          até {endTime}
                        </span>
                      </div>

                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h3 className={`text-xs sm:text-sm font-extrabold truncate ${
                            isCompleted
                              ? 'text-emerald-950 line-through decoration-emerald-500/60'
                              : isMissed
                              ? 'text-rose-900 line-through decoration-rose-400/60'
                              : 'text-gray-900'
                          }`}>
                            {session.student_name}
                          </h3>

                          {session.is_recurring ? (
                            <span className="inline-flex items-center gap-0.5 text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-white/90 text-gray-700 border border-gray-200">
                              <Repeat className="w-2.5 h-2.5 text-amber-600" />
                              Fixo
                            </span>
                          ) : (
                            <span className="inline-flex items-center text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-purple-100 text-purple-800 border border-purple-200">
                              Avulso
                            </span>
                          )}

                          {session.location && (
                            <span className="inline-flex items-center gap-0.5 text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-white/90 text-gray-700 border border-gray-200">
                              <MapPin className="w-2.5 h-2.5 text-gold-600" />
                              {session.location}
                            </span>
                          )}

                          {isCompleted && (
                            <span className="inline-flex items-center gap-0.5 text-[9px] font-extrabold px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                              <CheckCircle2 className="w-2.5 h-2.5" />
                              Feito
                            </span>
                          )}

                          {isMissed && (
                            <span className="inline-flex items-center gap-0.5 text-[9px] font-extrabold px-1.5 py-0.5 rounded-full bg-rose-100 text-rose-800">
                              <XCircle className="w-2.5 h-2.5" />
                              Falta
                            </span>
                          )}
                        </div>

                        {session.notes && (
                          <p className="text-[11px] text-gray-600 font-medium truncate">
                            {session.notes}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Ações Rápidas da Aula */}
                    <div className="flex items-center justify-end gap-1 shrink-0 pt-1.5 sm:pt-0 border-t sm:border-t-0 border-black/5">
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(session, selectedDayInfo.iso, 'completed')}
                        title="Marcar aula como concluída"
                        className={`px-2 py-1 rounded-lg text-[10px] sm:text-[11px] font-bold flex items-center gap-1 transition cursor-pointer border ${
                          isCompleted
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'bg-white text-emerald-700 border-emerald-200 hover:bg-emerald-50'
                        }`}
                      >
                        <CheckCircle2 className="w-3 h-3" />
                        <span>{isCompleted ? 'Feito' : 'Concluir'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleToggleStatus(session, selectedDayInfo.iso, 'missed')}
                        title="Marcar falta ou remarcação"
                        className={`px-2 py-1 rounded-lg text-[10px] sm:text-[11px] font-bold flex items-center gap-1 transition cursor-pointer border ${
                          isMissed
                            ? 'bg-rose-600 text-white border-rose-600'
                            : 'bg-white text-rose-600 border-rose-200 hover:bg-rose-50'
                        }`}
                      >
                        <XCircle className="w-3 h-3" />
                        <span>Falta</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleWhatsAppConfirm(session)}
                        title="Confirmar horário via WhatsApp"
                        className="p-1.5 rounded-lg bg-white hover:bg-emerald-50 text-emerald-600 border border-gray-200 transition cursor-pointer"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => openEditModal(session)}
                        title="Editar horário"
                        className="p-1.5 rounded-lg bg-white hover:bg-gold-50 text-gray-500 hover:text-gold-700 border border-gray-200 transition cursor-pointer"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteSession(session)}
                        title="Excluir horário"
                        className="p-1.5 rounded-lg bg-white hover:bg-rose-50 text-gray-400 hover:text-rose-600 border border-gray-200 transition cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* Visão Grade Semanal (Seg a Dom lado a lado igual ao computador, com rolagem lateral suave no celular) */
        <div className="space-y-1.5">
          <p className="text-[10px] text-gray-400 text-center font-semibold lg:hidden">
            ← Arraste para o lado para visualizar toda a semana →
          </p>
          <div className="overflow-x-auto pb-2 -mx-1 px-1">
            <div className="grid grid-cols-7 gap-1.5 sm:gap-2.5 min-w-[680px]">
              {weekDays.map(wd => {
                const list = getSessionsForDate(wd.iso, wd.day);
                return (
                  <div
                    key={wd.iso}
                    className={`rounded-2xl border p-2 sm:p-2.5 flex flex-col min-h-[200px] sm:min-h-[240px] ${
                      wd.isToday
                        ? 'bg-gold-50/40 border-gold-300 shadow-xs'
                        : 'bg-white border-gray-100 shadow-card'
                    }`}
                  >
                    <div className="flex items-center justify-between pb-1.5 mb-2 border-b border-gray-100">
                      <div>
                        <span className={`text-[9px] sm:text-[10px] font-extrabold uppercase block ${wd.isToday ? 'text-gold-700' : 'text-gray-400'}`}>
                          {wd.short}
                        </span>
                        <span className="text-xs sm:text-sm font-black text-gray-900">
                          {wd.dayNumber} {wd.monthShort}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => openCreateModal(wd.day, wd.iso)}
                        title={`Adicionar horário em ${wd.full}`}
                        className="p-1 rounded-lg bg-gray-100 hover:bg-amber-100 text-gray-600 hover:text-amber-900 transition cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>

                    {list.length === 0 ? (
                      <div className="flex-1 flex items-center justify-center text-[10px] text-gray-300 font-medium text-center px-1">
                        Livre
                      </div>
                    ) : (
                      <div className="space-y-1.5 flex-1">
                        {list.map(session => {
                          const style = COLOR_STYLES[session.color || 'gold'];
                          const isCompleted = (session.completed_dates || []).includes(wd.iso);
                          const isMissed = (session.missed_dates || []).includes(wd.iso);

                          return (
                            <div
                              key={session.id}
                              onClick={() => {
                                setSelectedDateISO(wd.iso);
                                setViewMode('day');
                              }}
                              className={`p-1.5 sm:p-2 rounded-xl border text-left cursor-pointer transition hover:shadow-xs relative overflow-hidden pl-2 ${
                                isCompleted
                                  ? 'bg-emerald-50 border-emerald-200'
                                  : isMissed
                                  ? 'bg-rose-50 border-rose-200 opacity-70'
                                  : `${style.bg} ${style.border}`
                              }`}
                            >
                              <div className={`absolute left-0 top-0 bottom-0 w-1 ${
                                isCompleted ? 'bg-emerald-500' : isMissed ? 'bg-rose-400' : style.bar
                              }`} />
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-[10px] sm:text-[11px] font-black text-gray-900">
                                  {session.start_time}
                                </span>
                                {isCompleted && <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />}
                                {isMissed && <XCircle className="w-3 h-3 text-rose-500 shrink-0" />}
                              </div>
                              <p className="text-[10px] sm:text-[11px] font-bold text-gray-800 truncate mt-0.5">
                                {session.student_name}
                              </p>
                              {session.location && (
                                <p className="text-[9px] text-amber-800 font-semibold truncate flex items-center gap-0.5">
                                  <MapPin className="w-2.5 h-2.5 shrink-0" />
                                  <span className="truncate">{session.location}</span>
                                </p>
                              )}
                              {session.notes && (
                                <p className="text-[9px] text-gray-500 truncate">
                                  {session.notes}
                                </p>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Rodapé de Privacidade */}
      <div className="p-2.5 sm:p-3 rounded-xl sm:rounded-2xl bg-gray-50 border border-gray-200/80 flex items-center justify-center gap-1.5 text-[10px] sm:text-[11px] text-gray-500 text-center">
        <Lock className="w-3 h-3 text-emerald-600 shrink-0" />
        <span>
          <strong>Privacidade garantida:</strong> seus horários são pessoais e não aparecem para a administração.
        </span>
      </div>

      {/* Modal de Criar / Editar Horário */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingSession ? 'Editar Horário na Agenda' : 'Novo Horário na Agenda'}
        maxWidth="md"
      >
        <form onSubmit={handleSaveSession} className="space-y-4">
          {/* Nome Livre do Aluno (qualquer aluno, interno ou externo) + WhatsApp */}
          <div className="space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-7">
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Nome do Aluno ou Compromisso *
                </label>
                <div className="relative">
                  <User className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type="text"
                    required
                    placeholder="Qualquer aluno (Garden, externo, online...)"
                    value={studentNameInput}
                    onChange={e => {
                      setStudentNameInput(e.target.value);
                      setLinkedStudentId(undefined);
                    }}
                    className="w-full pl-8 pr-3 py-2.5 rounded-xl border border-gray-200 bg-white text-xs sm:text-sm font-semibold text-gray-900 outline-none focus:ring-2 focus:ring-gold-500"
                  />
                </div>
              </div>

              <div className="sm:col-span-5">
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  WhatsApp (opcional)
                </label>
                <input
                  type="tel"
                  placeholder="(38) 99999-0000"
                  value={studentPhoneInput}
                  onChange={e => setStudentPhoneInput(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-gray-200 bg-white text-xs sm:text-sm outline-none focus:ring-2 focus:ring-gold-500"
                />
              </div>
            </div>

            {/* Atalho opcional para preencher rápido com alunos cadastrados na Garden */}
            {students.length > 0 && (
              <div className="p-2.5 rounded-xl bg-gray-50 border border-gray-100 space-y-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 block">
                  Atalho rápido (alunos cadastrados na Garden — opcional):
                </span>
                <div className="flex flex-wrap gap-1.5 max-h-20 overflow-y-auto">
                  {students.map(st => {
                    const isPicked = linkedStudentId === st.id;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => handlePickGardenStudent(st.id)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                          isPicked
                            ? 'bg-gold-100 border-gold-400 text-gold-950'
                            : 'bg-white border-gray-200 text-gray-600 hover:border-gold-300 hover:text-gray-900'
                        }`}
                      >
                        {st.full_name}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Local do Atendimento (Opcional) */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-gray-700">
              Local do Treino (opcional)
            </label>
            <div className="relative">
              <MapPin className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Ex: Garden Gold, Condomínio, Domicílio, Online, Parque..."
                value={locationInput}
                onChange={e => setLocationInput(e.target.value)}
                className="w-full pl-8 pr-3 py-2 rounded-xl border border-gray-200 bg-white text-xs sm:text-sm outline-none focus:ring-2 focus:ring-gold-500"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_LOCATIONS.map(loc => (
                <button
                  key={loc}
                  type="button"
                  onClick={() => setLocationInput(loc)}
                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold border transition cursor-pointer ${
                    locationInput === loc
                      ? 'bg-amber-100 border-amber-300 text-amber-900'
                      : 'bg-gray-50 border-gray-200 text-gray-500 hover:bg-gray-100'
                  }`}
                >
                  {loc}
                </button>
              ))}
            </div>
          </div>

          {/* Tipo: Fixo Semanal ou Avulso */}
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1.5">
              Frequência do Horário *
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setIsRecurring(true)}
                className={`p-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  isRecurring
                    ? 'bg-amber-50 border-amber-400 text-amber-950 shadow-2xs'
                    : 'bg-white border-gray-200 text-gray-500 hover:bg-gray-50'
                }`}
              >
                <Repeat className="w-3.5 h-3.5" />
                <span>Horário Fixo Semanal</span>
              </button>
              <button
                type="button"
                onClick={() => setIsRecurring(false)}
                className={`p-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  !isRecurring
                    ? 'bg-purple-50 border-purple-400 text-purple-950 shadow-2xs'
                    : 'bg-white border-gray-200 text-gray-500 hover:bg-gray-50'
                }`}
              >
                <CalendarIcon className="w-3.5 h-3.5" />
                <span>Aula Avulsa (Data)</span>
              </button>
            </div>
          </div>

          {/* Dias da semana ou Data específica */}
          {isRecurring ? (
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1.5">
                {editingSession ? 'Dia da Semana *' : 'Dias da Semana (pode marcar vários) *'}
              </label>
              <div className="grid grid-cols-7 gap-1.5">
                {DAYS_ORDER.map(d => {
                  const active = selectedDays.includes(d.day);
                  return (
                    <button
                      key={d.day}
                      type="button"
                      onClick={() => toggleDaySelection(d.day)}
                      className={`py-2 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
                        active
                          ? 'bg-garden-dark text-gold-400 border-garden-dark shadow-2xs'
                          : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                      }`}
                    >
                      {d.short}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                Data da Aula *
              </label>
              <input
                type="date"
                required
                value={specificDate}
                onChange={e => setSpecificDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-xs sm:text-sm font-bold text-gray-800 outline-none focus:ring-2 focus:ring-gold-500"
              />
            </div>
          )}

          {/* Horário e Duração */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                Horário de Início *
              </label>
              <input
                type="time"
                required
                value={startTime}
                onChange={e => setStartTime(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm font-bold text-gray-900 outline-none focus:ring-2 focus:ring-gold-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                Duração *
              </label>
              <select
                value={durationMinutes}
                onChange={e => setDurationMinutes(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm font-bold text-gray-900 outline-none focus:ring-2 focus:ring-gold-500 bg-white"
              >
                <option value={30}>30 minutos</option>
                <option value={45}>45 minutos</option>
                <option value={50}>50 minutos</option>
                <option value={60}>1 hora (60 min)</option>
                <option value={90}>1h30 (90 min)</option>
                <option value={120}>2 horas</option>
              </select>
            </div>
          </div>

          {/* Aviso gentil de conflito (permite duplas/casais) */}
          {conflictingSession && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>
                Você já possui <strong>{conflictingSession.student_name}</strong> agendado(a) às{' '}
                <strong>{conflictingSession.start_time}</strong> neste dia. Se for treino em dupla, pode salvar normalmente!
              </span>
            </div>
          )}

          {/* Cor e Observação */}
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1.5">
                Cor de Identificação
              </label>
              <div className="flex items-center gap-2">
                {(Object.keys(COLOR_STYLES) as ScheduleColor[]).map(c => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    title={COLOR_STYLES[c].label}
                    className={`w-7 h-7 rounded-full ${COLOR_STYLES[c].dot} transition cursor-pointer flex items-center justify-center ${
                      color === c ? 'ring-2 ring-offset-2 ring-gray-900 scale-110' : 'opacity-70 hover:opacity-100'
                    }`}
                  />
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                Observação / Foco do Treino (opcional)
              </label>
              <input
                type="text"
                placeholder="Ex: Treino A - Inferiores, Avaliação Física, Mobilidade..."
                value={notes}
                onChange={e => setNotes(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-xs sm:text-sm outline-none focus:ring-2 focus:ring-gold-500"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="px-4 py-2.5 rounded-xl border border-gray-200 text-gray-600 text-xs font-bold hover:bg-gray-50 transition cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 rounded-xl gold-gradient text-garden-black text-xs font-extrabold shadow-gold-sm hover:brightness-105 transition cursor-pointer disabled:opacity-50"
            >
              {saving ? 'Salvando...' : editingSession ? 'Salvar Alterações' : 'Salvar na Minha Agenda'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
