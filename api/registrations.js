import { getJsonBody, getSupabaseClient, requireAdmin, requireAuth } from './_shared/security.js';

export default async function handler(req, res) {
  const supabase = getSupabaseClient();
  const type = String(req.query?.type || '').toLowerCase();

  if (req.method === 'GET') {
    const user = await requireAuth(req, res);
    if (!user) return;

    if (type === 'students') {
      const regIdFilter = String(req.query?.registration_id || '').trim();

      if (user.role === 'admin') {
        let q = supabase.from('monthly_registration_students').select('*');
        if (regIdFilter) q = q.eq('registration_id', regIdFilter);
        const { data, error } = await q;
        if (error) {
          return res.status(500).json({ success: false, error: 'Erro ao carregar snapshots.' });
        }
        return res.status(200).json({ success: true, registrationStudents: data || [] });
      }

      const { data: myRegs } = await supabase
        .from('monthly_registrations')
        .select('id')
        .eq('personal_id', user.id);

      const allowedIds = (myRegs || []).map(r => r.id);
      if (allowedIds.length === 0) {
        return res.status(200).json({ success: true, registrationStudents: [] });
      }

      if (regIdFilter && !allowedIds.includes(regIdFilter)) {
        return res.status(200).json({ success: true, registrationStudents: [] });
      }

      const targetIds = regIdFilter ? [regIdFilter] : allowedIds;
      const { data, error } = await supabase
        .from('monthly_registration_students')
        .select('*')
        .in('registration_id', targetIds);

      if (error) {
        return res.status(500).json({ success: false, error: 'Erro ao carregar snapshots.' });
      }
      return res.status(200).json({ success: true, registrationStudents: data || [] });
    }

    let q = supabase.from('monthly_registrations').select('*');
    if (user.role === 'admin') {
      const pid = String(req.query?.personal_id || '').trim();
      if (pid) q = q.eq('personal_id', pid);
    } else {
      q = q.eq('personal_id', user.id);
    }

    const { data, error } = await q.order('reference_month', { ascending: false });
    if (error) {
      return res.status(500).json({ success: false, error: 'Erro ao carregar competências.' });
    }
    return res.status(200).json({ success: true, registrations: data || [] });
  }

  if (req.method === 'POST') {
    const user = await requireAuth(req, res);
    if (!user) return;

    const body = getJsonBody(req);
    const targetPersonalId =
      user.role === 'admin' && body.personal_id ? String(body.personal_id).trim() : user.id;
    const referenceMonth = String(body.reference_month || '').trim();
    const studentIds = Array.isArray(body.student_ids) ? body.student_ids.map(String) : [];
    const notes = body.notes ? String(body.notes) : null;

    if (!referenceMonth) {
      return res.status(400).json({ success: false, error: 'Mês de competência obrigatório.' });
    }

    const regId = `reg-${targetPersonalId}-${referenceMonth}`;
    const now = new Date().toISOString();

    let activeStdList = [];
    if (studentIds.length > 0) {
      const { data: stdList } = await supabase
        .from('students')
        .select('id, full_name')
        .eq('personal_id', targetPersonalId)
        .in('id', studentIds)
        .eq('is_active', true);
      if (stdList) activeStdList = stdList;
    }

    const { error: regErr } = await supabase.from('monthly_registrations').upsert(
      {
        id: regId,
        personal_id: targetPersonalId,
        reference_month: referenceMonth,
        status: 'confirmed',
        student_count: activeStdList.length,
        confirmed_at: now,
        notes,
        updated_at: now
      },
      { onConflict: 'personal_id,reference_month' }
    );

    if (regErr) {
      return res.status(500).json({ success: false, error: 'Erro ao registrar competência.' });
    }

    await supabase.from('monthly_registration_students').delete().eq('registration_id', regId);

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

    return res.status(200).json({ success: true });
  }

  if (req.method === 'PUT') {
    const admin = await requireAdmin(req, res);
    if (!admin) return;

    const body = getJsonBody(req);
    const registrationId = String(body.id || '').trim();
    const status = body.payment_status === 'paid' ? 'paid' : 'pending';
    if (!registrationId) {
      return res.status(400).json({ success: false, error: 'ID do registro obrigatório.' });
    }

    const { error } = await supabase
      .from('monthly_registrations')
      .update({
        payment_status: status,
        updated_at: new Date().toISOString()
      })
      .eq('id', registrationId);

    if (error) {
      return res.status(500).json({ success: false, error: 'Erro ao atualizar pagamento.' });
    }
    return res.status(200).json({ success: true });
  }

  return res.status(405).json({ success: false, error: 'Método não permitido.' });
}
