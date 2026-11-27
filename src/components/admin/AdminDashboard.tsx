import React from 'react';
import { useData } from '../../context/DataContext';
import { api } from '../../lib/api';
import { formatCompetenceLabel } from '../../utils/dateUtils';
import { formatWhatsAppReminder, openWhatsAppUrl } from '../../utils/whatsappUtils';
import { formatEmailReminder, openEmailClient } from '../../utils/emailUtils';
import { StatCard } from '../common/StatCard';
import { Badge } from '../common/Badge';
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
  BarChart3
} from 'lucide-react';

interface AdminDashboardProps {
  onNavigate: (tab: string) => void;
  onSelectPersonal: (personalId: string) => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  onNavigate,
  onSelectPersonal
}) => {
  const { personalsSummaries, settings, registrations, updatePersonalProfile } = useData();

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
                      <Badge status="pending" label="Pendente" />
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
