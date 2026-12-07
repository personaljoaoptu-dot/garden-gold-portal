import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  Student,
  MonthlyRegistration,
  MonthlyRegistrationStudent,
  SystemSettings,
  PersonalTrainerSummary,
  Profile,
  BenefitRedemption,
  BenefitTier
} from '../types';
import {
  WELCOME_TIER_ID,
  parseBenefitsRules,
  parseWelcomeBenefit,
  serializeBenefitsConfig
} from '../utils/benefitsUtils';
import { getCurrentCompetence } from '../utils/dateUtils';
import { useAuth } from './AuthContext';
import { api } from '../lib/api';

interface DataContextType {
  students: Student[];
  registrations: MonthlyRegistration[];
  redemptions: BenefitRedemption[];
  redeemBenefit: (tier: BenefitTier, competence: string, targetPersonal?: Profile) => Promise<{ success: boolean; redemption?: BenefitRedemption; error?: string }>;
  markRedemptionDelivered: (idOrCode: string) => Promise<boolean>;
  getRedemptionsForPersonal: (personalId: string) => BenefitRedemption[];
  settings: SystemSettings;
  loading: boolean;
  addStudent: (fullName: string, phone?: string, notes?: string) => Promise<{ success: boolean; student?: Student; error?: string }>;
  updateStudent: (id: string, fullName: string, phone?: string, notes?: string) => Promise<boolean>;
  deleteStudent: (id: string) => Promise<boolean>;
  getCurrentRegistration: (competence?: string) => MonthlyRegistration | null;
  getHistoricalRegistrations: (personalId?: string) => MonthlyRegistration[];
  getRegistrationStudents: (registrationId: string) => MonthlyRegistrationStudent[];
  confirmRegistration: (competence: string, studentIds: string[], notes?: string) => Promise<{ success: boolean; error?: string }>;
  confirmRegistrationForPersonal: (personalId: string, competence?: string, notes?: string) => Promise<{ success: boolean; error?: string }>;
  updatePaymentStatus: (registrationId: string, status: 'pending' | 'paid') => Promise<boolean>;
  toggleStudentVerification: (studentId: string, isVerified: boolean) => Promise<boolean>;
  verifyAllPersonalStudents: (personalId: string) => Promise<boolean>;
  updatePersonalProfile: (id: string, data: { phone?: string; email?: string }) => Promise<boolean>;
  personalsSummaries: PersonalTrainerSummary[];
  updateSettings: (newSettings: Partial<SystemSettings>) => Promise<boolean>;
  refreshData: () => Promise<void>;
  getAllStudentsForExport: (competence: string) => {
    personal_name: string;
    personal_cref: string;
    personal_phone?: string;
    student_count: number;
    status: string;
    confirmed_at: string;
    students_list: string;
  }[];
}

const DataContext = createContext<DataContextType | undefined>(undefined);

