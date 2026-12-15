import { Profile, Student, MonthlyRegistration, MonthlyRegistrationStudent, SystemSettings, BenefitRedemption } from '../types';
import { MockStorageDatabase } from './mockDatabase';
import { supabase, isSupabaseConfigured } from './supabase';
import { getCurrentCompetence } from '../utils/dateUtils';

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
    const normalizeCref = (s?: string | null) =>
      (s || '').replace(/^\s*CREF[\s:\-]*/i, '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();

    if (isSupabaseConfigured && supabase) {
      const cleanCref = cref.trim().toUpperCase();
      let { data, error } = await supabase
        .from('profiles')
        .select('*')
        .ilike('cref', cleanCref)
        .maybeSingle();

      // Fallback para CREFs digitados com/sem traço, barra, prefixo "CREF " ou apenas dígitos únicos
      if (!data && !error) {
        const targetNorm = normalizeCref(cref);
        const targetDigits = cleanCref.replace(/\D/g, '');
        const { data: allProfiles } = await supabase.from('profiles').select('*');
        if (allProfiles && targetNorm) {
          data = allProfiles.find(p => normalizeCref(p.cref) === targetNorm) || null;
          if (!data && targetDigits.length >= 5) {
            const matches = allProfiles.filter(p => String(p.cref || '').replace(/\D/g, '') === targetDigits);
            if (matches.length === 1) data = matches[0];
          }
        }
      }

      if (error || !data) {
        return { success: false, error: 'CREF não encontrado no sistema.' };
      }
      if (data.password_hash !== password) {
        return { success: false, error: 'Senha incorreta para o CREF informado.' };
      }
      if (!data.is_active) {
        return { success: false, error: 'Este acesso está inativo na academia.' };
      }
      return { success: true, profile: data as Profile };
    }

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
      const profiles = MockStorageDatabase.getProfiles();
      const targetNorm = normalizeCref(cref);
      const found = profiles.find(p => normalizeCref(p.cref) === targetNorm);
      if (!found) return { success: false, error: 'CREF não encontrado no sistema.' };
      if (found.passwordHash && found.passwordHash !== password) {
        return { success: false, error: 'Senha incorreta para o CREF informado.' };
      }
      return { success: true, profile: found };
    }
  },

  async register(fullName: string, cref: string, password: string, phone?: string, email?: string): Promise<{ success: boolean; profile?: Profile; error?: string }> {
    const normalizeName = (s?: string | null) =>
      (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
    const normalizeCref = (s?: string | null) =>
      (s || '').replace(/^\s*CREF[\s:\-]*/i, '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
    const normalizeEmail = (s?: string | null) =>
      (s || '').trim().toLowerCase();
    const normalizePhone = (s?: string | null) => {
      const digits = (s || '').replace(/\D/g, '');
      if (digits.length > 11 && digits.startsWith('55')) return digits.slice(2);
      return digits;
    };

    const checkDuplicateProfile = (
      existingProfiles: Array<{ full_name?: string | null; cref?: string | null; email?: string | null; phone?: string | null }>
    ): string | null => {
      const targetCref = normalizeCref(cref);
      const targetEmail = normalizeEmail(email);
      const targetPhone = normalizePhone(phone);
      const targetName = normalizeName(fullName);

      for (const p of existingProfiles) {
        if (targetCref && normalizeCref(p.cref) === targetCref) {
          return 'Este número de CREF já está cadastrado no sistema. Faça login com sua conta existente.';
        }
        if (targetEmail && normalizeEmail(p.email) === targetEmail) {
          return 'Este endereço de e-mail já está cadastrado para outro personal trainer.';
        }
        if (targetPhone && normalizePhone(p.phone) === targetPhone) {
          return 'Este número de telefone/WhatsApp já está cadastrado para outro personal trainer.';
        }
        if (targetName && normalizeName(p.full_name) === targetName) {
          return 'Já existe um personal trainer cadastrado com este nome completo no sistema.';
        }
      }
      return null;
    };

    if (isSupabaseConfigured && supabase) {
      const cleanCref = cref.trim().toUpperCase();
      const { data: allProfiles, error: fetchErr } = await supabase
        .from('profiles')
        .select('id, full_name, cref, email, phone');

      if (fetchErr) {
        return { success: false, error: 'Erro ao validar dados no servidor. Tente novamente.' };
      }

      const duplicateError = checkDuplicateProfile(allProfiles || []);
      if (duplicateError) {
        return { success: false, error: duplicateError };
      }

      const id = `user-personal-${Date.now()}`;
      const newProfile = {
        id,
        full_name: fullName.trim(),
        cref: cleanCref,
        role: 'personal',
        phone: phone?.trim() || null,
        email: email?.trim().toLowerCase() || null,
        password_hash: password,
        is_active: true
      };

      const { data, error } = await supabase
        .from('profiles')
        .insert(newProfile)
        .select()
        .single();

      if (error) {
        return { success: false, error: 'Erro ao cadastrar personal no Supabase.' };
      }
      return { success: true, profile: data as Profile };
    }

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
      const duplicateError = checkDuplicateProfile(profiles);
      if (duplicateError) {
        return { success: false, error: duplicateError };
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
    if (isSupabaseConfigured && supabase) {
      const { data } = await supabase.from('profiles').select('*').order('full_name');
      if (data) return data as Profile[];
    }
    return fetchWithFallback<Profile[]>('/profiles', undefined, () => MockStorageDatabase.getProfiles());
  },

  async updateProfile(id: string, data: { phone?: string; email?: string }): Promise<boolean> {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.from('profiles').update({
        ...data,
        updated_at: new Date().toISOString()
      }).eq('id', id);
      return !error;
    }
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

  async updateOwnProfile(
    id: string,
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

    const normalizeName = (s?: string | null) =>
      (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
    const normalizeEmail = (s?: string | null) => (s || '').trim().toLowerCase();
    const normalizePhone = (s?: string | null) => {
      const d = (s || '').replace(/\D/g, '');
      return d.length > 11 && d.startsWith('55') ? d.slice(2) : d;
    };

    const findConflict = (
      profiles: Array<{ id: string; full_name?: string | null; email?: string | null; phone?: string | null }>
    ): string | null => {
      const targetName = normalizeName(cleanName);
      const targetEmail = normalizeEmail(cleanEmail);
      const targetPhone = normalizePhone(cleanPhone);

      for (const p of profiles) {
        if (p.id === id) continue;
        if (targetEmail && normalizeEmail(p.email) === targetEmail) {
          return 'Este endereço de e-mail já está em uso por outro personal trainer.';
        }
        if (targetPhone && normalizePhone(p.phone) === targetPhone) {
          return 'Este telefone/WhatsApp já está em uso por outro personal trainer.';
        }
        if (targetName && normalizeName(p.full_name) === targetName) {
          return 'Já existe outro personal trainer cadastrado com este nome completo.';
        }
      }
      return null;
    };

    if (isSupabaseConfigured && supabase) {
      const { data: allProfiles, error: fetchErr } = await supabase
        .from('profiles')
        .select('id, full_name, email, phone, password_hash');

      if (fetchErr || !allProfiles) {
        return { success: false, error: 'Erro ao validar dados no servidor.' };
      }

      const currentRecord = allProfiles.find(p => p.id === id);
      if (!currentRecord) {
        return { success: false, error: 'Cadastro não encontrado.' };
      }

      if (data.new_password) {
        if (!data.current_password || currentRecord.password_hash !== data.current_password) {
          return { success: false, error: 'A senha atual informada está incorreta.' };
        }
      }

      const conflict = findConflict(allProfiles);
      if (conflict) {
        return { success: false, error: conflict };
      }

      // Nunca inclui CREF nem role na atualização pelo próprio personal
      const payload: Record<string, any> = {
        full_name: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        updated_at: new Date().toISOString()
      };
      if (data.new_password) {
        payload.password_hash = data.new_password;
      }

      const { data: updated, error: updateErr } = await supabase
        .from('profiles')
        .update(payload)
        .eq('id', id)
        .select()
        .single();

      if (updateErr || !updated) {
        return { success: false, error: 'Erro ao salvar seus dados no Supabase.' };
      }
      return { success: true, profile: updated as Profile };
    }

    try {
      const res = await fetch(`${API_BASE}/profiles/${id}/self`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: cleanName,
          email: cleanEmail,
          phone: cleanPhone,
          current_password: data.current_password,
          new_password: data.new_password
        })
      });
      const resData = await res.json();
      if (res.ok && resData.success) {
        return { success: true, profile: resData.profile };
      }
      return { success: false, error: resData.error || 'Erro ao atualizar seus dados.' };
    } catch {
      const profiles = MockStorageDatabase.getProfiles();
      const current = profiles.find(p => p.id === id);
      if (!current) return { success: false, error: 'Cadastro não encontrado.' };
      if (data.new_password && current.passwordHash && current.passwordHash !== data.current_password) {
        return { success: false, error: 'A senha atual informada está incorreta.' };
      }
      const conflict = findConflict(profiles);
      if (conflict) return { success: false, error: conflict };

      const now = new Date().toISOString();
      const updatedProfile: Profile & { passwordHash?: string } = {
        ...current,
        full_name: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        updated_at: now,
        passwordHash: data.new_password ? data.new_password : current.passwordHash
      };
      MockStorageDatabase.saveProfiles(profiles.map(p => (p.id === id ? updatedProfile : p)));
      return { success: true, profile: updatedProfile };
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
      const res = await fetch(`${API_BASE}/password-reset/request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cref: cref.trim() })
      });
      const data = await res.json();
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
      const res = await fetch(`${API_BASE}/password-reset/confirm`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          challengeToken,
          code: code.trim(),
          newPassword
        })
      });
      const data = await res.json();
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

  async verifyPasswordReset(
    cref: string,
    contact: string
  ): Promise<{ success: boolean; profileId?: string; firstName?: string; cref?: string; error?: string }> {
    const normalizeCref = (s?: string | null) =>
      (s || '').replace(/^\s*CREF[\s:\-]*/i, '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
    const digitsOnly = (s?: string | null) => (s || '').replace(/\D/g, '');
    const normalizeEmail = (s?: string | null) => (s || '').trim().toLowerCase();
    const normalizePhone = (s?: string | null) => {
      const d = (s || '').replace(/\D/g, '');
      return d.length > 11 && d.startsWith('55') ? d.slice(2) : d;
    };

    const matchIdentity = (
      profiles: Array<{ id: string; full_name: string; cref: string; role: string; email?: string | null; phone?: string | null; is_active?: boolean }>
    ) => {
      const targetCrefNorm = normalizeCref(cref);
      const targetCrefDigits = digitsOnly(cref);
      const isEmailInput = contact.includes('@');
      const targetEmail = normalizeEmail(contact);
      const targetPhone = normalizePhone(contact);

      const contactMatches = (p: { email?: string | null; phone?: string | null }) => {
        if (isEmailInput) {
          return Boolean(targetEmail && normalizeEmail(p.email) === targetEmail);
        }
        return Boolean(targetPhone && targetPhone.length >= 8 && normalizePhone(p.phone) === targetPhone);
      };

      let matched = profiles.find(p => normalizeCref(p.cref) === targetCrefNorm);
      if (!matched && targetCrefDigits.length >= 5) {
        // Permite encontrar também caso tenha cadastrado sem UF (ex: 048456 vs 048456-G/MG) desde que o contato confira
        matched = profiles.find(p => digitsOnly(p.cref) === targetCrefDigits && contactMatches(p));
      }

      if (!matched) {
        return { success: false, error: 'CREF não encontrado no sistema. Confira o número digitado.' };
      }
      if (matched.role === 'admin') {
        return { success: false, error: 'Contas administrativas devem ser redefinidas diretamente pela gestão.' };
      }
      if (matched.is_active === false) {
        return { success: false, error: 'Este acesso está inativo na academia.' };
      }
      if (!contactMatches(matched)) {
        return {
          success: false,
          error: isEmailInput
            ? 'O e-mail informado não confere com o cadastrado para este CREF. Tente informar seu WhatsApp/telefone cadastrado ou peça suporte à coordenação.'
            : 'O telefone/WhatsApp informado não confere com o cadastrado para este CREF. Tente informar seu e-mail cadastrado ou peça suporte à coordenação.'
        };
      }

      return {
        success: true,
        profileId: matched.id,
        firstName: matched.full_name.split(' ')[0],
        cref: matched.cref
      };
    };

    if (isSupabaseConfigured && supabase) {
      const { data: profiles, error } = await supabase
        .from('profiles')
        .select('id, full_name, cref, role, email, phone, is_active');

      if (error || !profiles) {
        return { success: false, error: 'Erro ao consultar dados no servidor. Tente novamente.' };
      }
      return matchIdentity(profiles);
    }

    try {
      const res = await fetch(`${API_BASE}/auth/verify-reset`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cref, contact })
      });
      const data = await res.json();
      if (res.ok && data.success) return data;
      return { success: false, error: data.error || 'Dados não conferem.' };
    } catch {
      return matchIdentity(MockStorageDatabase.getProfiles());
    }
  },

  async resetPasswordWithVerification(
    cref: string,
    contact: string,
    newPassword: string
  ): Promise<{ success: boolean; error?: string }> {
    if (!newPassword || newPassword.length < 6) {
      return { success: false, error: 'A nova senha deve conter no mínimo 6 caracteres.' };
    }

    const verification = await this.verifyPasswordReset(cref, contact);
    if (!verification.success || !verification.profileId) {
      return { success: false, error: verification.error || 'Não foi possível validar seus dados.' };
    }

    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase
        .from('profiles')
        .update({
          password_hash: newPassword,
          updated_at: new Date().toISOString()
        })
        .eq('id', verification.profileId);

      if (error) {
        return { success: false, error: 'Erro ao salvar a nova senha no banco de dados.' };
      }
      return { success: true };
    }

    try {
      const res = await fetch(`${API_BASE}/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cref, contact, new_password: newPassword })
      });
      const data = await res.json();
      if (res.ok && data.success) return { success: true };
      return { success: false, error: data.error || 'Erro ao redefinir senha.' };
    } catch {
      const profiles = MockStorageDatabase.getProfiles();
      const updated = profiles.map(p =>
        p.id === verification.profileId
          ? { ...p, passwordHash: newPassword, updated_at: new Date().toISOString() }
          : p
      );
      MockStorageDatabase.saveProfiles(updated);
      return { success: true };
    }
  },

  async adminResetPersonalPassword(personalId: string, newPassword: string): Promise<{ success: boolean; error?: string }> {
    if (!newPassword || newPassword.length < 6) {
      return { success: false, error: 'A nova senha deve ter pelo menos 6 caracteres.' };
    }

    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase
        .from('profiles')
        .update({
          password_hash: newPassword,
          updated_at: new Date().toISOString()
        })
        .eq('id', personalId);

      if (error) {
        return { success: false, error: 'Erro ao atualizar senha no Supabase.' };
      }
      return { success: true };
    }

    try {
      const res = await fetch(`${API_BASE}/profiles/${personalId}/password`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: newPassword })
      });
      const data = await res.json();
      return res.ok && data.success
        ? { success: true }
        : { success: false, error: data.error || 'Erro ao redefinir senha.' };
    } catch {
      const profiles = MockStorageDatabase.getProfiles();
      const updated = profiles.map(p =>
        p.id === personalId ? { ...p, passwordHash: newPassword, updated_at: new Date().toISOString() } : p
      );
      MockStorageDatabase.saveProfiles(updated);
      return { success: true };
    }
  },

  async getStudents(personalId?: string): Promise<Student[]> {
    if (isSupabaseConfigured && supabase) {
      let q = supabase.from('students').select('*').eq('is_active', true);
      if (personalId) q = q.eq('personal_id', personalId);
      const { data } = await q.order('created_at', { ascending: false });
      if (data) return data as Student[];
    }
    const query = personalId ? `?personal_id=${personalId}` : '';
    return fetchWithFallback<Student[]>(`/students${query}`, undefined, () => {
      const all = MockStorageDatabase.getStudents().filter(s => s.is_active);
      return personalId ? all.filter(s => s.personal_id === personalId) : all;
    });
  },

  async addStudent(personalId: string, fullName: string, phone?: string, notes?: string): Promise<{ success: boolean; student?: Student; error?: string }> {
    const trimmedPhone = phone?.trim() || '';
    const phoneDigits = trimmedPhone.replace(/\D/g, '');
    if (!trimmedPhone) {
      return { success: false, error: 'O telefone do aluno é obrigatório.' };
    }
    if (phoneDigits.length < 10) {
      return { success: false, error: 'Informe um telefone válido com DDD para o aluno (mínimo 10 dígitos).' };
    }

    if (isSupabaseConfigured && supabase) {
      const id = `std-${Date.now()}`;
      const newStudent = {
        id,
        personal_id: personalId,
        full_name: fullName.trim(),
        phone: trimmedPhone,
        notes: notes?.trim() || null,
        is_verified: false,
        is_active: true
      };
      const { data, error } = await supabase.from('students').insert(newStudent).select().single();
      if (error) return { success: false, error: 'Erro ao salvar aluno no Supabase.' };
      return { success: true, student: data as Student };
    }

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
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.from('students').update({
        full_name: fullName.trim(),
        phone: phone?.trim() || null,
        notes: notes?.trim() || null,
        updated_at: new Date().toISOString()
      }).eq('id', id);
      return !error;
    }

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
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.from('students').update({ is_active: false }).eq('id', id);
      return !error;
    }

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
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.from('students').update({
        is_verified: isVerified,
        verified_at: isVerified ? new Date().toISOString() : null
      }).eq('id', id);
      return !error;
    }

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
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.from('students').update({
        is_verified: true,
        verified_at: new Date().toISOString()
      }).eq('personal_id', personalId);
      return !error;
    }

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
    if (isSupabaseConfigured && supabase) {
      let q = supabase.from('monthly_registrations').select('*');
      if (personalId) q = q.eq('personal_id', personalId);
      const { data } = await q.order('reference_month', { ascending: false });
      if (data) return data as MonthlyRegistration[];
    }

    const query = personalId ? `?personal_id=${personalId}` : '';
    return fetchWithFallback<MonthlyRegistration[]>(`/monthly_registrations${query}`, undefined, () => {
      const all = MockStorageDatabase.getRegistrations();
      return personalId ? all.filter(r => r.personal_id === personalId) : all;
    });
  },

  async getRegistrationStudents(registrationId?: string): Promise<MonthlyRegistrationStudent[]> {
    if (isSupabaseConfigured && supabase) {
      let q = supabase.from('monthly_registration_students').select('*');
      if (registrationId) q = q.eq('registration_id', registrationId);
      const { data } = await q;
      if (data) return data as MonthlyRegistrationStudent[];
    }

    const query = registrationId ? `?registration_id=${registrationId}` : '';
    return fetchWithFallback<MonthlyRegistrationStudent[]>(`/monthly_registration_students${query}`, undefined, () => {
      const all = MockStorageDatabase.getRegistrationStudents();
      return registrationId ? all.filter(r => r.registration_id === registrationId) : all;
    });
  },

  async confirmRegistration(personalId: string, referenceMonth: string, studentIds: string[], notes?: string): Promise<{ success: boolean; error?: string }> {
    if (isSupabaseConfigured && supabase) {
      const regId = `reg-${personalId}-${referenceMonth}`;
      const now = new Date().toISOString();

      // Filtra apenas alunos ativos reais para garantir contagem exata
      let activeStdList: { id: string; full_name: string }[] = [];
      if (studentIds.length > 0) {
        const { data: stdList } = await supabase
          .from('students')
          .select('id, full_name')
          .in('id', studentIds)
          .eq('is_active', true);
        if (stdList) activeStdList = stdList;
      }

      const { error: regErr } = await supabase.from('monthly_registrations').upsert({
        id: regId,
        personal_id: personalId,
        reference_month: referenceMonth,
        status: 'confirmed',
        student_count: activeStdList.length,
        confirmed_at: now,
        notes: notes || null,
        updated_at: now
      }, { onConflict: 'personal_id,reference_month' });

      if (regErr) return { success: false, error: 'Erro ao registrar competência no Supabase.' };

      // Limpar snapshots antigos deste registro
      await supabase.from('monthly_registration_students').delete().eq('registration_id', regId);

      // Inserir snapshots apenas dos alunos ativos selecionados
      if (activeStdList.length > 0) {
        const snapshots = activeStdList.map(s => ({
          id: `mrs-${regId}-${s.id}`,
          registration_id: regId,
          student_id: s.id,
          student_name_snapshot: s.full_name,
          created_at: now
        }));
        await supabase.from('monthly_registration_students').insert(snapshots);
      }
      return { success: true };
    }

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
      return { success: true };
    }
  },

  async getSettings(): Promise<SystemSettings> {
    const currentYM = getCurrentCompetence();
    let loadedSettings: SystemSettings | null = null;

    if (isSupabaseConfigured && supabase) {
      const { data } = await supabase.from('system_settings').select('*').limit(1).maybeSingle();
      if (data) {
        let rules = data.benefits_rules;
        if (rules !== null && typeof rules === 'object') {
          rules = JSON.stringify(rules);
        } else if (typeof rules === 'string') {
          // Normaliza caso tenha sido salvo como string JSON dentro de JSONB
          try {
            const parsed = JSON.parse(rules);
            if (parsed !== null && typeof parsed === 'object') {
              rules = JSON.stringify(parsed);
            }
          } catch {
            // mantém o valor original
          }
        }
        loadedSettings = {
          ...data,
          benefits_rules: rules
        } as SystemSettings;
      }
    }

    if (!loadedSettings) {
      loadedSettings = await fetchWithFallback<SystemSettings>('/system_settings', undefined, () => MockStorageDatabase.getSettings());
    }

    // Virada automática da competência quando o mês calendário avança
    if (!loadedSettings.active_competence || loadedSettings.active_competence < currentYM) {
      loadedSettings = {
        ...loadedSettings,
        active_competence: currentYM,
        updated_at: new Date().toISOString()
      };
      // Persiste em segundo plano no banco de dados
      this.updateSettings({ active_competence: currentYM }).catch(err =>
        console.error('Erro ao atualizar virada automática da competência:', err)
      );
    }

    return loadedSettings;
  },

  async updateSettings(settings: Partial<SystemSettings>): Promise<boolean> {
    if (isSupabaseConfigured && supabase) {
      const payload: Record<string, any> = {
        ...settings,
        updated_at: new Date().toISOString()
      };
      // Se benefits_rules vier como string JSON, converte para JSON real (array ou objeto) para o JSONB do Supabase
      if (typeof payload.benefits_rules === 'string') {
        try {
          const parsed = JSON.parse(payload.benefits_rules);
          if (parsed !== null && typeof parsed === 'object') {
            payload.benefits_rules = parsed;
          }
        } catch {
          // mantém como está
        }
      }
      const { error } = await supabase.from('system_settings').update(payload).eq('id', 'sys-001');
      return !error;
    }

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
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.from('monthly_registrations').update({
        payment_status: status,
        updated_at: new Date().toISOString()
      }).eq('id', registrationId);
      return !error;
    }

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

  async getRedemptions(personalId?: string): Promise<BenefitRedemption[]> {
    if (isSupabaseConfigured && supabase) {
      let q = supabase.from('benefit_redemptions').select('*');
      if (personalId) q = q.eq('personal_id', personalId);
      const { data } = await q.order('created_at', { ascending: false });
      if (data) return data as BenefitRedemption[];
    }

    const query = personalId ? `?personal_id=${personalId}` : '';
    return fetchWithFallback<BenefitRedemption[]>(`/benefit_redemptions${query}`, undefined, () => {
      const all = MockStorageDatabase.getRedemptions();
      return personalId ? all.filter(r => r.personal_id === personalId) : all;
    });
  },

  async createRedemption(data: {
    personal_id: string;
    personal_name?: string;
    personal_cref?: string;
    tier_id: string;
    reward_title: string;
    code: string;
    reference_month: string;
    is_recurrent: boolean;
  }): Promise<{ success: boolean; redemption?: BenefitRedemption; error?: string }> {
    const id = `red-${Date.now()}`;
    const now = new Date().toISOString();
    const newRed: BenefitRedemption = {
      id,
      ...data,
      status: 'pending',
      created_at: now
    };

    if (isSupabaseConfigured && supabase) {
      if (data.is_recurrent) {
        const { data: existing } = await supabase
          .from('benefit_redemptions')
          .select('id')
          .eq('personal_id', data.personal_id)
          .eq('tier_id', data.tier_id)
          .eq('reference_month', data.reference_month)
          .maybeSingle();
        if (existing) {
          return { success: false, error: 'Este benefício já foi resgatado neste mês.' };
        }
      } else {
        const { data: existing } = await supabase
          .from('benefit_redemptions')
          .select('id')
          .eq('personal_id', data.personal_id)
          .eq('tier_id', data.tier_id)
          .maybeSingle();
        if (existing) {
          return { success: false, error: 'Este benefício de conquista única já foi resgatado anteriormente.' };
        }
      }

      const { data: inserted, error } = await supabase
        .from('benefit_redemptions')
        .insert(newRed)
        .select()
        .single();
      if (!error && inserted) {
        return { success: true, redemption: inserted as BenefitRedemption };
      }
      if (error && (error.code === '23505' || String(error.message || '').toLowerCase().includes('duplicate'))) {
        return { success: false, error: 'CODE_ALREADY_USED' };
      }
    }

    try {
      const res = await fetch(`${API_BASE}/benefit_redemptions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newRed)
      });
      const resData = await res.json();
      if (res.ok && resData.success) {
        return { success: true, redemption: resData.redemption };
      }
      if (resData && resData.error) return { success: false, error: resData.error };
    } catch {
      // Fallback local
    }

    const list = MockStorageDatabase.getRedemptions();
    list.unshift(newRed);
    MockStorageDatabase.saveRedemptions(list);
    return { success: true, redemption: newRed };
  },

  async markRedemptionDelivered(idOrCode: string): Promise<boolean> {
    const now = new Date().toISOString();
    if (isSupabaseConfigured && supabase) {
      await supabase
        .from('benefit_redemptions')
        .update({ status: 'delivered', delivered_at: now })
        .or(`id.eq.${idOrCode},code.eq.${idOrCode}`);
    }

    try {
      const res = await fetch(`${API_BASE}/benefit_redemptions/${idOrCode}/deliver`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' }
      });
      if (res.ok) return true;
    } catch {
      // Fallback local
    }

    const list = MockStorageDatabase.getRedemptions().map(r =>
      (r.id === idOrCode || r.code === idOrCode)
        ? { ...r, status: 'delivered' as const, delivered_at: now }
        : r
    );
    MockStorageDatabase.saveRedemptions(list);
    return true;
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
