import React from 'react';
import { LucideIcon } from 'lucide-react';

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  variant?: 'gold' | 'dark' | 'success' | 'warning' | 'default';
  trend?: string;
}

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  subtitle,
  icon: Icon,
  variant = 'default',
  trend
}) => {
  const styles = {
    gold: {
      bg: 'bg-gradient-to-br from-gold-50 to-white border-gold-200/70',
      iconBg: 'bg-gold-500 text-white shadow-gold-sm',
      valColor: 'text-gold-700'
    },
    dark: {
      bg: 'bg-gradient-to-br from-garden-dark to-garden-black text-white border-gray-800',
      iconBg: 'bg-gold-500 text-garden-black',
      valColor: 'text-white'
    },
    success: {
      bg: 'bg-gradient-to-br from-emerald-50 to-white border-emerald-200/70',
      iconBg: 'bg-emerald-500 text-white',
      valColor: 'text-emerald-700'
    },
    warning: {
      bg: 'bg-gradient-to-br from-amber-50 to-white border-amber-200/70',
      iconBg: 'bg-amber-500 text-white',
      valColor: 'text-amber-700'
    },
    default: {
      bg: 'bg-white border-gray-100',
      iconBg: 'bg-gray-100 text-gray-700',
      valColor: 'text-garden-dark'
    }
  }[variant];

  return (
    <div className={`p-5 rounded-2xl border shadow-card transition-all duration-200 hover:shadow-md ${styles.bg}`}>
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-semibold tracking-wider uppercase text-gray-500">{title}</p>
          <div className="flex items-baseline gap-2 mt-2">
            <h4 className={`text-2xl lg:text-3xl font-extrabold ${styles.valColor}`}>{value}</h4>
            {trend && <span className="text-xs font-medium text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded">{trend}</span>}
          </div>
          {subtitle && <p className="text-xs text-gray-500 mt-1">{subtitle}</p>}
        </div>
        <div className={`p-3 rounded-xl ${styles.iconBg}`}>
          <Icon className="w-6 h-6" />
        </div>
      </div>
    </div>
  );
};
