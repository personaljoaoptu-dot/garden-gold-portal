import crypto from 'node:crypto';
import {
  getSupabaseClient,
  normalizeCref,
  maskEmail,
  isEmailSenderConfigured,
  createChallengeToken,
  sendResetCodeEmail
} from '../_shared/resetHelper.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Método não permitido.' });
  }

  const { cref } = req.body || {};
  if (!cref || !String(cref).trim()) {
    return res.status(400).json({ success: false, error: 'Informe o número do seu CREF.' });
  }

  if (!isEmailSenderConfigured()) {
    return res.status(503).json({
      success: false,
      errorCode: 'EMAIL_NOT_CONFIGURED',
      error:
        'O envio automático de e-mail ainda não foi ativado no servidor da academia. Solicite à recepção para redefinir sua senha em Personal Trainers → Detalhes.'
    });
  }

  try {
    const supabase = getSupabaseClient();
    const cleanCref = String(cref).trim().toUpperCase();
    const targetNorm = normalizeCref(cleanCref);

    let { data: profile, error } = await supabase
      .from('profiles')
      .select('id, full_name, cref, role, email, is_active')
      .ilike('cref', cleanCref)
      .maybeSingle();

    if (!profile && !error) {
      const { data: allProfiles } = await supabase
        .from('profiles')
        .select('id, full_name, cref, role, email, is_active');
      if (allProfiles) {
        profile = allProfiles.find(p => normalizeCref(p.cref) === targetNorm) || null;
        if (!profile) {
          const targetDigits = cleanCref.replace(/\D/g, '');
          if (targetDigits.length >= 5) {
            const matches = allProfiles.filter(p => String(p.cref || '').replace(/\D/g, '') === targetDigits);
            if (matches.length === 1) profile = matches[0];
          }
        }
      }
    }

    if (!profile) {
      return res.status(404).json({
        success: false,
        error: 'CREF não encontrado no sistema. Confira o número digitado.'
      });
    }

    if (profile.role === 'admin') {
      return res.status(403).json({
        success: false,
        error: 'Contas administrativas devem ser redefinidas diretamente pela gestão.'
      });
    }

    if (profile.is_active === false) {
      return res.status(403).json({
        success: false,
        error: 'Este acesso está inativo na academia.'
      });
    }

    if (!profile.email || !String(profile.email).includes('@')) {
      return res.status(400).json({
        success: false,
        error: 'Esta conta não possui um e-mail válido cadastrado. Solicite à recepção para atualizar seu e-mail ou redefinir sua senha.'
      });
    }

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

    return res.status(200).json({
      success: true,
      challengeToken,
      maskedEmail: maskEmail(profile.email),
      firstName: String(profile.full_name || 'Personal').split(' ')[0]
    });
  } catch (err) {
    console.error('Erro ao enviar código de recuperação:', err);
    return res.status(500).json({
      success: false,
      error: 'Não foi possível enviar o e-mail de verificação agora. Tente novamente ou peça suporte na recepção.'
    });
  }
}
