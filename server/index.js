import crypto from 'node:crypto';
import express from 'express';
import cors from 'cors';
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  normalizeCref as normalizeCrefUtil,
  maskEmail,
  isEmailSenderConfigured,
  createChallengeToken,
  verifyChallengeToken,
  sendResetCodeEmail
} from '../api/_shared/resetHelper.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

// Garante que o diretório de dados existe
const dataDir = path.join(__dirname, '../data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'garden_gold.db');
const db = new DatabaseSync(dbPath);

console.log(`[Banco de Dados] Conectado ao SQLite Real em: ${dbPath}`);

// ==============================================================================
// 1. INICIALIZAÇÃO DO SCHEMA REAL NO SQLITE
// ==============================================================================

db.exec(`
  CREATE TABLE IF NOT EXISTS profiles (
    id TEXT PRIMARY KEY,
    full_name TEXT NOT NULL,
    cref TEXT UNIQUE NOT NULL,
    role TEXT NOT NULL DEFAULT 'personal',
    phone TEXT,
    password_hash TEXT NOT NULL,
    is_active INTEGER DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS students (
    id TEXT PRIMARY KEY,
    personal_id TEXT NOT NULL,
    full_name TEXT NOT NULL,
    phone TEXT,
    notes TEXT,
    is_active INTEGER DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY(personal_id) REFERENCES profiles(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS system_settings (
    id TEXT PRIMARY KEY,
    active_competence TEXT NOT NULL,
    submission_start_day INTEGER DEFAULT 1,
    submission_end_day INTEGER DEFAULT 10,
    is_period_open INTEGER DEFAULT 1,
    academy_name TEXT DEFAULT 'Garden Gold Academia',
    contact_email TEXT DEFAULT 'contato@gardengold.com.br',
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS monthly_registrations (
    id TEXT PRIMARY KEY,
    personal_id TEXT NOT NULL,
    reference_month TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'draft',
    student_count INTEGER DEFAULT 0,
    confirmed_at TEXT,
    notes TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE(personal_id, reference_month),
    FOREIGN KEY(personal_id) REFERENCES profiles(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS monthly_registration_students (
    id TEXT PRIMARY KEY,
    registration_id TEXT NOT NULL,
    student_id TEXT,
    student_name_snapshot TEXT NOT NULL,
    created_at TEXT NOT NULL,
    UNIQUE(registration_id, student_id),
    FOREIGN KEY(registration_id) REFERENCES monthly_registrations(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS benefit_redemptions (
    id TEXT PRIMARY KEY,
    personal_id TEXT NOT NULL,
    personal_name TEXT,
    personal_cref TEXT,
    tier_id TEXT NOT NULL,
    reward_title TEXT NOT NULL,
    code TEXT NOT NULL UNIQUE,
    reference_month TEXT NOT NULL,
    is_recurrent INTEGER NOT NULL DEFAULT 1,
    status TEXT NOT NULL DEFAULT 'pending',
    created_at TEXT NOT NULL,
    delivered_at TEXT,
    FOREIGN KEY(personal_id) REFERENCES profiles(id) ON DELETE CASCADE
  );
`);

// Migrações e Colunas Adicionais (Segurança e Finanças)
try { db.exec('ALTER TABLE system_settings ADD COLUMN fee_per_student REAL DEFAULT 50.00;'); } catch(e) {}
try { db.exec('ALTER TABLE system_settings ADD COLUMN pix_key TEXT DEFAULT "financeiro@gardengold.com.br";'); } catch(e) {}
try { db.exec('ALTER TABLE system_settings ADD COLUMN whatsapp_reminder_template TEXT DEFAULT "Olá {nome}! Passando para lembrar da atualização da sua lista de alunos de {competencia} no Portal da {academia}. O prazo limite é até o dia {dia_limite}. Qualquer dúvida, conte conosco!";'); } catch(e) {}
try { db.exec("ALTER TABLE system_settings ADD COLUMN email_reminder_subject TEXT DEFAULT '[Garden Gold Academia] Lembrete: Atualização da relação de alunos ({competencia})';"); } catch(e) {}
try { db.exec("ALTER TABLE system_settings ADD COLUMN email_reminder_template TEXT DEFAULT 'Olá {nome}!\n\nPassando para lembrar que o prazo para atualização da sua lista de alunos atendidos referente a {competencia} na {academia} encerra no dia {dia_limite}.\n\nPara atualizar ou confirmar seus alunos, acesse o portal:\n{link_portal}\n\nQualquer dúvida, conte com a coordenação.\n\nAtenciosamente,\nCoordenação • {academia}';"); } catch(e) {}
try { db.exec('ALTER TABLE monthly_registrations ADD COLUMN payment_status TEXT DEFAULT "pending";'); } catch(e) {}
try { db.exec('ALTER TABLE profiles ADD COLUMN cref_expiry TEXT DEFAULT "2027-12-31";'); } catch(e) {}
try { db.exec('ALTER TABLE profiles ADD COLUMN email TEXT;'); } catch(e) {}
try { db.exec('ALTER TABLE students ADD COLUMN is_verified INTEGER DEFAULT 0;'); } catch(e) {}
try { db.exec('ALTER TABLE students ADD COLUMN verified_at TEXT;'); } catch(e) {}
try { db.exec('ALTER TABLE system_settings ADD COLUMN benefits_enabled INTEGER DEFAULT 1;'); } catch(e) {}
try { db.exec('ALTER TABLE system_settings ADD COLUMN benefits_title TEXT DEFAULT "Programa de Benefícios & Metas";'); } catch(e) {}
try { db.exec('ALTER TABLE system_settings ADD COLUMN benefits_rules TEXT;'); } catch(e) {}
try { db.exec('ALTER TABLE system_settings ADD COLUMN benefits_mystery_mode INTEGER DEFAULT 1;'); } catch(e) {}

// ==============================================================================
// 2. SEED DE DADOS INICIAIS DA ACADEMIA
// ==============================================================================

function seedDatabase() {
  const profileCount = db.prepare('SELECT COUNT(*) as count FROM profiles').get();
  if (profileCount.count === 0) {
    console.log('[Banco de Dados] Criando registros iniciais do sistema...');

    // Inserir configurações do sistema
    const insertSettings = db.prepare(`
      INSERT INTO system_settings (id, active_competence, submission_start_day, submission_end_day, is_period_open, academy_name, contact_email, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertSettings.run(
      'sys-001',
      '2026-11',
      1,
      10,
      1,
      'Garden Gold Academia',
      'contato@gardengold.com.br',
      new Date().toISOString()
    );

    // Inserir perfil de Administrador padrão da Garden Gold
    const insertProfile = db.prepare(`
      INSERT INTO profiles (id, full_name, cref, role, phone, password_hash, is_active, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    insertProfile.run(
      'user-admin-01',
      'Administração Garden Gold',
      'ADMIN-001',
      'admin',
      '(11) 98765-4321',
      'admin123',
      1,
      new Date().toISOString(),
      new Date().toISOString()
    );

    console.log('[Banco de Dados] Sistema inicializado limpo com conta administradora.');
  }
}

seedDatabase();

// ==============================================================================
// 3. ROTAS DA API REST DO BANCO DE DADOS
// ==============================================================================

// Login por CREF
app.post('/api/auth/login', (req, res) => {
  const { cref, password } = req.body;
  if (!cref || !password) {
    return res.status(400).json({ success: false, error: 'CREF e senha são obrigatórios.' });
  }

  const normalizeCref = (s) => (s || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  const cleanCref = cref.trim().toUpperCase();
  let user = db.prepare('SELECT * FROM profiles WHERE UPPER(cref) = ?').get(cleanCref);
  if (!user) {
    const targetNorm = normalizeCref(cref);
    const all = db.prepare('SELECT * FROM profiles').all();
    user = all.find(p => normalizeCref(p.cref) === targetNorm);
  }

  if (!user) {
    return res.status(401).json({ success: false, error: 'CREF não encontrado no sistema da academia.' });
  }

  if (user.password_hash !== password) {
    return res.status(401).json({ success: false, error: 'Senha incorreta para o CREF informado.' });
  }

  if (!user.is_active) {
    return res.status(403).json({ success: false, error: 'Este acesso está inativo na academia.' });
  }

  const { password_hash, ...profileSafe } = user;
  profileSafe.is_active = Boolean(profileSafe.is_active);
  res.json({ success: true, profile: profileSafe });
});

function findProfileForReset(cref, contact) {
  const normalizeCref = (s) => (s || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  const digitsOnly = (s) => (s || '').replace(/\D/g, '');
  const normalizeEmail = (s) => (s || '').trim().toLowerCase();
  const normalizePhone = (s) => {
    const d = (s || '').replace(/\D/g, '');
    return d.length > 11 && d.startsWith('55') ? d.slice(2) : d;
  };

  const all = db.prepare('SELECT id, full_name, cref, role, email, phone, is_active FROM profiles').all();
  const targetCrefNorm = normalizeCref(cref);
  const targetCrefDigits = digitsOnly(cref);
  const isEmailInput = String(contact || '').includes('@');
  const targetEmail = normalizeEmail(contact);
  const targetPhone = normalizePhone(contact);

  const contactMatches = (p) => {
    if (isEmailInput) return Boolean(targetEmail && normalizeEmail(p.email) === targetEmail);
    return Boolean(targetPhone && targetPhone.length >= 8 && normalizePhone(p.phone) === targetPhone);
  };

  let matched = all.find(p => normalizeCref(p.cref) === targetCrefNorm);
  if (!matched && targetCrefDigits.length >= 5) {
    matched = all.find(p => digitsOnly(p.cref) === targetCrefDigits && contactMatches(p));
  }
  if (!matched) return { error: 'CREF não encontrado no sistema.', status: 404 };
  if (matched.role === 'admin') return { error: 'Contas administrativas devem ser redefinidas pela gestão.', status: 403 };
  if (!matched.is_active) return { error: 'Este acesso está inativo na academia.', status: 403 };
  if (!contactMatches(matched)) return { error: 'E-mail ou telefone não confere com o cadastrado para este CREF.', status: 400 };
  return { matched };
}

app.post('/api/auth/verify-reset', (req, res) => {
  const { cref, contact } = req.body;
  const result = findProfileForReset(cref, contact);
  if (result.error) return res.status(result.status).json({ success: false, error: result.error });
  return res.json({
    success: true,
    profileId: result.matched.id,
    firstName: result.matched.full_name.split(' ')[0],
    cref: result.matched.cref
  });
});

app.post('/api/auth/reset-password', (req, res) => {
  const { cref, contact, new_password } = req.body;
  if (!new_password || String(new_password).length < 6) {
    return res.status(400).json({ success: false, error: 'A nova senha deve conter no mínimo 6 caracteres.' });
  }
  const result = findProfileForReset(cref, contact);
  if (result.error) return res.status(result.status).json({ success: false, error: result.error });
  db.prepare('UPDATE profiles SET password_hash = ?, updated_at = ? WHERE id = ?')
    .run(String(new_password), new Date().toISOString(), result.matched.id);
  return res.json({ success: true });
});

app.post('/api/password-reset/request', async (req, res) => {
  const { cref } = req.body || {};
  if (!cref || !String(cref).trim()) {
    return res.status(400).json({ success: false, error: 'Informe o número do seu CREF.' });
  }
  if (!isEmailSenderConfigured()) {
    return res.status(503).json({
      success: false,
      errorCode: 'EMAIL_NOT_CONFIGURED',
      error: 'O envio automático de e-mail ainda não foi ativado no servidor da academia. Solicite à coordenação para redefinir sua senha.'
    });
  }

  const targetNorm = normalizeCrefUtil(cref);
  const all = db.prepare('SELECT id, full_name, cref, role, email, is_active FROM profiles').all();
  let profile = all.find(p => normalizeCrefUtil(p.cref) === targetNorm);
  if (!profile) {
    const targetDigits = String(cref).replace(/\D/g, '');
    if (targetDigits.length >= 5) {
      const matches = all.filter(p => String(p.cref || '').replace(/\D/g, '') === targetDigits);
      if (matches.length === 1) profile = matches[0];
    }
  }

  if (!profile) {
    return res.status(404).json({ success: false, error: 'CREF não encontrado no sistema. Confira o número digitado.' });
  }
  if (profile.role === 'admin') {
    return res.status(403).json({ success: false, error: 'Contas administrativas devem ser redefinidas diretamente pela gestão.' });
  }
  if (!profile.is_active) {
    return res.status(403).json({ success: false, error: 'Este acesso está inativo na academia.' });
  }
  if (!profile.email || !String(profile.email).includes('@')) {
    return res.status(400).json({ success: false, error: 'Esta conta não possui um e-mail válido cadastrado.' });
  }

  try {
    const code = String(crypto.randomInt(100000, 1000000));
    const challengeToken = createChallengeToken({
      profileId: profile.id,
      cref: profile.cref,
      code,
      ttlMinutes: 15
    });
    await sendResetCodeEmail({
      to: String(profile.email).trim(),
      personalName: profile.full_name,
      cref: profile.cref,
      code
    });
    return res.json({
      success: true,
      challengeToken,
      maskedEmail: maskEmail(profile.email),
      firstName: String(profile.full_name || 'Personal').split(' ')[0]
    });
  } catch (err) {
    console.error('Erro ao enviar código localmente:', err);
    return res.status(500).json({ success: false, error: 'Erro ao enviar e-mail de verificação.' });
  }
});

app.post('/api/password-reset/confirm', (req, res) => {
  const { challengeToken, code, newPassword } = req.body || {};
  if (!challengeToken || !code) {
    return res.status(400).json({ success: false, error: 'Informe o código de 6 dígitos.' });
  }
  if (!newPassword || String(newPassword).length < 6) {
    return res.status(400).json({ success: false, error: 'A nova senha deve conter no mínimo 6 caracteres.' });
  }
  const check = verifyChallengeToken(challengeToken, String(code).trim());
  if (!check.valid || !check.profileId) {
    return res.status(400).json({ success: false, error: check.error || 'Código inválido.' });
  }
  db.prepare('UPDATE profiles SET password_hash = ?, updated_at = ? WHERE id = ?')
    .run(String(newPassword), new Date().toISOString(), check.profileId);
  return res.json({ success: true });
});

// Cadastro de Personal
app.post('/api/auth/register', (req, res) => {
  const { full_name, cref, password, phone, email } = req.body;
  if (!full_name || !full_name.trim() || !cref || !cref.trim() || !password) {
    return res.status(400).json({ success: false, error: 'Campos obrigatórios ausentes: Nome completo, CREF e Senha.' });
  }

  if (!email || !email.trim()) {
    return res.status(400).json({ success: false, error: 'O cadastro de e-mail é obrigatório.' });
  }

  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail.includes('@') || !cleanEmail.includes('.')) {
    return res.status(400).json({ success: false, error: 'Por favor, informe um endereço de e-mail válido.' });
  }

  if (!phone || !phone.trim()) {
    return res.status(400).json({ success: false, error: 'O cadastro de telefone / WhatsApp é obrigatório.' });
  }

  const cleanPhone = phone.trim();
  if (cleanPhone.replace(/\D/g, '').length < 10) {
    return res.status(400).json({ success: false, error: 'Telefone inválido. Informe o número com DDD (mínimo 10 dígitos).' });
  }

  const cleanCref = cref.trim().toUpperCase();
  const normalizeName = (s) =>
    (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
  const normalizeCref = (s) =>
    (s || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  const normalizePhone = (s) => {
    const digits = (s || '').replace(/\D/g, '');
    if (digits.length > 11 && digits.startsWith('55')) return digits.slice(2);
    return digits;
  };

  const allProfiles = db.prepare('SELECT id, full_name, cref, email, phone FROM profiles').all();
  const targetCref = normalizeCref(cleanCref);
  const targetPhone = normalizePhone(cleanPhone);
  const targetName = normalizeName(full_name);

  for (const p of allProfiles) {
    if (targetCref && normalizeCref(p.cref) === targetCref) {
      return res.status(409).json({ success: false, error: 'Este número de CREF já está cadastrado no sistema. Faça login com sua conta existente.' });
    }
    if (cleanEmail && (p.email || '').trim().toLowerCase() === cleanEmail) {
      return res.status(409).json({ success: false, error: 'Este endereço de e-mail já está cadastrado para outro personal trainer.' });
    }
    if (targetPhone && normalizePhone(p.phone) === targetPhone) {
      return res.status(409).json({ success: false, error: 'Este número de telefone/WhatsApp já está cadastrado para outro personal trainer.' });
    }
    if (targetName && normalizeName(p.full_name) === targetName) {
      return res.status(409).json({ success: false, error: 'Já existe um personal trainer cadastrado com este nome completo no sistema.' });
    }
  }

  const id = `user-personal-${Date.now()}`;
  const now = new Date().toISOString();

  const insert = db.prepare(`
    INSERT INTO profiles (id, full_name, cref, role, phone, email, password_hash, is_active, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
  `);

  insert.run(id, full_name.trim(), cleanCref, 'personal', cleanPhone, cleanEmail, password, now, now);

  const profile = {
    id,
    full_name: full_name.trim(),
    cref: cleanCref,
    role: 'personal',
    phone: cleanPhone,
    email: cleanEmail,
    is_active: true,
    created_at: now,
    updated_at: now
  };

  res.status(201).json({ success: true, profile });
});

// Listar todos os perfis
app.get('/api/profiles', (req, res) => {
  const profiles = db.prepare('SELECT id, full_name, cref, role, phone, email, is_active, created_at, updated_at FROM profiles').all();
  res.json(profiles.map(p => ({ ...p, is_active: Boolean(p.is_active) })));
});

// Atualizar dados de contato do perfil
app.put('/api/profiles/:id', (req, res) => {
  const { id } = req.params;
  const { phone, email } = req.body;
  const now = new Date().toISOString();

  db.prepare(`
    UPDATE profiles
    SET phone = COALESCE(?, phone), email = COALESCE(?, email), updated_at = ?
    WHERE id = ?
  `).run(phone !== undefined ? phone : null, email !== undefined ? email : null, now, id);

  res.json({ success: true });
});

// Atualização dos dados cadastrais pelo próprio personal (CREF bloqueado)
app.put('/api/profiles/:id/self', (req, res) => {
  const { id } = req.params;
  const { full_name, email, phone, current_password, new_password } = req.body || {};

  const cleanName = String(full_name || '').trim();
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanPhone = String(phone || '').trim();

  if (!cleanName) {
    return res.status(400).json({ success: false, error: 'Informe seu nome completo.' });
  }
  if (!cleanEmail || !cleanEmail.includes('@') || !cleanEmail.includes('.')) {
    return res.status(400).json({ success: false, error: 'Informe um e-mail válido.' });
  }
  if (!cleanPhone || cleanPhone.replace(/\D/g, '').length < 10) {
    return res.status(400).json({ success: false, error: 'Informe um telefone/WhatsApp válido com DDD.' });
  }
  if (new_password && String(new_password).length < 6) {
    return res.status(400).json({ success: false, error: 'A nova senha deve ter no mínimo 6 caracteres.' });
  }

  const current = db.prepare('SELECT * FROM profiles WHERE id = ?').get(id);
  if (!current) {
    return res.status(404).json({ success: false, error: 'Perfil não encontrado.' });
  }
  if (new_password && current.password_hash !== String(current_password || '')) {
    return res.status(400).json({ success: false, error: 'A senha atual informada está incorreta.' });
  }

  const normalizeName = (s) =>
    (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
  const normalizePhone = (s) => {
    const d = (s || '').replace(/\D/g, '');
    return d.length > 11 && d.startsWith('55') ? d.slice(2) : d;
  };

  const others = db.prepare('SELECT id, full_name, email, phone FROM profiles WHERE id != ?').all(id);
  for (const p of others) {
    if ((p.email || '').trim().toLowerCase() === cleanEmail) {
      return res.status(409).json({ success: false, error: 'Este e-mail já está em uso por outro personal.' });
    }
    if (normalizePhone(p.phone) === normalizePhone(cleanPhone)) {
      return res.status(409).json({ success: false, error: 'Este telefone/WhatsApp já está em uso por outro personal.' });
    }
    if (normalizeName(p.full_name) === normalizeName(cleanName)) {
      return res.status(409).json({ success: false, error: 'Já existe outro personal cadastrado com este nome completo.' });
    }
  }

  const now = new Date().toISOString();
  if (new_password) {
    db.prepare(`
      UPDATE profiles
      SET full_name = ?, email = ?, phone = ?, password_hash = ?, updated_at = ?
      WHERE id = ?
    `).run(cleanName, cleanEmail, cleanPhone, String(new_password), now, id);
  } else {
    db.prepare(`
      UPDATE profiles
      SET full_name = ?, email = ?, phone = ?, updated_at = ?
      WHERE id = ?
    `).run(cleanName, cleanEmail, cleanPhone, now, id);
  }

  const updated = db.prepare('SELECT id, full_name, cref, role, phone, email, is_active, created_at, updated_at FROM profiles WHERE id = ?').get(id);
  res.json({ success: true, profile: { ...updated, is_active: Boolean(updated.is_active) } });
});

// Redefinir senha pelo administrador
app.put('/api/profiles/:id/password', (req, res) => {
  const { id } = req.params;
  const { password } = req.body;
  if (!password || String(password).length < 6) {
    return res.status(400).json({ success: false, error: 'A senha deve ter no mínimo 6 caracteres.' });
  }
  db.prepare('UPDATE profiles SET password_hash = ?, updated_at = ? WHERE id = ?')
    .run(String(password), new Date().toISOString(), id);
  res.json({ success: true });
});

// Obter Alunos (com filtro opcional por personal_id)
app.get('/api/students', (req, res) => {
  const { personal_id } = req.query;
  let query = 'SELECT * FROM students WHERE is_active = 1';
  let params = [];

  if (personal_id) {
    query += ' AND personal_id = ?';
    params.push(personal_id);
  }

  query += ' ORDER BY created_at DESC';
  const students = db.prepare(query).all(...params);
  res.json(students.map(s => ({ ...s, is_active: Boolean(s.is_active), is_verified: Boolean(s.is_verified) })));
});

// Alternar / Atualizar validação do aluno pela coordenação da academia
app.post('/api/students/:id/verify', (req, res) => {
  const { id } = req.params;
  const { is_verified } = req.body;
  const now = new Date().toISOString();

  db.prepare(`
    UPDATE students 
    SET is_verified = ?, verified_at = ?, updated_at = ?
    WHERE id = ?
  `).run(is_verified ? 1 : 0, is_verified ? now : null, now, id);

  res.json({ success: true, is_verified: Boolean(is_verified) });
});

// Validar todos os alunos de um determinado Personal Trainer
app.post('/api/personals/:personalId/verify_all_students', (req, res) => {
  const { personalId } = req.params;
  const now = new Date().toISOString();

  db.prepare(`
    UPDATE students
    SET is_verified = 1, verified_at = ?, updated_at = ?
    WHERE personal_id = ?
  `).run(now, now, personalId);

  res.json({ success: true });
});

function validateStudentPhone(phone) {
  const trimmed = typeof phone === 'string' ? phone.trim() : '';
  const digits = trimmed.replace(/\D/g, '');
  if (!trimmed || digits.length < 10) {
    return null;
  }
  return trimmed;
}

// Adicionar Aluno
app.post('/api/students', (req, res) => {
  const { personal_id, full_name, phone, notes } = req.body;
  if (!personal_id || !full_name || !full_name.trim()) {
    return res.status(400).json({ success: false, error: 'personal_id e full_name são obrigatórios.' });
  }

  const validPhone = validateStudentPhone(phone);
  if (!validPhone) {
    return res.status(400).json({ success: false, error: 'O telefone do aluno com DDD (mínimo 10 dígitos) é obrigatório.' });
  }

  const id = `std-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`;
  const now = new Date().toISOString();

  const insert = db.prepare(`
    INSERT INTO students (id, personal_id, full_name, phone, notes, is_active, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, 1, ?, ?)
  `);

  insert.run(id, personal_id, full_name.trim(), validPhone, notes || null, now, now);

  const student = {
    id,
    personal_id,
    full_name: full_name.trim(),
    phone: validPhone,
    notes: notes || null,
    is_active: true,
    created_at: now,
    updated_at: now
  };

  res.status(201).json({ success: true, student });
});

// Atualizar Aluno
app.put('/api/students/:id', (req, res) => {
  const { id } = req.params;
  const { full_name, phone, notes } = req.body;
  if (!full_name || !full_name.trim()) {
    return res.status(400).json({ success: false, error: 'O nome completo do aluno é obrigatório.' });
  }

  const validPhone = validateStudentPhone(phone);
  if (!validPhone) {
    return res.status(400).json({ success: false, error: 'O telefone do aluno com DDD (mínimo 10 dígitos) é obrigatório.' });
  }

  const update = db.prepare(`
    UPDATE students SET full_name = ?, phone = ?, notes = ?, updated_at = ? WHERE id = ?
  `);

  update.run(full_name.trim(), validPhone, notes || null, new Date().toISOString(), id);
  res.json({ success: true });
});

// Desativar / Remover Aluno
app.delete('/api/students/:id', (req, res) => {
  const { id } = req.params;
  db.prepare('UPDATE students SET is_active = 0, updated_at = ? WHERE id = ?').run(new Date().toISOString(), id);
  res.json({ success: true });
});

// Registros Mensais
app.get('/api/monthly_registrations', (req, res) => {
  const { personal_id } = req.query;
  let query = 'SELECT * FROM monthly_registrations';
  let params = [];

  if (personal_id) {
    query += ' WHERE personal_id = ?';
    params.push(personal_id);
  }

  query += ' ORDER BY reference_month DESC';
  const regs = db.prepare(query).all(...params);
  res.json(regs);
});

// Snapshots de Alunos Registrados
app.get('/api/monthly_registration_students', (req, res) => {
  const { registration_id } = req.query;
  let query = 'SELECT * FROM monthly_registration_students';
  let params = [];

  if (registration_id) {
    query += ' WHERE registration_id = ?';
    params.push(registration_id);
  }

  const items = db.prepare(query).all(...params);
  res.json(items);
});

// Confirmar ou Atualizar Fechamento Mensal
app.post('/api/monthly_registrations/confirm', (req, res) => {
  const { personal_id, reference_month, student_ids, notes } = req.body;
  if (!personal_id || !reference_month || !Array.isArray(student_ids)) {
    return res.status(400).json({ success: false, error: 'Dados incompletos para confirmação.' });
  }

  // Verifica se o período geral está aberto nas configurações
  const settings = db.prepare('SELECT is_period_open, active_competence FROM system_settings LIMIT 1').get();
  if (settings && !settings.is_period_open && reference_month !== settings.active_competence) {
    return res.status(403).json({
      success: false,
      error: 'O período de submissão para esta competência está temporariamente fechado pela coordenação.'
    });
  }

  const existing = db.prepare(`
    SELECT * FROM monthly_registrations WHERE personal_id = ? AND reference_month = ?
  `).get(personal_id, reference_month);

  const now = new Date().toISOString();
  const registrationId = existing ? existing.id : `reg-${personal_id}-${reference_month}`;

  // Buscar alunos selecionados para compor o snapshot imutável
  const studentRows = db.prepare(`
    SELECT id, full_name FROM students WHERE id IN (${student_ids.map(() => '?').join(',')})
  `).all(...student_ids);

  // Upsert na tabela monthly_registrations
  if (existing) {
    db.prepare(`
      UPDATE monthly_registrations
      SET status = 'confirmed', student_count = ?, confirmed_at = ?, notes = ?, updated_at = ?
      WHERE id = ?
    `).run(studentRows.length, now, notes || null, now, registrationId);
  } else {
    db.prepare(`
      INSERT INTO monthly_registrations (id, personal_id, reference_month, status, student_count, confirmed_at, notes, created_at, updated_at)
      VALUES (?, ?, ?, 'confirmed', ?, ?, ?, ?, ?)
    `).run(registrationId, personal_id, reference_month, studentRows.length, now, notes || null, now, now);
  }

  // Limpar snapshots anteriores do rascunho se houver
  db.prepare('DELETE FROM monthly_registration_students WHERE registration_id = ?').run(registrationId);

  // Inserir os snapshots oficiais
  const insertItem = db.prepare(`
    INSERT INTO monthly_registration_students (id, registration_id, student_id, student_name_snapshot, created_at)
    VALUES (?, ?, ?, ?, ?)
  `);

  for (const s of studentRows) {
    insertItem.run(`rs-${Date.now()}-${s.id}`, registrationId, s.id, s.full_name, now);
  }

  res.json({ success: true, registration_id: registrationId, confirmed_at: now, student_count: studentRows.length });
});

// Atualizar Status de Pagamento da Taxa
app.put('/api/monthly_registrations/:id/payment', (req, res) => {
  const { id } = req.params;
  const { payment_status } = req.body;
  db.prepare(`
    UPDATE monthly_registrations SET payment_status = ?, updated_at = ? WHERE id = ?
  `).run(payment_status, new Date().toISOString(), id);
  res.json({ success: true, payment_status });
});

// Configurações do Sistema
app.get('/api/system_settings', (req, res) => {
  const settings = db.prepare('SELECT * FROM system_settings LIMIT 1').get();
  if (settings) {
    settings.is_period_open = Boolean(settings.is_period_open);
    settings.benefits_enabled = settings.benefits_enabled === undefined || settings.benefits_enabled === null ? true : Boolean(settings.benefits_enabled);
    settings.benefits_mystery_mode = settings.benefits_mystery_mode === undefined || settings.benefits_mystery_mode === null ? true : Boolean(settings.benefits_mystery_mode);
    if (!settings.benefits_title) settings.benefits_title = 'Programa de Benefícios & Metas';
    if (!settings.benefits_rules) {
      settings.benefits_rules = JSON.stringify([
        { id: 'tier-1', min_students: 5, reward: 'Squeeze Térmico Exclusivo Garden Gold', description: 'Brinde personalizado oficial de boas-vindas para personals parceiros' },
        { id: 'tier-2', min_students: 10, reward: 'Camiseta Dry-Fit Oficial Personal Trainer', description: 'Uniforme oficial premium Garden Gold exclusivo para o profissional' },
        { id: 'tier-3', min_students: 15, reward: 'Destaque no Instagram & Mídias da Academia', description: 'Divulgação do perfil profissional para todos os alunos e seguidores' },
        { id: 'tier-4', min_students: 20, reward: 'Isenção de Taxa de Avaliação Física + Bônus Especial', description: 'Acesso prioritário a salas de avaliação e benefício especial de fidelidade' }
      ]);
    }
    if (!settings.fee_per_student) settings.fee_per_student = 50.00;
    if (!settings.pix_key) settings.pix_key = 'financeiro@gardengold.com.br';
    if (!settings.whatsapp_reminder_template) {
      settings.whatsapp_reminder_template = 'Olá {nome}! Passando para lembrar da atualização da sua lista de alunos de {competencia} no Portal da {academia}. O prazo limite é até o dia {dia_limite}. Qualquer dúvida, conte conosco!';
    }
    if (!settings.email_reminder_subject) {
      settings.email_reminder_subject = '[Garden Gold Academia] Lembrete: Atualização da relação de alunos ({competencia})';
    }
    if (!settings.email_reminder_template) {
      settings.email_reminder_template = 'Olá {nome}!\n\nPassando para lembrar que o prazo para atualização da sua lista de alunos atendidos referente a {competencia} na {academia} encerra no dia {dia_limite}.\n\nPara atualizar ou confirmar seus alunos, acesse o portal:\n{link_portal}\n\nQualquer dúvida, conte com a coordenação.\n\nAtenciosamente,\nCoordenação • {academia}';
    }
    return res.json(settings);
  }
  res.status(404).json({ error: 'Configurações não encontradas.' });
});

app.put('/api/system_settings', (req, res) => {
  const {
    active_competence,
    submission_start_day,
    submission_end_day,
    is_period_open,
    academy_name,
    contact_email,
    whatsapp_reminder_template,
    email_reminder_subject,
    email_reminder_template,
    fee_per_student,
    pix_key,
    benefits_enabled,
    benefits_title,
    benefits_rules,
    benefits_mystery_mode
  } = req.body;

  db.prepare(`
    UPDATE system_settings
    SET active_competence = ?, submission_start_day = ?, submission_end_day = ?, is_period_open = ?, academy_name = ?, contact_email = ?, whatsapp_reminder_template = ?, email_reminder_subject = ?, email_reminder_template = ?, fee_per_student = ?, pix_key = ?, benefits_enabled = ?, benefits_title = ?, benefits_rules = ?, benefits_mystery_mode = ?, updated_at = ?
    WHERE id = (SELECT id FROM system_settings LIMIT 1)
  `).run(
    active_competence,
    submission_start_day,
    submission_end_day,
    is_period_open ? 1 : 0,
    academy_name,
    contact_email,
    whatsapp_reminder_template || 'Olá {nome}! Passando para lembrar da atualização da sua lista de alunos de {competencia} no Portal da {academia}. O prazo limite é até o dia {dia_limite}. Qualquer dúvida, conte conosco!',
    email_reminder_subject || '[Garden Gold Academia] Lembrete: Atualização da relação de alunos ({competencia})',
    email_reminder_template || 'Olá {nome}!\n\nPassando para lembrar que o prazo para atualização da sua lista de alunos atendidos referente a {competencia} na {academia} encerra no dia {dia_limite}.\n\nPara atualizar ou confirmar seus alunos, acesse o portal:\n{link_portal}\n\nQualquer dúvida, conte com a coordenação.\n\nAtenciosamente,\nCoordenação • {academia}',
    fee_per_student !== undefined ? Number(fee_per_student) : 50.00,
    pix_key || 'financeiro@gardengold.com.br',
    benefits_enabled !== undefined ? (benefits_enabled ? 1 : 0) : 1,
    benefits_title || 'Programa de Benefícios & Metas',
    benefits_rules || null,
    benefits_mystery_mode !== undefined ? (benefits_mystery_mode ? 1 : 0) : 1,
    new Date().toISOString()
  );

  res.json({ success: true });
});

// Registro de envio de lembrete por e-mail
app.post('/api/send_reminder_email', (req, res) => {
  const { to, personal_name, subject, body } = req.body;
  console.log(`[E-mail de Cobrança] Enviado para ${personal_name} <${to}>: Assunto "${subject}"`);
  res.json({ success: true, timestamp: new Date().toISOString() });
});

// Resgates de Benefícios & Vouchers
app.get('/api/benefit_redemptions', (req, res) => {
  const { personal_id } = req.query;
  let query = 'SELECT * FROM benefit_redemptions';
  let params = [];
  if (personal_id) {
    query += ' WHERE personal_id = ?';
    params.push(personal_id);
  }
  query += ' ORDER BY created_at DESC';
  const redemptions = db.prepare(query).all(...params);
  res.json(redemptions.map(r => ({
    ...r,
    is_recurrent: Boolean(r.is_recurrent)
  })));
});

app.post('/api/benefit_redemptions', (req, res) => {
  const { id, personal_id, personal_name, personal_cref, tier_id, reward_title, code, reference_month, is_recurrent } = req.body;
  if (!personal_id || !tier_id || !code || !reward_title) {
    return res.status(400).json({ success: false, error: 'Dados incompletos para resgate.' });
  }

  if (is_recurrent) {
    const existing = db.prepare('SELECT id FROM benefit_redemptions WHERE personal_id = ? AND tier_id = ? AND reference_month = ?').get(personal_id, tier_id, reference_month);
    if (existing) {
      return res.status(409).json({ success: false, error: 'Este benefício já foi resgatado neste mês.' });
    }
  } else {
    const existing = db.prepare('SELECT id FROM benefit_redemptions WHERE personal_id = ? AND tier_id = ?').get(personal_id, tier_id);
    if (existing) {
      return res.status(409).json({ success: false, error: 'Este benefício de conquista única já foi resgatado anteriormente.' });
    }
  }

  const redId = id || `red-${Date.now()}`;
  const now = new Date().toISOString();

  const insert = db.prepare(`
    INSERT INTO benefit_redemptions (id, personal_id, personal_name, personal_cref, tier_id, reward_title, code, reference_month, is_recurrent, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)
  `);

  insert.run(
    redId,
    personal_id,
    personal_name || null,
    personal_cref || null,
    tier_id,
    reward_title,
    code,
    reference_month,
    is_recurrent ? 1 : 0,
    now
  );

  const redemption = {
    id: redId,
    personal_id,
    personal_name,
    personal_cref,
    tier_id,
    reward_title,
    code,
    reference_month,
    is_recurrent: Boolean(is_recurrent),
    status: 'pending',
    created_at: now
  };

  res.status(201).json({ success: true, redemption });
});

app.put('/api/benefit_redemptions/:id/deliver', (req, res) => {
  const { id } = req.params;
  const now = new Date().toISOString();

  const info = db.prepare(`
    UPDATE benefit_redemptions
    SET status = 'delivered', delivered_at = ?
    WHERE id = ? OR code = ?
  `).run(now, id, id);

  if (info.changes > 0) {
    return res.json({ success: true, delivered_at: now });
  }
  res.status(404).json({ success: false, error: 'Voucher não encontrado.' });
});

// Reset para dados de fábrica
app.post('/api/reset', (req, res) => {
  db.exec(`
    DELETE FROM monthly_registration_students;
    DELETE FROM monthly_registrations;
    DELETE FROM students;
    DELETE FROM profiles;
    DELETE FROM system_settings;
  `);
  seedDatabase();
  res.json({ success: true });
});

app.listen(PORT, () => {
  console.log(`[Servidor Garden Gold] API rodando com sucesso na porta ${PORT}`);
});
