import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { validateEmailWithTypoCheck, sanitizeCrefInput } from '../../utils/validationUtils';
import { Dumbbell, ArrowLeft, CheckCircle2, AlertCircle } from 'lucide-react';

interface RegisterViewProps {
  onBackToLogin: () => void;
}

export const RegisterView: React.FC<RegisterViewProps> = ({ onBackToLogin }) => {
  const { register } = useAuth();
  const [fullName, setFullName] = useState('');
  const [cref, setCref] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!fullName.trim()) {
      setError('Informe seu nome completo.');
      return;
    }
    const cleanCref = sanitizeCrefInput(cref);
    if (!cleanCref) {
      setError('Informe apenas o número do seu CREF.');
      return;
    }
    const emailCheck = validateEmailWithTypoCheck(email);
    if (!emailCheck.valid) {
      setError(emailCheck.error || 'Informe um endereço de e-mail válido.');
      return;
    }
    if (!phone.trim()) {
      setError('O telefone/WhatsApp é obrigatório para contato.');
      return;
    }
    if (phone.replace(/\D/g, '').length < 10) {
      setError('Informe um telefone com DDD válido (mínimo 10 dígitos, ex: (11) 98765-4321).');
      return;
    }
    if (password.length < 6) {
      setError('A senha deve conter no mínimo 6 caracteres.');
      return;
    }
    if (password !== confirmPassword) {
      setError('A confirmação de senha não confere com a senha informada.');
      return;
    }

    setSubmitting(true);
    const res = await register(fullName, cleanCref, password, phone, emailCheck.clean);
    setSubmitting(false);

    if (!res.success) {
      setError(res.error || 'Erro ao realizar o cadastro.');
    } else {
      setSuccess(true);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#F8F9FA] via-[#F4F5F7] to-[#E9ECEF] flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <div className="inline-flex items-center justify-center mb-3">
          <img
            src="/logo-garden-gold.png"
            alt="Garden Gold Personal"
            className="h-16 sm:h-20 w-auto object-contain rounded-2xl shadow-md"
          />
        </div>
        <h2 className="text-2xl font-extrabold tracking-tight text-garden-black">
          Cadastro de Personal Trainer
        </h2>
        <p className="mt-1 text-xs text-gray-500">
          Garden Gold Personal • Acesso Individual e Seguro
        </p>
      </div>

      <div className="mt-6 sm:mx-auto sm:w-full sm:max-w-md px-4">
        <div className="bg-white py-8 px-6 sm:px-10 shadow-2xl rounded-3xl border border-gray-100">
          {success ? (
            <div className="text-center py-6 space-y-4">
              <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-10 h-10" />
              </div>
              <h3 className="text-xl font-bold text-gray-900">Cadastro Realizado com Sucesso!</h3>
              <p className="text-sm text-gray-600">
                Seu acesso foi criado. Você já pode cadastrar seus alunos e gerenciar suas competências mensais.
              </p>
              <button
                type="button"
                onClick={onBackToLogin}
                className="w-full py-3 px-4 rounded-xl gold-gradient text-garden-black font-bold text-sm shadow-gold-sm hover:brightness-105 transition"
              >
                Acessar Portal
              </button>
            </div>
          ) : (
            <form className="space-y-4" onSubmit={handleSubmit}>
              {error && (
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1">
                  Nome Completo
                </label>
                <input
                  type="text"
                  placeholder="Seu nome completo"
                  value={fullName}
                  onChange={e => setFullName(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:ring-2 focus:ring-gold-500 outline-none font-medium"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1">
                  Número do CREF
                </label>
                <input
                  type="text"
                  placeholder="Ex: 012345-G/SP"
                  value={cref}
                  onChange={e => setCref(e.target.value.toUpperCase())}
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:ring-2 focus:ring-gold-500 outline-none font-medium"
                  required
                />
                <p className="text-[11px] text-gray-400 mt-0.5">O CREF é único e não permite duplicidades.</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1">
                    E-mail <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="email"
                    placeholder="seuemail@exemplo.com"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:ring-2 focus:ring-gold-500 outline-none font-medium"
                    required
                  />
                  <p className="text-[11px] text-gray-400 mt-0.5">Obrigatório para avisos oficiais</p>
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1">
                    Telefone / WhatsApp <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="tel"
                    placeholder="(11) 90000-0000"
                    value={phone}
                    onChange={e => setPhone(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:ring-2 focus:ring-gold-500 outline-none font-medium"
                    required
                  />
                  <p className="text-[11px] text-gray-400 mt-0.5">Obrigatório com DDD</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1">
                    Senha
                  </label>
                  <input
                    type="password"
                    placeholder="Mínimo 6 dígitos"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:ring-2 focus:ring-gold-500 outline-none font-medium"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1">
                    Confirmar Senha
                  </label>
                  <input
                    type="password"
                    placeholder="Repita a senha"
                    value={confirmPassword}
                    onChange={e => setConfirmPassword(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:ring-2 focus:ring-gold-500 outline-none font-medium"
                    required
                  />
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3.5 px-4 rounded-xl gold-gradient text-garden-black font-extrabold text-sm shadow-gold-sm hover:brightness-105 active:scale-[0.99] transition cursor-pointer disabled:opacity-50"
                >
                  {submitting ? 'Cadastrando...' : 'Criar Minha Conta de Personal'}
                </button>
              </div>

              <div className="text-center pt-2">
                <button
                  type="button"
                  onClick={onBackToLogin}
                  className="inline-flex items-center gap-1.5 text-xs text-gray-500 hover:text-garden-dark font-medium"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Voltar para tela de login</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
