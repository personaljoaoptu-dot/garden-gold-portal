import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import { formatCompetenceLabel, formatDateTime } from '../../utils/dateUtils';
import { StatCard } from '../common/StatCard';
import { Badge } from '../common/Badge';
import {
  Users,
  CalendarCheck,
  Clock,
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
  History,
  Sparkles,
  UserPlus
} from 'lucide-react';

interface PersonalDashboardProps {
  onNavigate: (tab: string) => void;
}

export const PersonalDashboard: React.FC<PersonalDashboardProps> = ({ onNavigate }) => {
  const { user } = useAuth();
  const { students, settings, getCurrentRegistration, getHistoricalRegistrations } = useData();

  const currentRegistration = getCurrentRegistration();
  const isConfirmed = currentRegistration?.status === 'confirmed';
  const history = getHistoricalRegistrations();

  return (
    <div className="space-y-6">
      {/* Banner de Boas-Vindas Garden Gold */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-garden-dark via-garden-charcoal to-garden-black p-6 sm:p-8 text-white shadow-xl">
        <div className="absolute right-0 top-0 -mt-8 -mr-8 w-64 h-64 rounded-full bg-gold-500/10 blur-3xl pointer-events-none" />
        
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-gold-500/15 border border-gold-500/30 text-gold-400 text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Garden Gold Academia • Unidade Central</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Olá, <span className="text-gold-400">{user?.full_name}</span>!
            </h1>
            <p className="text-sm text-gray-300 max-w-xl">
              Bem-vindo ao seu portal de controle. Aqui você gerencia seus alunos e realiza o fechamento da sua relação mensal com a academia.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <button
              onClick={() => onNavigate('students')}
              className="px-5 py-3 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold transition flex items-center justify-center gap-2 border border-white/10"
            >
              <Users className="w-4 h-4 text-gold-400" />
              <span>Gerenciar Meus Alunos</span>
            </button>
            <button
              onClick={() => onNavigate('monthly')}
              className="px-5 py-3 rounded-xl gold-gradient text-garden-black text-xs font-extrabold shadow-gold-sm hover:brightness-105 transition flex items-center justify-center gap-2"
            >
              <CalendarCheck className="w-4 h-4" />
              <span>{isConfirmed ? 'Ver Cadastro do Mês' : 'Atualizar Lista do Mês'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Cartões de Indicadores */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Mês de Referência"
          value={formatCompetenceLabel(settings.active_competence)}
          subtitle="Competência atual da academia"
          icon={CalendarCheck}
          variant="gold"
        />

        <StatCard
          title="Alunos Ativos no Perfil"
          value={students.length}
          subtitle="Cadastrados no seu catálogo"
          icon={Users}
          variant="default"
        />

        <StatCard
          title="Situação do Mês"
          value={isConfirmed ? 'Confirmado' : 'Pendente'}
          subtitle={
            isConfirmed
              ? `Última atualização em ${formatDateTime(currentRegistration?.confirmed_at)}`
              : 'Aguardando sua confirmação mensal'
          }
          icon={isConfirmed ? CheckCircle2 : Clock}
          variant={isConfirmed ? 'success' : 'warning'}
        />

        <StatCard
          title="Histórico de Envios"
          value={`${history.length} meses`}
          subtitle="Competências registradas"
          icon={History}
          variant="dark"
        />
      </div>

      {/* Alerta de Prazo e Ação Rápida */}
      <div className={`p-6 rounded-3xl border transition-all ${
        isConfirmed
          ? 'bg-emerald-50/70 border-emerald-200'
          : 'bg-amber-50/70 border-amber-200'
      }`}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className={`p-3 rounded-2xl ${
              isConfirmed ? 'bg-emerald-500 text-white' : 'bg-amber-500 text-white'
            }`}>
              {isConfirmed ? <CheckCircle2 className="w-6 h-6" /> : <AlertTriangle className="w-6 h-6" />}
            </div>
            <div>
              <h3 className="text-base font-bold text-gray-900">
                {isConfirmed
                  ? `Sua relação de ${formatCompetenceLabel(settings.active_competence)} está 100% em dia!`
                  : `Atualização Obrigatória de ${formatCompetenceLabel(settings.active_competence)}`}
              </h3>
              <p className="text-xs text-gray-600 mt-1 max-w-2xl">
                {isConfirmed
                  ? `Você confirmou ${currentRegistration?.student_count} aluno(s) nesta competência. Se fechar com novos alunos durante o mês, você pode atualizar sua lista a qualquer momento!`
                  : `O período mensal da academia vai até o dia ${settings.submission_end_day}. Revise a sua relação de alunos atendidos e confirme o envio para a coordenação.`}
              </p>
            </div>
          </div>

          <button
            onClick={() => onNavigate('monthly')}
            className={`px-6 py-3 rounded-xl font-extrabold text-xs shrink-0 flex items-center justify-center gap-2 transition cursor-pointer ${
              isConfirmed
                ? 'gold-gradient text-garden-black shadow-gold-sm hover:brightness-105'
                : 'gold-gradient text-garden-black shadow-gold-sm hover:brightness-105'
            }`}
          >
            <span>{isConfirmed ? 'Ver / Atualizar Lista de Alunos' : 'Revisar e Confirmar Agora'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Relação Rápida dos Alunos Cadastrados */}
      <div className="bg-white rounded-3xl border border-gray-100 p-6 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-base font-bold text-garden-dark">Alunos Recentes Cadastrados</h3>
            <p className="text-xs text-gray-400">Total de {students.length} aluno(s) em sua base pessoal</p>
          </div>
          <button
            onClick={() => onNavigate('students')}
            className="text-xs font-bold text-gold-600 hover:text-gold-700 flex items-center gap-1"
          >
            <span>Ver todos</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {students.length === 0 ? (
          <div className="text-center py-10 border-2 border-dashed border-gray-200 rounded-2xl">
            <Users className="w-10 h-10 text-gray-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-gray-700">Nenhum aluno cadastrado ainda</p>
            <p className="text-xs text-gray-400 mt-1">Cadastre seus alunos para iniciar o acompanhamento mensal.</p>
            <button
              onClick={() => onNavigate('students')}
              className="mt-4 px-4 py-2 rounded-xl gold-gradient text-garden-black text-xs font-bold shadow-xs hover:brightness-105"
            >
              Adicionar Primeiro Aluno
            </button>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {students.slice(0, 5).map(student => (
              <div key={student.id} className="py-3 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-gold-50 border border-gold-200 text-gold-700 font-bold text-xs flex items-center justify-center">
                    {student.full_name.charAt(0)}
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-gray-800">{student.full_name}</h4>
                    {student.phone && <span className="text-xs text-gray-400">{student.phone}</span>}
                  </div>
                </div>
                <Badge status="active" label="Ativo" />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
