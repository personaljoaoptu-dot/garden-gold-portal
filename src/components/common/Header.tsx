import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import { formatCompetenceLabel } from '../../utils/dateUtils';
import { LogOut, Calendar, ShieldCheck, Dumbbell, UserCheck } from 'lucide-react';

interface HeaderProps {
  onToggleSidebar?: () => void;
  activeTab: string;
  onOpenProfile?: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onToggleSidebar, activeTab, onOpenProfile }) => {
  const { user, logout, isSupabaseLive } = useAuth();
  const { settings } = useData();

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-gray-100 shadow-xs">
      <div className="flex items-center justify-between px-4 sm:px-6 py-3.5">
        <div className="flex items-center gap-3">
          <button
            onClick={onToggleSidebar}
            className="p-2 -ml-2 text-gray-500 rounded-lg lg:hidden hover:bg-gray-100 focus:outline-none"
            aria-label="Menu"
          >
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>

          <div className="flex items-center gap-3">
            <img
              src="/logo-garden-gold.png"
              alt="Garden Gold Personal"
              className="h-10 sm:h-11 w-auto object-contain rounded-xl shadow-xs"
            />
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold tracking-tight text-garden-black text-sm sm:text-base">
                  GARDEN <span className="text-gold-600">GOLD</span>
                </span>
                <span className="text-[10px] uppercase font-bold tracking-widest px-2 py-0.5 rounded bg-garden-dark text-white">
                  PERSONAL
                </span>
              </div>
              <p className="text-[11px] text-gray-400 hidden sm:block">Controle Mensal para Personal Trainers</p>
            </div>
          </div>
        </div>

        {/* Competência e Perfil */}
        <div className="flex items-center gap-3 sm:gap-4">
          <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-full bg-gold-50 border border-gold-200/80 text-xs font-medium text-gold-900">
            <Calendar className="w-3.5 h-3.5 text-gold-600" />
            <span>Mês Ativo: <strong className="font-bold">{formatCompetenceLabel(settings.active_competence)}</strong></span>
            {settings.is_period_open ? (
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" title="Período de envio aberto"></span>
            ) : (
              <span className="w-2 h-2 rounded-full bg-rose-500" title="Período encerrado"></span>
            )}
          </div>

          <div className="flex items-center gap-2.5 pl-2 border-l border-gray-100">
            <button
              type="button"
              onClick={user?.role === 'personal' ? onOpenProfile : undefined}
              title={user?.role === 'personal' ? 'Editar meus dados cadastrais' : undefined}
              className={`flex items-center gap-2.5 text-left ${
                user?.role === 'personal' && onOpenProfile
                  ? 'cursor-pointer hover:opacity-80 transition'
                  : 'cursor-default'
              }`}
            >
              <div className="text-right hidden sm:block">
                <p className="text-xs font-bold text-garden-dark leading-tight">{user?.full_name}</p>
                <p className="text-[11px] text-gray-400">
                  {user?.role === 'admin' ? 'Administrador' : `CREF: ${user?.cref}`}
                </p>
              </div>

              <div className="w-9 h-9 rounded-full bg-garden-muted border border-gold-300 flex items-center justify-center text-gold-700 font-bold text-xs">
                {user?.full_name?.charAt(0) || 'U'}
              </div>
            </button>

            <button
              onClick={() => logout()}
              title="Sair do Portal"
              className="p-2 text-gray-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