export const DataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [students, setStudents] = useState<Student[]>([]);
  const [registrations, setRegistrations] = useState<MonthlyRegistration[]>([]);
  const [registrationStudents, setRegistrationStudents] = useState<MonthlyRegistrationStudent[]>([]);
  const [settings, setSettings] = useState<SystemSettings>({
    id: 'sys-001',
    active_competence: getCurrentCompetence(),
    submission_start_day: 1,
    submission_end_day: 10,
    is_period_open: true,
    academy_name: 'Garden Gold Academia',
    contact_email: 'contato@gardengold.com.br',
    whatsapp_reminder_template: 'Olá {nome}! Passando para lembrar da atualização da sua lista de alunos de {competencia} no Portal da {academia}. O prazo limite é até o dia {dia_limite}. Qualquer dúvida, conte conosco!',
    email_reminder_subject: '[Garden Gold Academia] Lembrete: Atualização da relação de alunos ({competencia})',
    email_reminder_template: 'Olá {nome}!\n\nPassando para lembrar que o prazo para atualização da sua lista de alunos atendidos referente a {competencia} na {academia} encerra no dia {dia_limite}.\n\nPara atualizar ou confirmar seus alunos, acesse o portal:\n{link_portal}\n\nQualquer dúvida, conte com a coordenação.\n\nAtenciosamente,\nCoordenação • {academia}',
    benefits_enabled: false,
    benefits_title: 'Programa de Benefícios & Metas',
    benefits_rules: '[]',
    benefits_mystery_mode: false,
    updated_at: ''
  });
  const [allProfiles, setAllProfiles] = useState<Profile[]>([]);
  const [redemptions, setRedemptions] = useState<BenefitRedemption[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  const refreshData = async () => {
    setLoading(true);
    try {
      const [fetchedSettings, fetchedProfiles, fetchedStudents, fetchedRegs, fetchedRegStudents, fetchedRedemptions] = await Promise.all([
        api.getSettings(),
        api.getProfiles(),
        api.getStudents(user && user.role !== 'admin' ? user.id : undefined),
        api.getRegistrations(user && user.role !== 'admin' ? user.id : undefined),
        api.getRegistrationStudents(),
        api.getRedemptions(user && user.role !== 'admin' ? user.id : undefined)
      ]);

      setSettings(fetchedSettings);
      setAllProfiles(fetchedProfiles);
      setStudents(fetchedStudents);
      setRegistrations(fetchedRegs);
      setRegistrationStudents(fetchedRegStudents);
      setRedemptions(fetchedRedemptions);
    } catch (err) {
      console.error('Erro ao sincronizar dados:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshData();
  }, [user]);

  // Verifica periodicamente e ao focar a aba se o mês calendário virou automaticamente
  useEffect(() => {
    const checkMonthRollover = async () => {
      const currentYM = getCurrentCompetence();
      if (settings.active_competence && settings.active_competence < currentYM) {
        const ok = await api.updateSettings({ active_competence: currentYM });
        if (ok) {
          setSettings(prev => ({
            ...prev,
            active_competence: currentYM,
            updated_at: new Date().toISOString()
          }));
        }
      }
    };

    const interval = setInterval(checkMonthRollover, 60 * 1000 * 5); // a cada 5 min
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        checkMonthRollover();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [settings.active_competence]);

  const addStudent = async (
    fullName: string,
    phone?: string,
    notes?: string
  ): Promise<{ success: boolean; student?: Student; error?: string }> => {
    if (!user) return { success: false, error: 'Usuário não autenticado.' };
    const res = await api.addStudent(user.id, fullName, phone, notes);
    if (res.success && res.student) {
      setStudents(prev => [res.student!, ...prev]);
    }
    return res;
  };

  const updateStudent = async (
    id: string,
    fullName: string,
    phone?: string,
    notes?: string
  ): Promise<boolean> => {
    const ok = await api.updateStudent(id, fullName, phone, notes);
    if (ok) {
      setStudents(prev => prev.map(s => s.id === id ? { ...s, full_name: fullName, phone, notes } : s));
    }
    return ok;
  };

  const deleteStudent = async (id: string): Promise<boolean> => {
    const ok = await api.deleteStudent(id);
    if (ok) {
      const remainingStudents = students.filter(s => s.id !== id);
      setStudents(remainingStudents);

      // Se o aluno removido fazia parte da relação confirmada da competência ativa, atualiza automaticamente
      if (user) {
        const activeReg = registrations.find(
          r => r.personal_id === user.id && r.reference_month === settings.active_competence
        );
        if (activeReg) {
          const activeStudentIdsSet = new Set(remainingStudents.map(s => s.id));
          const currentItems = registrationStudents.filter(rs => rs.registration_id === activeReg.id);
          const wasInCurrentReg = currentItems.some(rs => rs.student_id === id);
          if (wasInCurrentReg) {
            const updatedIds = currentItems
              .map(rs => rs.student_id)
              .filter((sid): sid is string => typeof sid === 'string' && sid.length > 0 && sid !== id && activeStudentIdsSet.has(sid));
            await api.confirmRegistration(user.id, settings.active_competence, updatedIds, activeReg.notes);
            await refreshData();
          }
        }
      }
    }
    return ok;
  };

  const toggleStudentVerification = async (studentId: string, isVerified: boolean): Promise<boolean> => {
    const ok = await api.toggleStudentVerification(studentId, isVerified);
    if (ok) {
      setStudents(prev =>
        prev.map(s => s.id === studentId ? { ...s, is_verified: isVerified, verified_at: isVerified ? new Date().toISOString() : undefined } : s)
      );
    }
    return ok;
  };

  const verifyAllPersonalStudents = async (personalId: string): Promise<boolean> => {
    const ok = await api.verifyAllPersonalStudents(personalId);
    if (ok) {
      setStudents(prev =>
        prev.map(s => s.personal_id === personalId ? { ...s, is_verified: true, verified_at: new Date().toISOString() } : s)
      );
    }
    return ok;
  };

  const getCurrentRegistration = (comp?: string): MonthlyRegistration | null => {
    if (!user) return null;
    const targetComp = comp || settings.active_competence;
    return registrations.find(r => r.personal_id === user.id && r.reference_month === targetComp) || null;
  };

  const getHistoricalRegistrations = (personalId?: string): MonthlyRegistration[] => {
    const targetId = personalId || user?.id;
    if (!targetId) return [];
    return registrations
      .filter(r => r.personal_id === targetId)
      .sort((a, b) => b.reference_month.localeCompare(a.reference_month));
  };

  const getRegistrationStudents = (registrationId: string): MonthlyRegistrationStudent[] => {
    return registrationStudents.filter(rs => rs.registration_id === registrationId);
  };

  const confirmRegistration = async (
    competence: string,
    studentIds: string[],
    notes?: string
  ): Promise<{ success: boolean; error?: string }> => {
    if (!user) return { success: false, error: 'Personal não autenticado.' };
    const res = await api.confirmRegistration(user.id, competence, studentIds, notes);
    if (res.success) {
      await refreshData();
    }
    return res;
  };

  const confirmRegistrationForPersonal = async (
    personalId: string,
    competence?: string,
    notes?: string
  ): Promise<{ success: boolean; error?: string }> => {
    const targetComp = competence || settings.active_competence;
    const personalStudentIds = students
      .filter(s => s.personal_id === personalId)
      .map(s => s.id);

    const res = await api.confirmRegistration(personalId, targetComp, personalStudentIds, notes);
    if (res.success) {
      await refreshData();
    }
    return res;
  };

  const updatePaymentStatus = async (registrationId: string, status: 'pending' | 'paid'): Promise<boolean> => {
    const ok = await api.updatePaymentStatus(registrationId, status);
    if (ok) {
      setRegistrations(prev =>
        prev.map(r => (r.id === registrationId ? { ...r, payment_status: status } : r))
      );
    }
    return ok;
  };

  const updateSettings = async (newSettings: Partial<SystemSettings>): Promise<boolean> => {
    const ok = await api.updateSettings(newSettings);
    if (ok) {
      setSettings(prev => ({ ...prev, ...newSettings }));
    }
    return ok;
  };

  const updatePersonalProfile = async (id: string, data: { phone?: string; email?: string }): Promise<boolean> => {
    const ok = await api.updateProfile(id, data);
    if (ok) {
      setAllProfiles(prev =>
        prev.map(p => (p.id === id ? { ...p, ...data } : p))
      );
    }
    return ok;
  };

  const personalsSummaries: PersonalTrainerSummary[] = allProfiles
    .filter(p => p.role === 'personal')
    .map(p => {
      const reg = registrations.find(
        r => r.personal_id === p.id && r.reference_month === settings.active_competence
      );
      const history = registrations.filter(r => r.personal_id === p.id);
      
      let status: 'confirmed' | 'pending' | 'draft' = 'pending';
      let studentCount = 0;
      if (reg) {
        status = reg.status === 'confirmed' ? 'confirmed' : 'draft';
        studentCount = reg.student_count;
      } else {
        const pStudents = students.filter(s => s.personal_id === p.id);
        studentCount = pStudents.length;
      }

      return {
        profile: p,
        current_month_status: status,
        current_month_count: studentCount,
        last_updated: reg?.confirmed_at || reg?.updated_at || p.updated_at,
        history_count: history.length,
        registration_id: reg?.id
      };
    });

  const getAllStudentsForExport = (competence: string) => {
    const personals = allProfiles.filter(p => p.role === 'personal');
    return personals.map(p => {
      const reg = registrations.find(r => r.personal_id === p.id && r.reference_month === competence);
      let studentNames = '';
      let count = 0;

      if (reg) {
        count = reg.student_count;
        const items = registrationStudents.filter(rs => rs.registration_id === reg.id);
        studentNames = items.map(i => i.student_name_snapshot).join(', ');
      } else {
        const pStudents = students.filter(s => s.personal_id === p.id);
        count = pStudents.length;
        studentNames = pStudents.map(s => s.full_name).join(', ');
      }

      return {
        personal_name: p.full_name,
        personal_cref: p.cref,
        personal_phone: p.phone || '',
        student_count: count,
        status: reg?.status === 'confirmed' ? 'confirmed' : 'pending',
        confirmed_at: reg?.confirmed_at ? new Date(reg.confirmed_at).toLocaleDateString('pt-BR') : 'Pendente',
        students_list: studentNames
      };
    });
  };

  const redeemBenefit = async (
    tier: BenefitTier,
    competence: string,
    targetPersonal?: Profile
  ): Promise<{ success: boolean; redemption?: BenefitRedemption; error?: string }> => {
    const activeUser = targetPersonal || user;
    if (!activeUser) return { success: false, error: 'Usuário não autenticado.' };

    // Busca sempre o estoque mais recente do banco + todos os códigos já usados para evitar duplicidade
    const [latestSettings, allRedemptions] = await Promise.all([
      api.getSettings(),
      api.getRedemptions()
    ]);

    const latestTiers = parseBenefitsRules(latestSettings.benefits_rules);
    const latestWelcome = parseWelcomeBenefit(latestSettings.benefits_rules);
    const usedCodes = new Set(allRedemptions.map(r => r.code.trim().toUpperCase()));

    const isWelcome = tier.id === WELCOME_TIER_ID;
    const rawPool = isWelcome
      ? (latestWelcome.voucher_codes || [])
      : (latestTiers.find(t => t.id === tier.id)?.voucher_codes || []);

    const availablePool = rawPool.filter(c => !usedCodes.has(c.trim().toUpperCase()));

    if (availablePool.length === 0) {
      return {
        success: false,
        error: 'Estoque de vouchers esgotado para este benefício. Avise a recepção da academia para disponibilizar novos códigos.'
      };
    }

    // Tenta alocar o primeiro código EVO disponível (com retry seguro em caso de acesso simultâneo)
    for (let i = 0; i < availablePool.length; i++) {
      const candidateCode = availablePool[i];
      const res = await api.createRedemption({
        personal_id: activeUser.id,
        personal_name: activeUser.full_name,
        personal_cref: activeUser.cref,
        tier_id: tier.id,
        reward_title: tier.reward,
        code: candidateCode,
        reference_month: competence,
        is_recurrent: tier.is_recurrent !== false
      });

      if (res.success && res.redemption) {
        // Remove o código consumido (e quaisquer já usados) do estoque EVO deste benefício
        const remainingPool = availablePool.filter(
          c => c.trim().toUpperCase() !== candidateCode.trim().toUpperCase()
        );
        const updatedWelcome = isWelcome
          ? { ...latestWelcome, voucher_codes: remainingPool }
          : latestWelcome;
        const updatedTiers = isWelcome
          ? latestTiers
          : latestTiers.map(t => (t.id === tier.id ? { ...t, voucher_codes: remainingPool } : t));

        const serialized = serializeBenefitsConfig(updatedTiers, updatedWelcome);
        await api.updateSettings({ benefits_rules: serialized });
        setSettings(prev => ({
          ...prev,
          benefits_rules: serialized,
          updated_at: new Date().toISOString()
        }));
        setRedemptions(prev => [res.redemption!, ...prev]);
        return res;
      }

      if (res.error === 'CODE_ALREADY_USED') {
        continue; // tenta o próximo código EVO disponível na fila
      }

      return res;
    }

    return {
      success: false,
      error: 'Todos os vouchers disponíveis acabaram de ser resgatados. Solicite reposição à recepção.'
    };
  };

  const markRedemptionDelivered = async (idOrCode: string): Promise<boolean> => {
    const ok = await api.markRedemptionDelivered(idOrCode);
    if (ok) {
      const now = new Date().toISOString();
      setRedemptions(prev =>
        prev.map(r => (r.id === idOrCode || r.code === idOrCode)
          ? { ...r, status: 'delivered', delivered_at: now }
          : r
        )
      );
    }
    return ok;
  };

  const getRedemptionsForPersonal = (personalId: string): BenefitRedemption[] => {
    return redemptions.filter(r => r.personal_id === personalId);
  };

  return (
    <DataContext.Provider
      value={{
        students,
        registrations,
        redemptions,
        redeemBenefit,
        markRedemptionDelivered,
        getRedemptionsForPersonal,
        settings,
        loading,
        addStudent,
        updateStudent,
        deleteStudent,
        getCurrentRegistration,
        getHistoricalRegistrations,
        getRegistrationStudents,
        confirmRegistration,
        confirmRegistrationForPersonal,
        updatePaymentStatus,
        toggleStudentVerification,
        verifyAllPersonalStudents,
        updatePersonalProfile,
        personalsSummaries,
        updateSettings,
        refreshData,
        getAllStudentsForExport
      }}
    >
      {children}
    </DataContext.Provider>
  );
};

export const useData = () => {
  const context = useContext(DataContext);
  if (!context) throw new Error('useData deve ser utilizado dentro de DataProvider');
  return context;
};
