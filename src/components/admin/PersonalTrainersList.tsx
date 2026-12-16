import React, { useState } from 'react';
import { useData } from '../../context/DataContext';
import { api } from '../../lib/api';
import { PersonalTrainerSummary } from '../../types';
import { formatCompetenceLabel, formatDateTime } from '../../utils/dateUtils';
import { formatWhatsAppReminder, openWhatsAppUrl } from '../../utils/whatsappUtils';
import { formatEmailReminder, openEmailClient } from '../../utils/emailUtils';
import { validateEmailWithTypoCheck, sanitizeCrefInput } from '../../utils/validationUtils';
import { Badge } from '../common/Badge';
import { PersonalDetailsModal } from './PersonalDetailsModal';
import { Search, Eye, Users, MessageCircle, Mail, UserPlus, AlertCircle, CheckCircle2 } from 'lucide-react';
import { Modal } from '../common/Modal';

interface PersonalTrainersListProps {
  selectedPersonalId?: string | null;
  onClearSelected?: () => void;
}

export const PersonalTrainersList: React.FC<PersonalTrainersListProps> = ({
  selectedPersonalId,
  onClearSelected
}) => {
  const {
    personalsSummaries,
    settings,
    updatePaymentStatus,
    updatePersonalProfile,
    confirmRegistrationForPersonal,
    refreshData
  } = useData();
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'confirmed' | 'pending'>('all');
  const [viewingPersonal, setViewingPersonal] = useState<PersonalTrainerSummary | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);

  const activeViewingPersonal = viewingPersonal
    ? personalsSummaries.find(p => p.profile.id === viewingPersonal.profile.id) || viewingPersonal
    : null;

  const handleConfirmCompetence = async (item: PersonalTrainerSummary) => {
    const compLabel = formatCompetenceLabel(settings.active_competence);
    if (!window.confirm(`Confirmar a competência de ${compLabel} para ${item.profile.full_name} com ${item.current_month_count} aluno(s)?`)) {
      return;
    }
    setConfirmingId(item.profile.id);
    try {
      const res = await confirmRegistrationForPersonal(item.profile.id, settings.active_competence);
      if (!res.success) {
        alert(res.error || 'Erro ao confirmar competência do personal.');
      }
    } finally {
      setConfirmingId(null);
    }
  };

  // Modal de cadastro de novo personal
  const [isRegisterOpen, setIsRegisterOpen] = useState(false);
  const [newFullName, setNewFullName] = useState('');
  const [newCref, setNewCref] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newPassword, setNewPassword] = useState('123456');
  const [registerError, setRegisterError] = useState<string | null>(null);
  const [isRegistering, setIsRegistering] = useState(false);

  const handleOpenRegister = () => {
    setNewFullName('');
    setNewCref('');
    setNewEmail('');
    setNewPhone('');
    setNewPassword('123456');
    setRegisterError(null);
    setIsRegisterOpen(true);
  };

  const handleCreatePersonal = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegisterError(null);

    if (!newFullName.trim()) {
      setRegisterError('Informe o nome completo do personal.');
      return;
    }
    const cleanCref = sanitizeCrefInput(newCref);
    if (!cleanCref) {
      setRegisterError('Informe apenas o número do registro CREF.');
      return;
    }
    const emailCheck = validateEmailWithTypoCheck(newEmail);
    if (!emailCheck.valid) {
      setRegisterError(emailCheck.error || 'O e-mail é obrigatório e deve ser válido.');
      return;
    }
    const cleanDigits = newPhone.replace(/\D/g, '');
    if (!newPhone.trim() || cleanDigits.length < 10) {
      setRegisterError('O telefone/WhatsApp é obrigatório com DDD (mínimo 10 dígitos).');
      return;
    }
    if (newPassword.length < 6) {
      setRegisterError('A senha inicial deve ter pelo menos 6 dígitos.');
      return;
    }

    setIsRegistering(true);
    const res = await api.register(
      newFullName.trim(),
      cleanCref,
      newPassword,
      newPhone.trim(),
      emailCheck.clean,
      { keepSession: true }
    );
    setIsRegistering(false);

    if (!res.success) {
      setRegisterError(res.error || 'Erro ao cadastrar personal.');
    } else {
      await refreshData();
      setIsRegisterOpen(false);
    }
  };

  React.useEffect(() => {
    if (selectedPersonalId) {
      const found = personalsSummaries.find(p => p.profile.id === selectedPersonalId);
      if (found) setViewingPersonal(found);
    }
  }, [selectedPersonalId, personalsSummaries]);

  const handleCloseModal = () => {
    setViewingPersonal(null);
    if (onClearSelected) onClearSelected();
  };

  const openWhatsApp = (name: string, phone?: string, personalId?: string) => {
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

  const openEmail = (name: string, email?: string, personalId?: string) => {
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

  const handleTogglePayment = async (item: PersonalTrainerSummary) => {
    if (!item.registration_id) {
      alert('O personal ainda não confirmou o cadastro deste mês.');
      return;
    }
    const newStatus = item.payment_status === 'paid' ? 'pending' : 'paid';
    await updatePaymentStatus(item.registration_id, newStatus);
  };

  const filtered = personalsSummaries.filter(item => {
    const matchesSearch =
      item.profile.full_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.profile.cref.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesStatus =
      statusFilter === 'all' ||
      (statusFilter === 'confirmed' && item.current_month_status === 'confirmed') ||
      (statusFilter === 'pending' && item.current_month_status !== 'confirmed');

    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-garden-dark">Gestão de Personal Trainers</h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Acompanhe a situação cadastral, financeiro de taxas e listas de alunos na competência {formatCompetenceLabel(settings.active_competence)}.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-gold-50 border border-gold-200 text-xs font-bold text-gold-800">
            <Users className="w-4 h-4 text-gold-600" />
            <span>Total: {personalsSummaries.length} Profissionais</span>
          </div>
          <button
            onClick={handleOpenRegister}
            className="px-3.5 py-1.5 rounded-xl gold-gradient text-garden-black text-xs font-bold flex items-center gap-1.5 shadow-gold-sm hover:brightness-105 transition cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>Novo Personal</span>
          </button>
        </div>
      </div>

      {/* Barra de Filtros e Busca */}
      <div className="bg-white rounded-3xl border border-gray-100 p-4 sm:p-6 shadow-card flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Pesquisar por nome ou CREF..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-gray-200 text-xs sm:text-sm focus:ring-2 focus:ring-gold-500 outline-none"
          />
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-gray-500 font-medium">Filtrar por Status:</span>
          <div className="inline-flex rounded-xl bg-gray-100 p-1">
            <button
              onClick={() => setStatusFilter('all')}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                statusFilter === 'all' ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-500'
              }`}
            >
              Todos ({personalsSummaries.length})
            </button>
            <button
              onClick={() => setStatusFilter('confirmed')}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                statusFilter === 'confirmed' ? 'bg-white text-emerald-700 shadow-xs' : 'text-gray-500'
              }`}
            >
              Concluídos ({personalsSummaries.filter(p => p.current_month_status === 'confirmed').length})
            </button>
            <button
              onClick={() => setStatusFilter('pending')}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                statusFilter === 'pending' ? 'bg-white text-amber-700 shadow-xs' : 'text-gray-500'
              }`}
            >
              Pendentes ({personalsSummaries.filter(p => p.current_month_status !== 'confirmed').length})
            </button>
          </div>
        </div>
      </div>

      {/* Tabela de Profissionais */}
      <div className="bg-white rounded-3xl border border-gray-100 shadow-card overflow-hidden">
        {filtered.length === 0 ? (
          <div className="text-center py-12 px-4">
            <Users className="w-12 h-12 text-gray-300 mx-auto mb-3" />
            <p className="text-base font-bold text-gray-700">Nenhum profissional encontrado</p>
            <p className="text-xs text-gray-400 mt-1">Ajuste os filtros de pesquisa para visualizar os registros.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-gray-50/70 border-b border-gray-100 text-gray-500 uppercase tracking-wider text-[11px] font-bold">
                <tr>
                  <th className="py-3.5 px-4 sm:px-6">Profissional</th>
                  <th className="py-3.5 px-4">CREF / Validade</th>
                  <th className="py-3.5 px-4 text-center">Alunos no Mês</th>
                  <th className="py-3.5 px-4 text-center">Status ({settings.active_competence})</th>
                  <th className="py-3.5 px-4 hidden md:table-cell">Última Atualização</th>
                  <th className="py-3.5 px-4 sm:px-6 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 font-medium text-gray-800">
                {filtered.map(item => (
                  <tr key={item.profile.id} className="hover:bg-gold-50/30 transition-colors">
                    <td className="py-3.5 px-4 sm:px-6">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-gold-100 border border-gold-300 text-gold-800 font-bold text-xs flex items-center justify-center shrink-0">
                          {item.profile.full_name.charAt(0)}
                        </div>
                        <div>
                          <span className="font-bold text-gray-900 block">{item.profile.full_name}</span>
                          <span className="text-[11px] text-gray-400">{item.profile.phone || 'Sem telefone'}</span>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-gold-700">{item.profile.cref}</div>
                      <div className="text-[10px] text-emerald-600 font-semibold">Ativo até 2027</div>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <span className="inline-flex items-center gap-1 font-bold text-gray-900 bg-gray-50 px-2.5 py-1 rounded-full border border-gray-200">
                        {item.current_month_count}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <Badge
                        status={item.current_month_status === 'confirmed' ? 'confirmed' : 'pending'}
                        label={item.current_month_status === 'confirmed' ? 'Confirmado' : 'Pendente'}
                      />
                    </td>
                    <td className="py-3.5 px-4 hidden md:table-cell text-gray-500 text-xs">
                      {formatDateTime(item.last_updated)}
                    </td>
                    <td className="py-3.5 px-4 sm:px-6 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {item.current_month_status !== 'confirmed' && (
                          <>
                            <button
                              onClick={() => openWhatsApp(item.profile.full_name, item.profile.phone, item.profile.id)}
                              title={item.profile.phone ? `Cobrar atualização via WhatsApp (${item.profile.phone})` : 'Informar WhatsApp e enviar lembrete'}
                              className="p-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 transition cursor-pointer"
                            >
                              <MessageCircle className="w-4 h-4 text-emerald-600" />
                            </button>
                            <button
                              onClick={() => openEmail(item.profile.full_name, item.profile.email, item.profile.id)}
                              title={item.profile.email ? `Cobrar atualização via E-mail (${item.profile.email})` : 'Informar E-mail e enviar lembrete'}
                              className="p-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-700 transition cursor-pointer"
                            >
                              <Mail className="w-4 h-4 text-sky-600" />
                            </button>
                            <button
                              type="button"
                              disabled={confirmingId === item.profile.id}
                              onClick={() => handleConfirmCompetence(item)}
                              title={`Confirmar competência de ${formatCompetenceLabel(settings.active_competence)} pelo administrador`}
                              className="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white text-xs font-bold inline-flex items-center gap-1 shadow-xs transition cursor-pointer disabled:opacity-50"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>{confirmingId === item.profile.id ? 'Confirmando...' : 'Confirmar Mês'}</span>
                            </button>
                          </>
                        )}
                        <button
                          onClick={() => setViewingPersonal(item)}
                          className="px-3 py-1.5 rounded-xl gold-gradient text-garden-black text-xs font-bold inline-flex items-center gap-1.5 shadow-xs hover:brightness-105 transition"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Detalhes</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal de Detalhes do Personal */}
      {activeViewingPersonal && (
        <PersonalDetailsModal
          summary={activeViewingPersonal}
          onClose={handleCloseModal}
        />
      )}

      {/* Modal de Cadastro de Novo Personal Trainer */}
      {isRegisterOpen && (
        <Modal
          isOpen={isRegisterOpen}
          onClose={() => setIsRegisterOpen(false)}
          title="Cadastrar Novo Personal Trainer"
          maxWidth="md"
        >
          <form onSubmit={handleCreatePersonal} className="space-y-4">
            {registerError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{registerError}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                Nome Completo <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                placeholder="Ex: Carlos Eduardo de Souza"
                value={newFullName}
                onChange={e => setNewFullName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:ring-2 focus:ring-gold-500 outline-none font-medium"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                Registro CREF <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                placeholder="Ex: 012345-G/MG"
                value={newCref}
                onChange={e => setNewCref(e.target.value.toUpperCase())}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:ring-2 focus:ring-gold-500 outline-none font-medium uppercase"
                required
              />
              <p className="text-[11px] text-gray-400 mt-0.5">Identificador único do profissional</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  E-mail <span className="text-rose-500">* (Obrigatório)</span>
                </label>
                <input
                  type="email"
                  placeholder="personal@exemplo.com"
                  value={newEmail}
                  onChange={e => setNewEmail(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:ring-2 focus:ring-gold-500 outline-none font-medium"
                  required
                />
                <p className="text-[10px] text-gray-400 mt-0.5">Para lembretes e avisos</p>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Telefone / WhatsApp <span className="text-rose-500">* (Obrigatório)</span>
                </label>
                <input
                  type="tel"
                  placeholder="(38) 99999-9999"
                  value={newPhone}
                  onChange={e => setNewPhone(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:ring-2 focus:ring-gold-500 outline-none font-medium"
                  required
                />
                <p className="text-[10px] text-gray-400 mt-0.5">Com DDD para WhatsApp</p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                Senha Inicial de Acesso <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                placeholder="Senha (mínimo 6 dígitos)"
                value={newPassword}
                onChange={e => setNewPassword(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:ring-2 focus:ring-gold-500 outline-none font-medium"
                required
              />
              <p className="text-[11px] text-gray-400 mt-0.5">Padrão: 123456 (o profissional pode alterar depois)</p>
            </div>

            <div className="pt-2 flex items-center justify-end gap-2 border-t border-gray-100">
              <button
                type="button"
                onClick={() => setIsRegisterOpen(false)}
                className="px-4 py-2 rounded-xl text-gray-600 hover:bg-gray-100 text-xs font-bold transition cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isRegistering}
                className="px-5 py-2 rounded-xl gold-gradient text-garden-black text-xs font-bold hover:brightness-105 transition shadow-gold-sm disabled:opacity-50 cursor-pointer"
              >
                {isRegistering ? 'Cadastrando...' : 'Cadastrar Personal'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};
