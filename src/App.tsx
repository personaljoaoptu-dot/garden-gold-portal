import React, { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { DataProvider } from './context/DataContext';
import { Header } from './components/common/Header';
import { Sidebar } from './components/common/Sidebar';
import { LoginView } from './components/auth/LoginView';
import { RegisterView } from './components/auth/RegisterView';
import { PersonalUnifiedView } from './components/personal/PersonalUnifiedView';
import { PersonalScheduleView } from './components/personal/PersonalScheduleView';
import { PersonalProfileView } from './components/personal/PersonalProfileView';
import { HistoryView } from './components/personal/HistoryView';
import { AdminDashboard } from './components/admin/AdminDashboard';
import { PersonalTrainersList } from './components/admin/PersonalTrainersList';
import { ReportsView } from './components/admin/ReportsView';
import { SettingsView } from './components/admin/SettingsView';
import { Database } from 'lucide-react';

const MainLayout: React.FC = () => {
  const { user, loading, isSupabaseLive } = useAuth();
  const isAdmin = user?.role === 'admin';

  // Navegação por abas
  const [activeTab, setActiveTab] = useState<string>(isAdmin ? 'admin-dashboard' : 'personal-current');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [selectedPersonalId, setSelectedPersonalId] = useState<string | null>(null);

  // Se trocar de perfil (ex: de admin para personal ou vice-versa), ajusta aba padrão
  React.useEffect(() => {
    if (isAdmin && !activeTab.startsWith('admin-')) {
      setActiveTab('admin-dashboard');
    } else if (!isAdmin && activeTab.startsWith('admin-')) {
      setActiveTab('personal-current');
    }
  }, [isAdmin]);

  const handleSelectPersonalFromDashboard = (personalId: string) => {
    setSelectedPersonalId(personalId);
    setActiveTab('admin-personals');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-3 border-gold-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-xs font-bold text-gray-500 tracking-wider uppercase">Carregando Garden Gold Personal...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F9FA] flex flex-col">
      <Header
        activeTab={activeTab}
        onToggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)}
        onOpenProfile={!isAdmin ? () => setActiveTab('personal-profile') : undefined}
      />

      <div className="flex-1 flex">
        <Sidebar
          currentTab={activeTab}
          onSelectTab={setActiveTab}
          isOpen={isSidebarOpen}
          onClose={() => setIsSidebarOpen(false)}
        />

        <main className="flex-1 p-2.5 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full transition-all">
          {/* Telas do Personal Trainer (Lista do Mês + Minha Agenda Privada + Histórico + Meus Dados) */}
          {!isAdmin && (
            <>
              {activeTab === 'personal-history' ? (
                <HistoryView />
              ) : activeTab === 'personal-schedule' ? (
                <PersonalScheduleView />
              ) : activeTab === 'personal-profile' ? (
                <PersonalProfileView />
              ) : (
                <PersonalUnifiedView onOpenProfile={() => setActiveTab('personal-profile')} />
              )}
            </>
          )}

          {/* Telas do Administrador */}
          {isAdmin && (
            <>
              {activeTab === 'admin-dashboard' && (
                <AdminDashboard
                  onNavigate={setActiveTab}
                  onSelectPersonal={handleSelectPersonalFromDashboard}
                />
              )}
              {activeTab === 'admin-personals' && (
                <PersonalTrainersList
                  selectedPersonalId={selectedPersonalId}
                  onClearSelected={() => setSelectedPersonalId(null)}
                />
              )}
              {activeTab === 'admin-reports' && <ReportsView />}
              {activeTab === 'admin-settings' && <SettingsView />}
            </>
          )}
        </main>
      </div>
    </div>
  );
};

export const AppContent: React.FC = () => {
  const { user } = useAuth();
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');

  if (!user) {
    if (authMode === 'register') {
      return <RegisterView onBackToLogin={() => setAuthMode('login')} />;
    }
    return <LoginView onGoToRegister={() => setAuthMode('register')} />;
  }

  return (
    <DataProvider>
      <MainLayout />
    </DataProvider>
  );
};

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}
