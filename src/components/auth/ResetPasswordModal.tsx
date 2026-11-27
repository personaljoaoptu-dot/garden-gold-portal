import React, { useState } from 'react';
import { Modal } from '../common/Modal';
import { KeyRound, CheckCircle2 } from 'lucide-react';

interface ResetPasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ResetPasswordModal: React.FC<ResetPasswordModalProps> = ({ isOpen, onClose }) => {
  const [cref, setCref] = useState('');
  const [sent, setSent] = useState(false);

  const handleReset = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cref.trim()) return;
    setSent(true);
  };

  const handleClose = () => {
    setSent(false);
    setCref('');
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Recuperação de Senha">
      {sent ? (
        <div className="text-center py-4 space-y-3">
          <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <h4 className="font-bold text-gray-900">Solicitação Registrada</h4>
          <p className="text-xs text-gray-600">
            Caso o CREF <strong>{cref}</strong> esteja ativo, as instruções de redefinição ou liberação provisória foram encaminhadas à recepção e gerência da Garden Gold Academia.
          </p>
          <button
            type="button"
            onClick={handleClose}
            className="mt-3 px-6 py-2 rounded-xl gold-gradient text-garden-black text-xs font-bold"
          >
            Entendido
          </button>
        </div>
      ) : (
        <form onSubmit={handleReset} className="space-y-4">
          <p className="text-xs text-gray-600">
            Digite o número do seu <strong>CREF</strong> cadastrado. Você receberá suporte imediato da recepção ou validação por e-mail de recuperação.
          </p>
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Seu CREF</label>
            <input
              type="text"
              placeholder="Ex: 012345-G/SP"
              value={cref}
              onChange={e => setCref(e.target.value.toUpperCase())}
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:ring-2 focus:ring-gold-500 outline-none"
              required
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-bold text-gray-600 hover:bg-gray-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl gold-gradient text-garden-black text-xs font-bold shadow-xs hover:brightness-105"
            >
              Solicitar Redefinição
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
};
