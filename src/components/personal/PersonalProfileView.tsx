import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import { validateEmailWithTypoCheck } from '../../utils/validationUtils';
import {
  User,
  Mail,
  Phone,
  Lock,
  KeyRound,
  CheckCircle2,
  AlertCircle,
  Save,
  ShieldCheck
} from 'lucide-react';

export const PersonalProfileView: React.FC = () => {
  const { user, saveOwnProfile } = useAuth();
  const { refreshData } = useData();

  const [fullName, setFullName] = useState(user?.full_name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState(user?.phone || '');

  const [showPasswordFields, setShowPasswordFields] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [saving, setSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setFullName(user.full_name || '');
      setEmail(user.email || '');
      setPhone(user.phone || '');
    }
  }, [user?.id, user?.full_name, user?.email, user?.phone]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!fullName.trim()) {
      setErrorMsg('Informe seu nome completo.');
      return;
    }
    const emailCheck = validateEmailWithTypoCheck(email);
    if (!emailCheck.valid) {
      setErrorMsg(emailCheck.error || 'Informe um endereço de e-mail válido.');
      return;
    }
    if (!phone.trim() || phone.replace(/\D/g, '').length < 10) {
      setErrorMsg('Informe um telefone/WhatsApp válido com DDD (mínimo 10 dígitos).');
      return;
    }

    if (showPasswordFields && (currentPassword || newPassword || confirmPassword)) {
      if (!currentPassword) {
        setErrorMsg('Para alterar a senha, informe sua senha atual.');
        return;
      }
      if (newPassword.length < 6) {
        setErrorMsg('A nova senha deve conter no mínimo 6 caracteres.');
        return;
      }
      if (newPassword !== confirmPassword) {
        setErrorMsg('A confirmação da nova senha não confere.');
        return;
      }
    }

    setSaving(true);
    try {
      const res = await saveOwnProfile({
        full_name: fullName.trim(),
        email: emailCheck.clean,
        phone: phone.trim(),
        ...(showPasswordFields && newPassword
          ? { current_password: currentPassword, new_password: newPassword }
          : {})
      });

      if (res.success) {
        await refreshData();
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
        setShowPasswordFields(false);
        setSuccessMsg('Seus dados cadastrais foram atualizados com sucesso!');
        setTimeout(() => setSuccessMsg(null), 5000);
      } else {
        setErrorMsg(res.error || 'Erro ao salvar suas alterações.');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-5 animate-in fade-in duration-200">
      {/* Cabeçalho */}
      <div className="p-5 sm:p-6 rounded-3xl bg-white border border-gray-100 shadow-card">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-garden-dark text-gold-400 font-extrabold text-lg flex items-center justify-center shadow-sm shrink-0">
            {user?.full_name?.charAt(0) || 'P'}
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-garden-dark">
              Meus Dados Cadastrais
            </h1>
            <p className="text-xs text-gray-500 mt-0.5">
              Mantenha seu nome, e-mail e WhatsApp atualizados para avisos e recuperação de senha.
            </p>
          </div>
        </div>
      </div>

      {successMsg && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center gap-2.5 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="p-5 sm:p-6 rounded-3xl bg-white border border-gray-100 shadow-card space-y-5">
        {/* CREF Somente Leitura */}
        <div className="p-4 rounded-2xl bg-gray-50 border border-gray-200/90 space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold uppercase tracking-wider text-gray-500 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-gray-400" />
              <span>Registro CREF (Não alterável)</span>
            </label>
            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-gray-200/80 text-gray-600">
              <ShieldCheck className="w-3 h-3" />
              Fixo
            </span>
          </div>
          <input
            type="text"
            value={user?.cref || ''}
            readOnly
            disabled
            className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 bg-gray-100 text-sm font-extrabold text-gray-600 cursor-not-allowed select-none"
          />
          <p className="text-[11px] text-gray-400">
            O número do CREF é seu identificador único no sistema e não pode ser alterado.
          </p>
        </div>

        {/* Nome Completo */}
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
            Nome Completo *
          </label>
          <div className="relative">
            <User className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={fullName}
              onChange={e => setFullName(e.target.value)}
              placeholder="Seu nome completo"
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 text-sm font-semibold text-garden-dark outline-none focus:ring-2 focus:ring-gold-500"
              required
            />
          </div>
        </div>

        {/* E-mail e Telefone */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
              E-mail *
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="seuemail@exemplo.com"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 text-sm font-medium text-garden-dark outline-none focus:ring-2 focus:ring-gold-500"
                required
              />
            </div>
            <p className="text-[11px] text-gray-400 mt-1">
              Usado para recuperação de senha e avisos.
            </p>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
              WhatsApp / Telefone *
            </label>
            <div className="relative">
              <Phone className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="tel"
                value={phone}
                onChange={e => setPhone(e.target.value)}
                placeholder="(38) 99999-9999"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 text-sm font-medium text-garden-dark outline-none focus:ring-2 focus:ring-gold-500"
                required
              />
            </div>
            <p className="text-[11px] text-gray-400 mt-1">
              Informe com DDD (mínimo 10 dígitos).
            </p>
          </div>
        </div>

        {/* Alterar Senha (Opcional) */}
        <div className="pt-2 border-t border-gray-100">
          <button
            type="button"
            onClick={() => {
              setShowPasswordFields(prev => !prev);
              setCurrentPassword('');
              setNewPassword('');
              setConfirmPassword('');
            }}
            className="inline-flex items-center gap-2 text-xs font-bold text-gold-700 hover:text-gold-900 cursor-pointer"
          >
            <KeyRound className="w-4 h-4" />
            <span>{showPasswordFields ? 'Cancelar alteração de senha' : 'Alterar minha senha de acesso'}</span>
          </button>

          {showPasswordFields && (
            <div className="mt-3 p-4 rounded-2xl bg-amber-50/50 border border-amber-200/80 space-y-3 animate-in fade-in">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Senha Atual *
                </label>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={e => setCurrentPassword(e.target.value)}
                  placeholder="Digite sua senha atual"
                  className="w-full px-3.5 py-2 rounded-xl border border-gray-200 bg-white text-sm outline-none focus:ring-2 focus:ring-gold-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Nova Senha (mín. 6 caracteres) *
                  </label>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={e => setNewPassword(e.target.value)}
                    placeholder="Nova senha"
                    className="w-full px-3.5 py-2 rounded-xl border border-gray-200 bg-white text-sm outline-none focus:ring-2 focus:ring-gold-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Confirmar Nova Senha *
                  </label>
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={e => setConfirmPassword(e.target.value)}
                    placeholder="Repita a nova senha"
                    className="w-full px-3.5 py-2 rounded-xl border border-gray-200 bg-white text-sm outline-none focus:ring-2 focus:ring-gold-500"
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="pt-3 border-t border-gray-100 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="w-full sm:w-auto px-7 py-3 rounded-xl gold-gradient text-garden-black text-xs sm:text-sm font-extrabold shadow-gold-sm hover:brightness-105 active:scale-[0.99] transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Salvando Alterações...' : 'Salvar Meus Dados'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
