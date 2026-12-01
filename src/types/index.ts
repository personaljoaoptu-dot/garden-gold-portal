export type UserRole = 'personal' | 'admin';

export interface Profile {
  id: string;
  full_name: string;
  cref: string;
  role: UserRole;
  phone?: string;
  email?: string;
  cref_expiry?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Student {
  id: string;
  personal_id: string;
  full_name: string;
  phone?: string;
  notes?: string;
  is_verified?: boolean; // Confirmado/Validado pela academia
  verified_at?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export type RegistrationStatus = 'draft' | 'confirmed';
export type PaymentStatus = 'pending' | 'paid';

export interface MonthlyRegistration {
  id: string;
  personal_id: string;
  reference_month: string; // formato 'YYYY-MM'
  status: RegistrationStatus;
  student_count: number;
  confirmed_at?: string;
  payment_status?: PaymentStatus;
  notes?: string;
  created_at: string;
  updated_at: string;
  students?: MonthlyRegistrationStudent[];
  personal_name?: string;
  personal_cref?: string;
  total_fee?: number;
}

export interface MonthlyRegistrationStudent {
  id: string;
  registration_id: string;
  student_id?: string;
  student_name_snapshot: string;
  created_at: string;
}

export interface BenefitTier {
  id: string;
  min_students: number;
  reward: string;
  description?: string;
  is_recurrent?: boolean; // true = recorrente a cada mês/competência; false = resgate único / boas-vindas
  voucher_codes?: string[]; // Estoque de códigos de vouchers importados da EVO
}

export interface WelcomeBenefitConfig {
  enabled: boolean;
  title: string;
  description: string;
  voucher_codes?: string[]; // Estoque de códigos de vouchers importados da EVO
}

export interface BenefitRedemption {
  id: string;
  personal_id: string;
  personal_name?: string;
  personal_cref?: string;
  tier_id: string;
  reward_title: string;
  code: string; // Ex: GG-8429-SQZ
  reference_month: string;
  is_recurrent: boolean;
  status: 'pending' | 'delivered'; // pending = gerado (levar na recepção), delivered = entregue
  created_at: string;
  delivered_at?: string;
}

export interface SystemSettings {
  id: string;
  active_competence: string; // 'YYYY-MM'
  submission_start_day: number;
  submission_end_day: number;
  is_period_open: boolean;
  academy_name: string;
  contact_email: string;
  whatsapp_reminder_template?: string; // Modelo customizável para WhatsApp
  email_reminder_subject?: string; // Assunto customizável do e-mail
  email_reminder_template?: string; // Modelo customizável para E-mail
  fee_per_student?: number; // Taxa cobrada por aluno (em R$)
  pix_key?: string; // Chave PIX para pagamento
  benefits_enabled?: boolean; // Programa de benefícios ativo ou desativado
  benefits_title?: string; // Título do programa de benefícios
  benefits_rules?: string; // JSON com array de BenefitTier
  benefits_mystery_mode?: boolean; // Modo Curiosidade: esconde prêmios de metas futuras com efeito borrado/cadeado
  updated_at: string;
}

export interface PersonalTrainerSummary {
  profile: Profile;
  current_month_status: 'confirmed' | 'pending' | 'draft';
  current_month_count: number;
  last_updated?: string;
  history_count: number;
  payment_status?: PaymentStatus;
  total_fee?: number;
  registration_id?: string;
}

export type ScheduleColor = 'gold' | 'emerald' | 'sky' | 'purple' | 'rose';

export interface ScheduleSession {
  id: string;
  personal_id: string;
  student_id?: string;
  student_name: string;
  student_phone?: string;
  day_of_week: number; // 0 = Domingo, 1 = Segunda, ..., 6 = Sábado
  start_time: string; // 'HH:MM'
  duration_minutes: number; // ex: 30, 45, 60, 90
  is_recurring: boolean; // true = fixo toda semana; false = aula avulsa
  specific_date?: string; // 'YYYY-MM-DD' se is_recurring === false
  location?: string; // ex: 'Garden Gold', 'Condomínio', 'Domicílio', 'Online'
  notes?: string;
  color: ScheduleColor;
  completed_dates?: string[]; // datas 'YYYY-MM-DD' marcadas como concluídas
  missed_dates?: string[]; // datas 'YYYY-MM-DD' marcadas como falta/remarcada
  created_at: string;
}
