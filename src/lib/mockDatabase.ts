import { Profile, Student, MonthlyRegistration, MonthlyRegistrationStudent, SystemSettings, BenefitRedemption } from '../types';
import { getCurrentCompetence } from '../utils/dateUtils';

const STORAGE_KEYS = {
  PROFILES: 'garden_gold_profiles_v1',
  STUDENTS: 'garden_gold_students_v1',
  REGISTRATIONS: 'garden_gold_registrations_v1',
  REGISTRATION_STUDENTS: 'garden_gold_reg_students_v1',
  SETTINGS: 'garden_gold_settings_v1',
  REDEMPTIONS: 'garden_gold_redemptions_v1',
  CURRENT_USER: 'garden_gold_current_user_v1'
};

// Seed de dados realistas da Garden Gold Academia para testes imediatos
const INITIAL_SETTINGS: SystemSettings = {
  id: 'a0000000-0000-0000-0000-000000000001',
  active_competence: getCurrentCompetence(),
  submission_start_day: 1,
  submission_end_day: 10,
  is_period_open: true,
  academy_name: 'Garden Gold Academia',
  contact_email: 'contato@gardengold.com.br',
  whatsapp_reminder_template: 'Olá {nome}! Passando para lembrar da atualização da sua lista de alunos de {competencia} no Portal da {academia}. O prazo limite é até o dia {dia_limite}. Qualquer dúvida, conte conosco!',
  email_reminder_subject: '[Garden Gold Academia] Lembrete: Atualização da relação de alunos ({competencia})',
  email_reminder_template: 'Olá {nome}!\n\nPassando para lembrar que o prazo para atualização da sua lista de alunos atendidos referente a {competencia} na {academia} encerra no dia {dia_limite}.\n\nPara atualizar ou confirmar seus alunos, acesse o portal:\n{link_portal}\n\nQualquer dúvida, conte com a coordenação.\n\nAtenciosamente,\nCoordenação • {academia}',
  updated_at: new Date().toISOString()
};

const INITIAL_PROFILES: (Profile & { passwordHash?: string })[] = [
  {
    id: 'user-admin-01',
    full_name: 'Administração Garden Gold',
    cref: 'ADMIN-001',
    role: 'admin',
    phone: '(11) 98765-4321',
    email: 'admin@gardengold.com.br',
    is_active: true,
    created_at: '2026-01-01T10:00:00Z',
    updated_at: '2026-01-01T10:00:00Z',
    passwordHash: 'admin123'
  }
];

const INITIAL_STUDENTS: Student[] = [];

const INITIAL_REGISTRATIONS: MonthlyRegistration[] = [];

const INITIAL_REG_STUDENTS: MonthlyRegistrationStudent[] = [];

export class MockStorageDatabase {
  private static get<T>(key: string, defaultVal: T): T {
    try {
      const data = localStorage.getItem(key);
      if (!data) {
        localStorage.setItem(key, JSON.stringify(defaultVal));
        return defaultVal;
      }
      return JSON.parse(data);
    } catch {
      return defaultVal;
    }
  }

  private static set<T>(key: string, val: T): void {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch (err) {
      console.error('Storage error:', err);
    }
  }

  public static getProfiles(): (Profile & { passwordHash?: string })[] {
    return this.get(STORAGE_KEYS.PROFILES, INITIAL_PROFILES);
  }

  public static saveProfiles(profiles: (Profile & { passwordHash?: string })[]) {
    this.set(STORAGE_KEYS.PROFILES, profiles);
  }

  public static getStudents(): Student[] {
    return this.get(STORAGE_KEYS.STUDENTS, INITIAL_STUDENTS);
  }

  public static saveStudents(students: Student[]) {
    this.set(STORAGE_KEYS.STUDENTS, students);
  }

  public static getRegistrations(): MonthlyRegistration[] {
    return this.get(STORAGE_KEYS.REGISTRATIONS, INITIAL_REGISTRATIONS);
  }

  public static saveRegistrations(regs: MonthlyRegistration[]) {
    this.set(STORAGE_KEYS.REGISTRATIONS, regs);
  }

  public static getRegistrationStudents(): MonthlyRegistrationStudent[] {
    return this.get(STORAGE_KEYS.REGISTRATION_STUDENTS, INITIAL_REG_STUDENTS);
  }

  public static saveRegistrationStudents(items: MonthlyRegistrationStudent[]) {
    this.set(STORAGE_KEYS.REGISTRATION_STUDENTS, items);
  }

  public static getRedemptions(): BenefitRedemption[] {
    return this.get<BenefitRedemption[]>(STORAGE_KEYS.REDEMPTIONS, []);
  }

  public static saveRedemptions(redemptions: BenefitRedemption[]) {
    this.set(STORAGE_KEYS.REDEMPTIONS, redemptions);
  }

  public static getSettings(): SystemSettings {
    return this.get(STORAGE_KEYS.SETTINGS, INITIAL_SETTINGS);
  }

  public static saveSettings(settings: SystemSettings) {
    this.set(STORAGE_KEYS.SETTINGS, settings);
  }

  public static getCurrentUser(): Profile | null {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.CURRENT_USER);
      return data ? JSON.parse(data) : null;
    } catch {
      return null;
    }
  }

  public static setCurrentUser(user: Profile | null) {
    if (!user) {
      localStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
    } else {
      localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(user));
    }
  }

  public static resetToSeed() {
    localStorage.setItem(STORAGE_KEYS.PROFILES, JSON.stringify(INITIAL_PROFILES));
    localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(INITIAL_STUDENTS));
    localStorage.setItem(STORAGE_KEYS.REGISTRATIONS, JSON.stringify(INITIAL_REGISTRATIONS));
    localStorage.setItem(STORAGE_KEYS.REGISTRATION_STUDENTS, JSON.stringify(INITIAL_REG_STUDENTS));
    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(INITIAL_SETTINGS));
  }
}
