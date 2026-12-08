import React, { useState } from 'react';
import { Modal } from '../common/Modal';
import { api } from '../../lib/api';
import { KeyRound, CheckCircle2, AlertCircle, ShieldCheck, ArrowRight } from 'lucide-react';

interface ResetPasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ResetPasswordModal: React.FC<ResetPasswordModalProps> = ({ isOpen, onClose }) => {
  const [step, setStep] = useState<'verify' | 'new_password' | 'done'>('verify');
  const [cref, setCref] = useState('');
  const [contact, setContact] = useState('');
  const [verifiedName, setVerifiedName] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleVerifyIdentity = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!cref.trim() || !contact.trim()) {
      setError('Preencha seu CREF e o e-mail ou telefone cadastrado.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.verifyPasswordReset(cref, contact);
      if (res.success) {
        setVerifiedName(res.firstName || 'Personal');
        setStep('new_password');
      } else {
        setError(res.error || 'Não foi possível validar seus dados.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSaveNewPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (newPassword.length < 6) {
      setError('A nova senha deve ter pelo menos 6 caracteres.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('A confirmação de senha não confere com a nova senha.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.resetPasswordWithVerification(cref, contact, newPassword);
      if (res.success) {
        setStep('done');
      } else {
        setError(res.error || 'Erro ao salvar a nova senha.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setStep('verify');
    setCref('');
    setContact('');
    setVerifiedName('');
    setNewPassword('');
    setConfirmPassword('');
    setError(null);
    setLoading(false);
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Redefinir Senha">
      {step === 'done' ? (
        <div className="text-center py-4 space-y-3">
          <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <h4 className="font-bold text-gray-900">Senha Redefinida com Sucesso!</h4>
          <p className="text-xs text-gray-600">
            Sua nova senha já está ativa para o CREF <strong>{cref}</strong>. Você já pode acessar o portal normalmente.
          </p>
          <button
            type="button"
            onClick={handleClose}
            className="mt-3 px-6 py-2.5 rounded-xl gold-gradient text-garden-black text-xs font-extrabold cursor-pointer shadow-gold-sm hover:brightness-105 transition"
          >
            Voltar para o Login
          </button>
        </div>
      ) : step === 'new_password' ? (
        <form onSubmit={handleSaveNewPassword} className="space-y-4">
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>
              Olá, <strong>{verifiedName}</strong>! Dados confirmados. Crie sua nova senha abaixo:
            </span>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">
              Nova Senha (mínimo 6 caracteres) *
            </label>
            <input
              type="password"
              placeholder="Digite sua nova senha"
              value={newPassword}
              onChange={e => setNewPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:ring-2 focus:ring-gold-500 outline-none"
              autoFocus
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">
              Confirmar Nova Senha *
            </label>
            <input
              type="password"
              placeholder="Repita a nova senha"
              value={confirmPassword}
              onChange={e => setConfirmPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:ring-2 focus:ring-gold-500 outline-none"
              required
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                setStep('verify');
                setError(null);
              }}
              className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-bold text-gray-600 hover:bg-gray-50 cursor-pointer"
            >
              Voltar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 rounded-xl gold-gradient text-garden-black text-xs font-extrabold shadow-xs hover:brightness-105 cursor-pointer disabled:opacity-50 inline-flex items-center gap-1.5"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>{loading ? 'Salvando...' : 'Salvar Nova Senha'}</span>
            </button>
          </div>
        </form>
      ) : (
        <form onSubmit={handleVerifyIdentity} className="space-y-4">
          <p className="text-xs text-gray-600 leading-relaxed">
            Para criar uma nova senha na hora, informe seu <strong>CREF</strong> e o <strong>e-mail ou WhatsApp</strong> cadastrado na sua conta.
          </p>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Seu CREF *</label>
            <input
              type="text"
              placeholder="Ex: 012345-G/MG"
              value={cref}
              onChange={e => setCref(e.target.value.toUpperCase())}
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:ring-2 focus:ring-gold-500 outline-none"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">
              E-mail ou WhatsApp cadastrado *
            </label>
            <input
              type="text"
              placeholder="Ex: seuemail@exemplo.com ou (38) 99999-0000"
              value={contact}
              onChange={e => setContact(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:ring-2 focus:ring-gold-500 outline-none"
              required
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-bold text-gray-600 hover:bg-gray-50 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 rounded-xl gold-gradient text-garden-black text-xs font-extrabold shadow-xs hover:brightness-105 cursor-pointer disabled:opacity-50 inline-flex items-center gap-1.5"
            >
              <span>{loading ? 'Verificando...' : 'Continuar'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
};
