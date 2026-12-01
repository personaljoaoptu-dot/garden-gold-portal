import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { Dumbbell, ShieldCheck, ArrowRight, KeyRound, AlertCircle } from 'lucide-react';
import { ResetPasswordModal } from './ResetPasswordModal';

interface LoginViewProps {
  onGoToRegister: () => void;
}

export const LoginView: React.FC<LoginViewProps> = ({ onGoToRegister }) => {
  const { login } = useAuth();
  const [cref, setCref] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [isResetOpen, setIsResetOpen] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!cref.trim()) {
      setError('Informe o número do seu CREF.');
      return;
    }
    if (!password) {
      setError('Informe sua senha de acesso.');
      return;
    }

    setSubmitting(true);
    const res = await login(cref, password);
    setSubmitting(false);

    if (!res.success) {
      setError(res.error || 'Não foi possível realizar o login. Verifique seus dados.');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#F8F9FA] via-[#F4F5F7] to-[#E9ECEF] flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        {/* Logo Garden Gold */}
        <div className="inline-flex items-center justify-center mb-4">
          <img
            src="/logo-garden-gold.png"
            alt="Garden Gold Personal"
            className="h-20 sm:h-24 w-auto object-contain rounded-2xl shadow-md"
          />
        </div>
        <h2 className="text-3xl font-extrabold tracking-tight text-garden-black flex items-center justify-center gap-2 flex-wrap">
          <span>GARDEN <span className="text-gold-600">GOLD</span></span>
          <span className="text-xs uppercase font-extrabold tracking-widest px-2.5 py-1 rounded-lg bg-garden-dark text-white">
            PERSONAL
          </span>
        </h2>
        <p className="mt-1.5 text-xs font-bold uppercase tracking-widest text-gray-500">
          Portal Oficial do Personal Trainer
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md px-4">
        <div className="bg-white py-8 px-6 sm:px-10 shadow-2xl rounded-3xl border border-gray-100">
          <form className="space-y-5" onSubmit={handleSubmit}>
            {error && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                Número do CREF
              </label>
              <div className="relative">
                <input
                  type="text"
                  placeholder="Ex: 012345-G/SP"
                  value={cref}
                  onChange={e => setCref(e.target.value.toUpperCase())}
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm focus:ring-2 focus:ring-gold-500 focus:border-transparent outline-none transition font-medium text-garden-dark"
                  required
                />
              </div>
              <p className="text-[11px] text-gray-400 mt-1">
                Seu identificador oficial de acesso na academia.
              </p>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-600">
                  Senha
                </label>
                <button
                  type="button"
                  onClick={() => setIsResetOpen(true)}
                  className="text-xs text-gold-600 hover:text-gold-700 font-semibold"
                >
                  Esqueceu a senha?
                </button>
              </div>
              <div className="relative">
                <input
                  type="password"
                  placeholder="••••••••"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm focus:ring-2 focus:ring-gold-500 focus:border-transparent outline-none transition font-medium text-garden-dark"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 px-4 rounded-xl gold-gradient text-garden-black font-extrabold text-sm shadow-gold-sm hover:brightness-105 active:scale-[0.99] transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {submitting ? (
                <div className="w-5 h-5 border-2 border-garden-dark border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  <span>Entrar no Sistema</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Atalho para Cadastro */}
          <div className="mt-6 pt-6 border-t border-gray-100 text-center">
            <p className="text-xs text-gray-500">
              Primeiro acesso como Personal Trainer?{' '}
              <button
                type="button"
                onClick={onGoToRegister}
                className="font-bold text-gold-600 hover:text-gold-700 underline underline-offset-4"
              >
                Cadastre-se aqui
              </button>
            </p>
          </div>
        </div>
      </div>

      <ResetPasswordModal isOpen={isResetOpen} onClose={() => setIsResetOpen(false)} />
    </div>
  );
};
