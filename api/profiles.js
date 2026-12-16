import nodemailer from 'nodemailer';
import {
  PROFILE_PUBLIC_COLUMNS,
  getJsonBody,
  getSupabaseClient,
  hashPassword,
  normalizeEmail,
  normalizeName,
  normalizePhone,
  requireAdmin,
  requireAuth,
  sanitizeProfile,
  verifyPassword
} from './_shared/security.js';

async function sendEmailIfConfigured({ to, subject, text }) {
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
      text
    });
    return true;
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
        text
      })
    });
    return resp.ok;
  }

  return false;
}

export default async function handler(req, res) {
  const supabase = getSupabaseClient();
  const action = String(req.query?.action || '').toLowerCase();

  if (req.method === 'GET') {
    const user = await requireAuth(req, res);
    if (!user) return;

    if (user.role === 'admin') {
      const { data, error } = await supabase
        .from('profiles')
        .select(PROFILE_PUBLIC_COLUMNS)
        .order('full_name');
      if (error) {
        return res.status(500).json({ success: false, error: 'Erro ao carregar perfis.' });
      }
      return res.status(200).json({
        success: true,
        profiles: (data || []).map(sanitizeProfile)
      });
    }

    return res.status(200).json({
      success: true,
      profiles: [sanitizeProfile(user)]
    });
  }

  if (req.method === 'POST' && action === 'send_reminder') {
    const admin = await requireAdmin(req, res);
    if (!admin) return;

    const body = getJsonBody(req);
    const to = String(body.to || '').trim();
    const subject = String(body.subject || '').trim();
    const text = String(body.body || '').trim();

    if (!to || !subject || !text) {
      return res.status(400).json({ success: false, error: 'Dados incompletos para envio de e-mail.' });
    }

    try {
      const sent = await sendEmailIfConfigured({ to, subject, text });
      return res.status(200).json({ success: true, sent });
    } catch {
      return res.status(200).json({ success: true, sent: false });
    }
  }

  if (req.method === 'PUT') {
    const body = getJsonBody(req);

    if (action === 'self') {
      const user = await requireAuth(req, res);
      if (!user) return;

      const cleanName = String(body.full_name || '').trim();
      const cleanEmail = normalizeEmail(body.email);
      const cleanPhone = String(body.phone || '').trim();
      const currentPassword = body.current_password ? String(body.current_password) : '';
      const newPassword = body.new_password ? String(body.new_password) : '';

      if (!cleanName) {
        return res.status(400).json({ success: false, error: 'Informe seu nome completo.' });
      }
      if (!cleanEmail || !cleanEmail.includes('@') || !cleanEmail.includes('.')) {
        return res.status(400).json({ success: false, error: 'Informe um endereço de e-mail válido.' });
      }
      if (!cleanPhone || cleanPhone.replace(/\D/g, '').length < 10) {
        return res.status(400).json({
          success: false,
          error: 'Informe um telefone/WhatsApp válido com DDD (mínimo 10 dígitos).'
        });
      }
      if (newPassword && newPassword.length < 6) {
        return res.status(400).json({
          success: false,
          error: 'A nova senha deve conter no mínimo 6 caracteres.'
        });
      }

      const { data: allProfiles, error: fetchErr } = await supabase
        .from('profiles')
        .select('id, full_name, email, phone');

      if (fetchErr || !allProfiles) {
        return res.status(500).json({ success: false, error: 'Erro ao validar dados no servidor.' });
      }

      const targetName = normalizeName(cleanName);
      const targetPhone = normalizePhone(cleanPhone);

      for (const p of allProfiles) {
        if (p.id === user.id) continue;
        if (cleanEmail && normalizeEmail(p.email) === cleanEmail) {
          return res.status(409).json({
            success: false,
            error: 'Este endereço de e-mail já está em uso por outro personal trainer.'
          });
        }
        if (targetPhone && normalizePhone(p.phone) === targetPhone) {
          return res.status(409).json({
            success: false,
            error: 'Este telefone/WhatsApp já está em uso por outro personal trainer.'
          });
        }
        if (targetName && normalizeName(p.full_name) === targetName) {
          return res.status(409).json({
            success: false,
            error: 'Já existe outro personal trainer cadastrado com este nome completo.'
          });
        }
      }

      const payload = {
        full_name: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        updated_at: new Date().toISOString()
      };

      if (newPassword) {
        const { data: authRecord } = await supabase
          .from('profiles')
          .select('password_hash')
          .eq('id', user.id)
          .single();

        const check = verifyPassword(currentPassword, authRecord?.password_hash);
        if (!currentPassword || !check.valid) {
          return res.status(400).json({
            success: false,
            error: 'A senha atual informada está incorreta.'
          });
        }
        payload.password_hash = hashPassword(newPassword);
      }

      const { data: updated, error: updateErr } = await supabase
        .from('profiles')
        .update(payload)
        .eq('id', user.id)
        .select(PROFILE_PUBLIC_COLUMNS)
        .single();

      if (updateErr || !updated) {
        return res.status(500).json({ success: false, error: 'Erro ao salvar seus dados.' });
      }

      return res.status(200).json({ success: true, profile: sanitizeProfile(updated) });
    }

    if (action === 'admin_update') {
      const admin = await requireAdmin(req, res);
      if (!admin) return;

      const id = String(body.id || '').trim();
      if (!id) {
        return res.status(400).json({ success: false, error: 'ID do personal é obrigatório.' });
      }

      const updates = { updated_at: new Date().toISOString() };
      if (body.phone !== undefined) updates.phone = String(body.phone || '').trim() || null;
      if (body.email !== undefined) updates.email = normalizeEmail(body.email) || null;

      const { error } = await supabase.from('profiles').update(updates).eq('id', id);
      if (error) {
        return res.status(500).json({ success: false, error: 'Erro ao atualizar contato.' });
      }
      return res.status(200).json({ success: true });
    }

    if (action === 'admin_password') {
      const admin = await requireAdmin(req, res);
      if (!admin) return;

      const id = String(body.id || '').trim();
      const newPassword = String(body.password || '');
      if (!id || newPassword.length < 6) {
        return res.status(400).json({
          success: false,
          error: 'Informe o usuário e uma senha com no mínimo 6 caracteres.'
        });
      }

      const { data: target } = await supabase
        .from('profiles')
        .select('id, role')
        .eq('id', id)
        .maybeSingle();

      if (!target) {
        return res.status(404).json({ success: false, error: 'Personal não encontrado.' });
      }
      if (target.role === 'admin' && target.id !== admin.id) {
        return res.status(403).json({
          success: false,
          error: 'Não é permitido redefinir a senha de outra conta administrativa.'
        });
      }

      const { error } = await supabase
        .from('profiles')
        .update({
          password_hash: hashPassword(newPassword),
          updated_at: new Date().toISOString()
        })
        .eq('id', id);

      if (error) {
        return res.status(500).json({ success: false, error: 'Erro ao atualizar senha no servidor.' });
      }
      return res.status(200).json({ success: true });
    }
  }

  return res.status(405).json({ success: false, error: 'Método ou ação não suportada.' });
}
