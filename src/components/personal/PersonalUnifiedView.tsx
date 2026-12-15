import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import { formatCompetenceLabel, formatDateTime } from '../../utils/dateUtils';
import confetti from 'canvas-confetti';
import {
  CalendarCheck,
  CheckCircle2,
  UserPlus,
  Trash2,
  Edit2,
  X,
  Clock,
  Sparkles,
  Search,
  Check,
  AlertCircle,
  Gift,
  Trophy,
  Award,
  Lock,
  HelpCircle,
  Ticket,
  Copy
} from 'lucide-react';
import { parseBenefitsRules, parseWelcomeBenefit, WELCOME_TIER_ID } from '../../utils/benefitsUtils';
import { BenefitRedemption, BenefitTier } from '../../types';
import { Modal } from '../common/Modal';

interface PersonalUnifiedViewProps {
  onOpenProfile?: () => void;
}

export const PersonalUnifiedView: React.FC<PersonalUnifiedViewProps> = ({ onOpenProfile }) => {
  const { user } = useAuth();
  const {
    students,
    settings,
    loading,
    redemptions,
    redeemBenefit,
    getCurrentRegistration,
    getRegistrationStudents,
    confirmRegistration,
    addStudent,
    updateStudent,
    deleteStudent
  } = useData();

  const currentRegistration = getCurrentRegistration();
  const isConfirmed = currentRegistration?.status === 'confirmed';
  const verifiedCount = students.filter(s => s.is_verified).length;

  const isBenefitsActive = settings.benefits_enabled === true;
  const isMysteryMode = settings.benefits_mystery_mode !== false;
  const benefitsRules = parseBenefitsRules(settings.benefits_rules);
  const welcomeBenefit = parseWelcomeBenefit(settings.benefits_rules);
  const welcomeVoucher = redemptions.find(
    r => r.personal_id === user?.id && r.tier_id === WELCOME_TIER_ID
  );
  const welcomeTriggeredRef = useRef<string | null>(null);

  const welcomeStockCount = (welcomeBenefit.voucher_codes || []).length;

  // Aloca automaticamente um voucher EVO de boas-vindas (ex: Bioimpedância) no primeiro acesso do personal
  useEffect(() => {
    if (loading || !user || user.role !== 'personal') return;
    if (!settings.updated_at) return;
    if (!welcomeBenefit.enabled) return;
    if (welcomeVoucher) return;
    if (welcomeStockCount === 0) return;
    if (welcomeTriggeredRef.current === user.id) return;

    welcomeTriggeredRef.current = user.id;
    const welcomeTier: BenefitTier = {
      id: WELCOME_TIER_ID,
      min_students: 0,
      reward: welcomeBenefit.title,
      description: welcomeBenefit.description,
      is_recurrent: false
    };

    redeemBenefit(welcomeTier, settings.active_competence);
  }, [loading, user?.id, user?.role, settings.updated_at, welcomeBenefit.enabled, welcomeVoucher, welcomeStockCount]);

  // Dispara confetes no primeiro acesso do dispositivo enquanto o voucher de boas-vindas estiver pendente
  useEffect(() => {
    if (loading || !user || user.role !== 'personal') return;
    if (!welcomeVoucher || welcomeVoucher.status !== 'pending') return;

    const celebratedKey = `gg_welcome_celebrated_${welcomeVoucher.id}`;
    try {
      if (localStorage.getItem(celebratedKey)) return;
      localStorage.setItem(celebratedKey, '1');
    } catch {
      // ignora restrição de armazenamento
    }

    const timer = setTimeout(() => {
      confetti({
        particleCount: 90,
        spread: 75,
        origin: { y: 0.6 }
      });
    }, 250);

    return () => clearTimeout(timer);
  }, [loading, user?.id, user?.role, welcomeVoucher?.id, welcomeVoucher?.status]);
  const activeStudentCount = isConfirmed
    ? (currentRegistration?.student_count || students.length)
    : students.length;

  // Alunos selecionados para o mês
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [addingStudent, setAddingStudent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Voucher e Resgate de Benefício
  const [activeVoucher, setActiveVoucher] = useState<BenefitRedemption | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [redeemingTierId, setRedeemingTierId] = useState<string | null>(null);

  const handleRedeemBenefit = async (tier: BenefitTier) => {
    if (!user) return;
    setRedeemingTierId(tier.id);
    try {
      const res = await redeemBenefit(tier, settings.active_competence);
      if (res.success && res.redemption) {
        confetti({
          particleCount: 80,
          spread: 70,
          origin: { y: 0.6 }
        });
        setActiveVoucher(res.redemption);
      } else {
        setErrorMessage(res.error || 'Erro ao resgatar benefício.');
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Erro ao resgatar benefício.');
    } finally {
      setRedeemingTierId(null);
    }
  };

  const handleCopyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  // Edição de Aluno
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');

  const startEdit = (student: any, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingId(student.id);
    setEditName(student.full_name);
    setEditPhone(student.phone || '');
  };

  const handleSaveEdit = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setErrorMessage(null);
    if (!editName.trim()) {
      setErrorMessage('Informe o nome completo do aluno.');
      return;
    }
    const phoneDigits = editPhone.replace(/\D/g, '');
    if (!editPhone.trim() || phoneDigits.length < 10) {
      setErrorMessage('Informe o telefone/WhatsApp do aluno com DDD (mínimo 10 dígitos).');
      return;
    }
    await updateStudent(id, editName.trim(), editPhone.trim());
    setEditingId(null);
  };

  const handleCancelEdit = (e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingId(null);
  };

  // Inicializa a seleção (filtrando sempre apenas alunos ativos)
  useEffect(() => {
    const activeIds = new Set(students.map(s => s.id));
    if (isConfirmed && currentRegistration) {
      const items = getRegistrationStudents(currentRegistration.id);
      const validIds = items
        .map(i => i.student_id || i.id)
        .filter(id => activeIds.has(id));
      setSelectedStudentIds(validIds);
    } else {
      setSelectedStudentIds(students.map(s => s.id));
    }
  }, [isConfirmed, currentRegistration?.id, currentRegistration?.updated_at, students.length]);

  const toggleStudent = (id: string) => {
    setSelectedStudentIds(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    if (!newName.trim() || addingStudent) return;

    const phoneDigits = newPhone.replace(/\D/g, '');
    if (!newPhone.trim() || phoneDigits.length < 10) {
      setErrorMessage('Informe o telefone/WhatsApp do aluno com DDD (mínimo 10 dígitos).');
      return;
    }

    setAddingStudent(true);
    try {
      const res = await addStudent(newName, newPhone);
      if (res.success && res.student) {
        const activeIds = new Set([...students.map(s => s.id), res.student.id]);
        const nextSelectedIds = Array.from(
          new Set([res.student.id, ...selectedStudentIds.filter(id => activeIds.has(id))])
        );

        setSelectedStudentIds(nextSelectedIds);
        setNewName('');
        setNewPhone('');

        // Salva e envia automaticamente a competência do mês atualizada
        const confirmRes = await confirmRegistration(
          settings.active_competence,
          nextSelectedIds,
          currentRegistration?.notes
        );

        if (confirmRes.success) {
          confetti({
            particleCount: 70,
            spread: 60,
            origin: { y: 0.6 }
          });
          setSaveMessage(
            `Aluno "${res.student.full_name}" adicionado e competência de ${formatCompetenceLabel(settings.active_competence)} salva e enviada automaticamente!`
          );
          setTimeout(() => setSaveMessage(null), 4000);
        } else {
          setErrorMessage(
            confirmRes.error || 'Aluno adicionado, mas houve um erro ao enviar a competência automaticamente.'
          );
        }
      } else {
        setErrorMessage(res.error || 'Erro ao adicionar aluno.');
      }
    } finally {
      setAddingStudent(false);
    }
  };

  const handleSaveMonth = async () => {
    setSubmitting(true);
    setErrorMessage(null);

    const activeIds = new Set(students.map(s => s.id));
    const validSelectedIds = selectedStudentIds.filter(id => activeIds.has(id));

    const res = await confirmRegistration(
      settings.active_competence,
      validSelectedIds
    );

    setSubmitting(false);

    if (res.success) {
      confetti({
        particleCount: 70,
        spread: 60,
        origin: { y: 0.6 }
      });
      setSaveMessage(`Relação de ${formatCompetenceLabel(settings.active_competence)} salva com sucesso!`);
      setTimeout(() => setSaveMessage(null), 4000);
    } else {
      setErrorMessage(res.error || 'Erro ao salvar relação mensal.');
    }
  };

  const handleDelete = async (id: string, name: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (window.confirm(`Deseja remover o aluno "${name}" do seu cadastro?`)) {
      await deleteStudent(id);
      setSelectedStudentIds(prev => prev.filter(x => x !== id));
    }
  };

  // Filtragem rápida
  const filteredStudents = students.filter(s =>
    s.full_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (s.phone && s.phone.includes(searchTerm))
  );

  return (
    <div className="max-w-3xl mx-auto space-y-5 animate-in fade-in duration-200">
      {/* Topo Direto e Objetivo */}
      <div className="p-5 sm:p-6 rounded-3xl bg-white border border-gray-100 shadow-card">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-extrabold text-garden-dark">
                Olá, {user?.full_name}!
              </h1>
            </div>
            <div className="flex flex-wrap items-center gap-2 mt-0.5 text-xs text-gray-500">
              <span>
                CREF: <strong className="text-gold-700">{user?.cref}</strong> • Garden Gold Personal
              </span>
              {onOpenProfile && (
                <button
                  type="button"
                  onClick={onOpenProfile}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gray-100 hover:bg-gold-50 text-gray-700 hover:text-gold-800 border border-gray-200 hover:border-gold-300 text-[11px] font-bold transition cursor-pointer"
                >
                  <Edit2 className="w-3 h-3 text-gold-600" />
                  <span>Meus Dados</span>
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {students.length > 0 && (
              <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold ${
                verifiedCount === students.length
                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                  : 'bg-gold-50 text-gold-800 border border-gold-200'
              }`}>
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>Academia: {verifiedCount} de {students.length} confirmados</span>
              </span>
            )}

            <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold ${
              isConfirmed
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-amber-50 text-amber-800 border border-amber-200'
            }`}>
              {isConfirmed ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>Mês Confirmado ({selectedStudentIds.length} alunos)</span>
                </>
              ) : (
                <>
                  <Clock className="w-4 h-4 text-amber-600" />
                  <span>Pendente de Confirmação</span>
                </>
              )}
            </span>
          </div>
        </div>

        <div className="mt-3 pt-3 border-t border-gray-100 flex items-center justify-between text-xs text-gray-600">
          <span>
            Competência Atual: <strong className="text-garden-dark font-bold">{formatCompetenceLabel(settings.active_competence)}</strong>
          </span>
          {currentRegistration?.confirmed_at && (
            <span className="text-[11px] text-gray-400">
              Última confirmação: {formatDateTime(currentRegistration.confirmed_at)}
            </span>
          )}
        </div>
      </div>

      {/* Presente Automático de Boas-Vindas (Primeiro Cadastro, ex: Bioimpedância) */}
      {welcomeVoucher ? (
        welcomeVoucher.status === 'delivered' ? (
          <div className="px-4 py-3 rounded-2xl bg-emerald-50/80 border border-emerald-200 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-emerald-900 font-bold">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                Presente de Boas-Vindas resgatado: <strong>{welcomeVoucher.reward_title}</strong>
              </span>
            </div>
            <button
              type="button"
              onClick={() => setActiveVoucher(welcomeVoucher)}
              className="text-[11px] font-extrabold text-emerald-700 hover:text-emerald-900 underline inline-flex items-center gap-1 cursor-pointer"
            >
              <Ticket className="w-3.5 h-3.5" />
              <span>Ver Comprovante</span>
            </button>
          </div>
        ) : (
          <div className="p-4 sm:p-5 rounded-3xl bg-gradient-to-r from-emerald-50 via-white to-gold-50 border-2 border-emerald-300/90 shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-2xl bg-emerald-100 border border-emerald-300 text-emerald-700 flex items-center justify-center shrink-0 shadow-2xs">
                <Gift className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-300 text-[10px] font-black uppercase tracking-wider">
                    <Sparkles className="w-3 h-3 text-emerald-600" />
                    <span>Presente de Boas-Vindas • 1º Cadastro</span>
                  </span>
                </div>
                <h3 className="text-sm sm:text-base font-black text-gray-900">
                  {welcomeVoucher.reward_title}
                </h3>
                {welcomeBenefit.description && (
                  <p className="text-xs text-gray-600 max-w-xl">
                    {welcomeBenefit.description}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-row sm:flex-col items-center sm:items-end justify-between gap-2 bg-white/90 sm:bg-transparent p-3 sm:p-0 rounded-2xl border sm:border-0 border-emerald-200 shrink-0">
              <div className="text-left sm:text-right">
                <span className="text-[10px] font-bold uppercase text-gray-400 block">
                  Seu Código de Voucher
                </span>
                <span className="font-mono font-black text-base text-garden-dark tracking-wider">
                  {welcomeVoucher.code}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setActiveVoucher(welcomeVoucher)}
                className="px-4 py-2 rounded-xl gold-gradient text-garden-black text-xs font-black shadow-gold-sm hover:brightness-105 active:scale-95 transition flex items-center gap-1.5 cursor-pointer"
              >
                <Ticket className="w-4 h-4" />
                <span>Apresentar na Recepção</span>
              </button>
            </div>
          </div>
        )
      ) : (
        !loading && settings.updated_at && welcomeBenefit.enabled && welcomeStockCount === 0 && (
          <div className="p-4 rounded-2xl bg-amber-50/80 border border-amber-200 flex items-start gap-3 text-xs">
            <Gift className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-extrabold text-amber-950">
                Presente de Boas-Vindas: {welcomeBenefit.title}
              </p>
              <p className="text-[11px] text-amber-800/90 mt-0.5">
                Aguardando a recepção liberar novos vouchers. Assim que um novo lote for disponibilizado, seu código aparecerá automaticamente aqui!
              </p>
            </div>
          </div>
        )
      )}

      {/* Programa de Benefícios & Metas (Ocultado quando desativado pelo administrador) */}
      {isBenefitsActive && (
        <div className="p-5 sm:p-6 rounded-3xl bg-linear-to-r from-amber-50/70 via-white to-gold-50/50 border border-amber-200/90 shadow-card space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-amber-200/50 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-900 flex items-center justify-center font-bold shadow-2xs">
                <Gift className="w-5 h-5 text-amber-700" />
              </div>
              <div>
                <h2 className="text-sm sm:text-base font-extrabold text-gray-900">
                  {settings.benefits_title || 'Programa de Benefícios & Metas'}
                </h2>
                <p className="text-[11px] text-gray-500">
                  Reconhecimento oficial da Garden Gold para personal trainers parceiros
                </p>
              </div>
            </div>

            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100/80 text-amber-900 border border-amber-300 text-xs font-extrabold">
              <Trophy className="w-3.5 h-3.5 text-amber-700" />
              <span>{activeStudentCount} alunos no mês</span>
            </div>
          </div>

          {benefitsRules.length === 0 ? (
            <div className="p-5 sm:p-6 rounded-2xl border-2 border-dashed border-amber-300/80 bg-gradient-to-br from-amber-50/60 via-white to-purple-50/40 text-center space-y-2.5">
              <div className="w-11 h-11 mx-auto rounded-2xl bg-amber-100/90 border border-amber-300 flex items-center justify-center shadow-2xs">
                <Sparkles className="w-5 h-5 text-amber-700" />
              </div>
              <div>
                <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-purple-100 text-purple-800 border border-purple-200 text-[10px] font-black uppercase tracking-wider">
                  <Lock className="w-3 h-3" />
                  <span>Em breve • Primeiro Benefício Secreto</span>
                </span>
              </div>
              <h3 className="text-sm font-extrabold text-gray-900">
                Novas metas e prêmios exclusivos estão sendo preparados!
              </h3>
              <p className="text-xs text-gray-500 max-w-md mx-auto leading-relaxed">
                Qual será o primeiro benefício? Continue mantendo sua lista de alunos atualizada — em breve a coordenação da Garden Gold revelará as metas e recompensas oficiais aqui!
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(() => {
                const sorted = [...benefitsRules].sort((a, b) => Number(a.min_students) - Number(b.min_students));
                let foundFirstUnachieved = false;

                return sorted.map((tier, idx) => {
                const isUnlocked = activeStudentCount >= tier.min_students;
                const remaining = Math.max(0, tier.min_students - activeStudentCount);
                const progressPercent = Math.min(100, Math.round((activeStudentCount / tier.min_students) * 100));

                let isNext = false;
                let isMysterious = false;

                if (!isUnlocked) {
                  if (!foundFirstUnachieved) {
                    foundFirstUnachieved = true;
                    isNext = true;
                  } else if (isMysteryMode) {
                    isMysterious = true;
                  }
                }

                if (isMysterious) {
                  return (
                    <div
                      key={tier.id || idx}
                      className="p-3.5 rounded-2xl border-2 border-dashed border-purple-200 bg-gradient-to-b from-purple-50/70 via-purple-50/30 to-white relative overflow-hidden flex flex-col justify-between shadow-2xs group"
                    >
                      <div>
                        <div className="flex items-center justify-between text-xs mb-2">
                          <span className="font-extrabold text-purple-900 text-[11px] flex items-center gap-1.5">
                            <Lock className="w-3.5 h-3.5 text-purple-600" />
                            <span>A partir de {tier.min_students} alunos</span>
                          </span>
                          <span className="text-[10px] font-black text-purple-800 bg-purple-100 border border-purple-300 px-2.5 py-0.5 rounded-full flex items-center gap-1 shadow-2xs">
                            <span>🔒 Prêmio Secreto</span>
                          </span>
                        </div>

                        {/* Conteúdo Oculto com Tarja Misteriosa */}
                        <div className="py-1.5 space-y-1.5">
                          <div className="flex items-center gap-2">
                            <span className="font-extrabold text-xs text-purple-950 flex items-center gap-1.5">
                              <span>🎁 Recompensa Confidencial</span>
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-purple-200/80 text-[9px] font-mono font-bold text-purple-800">
                              RESTRITO
                            </span>
                          </div>
                          
                          {/* Silhueta borrada fictícia (impossível de decifrar o prêmio real) */}
                          <div className="space-y-1.5 select-none pointer-events-none py-1">
                            <div className="h-3.5 w-4/5 bg-purple-300/50 rounded-md blur-[3px]" />
                            <div className="h-2.5 w-3/5 bg-purple-200/60 rounded-md blur-[2px]" />
                          </div>

                          <p className="text-[11px] text-purple-700/80 font-medium">
                            O que é este prêmio? Atingindo a meta anterior, ele será revelado para você!
                          </p>
                        </div>
                      </div>

                      <div className="mt-2.5 pt-2 border-t border-purple-100/80 flex items-center justify-between text-[10px] text-purple-800 font-bold">
                        <span className="flex items-center gap-1">
                          <HelpCircle className="w-3.5 h-3.5 text-purple-500" />
                          <span>Desbloqueie a meta anterior para abrir</span>
                        </span>
                        <span className="text-purple-400 font-mono font-black text-xs">???</span>
                      </div>
                    </div>
                  );
                }

                const isRecurrent = tier.is_recurrent !== false;
                const personalRedemptions = redemptions.filter(r => r.personal_id === user?.id);
                const existingRedemption = personalRedemptions.find(r =>
                  r.tier_id === tier.id && (isRecurrent ? r.reference_month === settings.active_competence : true)
                );
                const isDelivered = existingRedemption?.status === 'delivered';
                const isPendingVoucher = existingRedemption && !isDelivered;

                return (
                  <div
                    key={tier.id || idx}
                    className={`p-4 rounded-2xl border transition-all flex flex-col justify-between ${
                      isUnlocked
                        ? 'bg-linear-to-b from-emerald-50/80 to-white border-emerald-300 shadow-2xs'
                        : isNext
                        ? 'bg-linear-to-b from-amber-50/70 to-white border-amber-300 shadow-2xs'
                        : 'bg-white/80 border-gray-200/80'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between text-xs mb-2">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-extrabold text-gray-700 text-[11px]">
                            A partir de {tier.min_students} alunos
                          </span>
                          {isRecurrent ? (
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                              🔄 Recorrente
                            </span>
                          ) : (
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200">
                              🌟 Conquista Única
                            </span>
                          )}
                        </div>

                        {isUnlocked ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                            <span>Meta Atingida!</span>
                          </span>
                        ) : (
                          <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full border border-amber-200">
                            {isNext ? 'Próxima Meta • ' : ''}Faltam {remaining} aluno(s)
                          </span>
                        )}
                      </div>

                      <p className="font-extrabold text-xs sm:text-sm text-gray-900 leading-tight">
                        {tier.reward}
                      </p>
                      {tier.description && (
                        <p className="text-[11px] text-gray-500 mt-1">
                          {tier.description}
                        </p>
                      )}
                    </div>

                    {/* Bloco de Ação / Progresso / Voucher */}
                    <div className="mt-3 pt-3 border-t border-gray-100">
                      {isUnlocked ? (
                        existingRedemption ? (
                          isDelivered ? (
                            <div className="flex items-center justify-between bg-emerald-50 p-2.5 rounded-xl border border-emerald-200">
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800">
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                <span>Entregue na Recepção</span>
                              </span>
                              <button
                                type="button"
                                onClick={() => setActiveVoucher(existingRedemption)}
                                className="text-[11px] font-extrabold text-emerald-700 hover:text-emerald-900 underline flex items-center gap-1 cursor-pointer"
                              >
                                <Ticket className="w-3.5 h-3.5" />
                                <span>Ver Voucher</span>
                              </button>
                            </div>
                          ) : (
                            <div className="bg-amber-50/90 border border-amber-200 rounded-xl p-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                              <div>
                                <span className="text-[10px] text-amber-800 font-bold block">
                                  Voucher Gerado:
                                </span>
                                <span className="font-mono font-black text-xs sm:text-sm text-gray-900 tracking-wider">
                                  {existingRedemption.code}
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => setActiveVoucher(existingRedemption)}
                                className="px-3 py-1.5 rounded-xl gold-gradient text-garden-black text-xs font-black flex items-center justify-center gap-1.5 shadow-gold-sm hover:brightness-105 active:scale-95 transition cursor-pointer"
                              >
                                <Ticket className="w-3.5 h-3.5" />
                                <span>Apresentar na Recepção</span>
                              </button>
                            </div>
                          )
                        ) : (tier.voucher_codes || []).length > 0 ? (
                          <div>
                            <button
                              type="button"
                              onClick={() => handleRedeemBenefit(tier)}
                              disabled={redeemingTierId === tier.id}
                              className="w-full py-2.5 px-3 rounded-xl gold-gradient text-garden-black text-xs font-black shadow-gold-sm hover:brightness-105 active:scale-98 transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                            >
                              <Gift className="w-4 h-4 text-garden-black" />
                              <span>
                                {redeemingTierId === tier.id
                                  ? 'Liberando Voucher...'
                                  : '🎁 Resgatar Benefício (Retirar Voucher)'}
                              </span>
                            </button>
                            <p className="text-[10px] text-gray-400 text-center mt-1">
                              Retire seu código para apresentar direto na recepção
                            </p>
                          </div>
                        ) : (
                          <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-center">
                            <span className="text-[11px] font-bold text-amber-900 flex items-center justify-center gap-1.5">
                              <Clock className="w-3.5 h-3.5 text-amber-600" />
                              <span>Meta atingida! Aguardando reposição de vouchers na recepção</span>
                            </span>
                          </div>
                        )
                      ) : (
                        <div className="space-y-1">
                          <div className="w-full bg-gray-100 rounded-full h-1.5 overflow-hidden">
                            <div
                              className="bg-amber-500 h-1.5 rounded-full transition-all duration-500"
                              style={{ width: `${progressPercent}%` }}
                            />
                          </div>
                          <div className="flex justify-between text-[9px] text-gray-400 font-medium">
                            <span>{activeStudentCount} alunos</span>
                            <span>Meta: {tier.min_students}</span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              });
            })()}
            </div>
          )}
        </div>
      )}

      {/* Mensagens de Sucesso ou Erro */}
      {saveMessage && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{saveMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Formulário Rápido de Novo Aluno */}
      <div className="p-4 sm:p-5 rounded-3xl bg-white border border-gray-100 shadow-card">
        <span className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2 block">
          Fechou com um novo aluno? Adicione direto aqui:
        </span>
        <form onSubmit={handleQuickAdd} className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            placeholder="Nome completo do novo aluno..."
            value={newName}
            onChange={e => setNewName(e.target.value)}
            className="flex-1 px-4 py-2.5 rounded-xl border border-gray-200 text-xs sm:text-sm outline-none focus:ring-2 focus:ring-gold-500 font-medium"
            required
          />
          <input
            type="tel"
            placeholder="Telefone / WhatsApp com DDD *"
            value={newPhone}
            onChange={e => setNewPhone(e.target.value)}
            className="w-full sm:w-52 px-3.5 py-2.5 rounded-xl border border-gray-200 text-xs sm:text-sm outline-none focus:ring-2 focus:ring-gold-500 font-medium"
            required
          />
          <button
            type="submit"
            disabled={addingStudent}
            className="px-5 py-2.5 rounded-xl gold-gradient text-garden-black text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-gold-sm hover:brightness-105 active:scale-95 transition cursor-pointer shrink-0 disabled:opacity-50"
          >
            <UserPlus className="w-4 h-4" />
            <span>{addingStudent ? 'Salvando e Enviando...' : 'Adicionar'}</span>
          </button>
        </form>
        <p className="text-[11px] text-gray-400 mt-2">
          Ao adicionar um novo aluno, sua relação de {formatCompetenceLabel(settings.active_competence)} é salva e enviada automaticamente.
        </p>
      </div>

      {/* Lista de Alunos do Mês */}
      <div className="p-4 sm:p-6 rounded-3xl bg-white border border-gray-100 shadow-card space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-gray-100">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-garden-dark">
              Seus Alunos em {formatCompetenceLabel(settings.active_competence)}
            </h2>
            <p className="text-[11px] text-gray-400">
              Marque quem treina neste mês. Desmarque quem parou.
            </p>
          </div>

          {students.length > 4 && (
            <div className="relative w-full sm:w-56">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Filtrar aluno..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-gray-200 text-xs outline-none focus:ring-1 focus:ring-gold-500"
              />
            </div>
          )}
        </div>

        {/* Linhas de Alunos */}
        <div className="divide-y divide-gray-100">
          {students.length === 0 ? (
            <div className="text-center py-8 text-xs text-gray-400">
              Você ainda não adicionou nenhum aluno. Digite o nome no campo acima para começar!
            </div>
          ) : (
            filteredStudents.map(student => {
              const isSelected = selectedStudentIds.includes(student.id);
              const isEditing = editingId === student.id;

              return (
                <div
                  key={student.id}
                  onClick={() => !isEditing && toggleStudent(student.id)}
                  className={`py-3 px-3 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all ${
                    isEditing
                      ? 'bg-gold-50/80 border border-gold-300'
                      : isSelected
                      ? 'bg-gold-50/40 hover:bg-gold-50/70 cursor-pointer'
                      : 'hover:bg-gray-50 opacity-60 cursor-pointer'
                  }`}
                >
                  <div className="flex items-center gap-3 flex-1">
                    {!isEditing && (
                      <div className={`w-5 h-5 rounded-lg border flex items-center justify-center transition-colors shrink-0 ${
                        isSelected
                          ? 'bg-gold-500 border-gold-600 text-garden-black'
                          : 'border-gray-300 bg-white'
                      }`}>
                        {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                      </div>
                    )}

                    {isEditing ? (
                      <div className="flex flex-col sm:flex-row gap-2 flex-1 animate-in fade-in">
                        <input
                          type="text"
                          value={editName}
                          onChange={e => setEditName(e.target.value)}
                          placeholder="Nome do aluno"
                          onClick={e => e.stopPropagation()}
                          className="flex-1 px-3 py-1.5 rounded-lg border border-gold-400 bg-white text-xs sm:text-sm font-bold outline-none focus:ring-2 focus:ring-gold-500"
                          autoFocus
                        />
                        <input
                          type="tel"
                          value={editPhone}
                          onChange={e => setEditPhone(e.target.value)}
                          placeholder="Telefone com DDD *"
                          onClick={e => e.stopPropagation()}
                          className="w-full sm:w-40 px-3 py-1.5 rounded-lg border border-gold-400 bg-white text-xs sm:text-sm outline-none focus:ring-2 focus:ring-gold-500"
                          required
                        />
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={e => handleSaveEdit(student.id, e)}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1 shadow-2xs"
                          >
                            <Check className="w-3.5 h-3.5 stroke-[3]" />
                            <span>Salvar</span>
                          </button>
                          <button
                            type="button"
                            onClick={handleCancelEdit}
                            className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-200"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div>
                        <p className={`text-xs sm:text-sm font-bold ${isSelected ? 'text-gray-900' : 'text-gray-400 line-through'}`}>
                          {student.full_name}
                        </p>
                        {student.phone && <p className="text-[11px] text-gray-400">{student.phone}</p>}
                      </div>
                    )}
                  </div>

                  {!isEditing && (
                    <div className="flex flex-wrap items-center gap-2">
                      {/* Selo de Confirmação da Academia */}
                      {student.is_verified ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 border border-emerald-200">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          <span>Confirmado pela Academia</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-50 text-amber-700 border border-amber-200/80">
                          <Clock className="w-3 h-3 text-amber-500" />
                          <span>Em Análise pela Academia</span>
                        </span>
                      )}

                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                        isSelected
                          ? 'bg-gold-100 text-gold-900 border border-gold-300'
                          : 'bg-gray-100 text-gray-500'
                      }`}>
                        {isSelected ? 'Atendido no Mês' : 'Não Atendido'}
                      </span>

                      <button
                        onClick={e => startEdit(student, e)}
                        title="Editar nome ou telefone do aluno"
                        className="p-1.5 text-gray-400 hover:text-gold-600 rounded-lg transition cursor-pointer"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>

                      <button
                        onClick={e => handleDelete(student.id, student.full_name, e)}
                        title="Remover definitivamente do meu cadastro"
                        className="p-1.5 text-gray-300 hover:text-rose-600 rounded-lg transition cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Rodapé de Ação Rápida */}
        <div className="pt-4 border-t border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-gray-600">
            Total selecionado para o mês:{' '}
            <strong className="text-garden-dark text-sm font-extrabold">{selectedStudentIds.length}</strong> aluno(s).
          </div>

          <button
            onClick={handleSaveMonth}
            disabled={submitting}
            className="w-full sm:w-auto px-7 py-3 rounded-xl gold-gradient text-garden-black text-xs sm:text-sm font-extrabold shadow-gold-sm hover:brightness-105 active:scale-98 transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <CalendarCheck className="w-4 h-4" />
            <span>
              {submitting
                ? 'Salvando...'
                : isConfirmed
                ? 'Salvar Atualização do Mês'
                : 'Confirmar Relação do Mês'}
            </span>
          </button>
        </div>
      </div>

      {/* Modal de Voucher para Apresentação na Recepção */}
      <Modal
        isOpen={!!activeVoucher}
        onClose={() => setActiveVoucher(null)}
        title="Voucher de Benefício Conquistado"
        maxWidth="md"
      >
        {activeVoucher && (
          <div className="space-y-5 text-center">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-100 border-2 border-amber-300 flex items-center justify-center shadow-inner">
              <Gift className="w-8 h-8 text-amber-700" />
            </div>

            <div>
              <span className="text-[10px] font-extrabold uppercase tracking-widest text-amber-600 bg-amber-50 px-2.5 py-1 rounded-full border border-amber-200">
                Garden Gold Personal • Premiação
              </span>
              <h3 className="text-xl font-black text-gray-900 mt-2">
                {activeVoucher.reward_title}
              </h3>
              <p className="text-xs text-gray-500 mt-0.5">
                {activeVoucher.is_recurrent
                  ? `Competência: ${formatCompetenceLabel(activeVoucher.reference_month)}`
                  : 'Conquista de Boas-Vindas / Única'}
              </p>
            </div>

            {/* Cartão de Código do Voucher */}
            <div className="p-5 rounded-2xl bg-gray-900 text-white relative shadow-xl border border-gray-800">
              <div className="text-[10px] uppercase font-bold tracking-wider text-gray-400 mb-1">
                Código do Voucher (Resgate na Recepção)
              </div>
              <div className="font-mono font-black text-2xl sm:text-3xl tracking-widest text-gold-400 select-all my-2">
                {activeVoucher.code}
              </div>
              <p className="text-[11px] text-gray-400">
                Apresente este código na recepção para resgatar seu benefício
              </p>

              <button
                type="button"
                onClick={() => handleCopyCode(activeVoucher.code)}
                className="mt-3 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gray-800 hover:bg-gray-700 border border-gray-700 text-xs font-bold text-gray-200 transition cursor-pointer"
              >
                {copiedCode ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-400" />
                    <span className="text-emerald-400">Código Copiado!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4 text-gray-300" />
                    <span>Copiar Código</span>
                  </>
                )}
              </button>
            </div>

            {/* Detalhes do Personal e Status */}
            <div className="bg-gray-50 rounded-2xl p-4 border border-gray-100 text-left text-xs space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-gray-500">Personal Trainer:</span>
                <span className="font-bold text-gray-900">{activeVoucher.personal_name}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-gray-500">CREF:</span>
                <span className="font-mono font-bold text-gray-800">{activeVoucher.personal_cref}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-gray-500">Data de Resgate:</span>
                <span className="font-medium text-gray-700">{formatDateTime(activeVoucher.created_at)}</span>
              </div>
              <div className="flex justify-between items-center pt-2 border-t border-gray-200">
                <span className="text-gray-500 font-medium">Status na Recepção:</span>
                {activeVoucher.status === 'delivered' ? (
                  <span className="font-bold text-emerald-800 bg-emerald-100 px-2.5 py-1 rounded-lg text-[11px] flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    Entregue {activeVoucher.delivered_at ? `(${formatDateTime(activeVoucher.delivered_at)})` : ''}
                  </span>
                ) : (
                  <span className="font-bold text-amber-900 bg-amber-100 px-2.5 py-1 rounded-lg text-[11px] flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-amber-600" />
                    Aguardando Retirada
                  </span>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setActiveVoucher(null)}
              className="w-full py-2.5 rounded-xl border border-gray-300 text-gray-700 font-bold text-xs hover:bg-gray-100 transition cursor-pointer"
            >
              Fechar
            </button>
          </div>
        )}
      </Modal>
    </div>
  );
};
