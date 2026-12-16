import crypto from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

export const SESSION_COOKIE_NAME = 'gg_session';
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 dias
export const PROFILE_PUBLIC_COLUMNS =
  'id, full_name, cref, role, phone, email, cref_expiry, is_active, created_at, updated_at';

export function getSupabaseClient() {
  const url =
    process.env.SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    'https://hjjkabjfygoebzquuzii.supabase.co';
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhqamthYmpmeWdvZWJ6cXV1emlpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU4MDk3NTksImV4cCI6MjExMTM4NTc1OX0.4PU9VP27jXvxeChkBbufkGCatLmLFlpCM_Z8TT8mL7Q';

  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
}

export function getSigningSecret() {
  return (
    process.env.SESSION_SECRET ||
    process.env.OTP_SECRET ||
    process.env.SMTP_PASS ||
    process.env.RESEND_API_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    ''
  );
}

export function hashPassword(plainPassword) {
  const password = String(plainPassword || '');
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(plainPassword, storedValue) {
  const password = String(plainPassword || '');
  const stored = String(storedValue || '');
  if (!password || !stored) {
    return { valid: false, needsRehash: false };
  }

  if (stored.startsWith('scrypt$')) {
    const parts = stored.split('$');
    if (parts.length !== 3) {
      return { valid: false, needsRehash: false };
    }
    const [, salt, expectedHex] = parts;
    try {
      const derivedBuf = crypto.scryptSync(password, salt, 64);
      const expectedBuf = Buffer.from(expectedHex, 'hex');
      if (derivedBuf.length !== expectedBuf.length) {
        return { valid: false, needsRehash: false };
      }
      return {
        valid: crypto.timingSafeEqual(derivedBuf, expectedBuf),
        needsRehash: false
      };
    } catch {
      return { valid: false, needsRehash: false };
    }
  }

  // Compatibilidade transparente com senhas antigas ainda sem hash no banco
  const incomingBuf = Buffer.from(password, 'utf8');
  const storedBuf = Buffer.from(stored, 'utf8');
  if (incomingBuf.length !== storedBuf.length) {
    return { valid: false, needsRehash: false };
  }
  const matches = crypto.timingSafeEqual(incomingBuf, storedBuf);
  return { valid: matches, needsRehash: matches };
}

export function sanitizeProfile(profile) {
  if (!profile) return null;
  const { password_hash: _ph, passwordHash: _ph2, ...safe } = profile;
  return safe;
}

export function normalizeCref(s) {
  return String(s || '')
    .replace(/^\s*CREF[\s:\-]*/i, '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase();
}

export function normalizeName(s) {
  return String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function normalizeEmail(s) {
  return String(s || '').trim().toLowerCase();
}

export function normalizePhone(s) {
  const digits = String(s || '').replace(/\D/g, '');
  if (digits.length > 11 && digits.startsWith('55')) return digits.slice(2);
  return digits;
}

export function getJsonBody(req) {
  if (!req || req.body === undefined || req.body === null) return {};
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body);
    } catch {
      return {};
    }
  }
  return typeof req.body === 'object' ? req.body : {};
}

export function parseCookies(req) {
  const header = req?.headers?.cookie || '';
  const result = {};
  for (const part of String(header).split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        result[key] = val;
      }
    }
  }
  return result;
}

