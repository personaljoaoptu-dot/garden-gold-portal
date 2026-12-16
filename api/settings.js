import {
  getCurrentCompetenceBR,
  getJsonBody,
  getSupabaseClient,
  maskBenefitsRulesForPersonal,
  requireAdmin,
  requireAuth
} from './_shared/security.js';

function normalizeRulesString(rawRules) {
  if (rawRules !== null && typeof rawRules === 'object') {
    return JSON.stringify(rawRules);
  }
  if (typeof rawRules === 'string') {
    try {
      const parsed = JSON.parse(rawRules);
      if (parsed !== null && typeof parsed === 'object') {
        return JSON.stringify(parsed);
      }
    } catch {
      // mantém valor original
    }
  }
  return rawRules;
}

export default async function handler(req, res) {
  const supabase = getSupabaseClient();

  if (req.method === 'GET') {
    const user = await requireAuth(req, res);
    if (!user) return;

    const { data, error } = await supabase.from('system_settings').select('*').limit(1).maybeSingle();
    if (error || !data) {
      return res.status(500).json({ success: false, error: 'Erro ao carregar configurações.' });
    }

    const currentYM = getCurrentCompetenceBR();
    let settings = {
      ...data,
      benefits_rules: normalizeRulesString(data.benefits_rules)
    };

    // Virada automática da competência feita com segurança no servidor
    if (!settings.active_competence || settings.active_competence < currentYM) {
      const now = new Date().toISOString();
      await supabase
        .from('system_settings')
        .update({ active_competence: currentYM, updated_at: now })
        .eq('id', settings.id || 'sys-001');
      settings.active_competence = currentYM;
      settings.updated_at = now;
    }

    if (user.role !== 'admin') {
      settings = {
        ...settings,
        benefits_rules: maskBenefitsRulesForPersonal(settings.benefits_rules)
      };
    }

    return res.status(200).json({ success: true, settings });
  }

  if (req.method === 'PUT') {
    const admin = await requireAdmin(req, res);
    if (!admin) return;

    const body = getJsonBody(req);
    const payload = {
      ...body,
      updated_at: new Date().toISOString()
    };
    delete payload.id;

    if (typeof payload.benefits_rules === 'string') {
      try {
        const parsed = JSON.parse(payload.benefits_rules);
        if (parsed !== null && typeof parsed === 'object') {
          payload.benefits_rules = parsed;
        }
      } catch {
        // mantém como string se não for JSON válido
      }
    }

    const { error } = await supabase
      .from('system_settings')
      .update(payload)
      .eq('id', 'sys-001');

    if (error) {
      return res.status(500).json({ success: false, error: 'Erro ao salvar configurações.' });
    }

    return res.status(200).json({ success: true });
  }

  return res.status(405).json({ success: false, error: 'Método não permitido.' });
}
