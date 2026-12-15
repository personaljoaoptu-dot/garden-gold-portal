import React, { useState, useEffect } from 'react';
import { Modal } from '../common/Modal';
import { api } from '../../lib/api';
import { KeyRound, CheckCircle2, AlertCircle, Mail, ArrowRight, RotateCw } from 'lucide-react';

interface ResetPasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ResetPasswordModal: React.FC<ResetPasswordModalProps> = ({ isOpen, onClose }) => {
  const [step, setStep] = useState<'request' | 'confirm' | 'done'>('request');
  const [cref, setCref] = useState('');
  const [challengeToken, setChallengeToken] = useState('');
  const [maskedEmail, setMaskedEmail] = useState('');
  const [firstName, setFirstName] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setTimeout(() => setResendCooldown(c => c - 1), 1000);
    return () => clearTimeout(t);
  }, [resendCooldown]);

  const sendCode = async () => {
    setError(null);
    if (!cref.trim()) {
      setError('Informe o número do seu CREF.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.requestPasswordResetCode(cref);
      if (res.success && res.challengeToken) {
        setChallengeToken(res.challengeToken);
        setMaskedEmail(res.maskedEmail || 'seu e-mail cadastrado');
        setFirstName(res.firstName || 'Personal');
        setResendCooldown(45);
        setStep('confirm');
      } else {
        setError(res.error || 'Não foi possível enviar o código de verificação.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRequestCode = async (e: React.FormEvent) => {
    e.preventDefault();
    await sendCode();
  };

  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (code.replace(/\D/g, '').length !== 6) {
      setError('Digite o código de 6 dígitos enviado para o seu e-mail.');
      return;
    }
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
      const res = await api.confirmPasswordResetWithCode(challengeToken, code.replace(/\D/g, ''), newPassword);
      if (res.success) {
        setStep('done');
      } else {
        setError(res.error || 'Não foi possível validar o código.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setStep('request');
    setCref('');
    setChallengeToken('');
    setMaskedEmail('');
    setFirstName('');
    setCode('');
    setNewPassword('');
    setConfirmPassword('');
    setResendCooldown(0);
    setError(null);
    setLoading(false);
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Recuperação de Senha por E-mail">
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
      ) : step === 'confirm' ? (
        <form onSubmit={handleConfirmReset} className="space-y-4">
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-950 text-xs flex items-start gap-2.5">
            <Mail className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">
                Olá, {firstName}! Enviamos um código de 6 dígitos para:
              </p>
              <p className="font-mono font-extrabold text-emerald-800 mt-0.5">{maskedEmail}</p>
              <p className="text-[11px] text-emerald-700 mt-1">
                Confira sua caixa de entrada (e spam). O código vale por 15 minutos.
              </p>
              <p className="text-[11px] text-emerald-800/90 mt-1">
                Se esse e-mail estiver errado ou desatualizado, peça à coordenação para corrigir ou redefinir sua senha.
              </p>
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-bold text-gray-700">
                Código de Verificação (6 dígitos) *
              </label>
              <button
                type="button"
                disabled={resendCooldown > 0 || loading}
                onClick={sendCode}
                className="text-[11px] font-bold text-gold-700 hover:text-gold-900 disabled:text-gray-400 inline-flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
              >
                <RotateCw className="w-3 h-3" />
                <span>{resendCooldown > 0 ? `Reenviar em ${resendCooldown}s` : 'Reenviar código'}</span>
              </button>
            </div>
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              placeholder="000000"
              value={code}
              onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-center font-mono font-black text-lg tracking-[0.35em] focus:ring-2 focus:ring-gold-500 outline-none"
              autoFocus
              required
            />
          </div>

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
                setStep('request');
                setCode('');
                setError(null);
              }}
              className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-bold text-gray-600 hover:bg-gray-50 cursor-pointer"
            >
              Trocar CREF
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 rounded-xl gold-gradient text-garden-black text-xs font-extrabold shadow-xs hover:brightness-105 cursor-pointer disabled:opacity-50 inline-flex items-center gap-1.5"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>{loading ? 'Validando...' : 'Confirmar Nova Senha'}</span>
            </button>
          </div>
        </form>
      ) : (
        <form onSubmit={handleRequestCode} className="space-y-4">
          <p className="text-xs text-gray-600 leading-relaxed">
            Informe seu <strong>CREF</strong> cadastrado. Enviaremos um <strong>código de verificação de 6 dígitos</strong> diretamente para o seu e-mail cadastrado.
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
              autoFocus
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
              <Mail className="w-3.5 h-3.5" />
              <span>{loading ? 'Enviando código...' : 'Enviar Código no E-mail'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
};
