import {
  PROFILE_PUBLIC_COLUMNS,
  clearSessionCookie,
  createSessionToken,
  getJsonBody,
  getOptionalSession,
  getSupabaseClient,
  hashPassword,
  normalizeCref,
  normalizeEmail,
  normalizeName,
  normalizePhone,
  requireAdmin,
  requireAuth,
  sanitizeProfile,
  setSessionCookie,
  verifyPassword
} from './_shared/security.js';

export default async function handler(req, res) {
  const action = String(req.query?.action || '').toLowerCase();

  if (req.method === 'GET' && (!action || action === 'me')) {
    const user = await requireAuth(req, res);
    if (!user) return;
    return res.status(200).json({ success: true, profile: user, storage: 'supabase' });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Método não permitido.' });
  }

  const body = getJsonBody(req);
  const supabase = getSupabaseClient();

  if (action === 'logout') {
    clearSessionCookie(req, res);
    return res.status(200).json({ success: true });
  }

  if (action === 'login') {
    const cref = String(body.cref || '').trim();
    const password = String(body.password || '');
    if (!cref || !password) {
      return res.status(400).json({ success: false, error: 'Informe o CREF e a senha de acesso.' });
    }

    const cleanCref = cref.toUpperCase();
    let { data, error } = await supabase
      .from('profiles')
      .select('*')
      .ilike('cref', cleanCref)
      .maybeSingle();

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
      return res.status(404).json({ success: false, error: 'CREF não encontrado no sistema.' });
    }

    const check = verifyPassword(password, data.password_hash);
    if (!check.valid) {
      return res.status(401).json({ success: false, error: 'Senha incorreta para o CREF informado.' });
    }

    if (data.is_active === false) {
      return res.status(403).json({ success: false, error: 'Este acesso está inativo na academia.' });
    }

    // Atualiza senhas antigas em texto puro para scrypt de forma transparente ao usuário
    if (check.needsRehash) {
      await supabase
        .from('profiles')
        .update({
          password_hash: hashPassword(password),
          updated_at: new Date().toISOString()
        })
        .eq('id', data.id);
    }

    try {
      const token = createSessionToken(data);
      setSessionCookie(req, res, token);
    } catch {
      return res.status(500).json({
        success: false,
        error: 'Segredo de sessão não configurado no servidor.'
      });
    }

    return res.status(200).json({
      success: true,
      profile: sanitizeProfile(data)
    });
  }

  if (action === 'register') {
    const fullName = String(body.full_name || '').trim();
    const cref = String(body.cref || '').trim();
    const password = String(body.password || '');
    const phone = body.phone ? String(body.phone).trim() : '';
    const email = body.email ? String(body.email).trim().toLowerCase() : '';
    const keepSession = Boolean(body.keep_session);

    if (!fullName || !cref || password.length < 6) {
      return res.status(400).json({
        success: false,
        error: 'Nome completo, CREF e senha (mínimo 6 caracteres) são obrigatórios.'
      });
    }

    const { data: allProfiles, error: fetchErr } = await supabase
      .from('profiles')
      .select('id, full_name, cref, email, phone');

    if (fetchErr || !allProfiles) {
      return res.status(500).json({
        success: false,
        error: 'Erro ao validar dados no servidor. Tente novamente.'
      });
    }

    const targetCref = normalizeCref(cref);
    const targetEmail = normalizeEmail(email);
    const targetPhone = normalizePhone(phone);
    const targetName = normalizeName(fullName);

    for (const p of allProfiles) {
      if (targetCref && normalizeCref(p.cref) === targetCref) {
        return res.status(409).json({
          success: false,
          error: 'Este número de CREF já está cadastrado no sistema. Faça login com sua conta existente.'
        });
      }
      if (targetEmail && normalizeEmail(p.email) === targetEmail) {
        return res.status(409).json({
          success: false,
          error: 'Este endereço de e-mail já está cadastrado para outro personal trainer.'
        });
      }
      if (targetPhone && normalizePhone(p.phone) === targetPhone) {
        return res.status(409).json({
          success: false,
          error: 'Este número de telefone/WhatsApp já está cadastrado para outro personal trainer.'
        });
      }
      if (targetName && normalizeName(p.full_name) === targetName) {
        return res.status(409).json({
          success: false,
          error: 'Já existe um personal trainer cadastrado com este nome completo no sistema.'
        });
      }
    }

    const id = `user-personal-${Date.now()}`;
    const newProfile = {
      id,
      full_name: fullName,
      cref: cref.toUpperCase(),
      role: 'personal',
      phone: phone || null,
      email: email || null,
      password_hash: hashPassword(password),
      is_active: true
    };

    const { data: inserted, error: insertErr } = await supabase
      .from('profiles')
      .insert(newProfile)
      .select(PROFILE_PUBLIC_COLUMNS)
      .single();

    if (insertErr || !inserted) {
      return res.status(500).json({
        success: false,
        error: 'Erro ao cadastrar personal no servidor.'
      });
    }

    const currentSession = await getOptionalSession(req);
    const isAdminCreating = currentSession?.role === 'admin' && keepSession;

    if (!isAdminCreating) {
      try {
        const token = createSessionToken(inserted);
        setSessionCookie(req, res, token);
      } catch {
        // Se falhar cookie, o usuário ainda pode fazer login normalmente
      }
    }

    return res.status(201).json({
      success: true,
      profile: sanitizeProfile(inserted)
    });
  }

  if (action === 'migrate_legacy_hashes') {
    const admin = await requireAdmin(req, res);
    if (!admin) return;

    const { data: allProfiles, error: fetchErr } = await supabase
      .from('profiles')
      .select('id, password_hash');

    if (fetchErr || !allProfiles) {
      return res.status(500).json({ success: false, error: 'Erro ao ler perfis.' });
    }

    let migrated = 0;
    const now = new Date().toISOString();
    for (const p of allProfiles) {
      const ph = String(p.password_hash || '');
      if (ph && !ph.startsWith('scrypt$')) {
        const { error: upErr } = await supabase
          .from('profiles')
          .update({ password_hash: hashPassword(ph), updated_at: now })
          .eq('id', p.id);
        if (!upErr) migrated++;
      }
    }

    return res.status(200).json({ success: true, migrated });
  }

  return res.status(400).json({ success: false, error: 'Ação inválida.' });
}
