import {
  getJsonBody,
  getSupabaseClient,
  maskBenefitsRulesForPersonal,
  parseBenefitsConfigRaw,
  requireAdmin,
  requireAuth
} from './_shared/security.js';

const WELCOME_TIER_ID = 'welcome-signup';

export default async function handler(req, res) {
  const supabase = getSupabaseClient();

  if (req.method === 'GET') {
    const user = await requireAuth(req, res);
    if (!user) return;

    let q = supabase.from('benefit_redemptions').select('*');
    if (user.role === 'admin') {
      const pid = String(req.query?.personal_id || '').trim();
      if (pid) q = q.eq('personal_id', pid);
    } else {
      q = q.eq('personal_id', user.id);
    }

    const { data, error } = await q.order('created_at', { ascending: false });
    if (error) {
      return res.status(500).json({ success: false, error: 'Erro ao carregar resgates.' });
    }
    return res.status(200).json({ success: true, redemptions: data || [] });
  }

  if (req.method === 'POST') {
    const user = await requireAuth(req, res);
    if (!user) return;

    const body = getJsonBody(req);
    const targetPersonalId =
      user.role === 'admin' && body.personal_id ? String(body.personal_id).trim() : user.id;
    const tierId = String(body.tier_id || '').trim();
    const referenceMonth = String(body.reference_month || '').trim();

    if (!tierId || !referenceMonth) {
      return res.status(400).json({ success: false, error: 'Benefício e competência são obrigatórios.' });
    }

    const [{ data: targetProfile }, { data: settingsRow }, { data: allRedemptions }] = await Promise.all([
      supabase
        .from('profiles')
        .select('id, full_name, cref, role, is_active')
        .eq('id', targetPersonalId)
        .maybeSingle(),
      supabase.from('system_settings').select('*').limit(1).maybeSingle(),
      supabase.from('benefit_redemptions').select('id, personal_id, tier_id, code, reference_month')
    ]);

    if (!targetProfile || targetProfile.is_active === false) {
      return res.status(404).json({ success: false, error: 'Personal não encontrado ou inativo.' });
    }
    if (!settingsRow) {
      return res.status(500).json({ success: false, error: 'Configurações do programa não encontradas.' });
    }

    const { tiers, welcome } = parseBenefitsConfigRaw(settingsRow.benefits_rules);
    const isWelcome = tierId === WELCOME_TIER_ID;

    let rewardTitle = '';
    let isRecurrent = false;
    let rawPool = [];

    if (isWelcome) {
      if (!welcome.enabled) {
        return res.status(400).json({
          success: false,
          error: 'O benefício de boas-vindas está desativado no momento.'
        });
      }
      rewardTitle = welcome.title;
      isRecurrent = false;
      rawPool = welcome.voucher_codes || [];
    } else {
      if (!settingsRow.benefits_enabled) {
        return res.status(400).json({
          success: false,
          error: 'O programa de benefícios está desativado no momento.'
        });
      }
      const matchedTier = tiers.find(t => t.id === tierId);
      if (!matchedTier) {
        return res.status(404).json({ success: false, error: 'Faixa de benefício não encontrada.' });
      }

      if (user.role !== 'admin') {
        const [{ count: activeStudentsCount }, { data: currentReg }] = await Promise.all([
          supabase
            .from('students')
            .select('id', { count: 'exact', head: true })
            .eq('personal_id', targetPersonalId)
            .eq('is_active', true),
          supabase
            .from('monthly_registrations')
            .select('student_count, status')
            .eq('personal_id', targetPersonalId)
            .eq('reference_month', referenceMonth)
            .maybeSingle()
        ]);

        const effectiveCount = Math.max(
          Number(activeStudentsCount || 0),
          Number(currentReg?.student_count || 0)
        );
        if (effectiveCount < Number(matchedTier.min_students || 0)) {
          return res.status(403).json({
            success: false,
            error: `Você ainda não atingiu a meta mínima de ${matchedTier.min_students} alunos para este benefício.`
          });
        }
      }

      rewardTitle = matchedTier.reward;
      isRecurrent = matchedTier.is_recurrent !== false;
      rawPool = matchedTier.voucher_codes || [];
    }

    const existingList = allRedemptions || [];
    if (isRecurrent) {
      const alreadyMonth = existingList.find(
        r =>
          r.personal_id === targetPersonalId &&
          r.tier_id === tierId &&
          r.reference_month === referenceMonth
      );
      if (alreadyMonth) {
        return res.status(409).json({
          success: false,
          error: 'Este benefício já foi resgatado neste mês.'
        });
      }
    } else {
      const alreadyEver = existingList.find(
        r => r.personal_id === targetPersonalId && r.tier_id === tierId
      );
      if (alreadyEver) {
        return res.status(409).json({
          success: false,
          error: 'Este benefício de conquista única já foi resgatado anteriormente.'
        });
      }
    }

    const usedCodes = new Set(existingList.map(r => String(r.code || '').trim().toUpperCase()));
    const availablePool = rawPool.filter(c => !usedCodes.has(String(c).trim().toUpperCase()));

    if (availablePool.length === 0) {
      return res.status(409).json({
        success: false,
        error:
          'Estoque de vouchers esgotado para este benefício. Avise a recepção da academia para disponibilizar novos códigos.'
      });
    }

    const now = new Date().toISOString();
    for (let i = 0; i < availablePool.length; i++) {
      const candidateCode = availablePool[i];
      const newRedemption = {
        id: `red-${Date.now()}-${i}`,
        personal_id: targetPersonalId,
        personal_name: targetProfile.full_name,
        personal_cref: targetProfile.cref,
        tier_id: tierId,
        reward_title: rewardTitle,
        code: candidateCode,
        reference_month: referenceMonth,
        is_recurrent: isRecurrent,
        status: 'pending',
        created_at: now
      };

      const { data: inserted, error } = await supabase
        .from('benefit_redemptions')
        .insert(newRedemption)
        .select()
        .single();

      if (!error && inserted) {
        const remainingPool = availablePool.filter(
          c => c.trim().toUpperCase() !== candidateCode.trim().toUpperCase()
        );
        const nextConfigObj = {
          tiers: isWelcome
            ? tiers
            : tiers.map(t => (t.id === tierId ? { ...t, voucher_codes: remainingPool } : t)),
          welcome: isWelcome ? { ...welcome, voucher_codes: remainingPool } : welcome
        };

        await supabase
          .from('system_settings')
          .update({
            benefits_rules: nextConfigObj,
            updated_at: now
          })
          .eq('id', settingsRow.id || 'sys-001');

        const serializedForClient =
          user.role === 'admin'
            ? JSON.stringify(nextConfigObj)
            : maskBenefitsRulesForPersonal(nextConfigObj);

        return res.status(201).json({
          success: true,
          redemption: inserted,
          updated_benefits_rules: serializedForClient
        });
      }

      if (
        error &&
        (error.code === '23505' || String(error.message || '').toLowerCase().includes('duplicate'))
      ) {
        continue;
      }

      return res.status(500).json({ success: false, error: 'Erro ao registrar resgate do voucher.' });
    }

    return res.status(409).json({
      success: false,
      error: 'Todos os vouchers disponíveis acabaram de ser resgatados. Solicite reposição à recepção.'
    });
  }

  if (req.method === 'PUT') {
    const admin = await requireAdmin(req, res);
    if (!admin) return;

    const body = getJsonBody(req);
    const idOrCode = String(body.id_or_code || req.query?.id || '').trim();
    if (!idOrCode) {
      return res.status(400).json({ success: false, error: 'Código ou ID do voucher obrigatório.' });
    }

    const { error } = await supabase
      .from('benefit_redemptions')
      .update({
        status: 'delivered',
        delivered_at: new Date().toISOString()
      })
      .or(`id.eq.${idOrCode},code.eq.${idOrCode}`);

    if (error) {
      return res.status(500).json({ success: false, error: 'Erro ao marcar entrega do voucher.' });
    }
    return res.status(200).json({ success: true });
  }

  return res.status(405).json({ success: false, error: 'Método não permitido.' });
}
