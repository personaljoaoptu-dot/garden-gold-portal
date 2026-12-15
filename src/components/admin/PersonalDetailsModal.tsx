import React, { useState } from 'react';
import { PersonalTrainerSummary, MonthlyRegistration } from '../../types';
import { useData } from '../../context/DataContext';
import { api } from '../../lib/api';
import { formatCompetenceLabel, formatDateTime } from '../../utils/dateUtils';
import { formatWhatsAppReminder, openWhatsAppUrl } from '../../utils/whatsappUtils';
import { formatEmailReminder, openEmailClient } from '../../utils/emailUtils';
import { validateEmailWithTypoCheck } from '../../utils/validationUtils';
import { Modal } from '../common/Modal';
import { Badge } from '../common/Badge';
import {
  Users,
  Calendar,
  Phone,
  FileCheck,
  History,
  CheckCircle2,
  Clock,
  ShieldCheck,
  Check,
  MessageCircle,
  Mail,
  Search,
  Edit2,
  Gift,
  Ticket,
  KeyRound
} from 'lucide-react';

interface PersonalDetailsModalProps {
  summary: PersonalTrainerSummary;
  onClose: () => void;
}

export const PersonalDetailsModal: React.FC<PersonalDetailsModalProps> = ({
  summary,
  onClose
}) => {
  const {
    settings,
    getHistoricalRegistrations,
    getRegistrationStudents,
    students,
    toggleStudentVerification,
    verifyAllPersonalStudents,
    confirmRegistrationForPersonal,
    updatePersonalProfile,
    getRedemptionsForPersonal,
    markRedemptionDelivered
  } = useData();
  const [confirmingCompetence, setConfirmingCompetence] = useState(false);

  const handleConfirmPersonalCompetence = async () => {
    const compLabel = formatCompetenceLabel(settings.active_competence);
    if (!window.confirm(`Confirmar a competência de ${compLabel} para ${summary.profile.full_name} com ${personalStudents.length} aluno(s)?`)) {
      return;
    }
    setConfirmingCompetence(true);
    try {
      const res = await confirmRegistrationForPersonal(summary.profile.id, settings.active_competence);
      if (!res.success) {
        alert(res.error || 'Erro ao confirmar competência.');
      }
    } finally {
      setConfirmingCompetence(false);
    }
  };
  const history = getHistoricalRegistrations(summary.profile.id);
  const personalRedemptions = getRedemptionsForPersonal(summary.profile.id);

  // Alunos vinculados cadastrados por este personal
  const personalStudents = students.filter(s => s.personal_id === summary.profile.id);
  const verifiedCount = personalStudents.filter(s => s.is_verified).length;

  const [studentSearch, setStudentSearch] = useState('');

  const filteredPersonalStudents = personalStudents.filter(std => {
    if (!studentSearch.trim()) return true;
    const q = studentSearch.trim().toLowerCase();
    return std.full_name.toLowerCase().includes(q) || (std.phone && std.phone.toLowerCase().includes(q));
  });

  // Aba interna do modal: Relação Atual vs Histórico Completo vs Vouchers
  const [activeTab, setActiveTab] = useState<'current' | 'history' | 'benefits'>('current');
  const [deliveringVoucherId, setDeliveringVoucherId] = useState<string | null>(null);
  const [selectedHistoricalReg, setSelectedHistoricalReg] = useState<MonthlyRegistration | null>(null);

  const [editingContact, setEditingContact] = useState(false);
  const [editPhone, setEditPhone] = useState(summary.profile.phone || '');
  const [editEmail, setEditEmail] = useState(summary.profile.email || '');

  // Redefinição de senha pelo administrador
  const [resettingPassword, setResettingPassword] = useState(false);
  const [adminNewPassword, setAdminNewPassword] = useState('123456');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordSavedMsg, setPasswordSavedMsg] = useState<string | null>(null);

  const handleAdminResetPassword = async () => {
    if (!adminNewPassword.trim() || adminNewPassword.trim().length < 6) {
      alert('A nova senha deve conter no mínimo 6 caracteres.');
      return;
    }
    setSavingPassword(true);
    try {
      const res = await api.adminResetPersonalPassword(summary.profile.id, adminNewPassword.trim());
      if (res.success) {
        setResettingPassword(false);
        setPasswordSavedMsg(`Senha redefinida para "${adminNewPassword.trim()}" com sucesso!`);
        setTimeout(() => setPasswordSavedMsg(null), 5000);
      } else {
        alert(res.error || 'Erro ao redefinir senha.');
      }
    } finally {
      setSavingPassword(false);
    }
  };

  const handleSaveContact = async () => {
    const emailCheck = validateEmailWithTypoCheck(editEmail);
    if (!emailCheck.valid) {
      alert(emailCheck.error || 'O e-mail é obrigatório e deve ser válido.');
      return;
    }
    const cleanDigits = editPhone.replace(/\D/g, '');
    if (!editPhone.trim() || cleanDigits.length < 10) {
      alert('O telefone é obrigatório com DDD (mínimo 10 dígitos).');
      return;
    }
    await updatePersonalProfile(summary.profile.id, {
      phone: editPhone.trim(),
      email: emailCheck.clean
    });
    summary.profile.phone = editPhone.trim();
    summary.profile.email = emailCheck.clean;
    setEditingContact(false);
  };

  const handleOpenWhatsApp = (phone?: string | null) => {
    let targetPhone = phone;
    if (!targetPhone) {
      const input = prompt(`O personal ${summary.profile.full_name} ainda não possui número de WhatsApp cadastrado.\nDigite o número com DDD para enviar:`);
      if (!input || !input.trim()) return;
      targetPhone = input.trim();
      updatePersonalProfile(summary.profile.id, { phone: targetPhone });
    }
    const msg = formatWhatsAppReminder(settings.whatsapp_reminder_template, {
      name: summary.profile.full_name,
      competence: settings.active_competence,
      endDay: settings.submission_end_day,
      academyName: settings.academy_name
    });
    openWhatsAppUrl(targetPhone, msg);
  };

  const handleOpenEmail = (email?: string | null) => {
    let targetEmail = email;
    if (!targetEmail) {
      const input = prompt(`O personal ${summary.profile.full_name} ainda não possui endereço de e-mail cadastrado.\nDigite o e-mail para enviar o lembrete:`);
      if (!input || !input.trim()) return;
      targetEmail = input.trim();
      updatePersonalProfile(summary.profile.id, { email: targetEmail });
    }
    const { subject, body } = formatEmailReminder(
      settings.email_reminder_subject,
      settings.email_reminder_template,
      {
        name: summary.profile.full_name,
        competence: settings.active_competence,
        endDay: settings.submission_end_day,
        academyName: settings.academy_name
      }
    );
    api.sendReminderEmail(targetEmail, summary.profile.full_name, subject, body);
    openEmailClient(targetEmail, subject, body);
  };

  return (
    <Modal isOpen={true} onClose={onClose} title="Ficha do Personal Trainer" maxWidth="xl">
      <div className="space-y-5">
        {/* Bloco de Dados Cadastrais */}
        <div className="p-4 rounded-2xl bg-gray-50 border border-gray-200 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div>
            <span className="text-gray-400 block font-semibold">Nome Completo</span>
            <span className="font-bold text-gray-900 text-sm">{summary.profile.full_name}</span>
          </div>
          <div>
            <span className="text-gray-400 block font-semibold">Registro CREF</span>
            <span className="font-extrabold text-gold-700 text-sm block">{summary.profile.cref}</span>

            {!resettingPassword ? (
              <button
                type="button"
                onClick={() => {
                  setAdminNewPassword('123456');
                  setResettingPassword(true);
                }}
                className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-bold text-gray-600 hover:text-gold-800 bg-white border border-gray-200 hover:border-gold-300 px-2 py-1 rounded-lg transition cursor-pointer"
              >
                <KeyRound className="w-3 h-3 text-gold-600" />
                <span>Redefinir Senha</span>
              </button>
            ) : (
              <div className="mt-1.5 bg-white p-2 rounded-xl border border-gold-300 space-y-1.5">
                <span className="text-[10px] text-gray-500 font-bold block">Nova Senha Provisória (mín. 6)</span>
                <input
                  type="text"
                  value={adminNewPassword}
                  onChange={e => setAdminNewPassword(e.target.value)}
                  placeholder="Ex: 123456"
                  className="w-full px-2 py-1 text-xs border border-gray-200 rounded-lg outline-none font-mono font-bold"
                />
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={savingPassword}
                    onClick={handleAdminResetPassword}
                    className="px-2.5 py-1 rounded-lg bg-gold-600 hover:bg-gold-700 text-white font-bold text-[11px] transition cursor-pointer disabled:opacity-50"
                  >
                    {savingPassword ? 'Salvando...' : 'Salvar'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setResettingPassword(false)}
                    className="px-2.5 py-1 rounded-lg bg-gray-200 hover:bg-gray-300 text-gray-700 font-bold text-[11px] transition cursor-pointer"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            )}

            {passwordSavedMsg && (
              <p className="mt-1.5 text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-1 rounded-lg">
                {passwordSavedMsg}
              </p>
            )}
          </div>
          <div className="relative">
            <div className="flex items-center justify-between mb-0.5">
              <span className="text-gray-400 block font-semibold">Contato (Obrigatório)</span>
              {!editingContact && (
                <button
                  type="button"
                  onClick={() => {
                    setEditPhone(summary.profile.phone || '');
                    setEditEmail(summary.profile.email || '');
                    setEditingContact(true);
                  }}
                  title="Editar contatos obrigatórios"
                  className="text-gold-700 hover:text-gold-900 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Edit2 className="w-3 h-3" />
                  <span>Editar</span>
                </button>
              )}
            </div>
            {editingContact ? (
              <div className="space-y-1.5 mt-1 bg-white p-2 rounded-xl border border-gold-300">
                <div>
                  <span className="text-[10px] text-gray-500 font-bold block">WhatsApp/Telefone *</span>
                  <input
                    type="tel"
                    placeholder="(11) 90000-0000"
                    value={editPhone}
                    onChange={e => setEditPhone(e.target.value)}
                    className="w-full px-2 py-1 text-xs border border-gray-200 rounded-lg outline-none font-medium"
                  />
                </div>
                <div>
                  <span className="text-[10px] text-gray-500 font-bold block">E-mail *</span>
                  <input
                    type="email"
                    placeholder="email@exemplo.com"
                    value={editEmail}
                    onChange={e => setEditEmail(e.target.value)}
                    className="w-full px-2 py-1 text-xs border border-gray-200 rounded-lg outline-none font-medium"
                  />
                </div>
                <div className="flex items-center gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={handleSaveContact}
                    className="px-2.5 py-1 rounded-lg bg-gold-600 hover:bg-gold-700 text-white font-bold text-[11px] transition cursor-pointer"
                  >
                    Salvar
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingContact(false)}
                    className="px-2.5 py-1 rounded-lg bg-gray-200 hover:bg-gray-300 text-gray-700 font-bold text-[11px] transition cursor-pointer"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            ) : (
              <>
                <span className="font-bold text-gray-800 block">{summary.profile.phone || 'Sem telefone'}</span>
                <span className="text-[11px] text-gray-500 block truncate">{summary.profile.email || 'Sem e-mail cadastrado'}</span>
              </>
            )}
          </div>
        </div>

        {/* Resumo da Competência Ativa */}
        <div className="p-3.5 rounded-2xl bg-gold-50/70 border border-gold-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="text-xs font-bold text-gold-900 block">
              Competência Atual: {formatCompetenceLabel(settings.active_competence)}
            </span>
            <span className="text-[11px] text-gray-600">
              {summary.current_month_status === 'confirmed'
                ? `Confirmado com ${summary.current_month_count} alunos atendidos`
                : 'Cadastro ainda não enviado pelo profissional'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {summary.current_month_status !== 'confirmed' && (
              <div className="flex flex-wrap items-center gap-1.5 mr-1">
                <button
                  type="button"
                  disabled={confirmingCompetence}
                  onClick={handleConfirmPersonalCompetence}
                  title={`Confirmar competência de ${formatCompetenceLabel(settings.active_competence)} pelo administrador`}
                  className="px-2.5 py-1 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold flex items-center gap-1 shadow-2xs transition cursor-pointer disabled:opacity-50"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{confirmingCompetence ? 'Confirmando...' : 'Confirmar Mês'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenWhatsApp(summary.profile.phone)}
                  title={summary.profile.phone ? `Cobrar atualização via WhatsApp (${summary.profile.phone})` : 'Informar WhatsApp e enviar lembrete'}
                  className="px-2.5 py-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1 shadow-2xs transition cursor-pointer"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>WhatsApp</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenEmail(summary.profile.email)}
                  title={summary.profile.email ? `Cobrar atualização via E-mail (${summary.profile.email})` : 'Informar E-mail e enviar lembrete'}
                  className="px-2.5 py-1 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold flex items-center gap-1 shadow-2xs transition cursor-pointer"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>E-mail</span>
                </button>
              </div>
            )}
            <Badge
              status={summary.current_month_status === 'confirmed' ? 'confirmed' : 'pending'}
              label={summary.current_month_status === 'confirmed' ? 'Confirmado' : 'Pendente'}
            />
          </div>
        </div>

        {/* Seletor de Abas */}
        <div className="flex border-b border-gray-100">
          <button
            onClick={() => setActiveTab('current')}
            className={`py-2 px-4 text-xs font-bold border-b-2 transition ${
              activeTab === 'current'
                ? 'border-gold-500 text-gold-700'
                : 'border-transparent text-gray-400 hover:text-gray-700'
            }`}
          >
            Relação Geral de Alunos ({personalStudents.length})
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`py-2 px-4 text-xs font-bold border-b-2 transition ${
              activeTab === 'history'
                ? 'border-gold-500 text-gold-700'
                : 'border-transparent text-gray-400 hover:text-gray-700'
            }`}
          >
            Histórico Mensal ({history.length} Competências)
          </button>
          <button
            onClick={() => setActiveTab('benefits')}
            className={`py-2 px-4 text-xs font-bold border-b-2 transition ${
              activeTab === 'benefits'
                ? 'border-gold-500 text-gold-700'
                : 'border-transparent text-gray-400 hover:text-gray-700'
            }`}
          >
            Vouchers & Benefícios ({personalRedemptions.length})
          </button>
        </div>

        {/* Conteúdo da Aba 1: Relação Atual */}
        {activeTab === 'current' && (
          <div className="space-y-3">
            {personalStudents.length === 0 ? (
              <p className="text-xs text-gray-400 py-6 text-center">Nenhum aluno cadastrado por este profissional.</p>
            ) : (
              <>
                {/* Barra de Ação da Academia */}
                <div className="p-3 bg-emerald-50/70 border border-emerald-200/80 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 text-emerald-900 font-bold">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>
                      Validação da Academia: <strong>{verifiedCount} de {personalStudents.length}</strong> alunos confirmados
                    </span>
                  </div>

                  {verifiedCount < personalStudents.length && (
                    <button
                      type="button"
                      onClick={() => verifyAllPersonalStudents(summary.profile.id)}
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shadow-2xs transition active:scale-95 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                      <span>Confirmar Todos os Alunos</span>
                    </button>
                  )}
                </div>

                {/* Campo de Consulta / Busca Rápida de Alunos do Personal */}
                <div className="relative">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type="text"
                    value={studentSearch}
                    onChange={e => setStudentSearch(e.target.value)}
                    placeholder="🔎 Pesquisar aluno por nome ou telefone..."
                    className="w-full pl-9 pr-8 py-2 bg-gray-50 hover:bg-white focus:bg-white border border-gray-200 focus:border-gold-500 rounded-xl text-xs font-semibold text-gray-800 placeholder-gray-400 focus:outline-hidden transition shadow-2xs"
                  />
                  {studentSearch && (
                    <button
                      type="button"
                      onClick={() => setStudentSearch('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-gray-400 hover:text-gray-700 bg-gray-200/80 hover:bg-gray-200 px-1.5 py-0.5 rounded cursor-pointer"
                    >
                      ✕
                    </button>
                  )}
                </div>

                {filteredPersonalStudents.length === 0 ? (
                  <div className="p-4 text-center text-xs text-gray-400 border border-gray-100 rounded-2xl bg-gray-50/50">
                    Nenhum aluno encontrado para "<strong>{studentSearch}</strong>".
                  </div>
                ) : (
                  <div className="divide-y divide-gray-100 max-h-72 overflow-y-auto border border-gray-100 rounded-2xl">
                    {filteredPersonalStudents.map((std, i) => (
                      <div key={std.id} className="p-3 flex items-center justify-between text-xs hover:bg-gray-50/60 transition">
                        <div className="flex items-center gap-3">
                          <span className="w-5 text-gray-400 font-bold text-center text-xs">{i + 1}</span>
                          <div>
                            <span className="font-bold text-gray-800 text-sm block">{std.full_name}</span>
                            <span className="text-gray-400 text-[11px]">{std.phone || 'Sem telefone'}</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          {std.is_verified ? (
                            <div className="flex items-center gap-1.5">
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                <span>Aluno Confirmado</span>
                              </span>
                              <button
                                type="button"
                                onClick={() => toggleStudentVerification(std.id, false)}
                                title="Desfazer validação deste aluno"
                                className="text-[10px] text-gray-400 hover:text-rose-600 underline px-1 cursor-pointer"
                              >
                                Desfazer
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => toggleStudentVerification(std.id, true)}
                              className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1 shadow-2xs transition active:scale-95 cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Confirmar Aluno</span>
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* Conteúdo da Aba 2: Histórico */}
        {activeTab === 'history' && (
          <div className="space-y-3">
            {history.length === 0 ? (
              <p className="text-xs text-gray-400 py-6 text-center">Nenhuma competência anterior confirmada.</p>
            ) : (
              <div className="divide-y divide-gray-100 border border-gray-100 rounded-xl overflow-hidden">
                {history.map(reg => {
                  const items = getRegistrationStudents(reg.id);
                  const isExpanded = selectedHistoricalReg?.id === reg.id;

                  return (
                    <div key={reg.id} className="p-3 text-xs">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Calendar className="w-3.5 h-3.5 text-gold-600" />
                          <span className="font-bold text-gray-900">{formatCompetenceLabel(reg.reference_month)}</span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-bold text-gold-800 bg-gold-50 px-2 py-0.5 rounded">
                            {reg.student_count} Aluno(s)
                          </span>
                          <button
                            onClick={() => setSelectedHistoricalReg(isExpanded ? null : reg)}
                            className="text-[11px] font-bold text-gray-500 hover:text-garden-dark underline"
                          >
                            {isExpanded ? 'Ocultar' : 'Ver Alunos'}
                          </button>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="mt-2.5 pt-2 border-t border-gray-100 pl-4 space-y-1 bg-gray-50/50 p-2 rounded-lg">
                          <p className="text-[10px] uppercase font-bold text-gray-400">
                            Confirmado em {formatDateTime(reg.confirmed_at)}:
                          </p>
                          {items.map((it, idx) => (
                            <p key={it.id} className="text-xs text-gray-700 font-medium">
                              • {it.student_name_snapshot}
                            </p>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Conteúdo da Aba 3: Vouchers & Benefícios */}
        {activeTab === 'benefits' && (
          <div className="space-y-3">
            {personalRedemptions.length === 0 ? (
              <p className="text-xs text-gray-400 py-6 text-center">
                Nenhum benefício ou voucher resgatado por este personal até o momento.
              </p>
            ) : (
              <div className="divide-y divide-gray-100 border border-gray-100 rounded-2xl overflow-hidden">
                {personalRedemptions.map(v => (
                  <div key={v.id} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-gray-50/50">
                    <div className="flex items-start sm:items-center gap-3">
                      <span className="font-mono font-black text-xs text-gray-900 bg-amber-50 px-2 py-1 rounded-lg border border-amber-200 shrink-0">
                        {v.code}
                      </span>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-xs font-extrabold text-gray-900">{v.reward_title}</p>
                          {v.tier_id === 'welcome-signup' ? (
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                              🎁 Boas-Vindas (1º Cadastro)
                            </span>
                          ) : v.is_recurrent ? (
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
                              🔄 Recorrente ({formatCompetenceLabel(v.reference_month)})
                            </span>
                          ) : (
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-purple-50 text-purple-700 border border-purple-200">
                              🌟 Conquista Única
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-gray-500 mt-0.5">
                          Resgatado em {formatDateTime(v.created_at)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-center">
                      {v.status === 'delivered' ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Entregue {v.delivered_at ? `(${formatDateTime(v.delivered_at)})` : ''}</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={deliveringVoucherId === v.id}
                          onClick={async () => {
                            setDeliveringVoucherId(v.id);
                            await markRedemptionDelivered(v.id);
                            setDeliveringVoucherId(null);
                          }}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white text-[11px] font-bold flex items-center gap-1 shadow-2xs transition cursor-pointer disabled:opacity-50"
                        >
                          <Check className="w-3 h-3 stroke-[3]" />
                          <span>{deliveringVoucherId === v.id ? 'Entregando...' : 'Marcar Entregue'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="flex justify-end pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl gold-gradient text-garden-black text-xs font-bold"
          >
            Fechar
          </button>
        </div>
      </div>
    </Modal>
  );
};
