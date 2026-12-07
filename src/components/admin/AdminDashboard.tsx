import React, { useState } from 'react';
import { useData } from '../../context/DataContext';
import { api } from '../../lib/api';
import { formatCompetenceLabel, formatDateTime } from '../../utils/dateUtils';
import { formatWhatsAppReminder, openWhatsAppUrl } from '../../utils/whatsappUtils';
import { formatEmailReminder, openEmailClient } from '../../utils/emailUtils';
import { StatCard } from '../common/StatCard';
import { Badge } from '../common/Badge';
import { BenefitRedemption } from '../../types';
import {
  Users,
  CheckCircle2,
  Clock,
  TrendingUp,
  FileSpreadsheet,
  ArrowRight,
  ShieldCheck,
  MessageCircle,
  Mail,
  BarChart3,
  Gift,
  Ticket,
  Check,
  Search,
  Sparkles,
  AlertCircle,
  Copy
} from 'lucide-react';

interface AdminDashboardProps {
  onNavigate: (tab: string) => void;
  onSelectPersonal: (personalId: string) => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  onNavigate,
  onSelectPersonal
}) => {
  const {
    personalsSummaries,
    settings,
    registrations,
    redemptions,
    markRedemptionDelivered,
    confirmRegistrationForPersonal,
    updatePersonalProfile
  } = useData();
  const [confirmingPersonalId, setConfirmingPersonalId] = useState<string | null>(null);

  const handleConfirmPersonalMonth = async (personalId: string, fullName: string, count: number) => {
    const compLabel = formatCompetenceLabel(settings.active_competence);
    if (!window.confirm(`Confirmar a competência de ${compLabel} para ${fullName} com ${count} aluno(s)?`)) {
      return;
    }
    setConfirmingPersonalId(personalId);
    try {
      const res = await confirmRegistrationForPersonal(personalId, settings.active_competence);
      if (!res.success) {
        alert(res.error || 'Erro ao confirmar competência.');
      }
    } finally {
      setConfirmingPersonalId(null);
    }
  };

  // Validação de Vouchers na Recepção
  const [voucherCodeInput, setVoucherCodeInput] = useState('');
  const [voucherSearchResult, setVoucherSearchResult] = useState<BenefitRedemption | null>(null);
  const [voucherSearched, setVoucherSearched] = useState(false);
  const [voucherFilter, setVoucherFilter] = useState<'all' | 'pending' | 'delivered'>('all');
  const [deliveringId, setDeliveringId] = useState<string | null>(null);
  const [copiedVoucherCode, setCopiedVoucherCode] = useState<string | null>(null);
  const [actionSuccessMsg, setActionSuccessMsg] = useState<string | null>(null);

  const handleCopyEvoCode = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedVoucherCode(code);
    setTimeout(() => setCopiedVoucherCode(null), 1800);
  };

  const pendingRedemptionsCount = redemptions.filter(r => r.status === 'pending').length;
  const deliveredRedemptionsCount = redemptions.filter(r => r.status === 'delivered').length;

  const handleSearchVoucher = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanCode = voucherCodeInput.trim().toUpperCase();
    if (!cleanCode) {
      setVoucherSearchResult(null);
      setVoucherSearched(false);
      return;
    }
    const found = redemptions.find(r => r.code.toUpperCase() === cleanCode);
    setVoucherSearchResult(found || null);
    setVoucherSearched(true);
  };

  const handleDeliverVoucher = async (idOrCode: string) => {
    setDeliveringId(idOrCode);
    try {
      const ok = await markRedemptionDelivered(idOrCode);
      if (ok) {
        setActionSuccessMsg('Benefício marcado como ENTREGUE com sucesso!');
        setTimeout(() => setActionSuccessMsg(null), 4000);
        if (voucherSearchResult && (voucherSearchResult.id === idOrCode || voucherSearchResult.code === idOrCode)) {
          setVoucherSearchResult({
            ...voucherSearchResult,
            status: 'delivered',
            delivered_at: new Date().toISOString()
          });
        }
      }
    } finally {
      setDeliveringId(null);
    }
  };

  const totalPersonals = personalsSummaries.length;
  const confirmedCount = personalsSummaries.filter(p => p.current_month_status === 'confirmed').length;
  const pendingCount = personalsSummaries.filter(p => p.current_month_status !== 'confirmed').length;
  const totalStudents = personalsSummaries.reduce((sum, p) => sum + p.current_month_count, 0);

  const completionPercentage = totalPersonals > 0
    ? Math.round((confirmedCount / totalPersonals) * 100)
    : 0;

  // Competência anterior calculada dinamicamente
  const previousMonthStr = (() => {
    const parts = settings.active_competence.split('-').map(Number);
    if (parts.length === 2 && !isNaN(parts[0]) && !isNaN(parts[1])) {
      const d = new Date(parts[0], parts[1] - 2, 1);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    }
    return '';
  })();

  const previousMonthStudents = registrations
    .filter(r => r.reference_month === previousMonthStr && r.status === 'confirmed')
    .reduce((sum, r) => sum + r.student_count, 0);

  const growthRate = previousMonthStudents > 0
    ? Math.round(((totalStudents - previousMonthStudents) / previousMonthStudents) * 100)
    : 0;

  const openWhatsAppReminder = (name: string, phone?: string, personalId?: string) => {
    let targetPhone = phone;
    if (!targetPhone) {
      const input = prompt(`O personal ${name} ainda não possui número de WhatsApp cadastrado.\nDigite o número com DDD para enviar:`);
      if (!input || !input.trim()) return;
      targetPhone = input.trim();
      if (personalId) {
        updatePersonalProfile(personalId, { phone: targetPhone });
      }
    }
    const message = formatWhatsAppReminder(settings.whatsapp_reminder_template, {
      name,
      competence: settings.active_competence,
      endDay: settings.submission_end_day,
      academyName: settings.academy_name
    });
    openWhatsAppUrl(targetPhone, message);
  };

  const openEmailReminder = (name: string, email?: string, personalId?: string) => {
    let targetEmail = email;
    if (!targetEmail) {
      const input = prompt(`O personal ${name} ainda não possui endereço de e-mail cadastrado.\nDigite o e-mail para enviar o lembrete:`);
      if (!input || !input.trim()) return;
      targetEmail = input.trim();
      if (personalId) {
        updatePersonalProfile(personalId, { email: targetEmail });
      }
    }
    const { subject, body } = formatEmailReminder(
      settings.email_reminder_subject,
      settings.email_reminder_template,
      {
        name,
        competence: settings.active_competence,
        endDay: settings.submission_end_day,
        academyName: settings.academy_name
      }
    );
    api.sendReminderEmail(targetEmail, name, subject, body);
    openEmailClient(targetEmail, subject, body);
  };

  return (
    <div className="space-y-6">
      {/* Banner da Administração */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-garden-dark via-garden-charcoal to-garden-black p-6 sm:p-8 text-white shadow-xl">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-gold-500/15 border border-gold-500/30 text-gold-400 text-xs font-semibold">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Painel de Controle Central • Coordenação</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Gestão de Personal Trainers
            </h1>
            <p className="text-sm text-gray-300 max-w-xl">
              Acompanhamento em tempo real dos cadastros e fechamentos da competência{' '}
              <strong className="text-gold-400">{formatCompetenceLabel(settings.active_competence)}</strong>.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <button
              onClick={() => onNavigate('admin-reports')}
              className="px-5 py-3 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold transition flex items-center justify-center gap-2 border border-white/10"
            >
              <FileSpreadsheet className="w-4 h-4 text-gold-400" />
              <span>Exportar Relatórios</span>
            </button>
            <button
              onClick={() => onNavigate('admin-personals')}
              className="px-5 py-3 rounded-xl gold-gradient text-garden-black text-xs font-extrabold shadow-gold-sm hover:brightness-105 transition flex items-center justify-center gap-2"
            >
              <Users className="w-4 h-4" />
              <span>Ver Todos os Personais</span>
            </button>
          </div>
        </div>
      </div>

      {/* Cartões com Indicadores Principais */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total de Personais"
          value={totalPersonals}
          subtitle="Profissionais cadastrados"
          icon={Users}
          variant="default"
        />

        <StatCard
          title="Alunos Atendidos"
          value={totalStudents}
          subtitle={`Competência ${formatCompetenceLabel(settings.active_competence)}`}
          icon={TrendingUp}
          variant="gold"
          trend={growthRate > 0 && previousMonthStr ? `+${growthRate}% vs ${formatCompetenceLabel(previousMonthStr)}` : undefined}
        />

        <StatCard
          title="Cadastros Confirmados"
          value={confirmedCount}
          subtitle={`${completionPercentage}% de adesão concluída`}
          icon={CheckCircle2}
          variant="success"
        />

        <StatCard
          title="Cadastros Pendentes"
          value={pendingCount}
          subtitle="Aguardando confirmação"
          icon={Clock}
          variant={pendingCount > 0 ? 'warning' : 'default'}
        />
      </div>

      {/* Barra de Progresso da Competência */}
      <div className="p-6 bg-white rounded-3xl border border-gray-100 shadow-card">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
          <div>
            <h3 className="text-sm font-bold text-garden-dark">
              Status de Fechamento do Mês ({formatCompetenceLabel(settings.active_competence)})
            </h3>
            <p className="text-xs text-gray-400">
              {confirmedCount} de {totalPersonals} profissionais já enviaram suas relações.
            </p>
          </div>
          <span className="text-lg font-black text-gold-600">{completionPercentage}%</span>
        </div>

        <div className="w-full h-3 rounded-full bg-gray-100 overflow-hidden">
          <div
            className="h-full gold-gradient rounded-full transition-all duration-500 ease-out"
            style={{ width: `${completionPercentage}%` }}
          />
        </div>
      </div>

      {/* Comparativo Gráfico Mensal de Alunos */}
      <div className="bg-white rounded-3xl border border-gray-100 p-6 shadow-card">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-gold-600" />
            <div>
              <h3 className="text-sm font-bold text-garden-dark">Evolução Mensal de Alunos Atendidos</h3>
              <p className="text-xs text-gray-400">Comparativo entre competências</p>
            </div>
          </div>
          {growthRate > 0 && (
            <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
              Crescimento de +{growthRate}%
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          {/* Mês Anterior */}
          <div className="p-4 rounded-2xl bg-gray-50 border border-gray-200/80">
            <div className="flex justify-between items-center text-xs text-gray-500 font-semibold mb-2">
              <span>{previousMonthStr ? formatCompetenceLabel(previousMonthStr) : 'Mês Anterior'} (Competência Anterior)</span>
              <span>{previousMonthStudents} aluno(s)</span>
            </div>
            <div className="w-full h-4 rounded-full bg-gray-200 overflow-hidden">
              <div
                className="h-full bg-gray-400 rounded-full"
                style={{ width: `${Math.min(100, (previousMonthStudents / Math.max(1, previousMonthStudents, totalStudents)) * 100)}%` }}
              />
            </div>
            <div className="flex justify-between items-center text-[11px] text-gray-400 mt-2 font-medium">
              <span>Status: Encerrado</span>
              <span>{previousMonthStudents} aluno(s) confirmados</span>
            </div>
          </div>

          {/* Mês Atual */}
          <div className="p-4 rounded-2xl bg-gold-50/50 border border-gold-200">
            <div className="flex justify-between items-center text-xs text-gold-900 font-bold mb-2">
              <span>{formatCompetenceLabel(settings.active_competence)} (Mês Atual)</span>
              <span className="text-gold-700">{totalStudents} aluno(s)</span>
            </div>
            <div className="w-full h-4 rounded-full bg-gold-200 overflow-hidden">
              <div
                className="h-full gold-gradient rounded-full"
                style={{ width: `${Math.min(100, (totalStudents / Math.max(1, previousMonthStudents, totalStudents)) * 100)}%` }}
              />
            </div>
            <div className="flex justify-between items-center text-[11px] text-gold-800 mt-2 font-semibold">
              <span>Status: Em Andamento</span>
              <span>{totalStudents} aluno(s) vinculados</span>
            </div>
          </div>
        </div>
      </div>

      {/* Recepção: Validação & Entrega de Vouchers de Benefícios */}
      <div className="bg-white rounded-3xl border border-gray-100 p-6 sm:p-7 shadow-card space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-gray-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center shadow-xs">
              <Gift className="w-5 h-5 text-amber-700" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-extrabold text-garden-dark">
                  Recepção • Validação & Entrega de Benefícios
                </h3>
                <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-200">
                  Vouchers Garden Gold
                </span>
              </div>
              <p className="text-xs text-gray-500 mt-0.5">
                Os códigos abaixo são os vouchers importados e distribuídos aos personais. Clique no código para copiar e marque como entregue após o resgate.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-bold px-3 py-1.5 rounded-xl bg-amber-50 text-amber-900 border border-amber-200 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-amber-600" />
              <span>{pendingRedemptionsCount} aguardando retirada</span>
            </span>
            <span className="text-xs font-bold px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-900 border border-emerald-200 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              <span>{deliveredRedemptionsCount} entregue(s)</span>
            </span>
          </div>
        </div>

        {/* Mensagem de Ação Realizada */}
        {actionSuccessMsg && (
          <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center gap-2 animate-in fade-in">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{actionSuccessMsg}</span>
          </div>
        )}

        {/* Formulário de Busca por Código */}
        <form onSubmit={handleSearchVoucher} className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Digite ou cole o código do voucher (ex: GG-4821-SQU)..."
              value={voucherCodeInput}
              onChange={e => {
                setVoucherCodeInput(e.target.value.toUpperCase());
                if (!e.target.value.trim()) {
                  setVoucherSearchResult(null);
                  setVoucherSearched(false);
                }
              }}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 text-xs sm:text-sm font-mono font-bold tracking-wider outline-none focus:ring-2 focus:ring-gold-500 uppercase placeholder:normal-case placeholder:font-sans"
            />
          </div>
          <button
            type="submit"
            className="px-6 py-2.5 rounded-xl gold-gradient text-garden-black text-xs sm:text-sm font-extrabold shadow-gold-sm hover:brightness-105 active:scale-95 transition flex items-center justify-center gap-2 cursor-pointer shrink-0"
          >
            <Ticket className="w-4 h-4" />
            <span>Verificar Código</span>
          </button>
        </form>

        {/* Resultado da Busca por Código */}
        {voucherSearched && (
          <div className="animate-in fade-in">
            {voucherSearchResult ? (
              <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-amber-50/80 via-white to-gold-50/50 border-2 border-amber-300 shadow-sm space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-black text-lg sm:text-xl text-gray-900 bg-white px-3 py-1 rounded-xl border border-amber-200 tracking-wider shadow-2xs">
                      {voucherSearchResult.code}
                    </span>
                    {voucherSearchResult.tier_id === 'welcome-signup' ? (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800">
                        🎁 Boas-Vindas (1º Cadastro)
                      </span>
                    ) : voucherSearchResult.is_recurrent ? (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-blue-100 text-blue-800">
                        🔄 Recorrente ({formatCompetenceLabel(voucherSearchResult.reference_month)})
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-purple-100 text-purple-800">
                        🌟 Conquista Única
                      </span>
                    )}
                  </div>

                  {voucherSearchResult.status === 'delivered' ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-300 text-xs font-bold">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Entregue em {formatDateTime(voucherSearchResult.delivered_at)}</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-xs font-bold">
                      <Clock className="w-3.5 h-3.5 text-amber-600" />
                      <span>Aguardando Retirada na Recepção</span>
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs bg-white/80 p-3 rounded-xl border border-amber-200/60">
                  <div>
                    <span className="text-gray-400 block text-[10px] font-bold uppercase">Benefício / Prêmio</span>
                    <strong className="text-sm font-extrabold text-gray-900 block mt-0.5">
                      {voucherSearchResult.reward_title}
                    </strong>
                  </div>
                  <div>
                    <span className="text-gray-400 block text-[10px] font-bold uppercase">Personal Trainer</span>
                    <strong className="text-xs font-bold text-gray-800 block mt-0.5">
                      {voucherSearchResult.personal_name}
                    </strong>
                    <span className="text-[11px] text-gray-500 font-mono">CREF: {voucherSearchResult.personal_cref}</span>
                  </div>
                  <div>
                    <span className="text-gray-400 block text-[10px] font-bold uppercase">Data de Resgate</span>
                    <span className="text-xs text-gray-700 block mt-0.5">
                      {formatDateTime(voucherSearchResult.created_at)}
                    </span>
                  </div>
                </div>

                {voucherSearchResult.status === 'pending' && (
                  <div className="pt-2 flex justify-end">
                    <button
                      type="button"
                      disabled={deliveringId === voucherSearchResult.id}
                      onClick={() => handleDeliverVoucher(voucherSearchResult.id)}
                      className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white text-xs font-extrabold flex items-center gap-2 shadow-md transition cursor-pointer disabled:opacity-50"
                    >
                      <Check className="w-4 h-4 stroke-[3]" />
                      <span>
                        {deliveringId === voucherSearchResult.id
                          ? 'Confirmando Entrega...'
                          : 'Confirmar Entrega na Recepção'}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>Nenhum voucher encontrado com o código "{voucherCodeInput}". Verifique se o código foi digitado corretamente.</span>
              </div>
            )}
          </div>
        )}

        {/* Tabela de Vouchers Registrados */}
        <div className="space-y-3 pt-2">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500">
              Histórico de Vouchers Emitidos ({redemptions.length})
            </h4>

            {/* Filtros */}
            <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-xl text-xs">
              <button
                type="button"
                onClick={() => setVoucherFilter('all')}
                className={`px-3 py-1 rounded-lg font-bold transition cursor-pointer ${
                  voucherFilter === 'all'
                    ? 'bg-white text-gray-900 shadow-2xs'
                    : 'text-gray-500 hover:text-gray-900'
                }`}
              >
                Todos ({redemptions.length})
              </button>
              <button
                type="button"
                onClick={() => setVoucherFilter('pending')}
                className={`px-3 py-1 rounded-lg font-bold transition cursor-pointer ${
                  voucherFilter === 'pending'
                    ? 'bg-white text-amber-800 shadow-2xs'
                    : 'text-gray-500 hover:text-amber-700'
                }`}
              >
                Aguardando ({pendingRedemptionsCount})
              </button>
              <button
                type="button"
                onClick={() => setVoucherFilter('delivered')}
                className={`px-3 py-1 rounded-lg font-bold transition cursor-pointer ${
                  voucherFilter === 'delivered'
                    ? 'bg-white text-emerald-800 shadow-2xs'
                    : 'text-gray-500 hover:text-emerald-700'
                }`}
              >
                Entregues ({deliveredRedemptionsCount})
              </button>
            </div>
          </div>

          {redemptions.length === 0 ? (
            <div className="text-center py-8 text-xs text-gray-400 bg-gray-50 rounded-2xl border border-gray-100">
              Nenhum voucher de benefício emitido até o momento. Quando os personais atingirem as metas e gerarem seus códigos, eles aparecerão aqui.
            </div>
          ) : (
            <div className="divide-y divide-gray-100 max-h-80 overflow-y-auto">
              {redemptions
                .filter(r => {
                  if (voucherFilter === 'pending') return r.status === 'pending';
                  if (voucherFilter === 'delivered') return r.status === 'delivered';
                  return true;
                })
                .map(item => (
                  <div
                    key={item.id}
                    className="py-3 px-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-gray-50 rounded-xl transition"
                  >
                    <div className="flex items-start sm:items-center gap-3">
                      <button
                        type="button"
                        onClick={() => handleCopyEvoCode(item.code)}
                        title="Copiar código do voucher"
                        className="inline-flex items-center gap-1.5 font-mono font-black text-xs text-gray-900 bg-amber-50 hover:bg-amber-100 px-2.5 py-1 rounded-lg border border-amber-200 shrink-0 transition cursor-pointer"
                      >
                        <span>{item.code}</span>
                        {copiedVoucherCode === item.code ? (
                          <Check className="w-3 h-3 text-emerald-600" />
                        ) : (
                          <Copy className="w-3 h-3 text-amber-700" />
                        )}
                      </button>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-xs font-extrabold text-gray-900">{item.reward_title}</p>
                          {item.tier_id === 'welcome-signup' ? (
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                              🎁 Boas-Vindas (1º Cadastro)
                            </span>
                          ) : item.is_recurrent ? (
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
                              🔄 Recorrente ({formatCompetenceLabel(item.reference_month)})
                            </span>
                          ) : (
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-purple-50 text-purple-700 border border-purple-200">
                              🌟 Conquista Única
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-gray-500 mt-0.5">
                          Personal: <strong className="text-gray-700">{item.personal_name}</strong> (CREF: {item.personal_cref}) • Resgatado em {formatDateTime(item.created_at)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                      {item.status === 'delivered' ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-md bg-emerald-100 text-emerald-800">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Entregue</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={deliveringId === item.id}
                          onClick={() => handleDeliverVoucher(item.id)}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white text-[11px] font-bold flex items-center gap-1 shadow-2xs transition cursor-pointer disabled:opacity-50"
                        >
                          <Check className="w-3 h-3 stroke-[3]" />
                          <span>{deliveringId === item.id ? 'Entregando...' : 'Marcar Entregue'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
            </div>
          )}
        </div>
      </div>

      {/* Relação Rápida de Personais Pendentes (com botão WhatsApp) e Concluídos */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Personais Pendentes */}
        <div className="bg-white rounded-3xl border border-gray-100 p-6 shadow-card">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <div className="w-2.5 h-2.5 rounded-full bg-amber-500"></div>
              <h3 className="text-sm font-bold text-garden-dark">Profissionais com Envio Pendente</h3>
            </div>
            <span className="text-xs text-gray-400">{pendingCount} profissional(is)</span>
          </div>

          {totalPersonals === 0 ? (
            <div className="text-center py-8 text-xs text-gray-400 bg-gray-50 rounded-2xl">
              Nenhum Personal Trainer cadastrado no momento.
            </div>
          ) : pendingCount === 0 ? (
            <div className="text-center py-8 text-xs text-emerald-600 font-bold bg-emerald-50/50 rounded-2xl border border-emerald-100">
              <CheckCircle2 className="w-6 h-6 mx-auto mb-1 text-emerald-500" />
              Excelente! Todos os personais confirmaram este mês.
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {personalsSummaries
                .filter(p => p.current_month_status !== 'confirmed')
                .map(item => (
                  <div
                    key={item.profile.id}
                    className="py-3 flex items-center justify-between px-2 rounded-xl transition hover:bg-gold-50/20"
                  >
                    <div
                      onClick={() => onSelectPersonal(item.profile.id)}
                      className="cursor-pointer"
                    >
                      <p className="text-xs font-bold text-gray-900 hover:text-gold-700">{item.profile.full_name}</p>
                      <p className="text-[11px] text-gray-400">CREF: {item.profile.cref}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={() => openWhatsAppReminder(item.profile.full_name, item.profile.phone, item.profile.id)}
                        title={item.profile.phone ? `Enviar lembrete via WhatsApp (${item.profile.phone})` : 'Informar WhatsApp e enviar lembrete'}
                        className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-[11px] font-bold flex items-center gap-1 border border-emerald-200 transition cursor-pointer"
                      >
                        <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
                        <span>WhatsApp</span>
                      </button>
                      <button
                        onClick={() => openEmailReminder(item.profile.full_name, item.profile.email, item.profile.id)}
                        title={item.profile.email ? `Enviar lembrete por e-mail para ${item.profile.email}` : 'Informar E-mail e enviar lembrete'}
                        className="px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-700 text-[11px] font-bold flex items-center gap-1 border border-sky-200 transition cursor-pointer"
                      >
                        <Mail className="w-3.5 h-3.5 text-sky-600" />
                        <span>E-mail</span>
                      </button>
                      <button
                        type="button"
                        disabled={confirmingPersonalId === item.profile.id}
                        onClick={() => handleConfirmPersonalMonth(item.profile.id, item.profile.full_name, item.current_month_count)}
                        title={`Confirmar competência de ${formatCompetenceLabel(settings.active_competence)} pelo administrador`}
                        className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold flex items-center gap-1 shadow-2xs transition cursor-pointer disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{confirmingPersonalId === item.profile.id ? 'Confirmando...' : 'Confirmar Mês'}</span>
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          )}
        </div>

        {/* Personais Confirmados Recentes */}
        <div className="bg-white rounded-3xl border border-gray-100 p-6 shadow-card">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <div className="w-2.5 h-2.5 rounded-full bg-emerald-500"></div>
              <h3 className="text-sm font-bold text-garden-dark">Envios Confirmados</h3>
            </div>
            <span className="text-xs text-gray-400">{confirmedCount} confirmado(s)</span>
          </div>

          {confirmedCount === 0 ? (
            <div className="text-center py-8 text-xs text-gray-400 bg-gray-50 rounded-2xl">
              Nenhum profissional enviou a confirmação ainda para esta competência.
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {personalsSummaries
                .filter(p => p.current_month_status === 'confirmed')
                .map(item => (
                  <div
                    key={item.profile.id}
                    onClick={() => onSelectPersonal(item.profile.id)}
                    className="py-3 flex items-center justify-between hover:bg-gold-50/30 px-2 rounded-xl cursor-pointer transition"
                  >
                    <div>
                      <p className="text-xs font-bold text-gray-900">{item.profile.full_name}</p>
                      <p className="text-[11px] text-gold-700 font-semibold">
                        {item.current_month_count} alunos declarados
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge status="confirmed" label="Confirmado" />
                      <ArrowRight className="w-3.5 h-3.5 text-gray-400" />
                    </div>
                  </div>
                ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
