import crypto from 'node:crypto';
import nodemailer from 'nodemailer';
import { createClient } from '@supabase/supabase-js';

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

  return createClient(url, key);
}

export function normalizeCref(s) {
  return String(s || '')
    .replace(/^\s*CREF[\s:\-]*/i, '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase();
}

export function maskEmail(email) {
  const clean = String(email || '').trim();
  const [user, domain] = clean.split('@');
  if (!user || !domain) return '***';
  const visible = user.slice(0, Math.min(2, user.length));
  return `${visible}${'*'.repeat(Math.max(3, user.length - visible.length))}@${domain}`;
}

export function isEmailSenderConfigured() {
  const hasSmtp = Boolean(process.env.SMTP_USER && process.env.SMTP_PASS);
  const hasResend = Boolean(process.env.RESEND_API_KEY);
  return hasSmtp || hasResend;
}

function getSigningSecret() {
  return (
    process.env.OTP_SECRET ||
    process.env.SMTP_PASS ||
    process.env.RESEND_API_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    ''
  );
}

function hashCode(code, profileId) {
  return crypto
    .createHash('sha256')
    .update(`${String(code).trim()}:${String(profileId)}`)
    .digest('hex');
}

export function createChallengeToken({ profileId, cref, code, ttlMinutes = 15 }) {
  const secret = getSigningSecret();
  if (!secret) {
    throw new Error('SERVER_SECRET_MISSING');
  }
  const payload = {
    profileId,
    cref,
    codeHash: hashCode(code, profileId),
    exp: Date.now() + ttlMinutes * 60 * 1000
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyChallengeToken(token, code) {
  const secret = getSigningSecret();
  if (!secret) {
    return { valid: false, error: 'Servidor de verificação não configurado.' };
  }
  if (!token || typeof token !== 'string' || !token.includes('.')) {
    return { valid: false, error: 'Sessão de recuperação inválida. Solicite um novo código.' };
  }

  const [encoded, sig] = token.split('.');
  if (!encoded || !sig) {
    return { valid: false, error: 'Token de verificação inválido.' };
  }

  const expectedSig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return { valid: false, error: 'Token de verificação inválido ou adulterado.' };
  }

  let payload;
  try {
    payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
  } catch {
    return { valid: false, error: 'Token corrompido. Solicite um novo código.' };
  }

  if (!payload.exp || Date.now() > payload.exp) {
    return { valid: false, error: 'Este código expirou (validade de 15 minutos). Solicite um novo código.' };
  }

  const incomingHash = hashCode(code, payload.profileId);
  const incomingBuf = Buffer.from(incomingHash, 'utf8');
  const storedBuf = Buffer.from(String(payload.codeHash || ''), 'utf8');
  if (incomingBuf.length !== storedBuf.length || !crypto.timingSafeEqual(incomingBuf, storedBuf)) {
    return { valid: false, error: 'Código de verificação incorreto. Confira o código de 6 dígitos enviado no e-mail.' };
  }

  return { valid: true, profileId: payload.profileId, cref: payload.cref };
}

export async function sendResetCodeEmail({ to, personalName, cref, code }) {
  const firstName = String(personalName || 'Personal').split(' ')[0];
  const subject = `[Garden Gold Personal] Código de recuperação de senha: ${code}`;
  const textBody = `Olá ${firstName}!\n\nRecebemos uma solicitação para redefinir a senha do seu acesso (CREF: ${cref}) no Garden Gold Personal.\n\nSeu código de verificação é: ${code}\n\nEste código é válido por 15 minutos.\nSe você não solicitou esta alteração, ignore este e-mail.\n\nAtenciosamente,\nGarden Gold Academia`;
  const htmlBody = `
    <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; background: #f8f9fa; border-radius: 16px;">
      <div style="background: #ffffff; padding: 28px; border-radius: 16px; border: 1px solid #e5e7eb;">
        <h2 style="margin: 0 0 8px; color: #1a1c20; font-size: 20px;">Garden Gold <span style="color: #d4af37;">Personal</span></h2>
        <p style="margin: 0 0 18px; color: #6b7280; font-size: 13px;">Recuperação de Senha • CREF ${cref}</p>
        <p style="color: #374151; font-size: 14px; line-height: 1.5;">Olá, <strong>${firstName}</strong>!</p>
        <p style="color: #374151; font-size: 14px; line-height: 1.5;">Use o código abaixo para confirmar a criação da sua nova senha:</p>
        <div style="margin: 22px 0; padding: 18px; background: #1a1c20; border-radius: 12px; text-align: center;">
          <span style="font-family: monospace; font-size: 32px; font-weight: 900; letter-spacing: 8px; color: #f5c542;">${code}</span>
        </div>
        <p style="color: #6b7280; font-size: 12px; line-height: 1.5;">
          Este código expira em <strong>15 minutos</strong>.<br />
          Caso você não tenha solicitado a redefinição, apenas ignore este e-mail.
        </p>
      </div>
    </div>
  `;

  if (process.env.SMTP_USER && process.env.SMTP_PASS) {
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: Number(process.env.SMTP_PORT || 465),
      secure: process.env.SMTP_SECURE ? process.env.SMTP_SECURE === 'true' : true,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
      }
    });

    await transporter.sendMail({
      from: process.env.EMAIL_FROM || `"Garden Gold Personal" <${process.env.SMTP_USER}>`,
      to,
      subject,
      text: textBody,
      html: htmlBody
    });
    return { sent: true, provider: 'smtp' };
  }

  if (process.env.RESEND_API_KEY) {
    const resp = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`
      },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM || 'Garden Gold Personal <onboarding@resend.dev>',
        to: [to],
        subject,
        text: textBody,
        html: htmlBody
      })
    });

    if (!resp.ok) {
      const errText = await resp.text();
      throw new Error(`Erro no provedor de e-mail: ${errText}`);
    }
    return { sent: true, provider: 'resend' };
  }

  return { sent: false, reason: 'NOT_CONFIGURED' };
}