export function createSessionToken(profile) {
  const secret = getSigningSecret();
  if (!secret) {
    throw new Error('SESSION_SECRET_MISSING');
  }
  const nowSec = Math.floor(Date.now() / 1000);
  const payload = {
    uid: profile.id,
    role: profile.role,
    cref: profile.cref,
    iat: nowSec,
    exp: nowSec + SESSION_TTL_SECONDS
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token) {
  const secret = getSigningSecret();
  if (!secret || !token || typeof token !== 'string' || !token.includes('.')) {
    return null;
  }

  const [encoded, sig] = token.split('.');
  if (!encoded || !sig) return null;

  const expectedSig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!payload?.uid || !payload?.exp || Math.floor(Date.now() / 1000) > payload.exp) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

function shouldUseSecureCookie(req) {
  const proto = String(req?.headers?.['x-forwarded-proto'] || '').toLowerCase();
  if (proto === 'https') return true;
  if (process.env.VERCEL === '1' || process.env.NODE_ENV === 'production') {
    const host = String(req?.headers?.host || '');
    return !host.startsWith('localhost') && !host.startsWith('127.0.0.1');
  }
  return false;
}

export function setSessionCookie(req, res, token) {
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${SESSION_TTL_SECONDS}`
  ];
  if (shouldUseSecureCookie(req)) {
    parts.push('Secure');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearSessionCookie(req, res) {
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0'
  ];
  if (shouldUseSecureCookie(req)) {
    parts.push('Secure');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

export async function getOptionalSession(req) {
  const cookies = parseCookies(req);
  const token = cookies[SESSION_COOKIE_NAME];
  const payload = verifySessionToken(token);
  if (!payload) return null;

  const supabase = getSupabaseClient();
  const { data: profile, error } = await supabase
    .from('profiles')
    .select(PROFILE_PUBLIC_COLUMNS)
    .eq('id', payload.uid)
    .maybeSingle();

  if (error || !profile || profile.is_active === false) {
    return null;
  }
  return sanitizeProfile(profile);
}

export async function requireAuth(req, res) {
  const user = await getOptionalSession(req);
  if (!user) {
    res.status(401).json({
      success: false,
      errorCode: 'UNAUTHORIZED',
      error: 'Sua sessão expirou ou não está autenticada. Faça login novamente.'
    });
    return null;
  }
  return user;
}

export async function requireAdmin(req, res) {
  const user = await requireAuth(req, res);
  if (!user) return null;
  if (user.role !== 'admin') {
    res.status(403).json({
      success: false,
      errorCode: 'FORBIDDEN',
      error: 'Acesso restrito à administração.'
    });
    return null;
  }
  return user;
}

export function getCurrentCompetenceBR() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit'
  }).formatToParts(new Date());
  const year = parts.find(p => p.type === 'year')?.value;
  const month = parts.find(p => p.type === 'month')?.value;
  if (year && month) return `${year}-${month}`;
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export function normalizeCodeList(rawList) {
  if (!Array.isArray(rawList)) return [];
  const seen = new Set();
  const result = [];
  for (const item of rawList) {
    const code = String(item ?? '').trim();
    if (!code) continue;
    const key = code.toUpperCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(code);
    }
  }
  return result;
}

export function parseBenefitsConfigRaw(raw) {
  let parsed = raw;
  try {
    while (typeof parsed === 'string') {
      const trimmed = parsed.trim();
      if (!trimmed) {
        parsed = null;
        break;
      }
      parsed = JSON.parse(trimmed);
    }
  } catch {
    parsed = null;
  }

  const defaultWelcome = {
    enabled: true,
    title: 'Bioimpedância Gratuita',
    description:
      'Presente de boas-vindas Garden Gold no seu primeiro cadastro! Apresente este código na recepção para agendar sua avaliação de bioimpedância.',
    voucher_codes: []
  };

  if (Array.isArray(parsed)) {
    return {
      tiers: parsed.map((t, idx) => ({
        id: t.id || `tier-${idx + 1}`,
        min_students: Number(t.min_students ?? t.minStudents ?? 0),
        reward: String(t.reward || ''),
        description: t.description ? String(t.description) : '',
        is_recurrent: t.is_recurrent !== undefined ? Boolean(t.is_recurrent) : true,
        voucher_codes: normalizeCodeList(t.voucher_codes)
      })),
      welcome: defaultWelcome
    };
  }

  if (parsed && typeof parsed === 'object') {
    const tiersRaw = Array.isArray(parsed.tiers) ? parsed.tiers : [];
    const w = parsed.welcome && typeof parsed.welcome === 'object' ? parsed.welcome : {};
    return {
      tiers: tiersRaw.map((t, idx) => ({
        id: t.id || `tier-${idx + 1}`,
        min_students: Number(t.min_students ?? t.minStudents ?? 0),
        reward: String(t.reward || ''),
        description: t.description ? String(t.description) : '',
        is_recurrent: t.is_recurrent !== undefined ? Boolean(t.is_recurrent) : true,
        voucher_codes: normalizeCodeList(t.voucher_codes)
      })),
      welcome: {
        enabled: w.enabled !== undefined ? Boolean(w.enabled) : defaultWelcome.enabled,
        title: typeof w.title === 'string' && w.title.trim() ? w.title : defaultWelcome.title,
        description: typeof w.description === 'string' ? w.description : defaultWelcome.description,
        voucher_codes: normalizeCodeList(w.voucher_codes)
      }
    };
  }

  return { tiers: [], welcome: defaultWelcome };
}

export function maskBenefitsRulesForPersonal(raw) {
  const { tiers, welcome } = parseBenefitsConfigRaw(raw);
  const maskList = (codes) =>
    Array.from({ length: Array.isArray(codes) ? codes.length : 0 }, (_, idx) => `DISPONIVEL-${idx + 1}`);

  return JSON.stringify({
    tiers: tiers.map(t => ({
      ...t,
      voucher_codes: maskList(t.voucher_codes)
    })),
    welcome: {
      ...welcome,
      voucher_codes: maskList(welcome.voucher_codes)
    }
  });
}
