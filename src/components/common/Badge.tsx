import React from 'react';

interface BadgeProps {
  status: 'confirmed' | 'pending' | 'draft' | 'admin' | 'personal' | 'active' | 'inactive';
  label?: string;
}

export const Badge: React.FC<BadgeProps> = ({ status, label }) => {
  const configs = {
    confirmed: {
      bg: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      dot: 'bg-emerald-500',
      defaultLabel: 'Concluído'
    },
    pending: {
      bg: 'bg-amber-50 text-amber-700 border-amber-200',
      dot: 'bg-amber-500',
      defaultLabel: 'Pendente'
    },
    draft: {
      bg: 'bg-blue-50 text-blue-700 border-blue-200',
      dot: 'bg-blue-500',
      defaultLabel: 'Em Rascunho'
    },
    admin: {
      bg: 'bg-purple-50 text-purple-700 border-purple-200',
      dot: 'bg-purple-500',
      defaultLabel: 'Administrador'
    },
    personal: {
      bg: 'bg-gold-50 text-gold-800 border-gold-200',
      dot: 'bg-gold-500',
      defaultLabel: 'Personal Trainer'
    },
    active: {
      bg: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      dot: 'bg-emerald-500',
      defaultLabel: 'Ativo'
    },
    inactive: {
      bg: 'bg-rose-50 text-rose-700 border-rose-200',
      dot: 'bg-rose-500',
      defaultLabel: 'Inativo'
    }
  };

  const current = configs[status] || configs.pending;

  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${current.bg}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${current.dot}`}></span>
      {label || current.defaultLabel}
    </span>
  );
};
