import React from 'react';
import { useAuth } from '../../context/AuthContext';
import {
  LayoutDashboard,
  Users,
  CalendarCheck,
  CalendarDays,
  History,
  UserCog,
  FileSpreadsheet,
  Settings,
  HelpCircle,
  Database
} from 'lucide-react';

interface SidebarProps {
  currentTab: string;
  onSelectTab: (tab: string) => void;
  isOpen: boolean;
  onClose: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentTab,
  onSelectTab,
  isOpen,
  onClose
}) => {
  const { user, isSupabaseLive, resetDatabase } = useAuth();
  const isAdmin = user?.role === 'admin';

  const personalNav: { id: string; label: string; icon: any; badge?: string }[] = [
    { id: 'personal-current', label: 'Lista de Alunos do Mês', icon: CalendarCheck },
    { id: 'personal-schedule', label: 'Minha Agenda', icon: CalendarDays, badge: 'BÔNUS' },
    { id: 'personal-history', label: 'Histórico de Meses', icon: History },
    { id: 'personal-profile', label: 'Meus Dados', icon: UserCog }
  ];

  const adminNav: { id: string; label: string; icon: any; badge?: string }[] = [
    { id: 'admin-dashboard', label: 'Painel Geral', icon: LayoutDashboard },
    { id: 'admin-personals', label: 'Personal Trainers', icon: Users },
    { id: 'admin-reports', label: 'Relatórios & Exportação', icon: FileSpreadsheet },
    { id: 'admin-settings', label: 'Configurações & Prazos', icon: Settings }
  ];

  const navItems = isAdmin ? adminNav : personalNav;

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-xs lg:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={`fixed lg:sticky top-0 lg:top-[61px] left-0 z-40 h-full lg:h-[calc(100vh-61px)] w-64 bg-white border-r border-gray-100 flex flex-col justify-between transition-transform duration-200 ease-in-out ${
          isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="p-4 space-y-6">
          <div className="px-3 py-2 flex items-center gap-2">
            <img
              src="/logo-garden-gold.png"
              alt="Garden Gold"
              className="h-6 w-auto object-contain rounded-md"
            />
            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
              {isAdmin ? 'Módulo Administrativo' : 'Área do Personal'}
            </span>
          </div>

          <nav className="space-y-1">
            {navItems.map(item => {
              const Icon = item.icon;
              const isActive = currentTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    onSelectTab(item.id);
                    onClose();
                  }}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all duration-150 ${
                    isActive
                      ? 'bg-gradient-to-r from-garden-dark to-garden-black text-white shadow-sm'
                      : 'text-gray-600 hover:text-garden-dark hover:bg-gold-50/60'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 transition-colors shrink-0 ${
                      isActive ? 'text-gold-400' : 'text-gray-400 group-hover:text-gold-600'
                    }`}
                  />
                  <span className="flex-1 text-left">{item.label}</span>
                  {item.badge && (
                    <span className={`text-[9px] font-black tracking-wider px-1.5 py-0.5 rounded-full ${
                      isActive
                        ? 'bg-gold-500 text-garden-black'
                        : 'bg-amber-100 text-amber-800 border border-amber-200'
                    }`}>
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Status da Conexão e Informações */}
        <div className="p-4 border-t border-gray-100 space-y-3 bg-gray-50/50">
          <div className="px-3 py-2 rounded-xl bg-white border border-gray-100">
            <div className="flex items-center gap-2 mb-1">
              <Database className="w-3.5 h-3.5 text-gold-600" />
              <span className="text-xs font-bold text-gray-800">Banco de Dados</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className={`w-2 h-2 rounded-full ${isSupabaseLive ? 'bg-emerald-500' : 'bg-blue-500'}`}></span>
              <span className="text-[11px] text-gray-500 font-medium">
                {isSupabaseLive ? 'Supabase Conectado' : 'Modo Seguro Local'}
              </span>
            </div>
          </div>

          <div className="text-[11px] text-gray-400 px-2 text-center">
            Garden Gold Personal © 2026<br />v1.0.0 Estável
          </div>
        </div>
      </aside>
    </>
  );
};
