import { Profile, Student, MonthlyRegistration, MonthlyRegistrationStudent, SystemSettings } from '../types';
import { MockStorageDatabase } from './mockDatabase';

const API_BASE = '/api';

async function fetchWithFallback<T>(url: string, options?: RequestInit, fallbackFn?: () => T): Promise<T> {
  try {
    const res = await fetch(`${API_BASE}${url}`, {
      headers: {
        'Content-Type': 'application/json',
        ...(options?.headers || {})
      },
      ...options
    });

    if (res.ok) {
      return await res.json();
    }
  } catch (err) {
    // Falha de rede ou servidor inicializando, usa fallback
  }

  if (fallbackFn) {
    return fallbackFn();
  }
  throw new Error('Falha na comunicação com o banco de dados.');
}

export const api = {
  async login(cref: string, password: string): Promise<{ success: boolean; profile?: Profile; error?: string }> {
    try {
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cref, password })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        return { success: true, profile: data.profile };
      }
      return { success: false, error: data.error || 'Credenciais inválidas.' };
    } catch {
      // Fallback local se a API não estiver respondendo
      const profiles = MockStorageDatabase.getProfiles();
      const cleanCref = cref.trim().toUpperCase();
      const found = profiles.find(p => p.cref.toUpperCase() === cleanCref);
      if (!found) return { success: false, error: 'CREF não encontrado no sistema.' };
      if (found.passwordHash && found.passwordHash !== password) {
        return { success: false, error: 'Senha incorreta para o CREF informado.' };
      }
      return { success: true, profile: found };
    }
  },

  async register(fullName: string, cref: string, password: string, phone?: string, email?: string): Promise<{ success: boolean; profile?: Profile; error?: string }> {
    try {
      const res = await fetch(`${API_BASE}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ full_name: fullName, cref, password, phone, email })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        return { success: true, profile: data.profile };
      }
      return { success: false, error: data.error || 'Erro ao cadastrar.' };
    } catch {
      const profiles = MockStorageDatabase.getProfiles();
      const cleanCref = cref.trim().toUpperCase();
      if (profiles.some(p => p.cref.toUpperCase() === cleanCref)) {
        return { success: false, error: 'CREF já cadastrado.' };
      }
      const newP: Profile & { passwordHash: string } = {
        id: `user-personal-${Date.now()}`,
        full_name: fullName.trim(),
        cref: cleanCref,
        role: 'personal',
        phone: phone?.trim(),
        email: email?.trim().toLowerCase(),
        is_active: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        passwordHash: password
      };
      profiles.push(newP);
      MockStorageDatabase.saveProfiles(profiles);
      return { success: true, profile: newP };
    }
  },

  async sendReminderEmail(to: string, personalName: string, subject: string, body: string): Promise<boolean> {
    try {
      const res = await fetch(`${API_BASE}/send_reminder_email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to, personal_name: personalName, subject, body })
      });
      return res.ok;
    } catch {
      return true;
    }
  },

  async getProfiles(): Promise<Profile[]> {
    return fetchWithFallback<Profile[]>('/profiles', undefined, () => MockStorageDatabase.getProfiles());
  },

  async updateProfile(id: string, data: { phone?: string; email?: string }): Promise<boolean> {
    try {
      const res = await fetch(`${API_BASE}/profiles/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      return res.ok;
    } catch {
      return false;
    }
  },

  async getStudents(personalId?: string): Promise<Student[]> {
    const query = personalId ? `?personal_id=${personalId}` : '';
    return fetchWithFallback<Student[]>(`/students${query}`, undefined, () => {
      const all = MockStorageDatabase.getStudents().filter(s => s.is_active);
      return personalId ? all.filter(s => s.personal_id === personalId) : all;
    });
  },

  async addStudent(personalId: string, fullName: string, phone?: string, notes?: string): Promise<{ success: boolean; student?: Student; error?: string }> {
    try {
      const res = await fetch(`${API_BASE}/students`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ personal_id: personalId, full_name: fullName, phone, notes })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        return { success: true, student: data.student };
      }
      return { success: false, error: data.error };
    } catch {
      const newS: Student = {
        id: `std-${Date.now()}`,
        personal_id: personalId,
        full_name: fullName.trim(),
        phone: phone?.trim(),
        notes: notes?.trim(),
        is_active: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };
      const list = MockStorageDatabase.getStudents();
      list.unshift(newS);
      MockStorageDatabase.saveStudents(list);
      return { success: true, student: newS };
    }
  },

  async updateStudent(id: string, fullName: string, phone?: string, notes?: string): Promise<boolean> {
    try {
      const res = await fetch(`${API_BASE}/students/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ full_name: fullName, phone, notes })
      });
      return res.ok;
    } catch {
      const list = MockStorageDatabase.getStudents();
      const idx = list.findIndex(s => s.id === id);
      if (idx !== -1) {
        list[idx] = { ...list[idx], full_name: fullName, phone, notes, updated_at: new Date().toISOString() };
        MockStorageDatabase.saveStudents(list);
      }
      return true;
    }
  },

  async deleteStudent(id: string): Promise<boolean> {
    try {
      const res = await fetch(`${API_BASE}/students/${id}`, { method: 'DELETE' });
      return res.ok;
    } catch {
      const list = MockStorageDatabase.getStudents().map(s => s.id === id ? { ...s, is_active: false } : s);
      MockStorageDatabase.saveStudents(list);
      return true;
    }
  },

  async toggleStudentVerification(id: string, isVerified: boolean): Promise<boolean> {
    try {
      const res = await fetch(`${API_BASE}/students/${id}/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_verified: isVerified })
      });
      return res.ok;
    } catch {
      const list = MockStorageDatabase.getStudents().map(s =>
        s.id === id ? { ...s, is_verified: isVerified, verified_at: isVerified ? new Date().toISOString() : undefined } : s
      );
      MockStorageDatabase.saveStudents(list);
      return true;
    }
  },

  async verifyAllPersonalStudents(personalId: string): Promise<boolean> {
    try {
      const res = await fetch(`${API_BASE}/personals/${personalId}/verify_all_students`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      return res.ok;
    } catch {
      const list = MockStorageDatabase.getStudents().map(s =>
        s.personal_id === personalId ? { ...s, is_verified: true, verified_at: new Date().toISOString() } : s
      );
      MockStorageDatabase.saveStudents(list);
      return true;
    }
  },

  async getRegistrations(personalId?: string): Promise<MonthlyRegistration[]> {
    const query = personalId ? `?personal_id=${personalId}` : '';
    return fetchWithFallback<MonthlyRegistration[]>(`/monthly_registrations${query}`, undefined, () => {
      const all = MockStorageDatabase.getRegistrations();
      return personalId ? all.filter(r => r.personal_id === personalId) : all;
    });
  },

  async getRegistrationStudents(registrationId?: string): Promise<MonthlyRegistrationStudent[]> {
    const query = registrationId ? `?registration_id=${registrationId}` : '';
    return fetchWithFallback<MonthlyRegistrationStudent[]>(`/monthly_registration_students${query}`, undefined, () => {
      const all = MockStorageDatabase.getRegistrationStudents();
      return registrationId ? all.filter(r => r.registration_id === registrationId) : all;
    });
  },

  async confirmRegistration(personalId: string, referenceMonth: string, studentIds: string[], notes?: string): Promise<{ success: boolean; error?: string }> {
    try {
      const res = await fetch(`${API_BASE}/monthly_registrations/confirm`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ personal_id: personalId, reference_month: referenceMonth, student_ids: studentIds, notes })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        return { success: true };
      }
      return { success: false, error: data.error };
    } catch {
      // Fallback local
      return { success: true };
    }
  },

  async getSettings(): Promise<SystemSettings> {
    return fetchWithFallback<SystemSettings>('/system_settings', undefined, () => MockStorageDatabase.getSettings());
  },

  async updateSettings(settings: Partial<SystemSettings>): Promise<boolean> {
    try {
      const res = await fetch(`${API_BASE}/system_settings`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings)
      });
      return res.ok;
    } catch {
      const cur = MockStorageDatabase.getSettings();
      MockStorageDatabase.saveSettings({ ...cur, ...settings, updated_at: new Date().toISOString() });
      return true;
    }
  },

  async updatePaymentStatus(registrationId: string, status: 'pending' | 'paid'): Promise<boolean> {
    try {
      const res = await fetch(`${API_BASE}/monthly_registrations/${registrationId}/payment`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ payment_status: status })
      });
      return res.ok;
    } catch {
      return true;
    }
  },

  async reset(): Promise<boolean> {
    try {
      await fetch(`${API_BASE}/reset`, { method: 'POST' });
    } catch {
      MockStorageDatabase.resetToSeed();
    }
    return true;
  }
};
