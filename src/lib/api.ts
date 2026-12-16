import { Profile, Student, MonthlyRegistration, MonthlyRegistrationStudent, SystemSettings, BenefitRedemption } from '../types';
import { MockStorageDatabase } from './mockDatabase';
import { getCurrentCompetence } from '../utils/dateUtils';

const API_BASE = '/api';

function emitUnauthorized() {
  try {
    window.dispatchEvent(new CustomEvent('gg-unauthorized'));
  } catch {
    // ignora fora de browser
  }
}

async function apiFetch(path: string, options?: RequestInit): Promise<Response> {
  const res = await fetch(`${API_BASE}${path}`, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers || {})
    },
    ...options
  });

  if (res.status === 401 && !path.startsWith('/auth')) {
    emitUnauthorized();
  }
  return res;
}

export const api = {
  async getCurrentSession(): Promise<{ success: boolean; profile?: Profile; unauthorized?: boolean }> {
    try {
      const res = await apiFetch('/auth?action=me', { method: 'GET' });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success && data.profile) {
        return { success: true, profile: data.profile as Profile };
      }
      if (res.status === 401) {
        return { success: false, unauthorized: true };
      }
      return { success: false };
    } catch {
      return { success: false };
    }
  },

  async login(cref: string, password: string): Promise<{ success: boolean; profile?: Profile; error?: string }> {
    try {
      const res = await apiFetch('/auth?action=login', {
        method: 'POST',
        body: JSON.stringify({ cref, password })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success && data.profile) {
        return { success: true, profile: data.profile as Profile };
      }
      return { success: false, error: data.error || 'Credenciais inválidas.' };
    } catch {
      return {
        success: false,
        error: 'Sem conexão com o servidor de autenticação. Verifique sua internet e tente novamente.'
      };
    }
  },

  async register(
    fullName: string,
    cref: string,
    password: string,
    phone?: string,
    email?: string,
    options?: { keepSession?: boolean }
  ): Promise<{ success: boolean; profile?: Profile; error?: string }> {
    try {
      const res = await apiFetch('/auth?action=register', {
        method: 'POST',
        body: JSON.stringify({
          full_name: fullName,
          cref,
          password,
          phone,
          email,
          keep_session: Boolean(options?.keepSession)
        })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success && data.profile) {
        return { success: true, profile: data.profile as Profile };
      }
      return { success: false, error: data.error || 'Erro ao realizar cadastro.' };
    } catch {
      return {
        success: false,
        error: 'Sem conexão com o servidor. Verifique sua internet e tente novamente.'
      };
    }
  },

  async logout(): Promise<void> {
    try {
      await apiFetch('/auth?action=logout', { method: 'POST' });
    } catch {
      // ignora erro de rede ao sair
    }
  },

  async sendReminderEmail(to: string, personalName: string, subject: string, body: string): Promise<boolean> {
    try {
      const res = await apiFetch('/profiles?action=send_reminder', {
        method: 'POST',
        body: JSON.stringify({ to, personal_name: personalName, subject, body })
      });
      return res.ok;
    } catch {
      return false;
    }
  },

  async getProfiles(): Promise<Profile[]> {
    try {
      const res = await apiFetch('/profiles', { method: 'GET' });
      const data = await res.json().catch(() => ({}));
      if (res.ok && Array.isArray(data.profiles)) {
        return data.profiles as Profile[];
      }
    } catch {
      // erro de rede
    }
    return [];
  },

  async updateProfile(id: string, data: { phone?: string; email?: string }): Promise<boolean> {
    try {
      const res = await apiFetch('/profiles?action=admin_update', {
        method: 'PUT',
        body: JSON.stringify({ id, ...data })
      });
      return res.ok;
    } catch {
      return false;
    }
  },

  async updateOwnProfile(
    _id: string,
    data: {
      full_name: string;
      email: string;
      phone: string;
      current_password?: string;
      new_password?: string;
    }
  ): Promise<{ success: boolean; profile?: Profile; error?: string }> {
    const cleanName = data.full_name.trim();
    const cleanEmail = data.email.trim().toLowerCase();
    const cleanPhone = data.phone.trim();

    if (!cleanName) {
      return { success: false, error: 'Informe seu nome completo.' };
    }
    if (!cleanEmail || !cleanEmail.includes('@') || !cleanEmail.includes('.')) {
      return { success: false, error: 'Informe um endereço de e-mail válido.' };
    }
    if (!cleanPhone || cleanPhone.replace(/\D/g, '').length < 10) {
      return { success: false, error: 'Informe um telefone/WhatsApp válido com DDD (mínimo 10 dígitos).' };
    }
    if (data.new_password && data.new_password.length < 6) {
      return { success: false, error: 'A nova senha deve conter no mínimo 6 caracteres.' };
    }

    try {
      const res = await apiFetch('/profiles?action=self', {
        method: 'PUT',
        body: JSON.stringify({
          full_name: cleanName,
          email: cleanEmail,
          phone: cleanPhone,
          current_password: data.current_password,
          new_password: data.new_password
        })
      });
      const resData = await res.json().catch(() => ({}));
      if (res.ok && resData.success && resData.profile) {
        return { success: true, profile: resData.profile as Profile };
      }
      return { success: false, error: resData.error || 'Erro ao atualizar seus dados.' };
    } catch {
      return { success: false, error: 'Sem conexão com o servidor. Tente novamente.' };
    }
  },

  async requestPasswordResetCode(
    cref: string
  ): Promise<{
    success: boolean;
    challengeToken?: string;
    maskedEmail?: string;
    firstName?: string;
    errorCode?: string;
    error?: string;
  }> {
    try {
      const res = await apiFetch('/password-reset/request', {
        method: 'POST',
        body: JSON.stringify({ cref: cref.trim() })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        return {
          success: true,
          challengeToken: data.challengeToken,
          maskedEmail: data.maskedEmail,
          firstName: data.firstName
        };
      }
      return {
        success: false,
        errorCode: data.errorCode,
        error: data.error || 'Não foi possível enviar o código de verificação por e-mail.'
      };
    } catch {
      return {
        success: false,
        error: 'Sem conexão com o servidor de envio de e-mail. Tente novamente ou peça suporte à coordenação.'
      };
    }
  },

  async confirmPasswordResetWithCode(
    challengeToken: string,
    code: string,
    newPassword: string
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const res = await apiFetch('/password-reset/confirm', {
        method: 'POST',
        body: JSON.stringify({
          challengeToken,
          code: code.trim(),
          newPassword
        })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        return { success: true };
      }
      return {
        success: false,
        error: data.error || 'Código inválido ou expirado.'
      };
    } catch {
      return {
        success: false,
        error: 'Erro de comunicação ao confirmar o código. Tente novamente.'
      };
    }
  },

  async adminResetPersonalPassword(personalId: string, newPassword: string): Promise<{ success: boolean; error?: string }> {
    if (!newPassword || newPassword.length < 6) {
      return { success: false, error: 'A nova senha deve ter pelo menos 6 caracteres.' };
    }

    try {
      const res = await apiFetch('/profiles?action=admin_password', {
        method: 'PUT',
        body: JSON.stringify({ id: personalId, password: newPassword })
      });
      const data = await res.json().catch(() => ({}));
      return res.ok && data.success
        ? { success: true }
        : { success: false, error: data.error || 'Erro ao redefinir senha.' };
    } catch {
      return { success: false, error: 'Sem conexão com o servidor.' };
    }
  },

  async getStudents(personalId?: string): Promise<Student[]> {
    const query = personalId ? `?personal_id=${encodeURIComponent(personalId)}` : '';
    try {
      const res = await apiFetch(`/students${query}`, { method: 'GET' });
      const data = await res.json().catch(() => ({}));
      if (res.ok && Array.isArray(data.students)) {
        return data.students as Student[];
      }
    } catch {
      // erro de rede
    }
    return [];
  },

  async addStudent(
    personalId: string,
    fullName: string,
    phone?: string,
    notes?: string
  ): Promise<{ success: boolean; student?: Student; error?: string }> {
    const trimmedPhone = phone?.trim() || '';
    const phoneDigits = trimmedPhone.replace(/\D/g, '');
    if (!trimmedPhone) {
      return { success: false, error: 'O telefone do aluno é obrigatório.' };
    }
    if (phoneDigits.length < 10) {
      return { success: false, error: 'Informe um telefone válido com DDD para o aluno (mínimo 10 dígitos).' };
    }

    try {
      const res = await apiFetch('/students', {
        method: 'POST',
        body: JSON.stringify({ personal_id: personalId, full_name: fullName, phone: trimmedPhone, notes })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success && data.student) {
        return { success: true, student: data.student as Student };
      }
      return { success: false, error: data.error || 'Erro ao salvar aluno.' };
    } catch {
      return { success: false, error: 'Sem conexão com o servidor.' };
    }
  },

  async updateStudent(id: string, fullName: string, phone?: string, notes?: string): Promise<boolean> {
    try {
      const res = await apiFetch('/students', {
        method: 'PUT',
        body: JSON.stringify({ id, full_name: fullName, phone, notes })
      });
      return res.ok;
    } catch {
      return false;
    }
  },

  async deleteStudent(id: string): Promise<boolean> {
    try {
      const res = await apiFetch(`/students?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
      return res.ok;
    } catch {
      return false;
    }
  },

  async toggleStudentVerification(id: string, isVerified: boolean): Promise<boolean> {
    try {
      const res = await apiFetch('/students?action=verify', {
        method: 'POST',
        body: JSON.stringify({ id, is_verified: isVerified })
      });
      return res.ok;
    } catch {
      return false;
    }
  },

  async verifyAllPersonalStudents(personalId: string): Promise<boolean> {
    try {
      const res = await apiFetch('/students?action=verify_all', {
        method: 'POST',
        body: JSON.stringify({ personal_id: personalId })
      });
      return res.ok;
    } catch {
      return false;
    }
  },

  async getRegistrations(personalId?: string): Promise<MonthlyRegistration[]> {
    const query = personalId ? `?personal_id=${encodeURIComponent(personalId)}` : '';
    try {
      const res = await apiFetch(`/registrations${query}`, { method: 'GET' });
      const data = await res.json().catch(() => ({}));
      if (res.ok && Array.isArray(data.registrations)) {
        return data.registrations as MonthlyRegistration[];
      }
    } catch {
      // erro de rede
    }
    return [];
  },

  async getRegistrationStudents(registrationId?: string): Promise<MonthlyRegistrationStudent[]> {
    const query = registrationId
      ? `?type=students&registration_id=${encodeURIComponent(registrationId)}`
      : '?type=students';
    try {
      const res = await apiFetch(`/registrations${query}`, { method: 'GET' });
      const data = await res.json().catch(() => ({}));
      if (res.ok && Array.isArray(data.registrationStudents)) {
        return data.registrationStudents as MonthlyRegistrationStudent[];
      }
    } catch {
      // erro de rede
    }
    return [];
  },

  async confirmRegistration(
    personalId: string,
    referenceMonth: string,
    studentIds: string[],
    notes?: string
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const res = await apiFetch('/registrations', {
        method: 'POST',
        body: JSON.stringify({
          personal_id: personalId,
          reference_month: referenceMonth,
          student_ids: studentIds,
          notes
        })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        return { success: true };
      }
      return { success: false, error: data.error || 'Erro ao confirmar competência.' };
    } catch {
      return { success: false, error: 'Sem conexão com o servidor.' };
    }
  },

  async getSettings(): Promise<SystemSettings> {
    try {
      const res = await apiFetch('/settings', { method: 'GET' });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.settings) {
        return data.settings as SystemSettings;
      }
    } catch {
      // erro de rede
    }
    return {
      ...MockStorageDatabase.getSettings(),
      active_competence: getCurrentCompetence()
    };
  },

  async updateSettings(settings: Partial<SystemSettings>): Promise<boolean> {
    try {
      const res = await apiFetch('/settings', {
        method: 'PUT',
        body: JSON.stringify(settings)
      });
      return res.ok;
    } catch {
      return false;
    }
  },

  async updatePaymentStatus(registrationId: string, status: 'pending' | 'paid'): Promise<boolean> {
    try {
      const res = await apiFetch('/registrations', {
        method: 'PUT',
        body: JSON.stringify({ id: registrationId, payment_status: status })
      });
      return res.ok;
    } catch {
      return false;
    }
  },

  async getRedemptions(personalId?: string): Promise<BenefitRedemption[]> {
    const query = personalId ? `?personal_id=${encodeURIComponent(personalId)}` : '';
    try {
      const res = await apiFetch(`/redemptions${query}`, { method: 'GET' });
      const data = await res.json().catch(() => ({}));
      if (res.ok && Array.isArray(data.redemptions)) {
        return data.redemptions as BenefitRedemption[];
      }
    } catch {
      // erro de rede
    }
    return [];
  },

  async createRedemption(data: {
    personal_id?: string;
    tier_id: string;
    reference_month: string;
  }): Promise<{
    success: boolean;
    redemption?: BenefitRedemption;
    updated_benefits_rules?: string;
    error?: string;
  }> {
    try {
      const res = await apiFetch('/redemptions', {
        method: 'POST',
        body: JSON.stringify(data)
      });
      const resData = await res.json().catch(() => ({}));
      if (res.ok && resData.success && resData.redemption) {
        return {
          success: true,
          redemption: resData.redemption as BenefitRedemption,
          updated_benefits_rules: resData.updated_benefits_rules
        };
      }
      return { success: false, error: resData.error || 'Erro ao resgatar benefício.' };
    } catch {
      return { success: false, error: 'Sem conexão com o servidor.' };
    }
  },

  async markRedemptionDelivered(idOrCode: string): Promise<boolean> {
    try {
      const res = await apiFetch('/redemptions', {
        method: 'PUT',
        body: JSON.stringify({ id_or_code: idOrCode })
      });
      return res.ok;
    } catch {
      return false;
    }
  },

  async reset(): Promise<boolean> {
    return false;
  }
};
