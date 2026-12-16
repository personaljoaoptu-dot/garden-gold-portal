import { getJsonBody, getSupabaseClient, requireAuth } from './_shared/security.js';

async function upsertSessionsSafe(supabase, userId, rawSessions) {
  if (!Array.isArray(rawSessions) || rawSessions.length === 0) return true;

  const owned = rawSessions.map(s => ({
    id: String(s.id),
    personal_id: userId,
    student_id: s.student_id || null,
    student_name: String(s.student_name || '').trim(),
    student_phone: s.student_phone || null,
    day_of_week: Number(s.day_of_week),
    start_time: String(s.start_time || ''),
    duration_minutes: Number(s.duration_minutes || 60),
    is_recurring: s.is_recurring !== false,
    specific_date: s.specific_date || null,
    location: s.location || null,
    notes: s.notes || null,
    color: String(s.color || 'gold'),
    completed_dates: Array.isArray(s.completed_dates) ? s.completed_dates : [],
    missed_dates: Array.isArray(s.missed_dates) ? s.missed_dates : [],
    created_at: s.created_at || new Date().toISOString()
  }));

  const { error } = await supabase.from('personal_schedules').upsert(owned, { onConflict: 'id' });
  if (!error) return true;

  const withoutLocation = owned.map(({ location: _loc, ...rest }) => rest);
  const retry = await supabase
    .from('personal_schedules')
    .upsert(withoutLocation, { onConflict: 'id' });
  return !retry.error;
}

export default async function handler(req, res) {
  // Agenda é 100% privada ao usuário autenticado dono dela (nem admin vê a agenda de terceiros)
  const user = await requireAuth(req, res);
  if (!user) return;

  const supabase = getSupabaseClient();

  if (req.method === 'GET') {
    const { data, error } = await supabase
      .from('personal_schedules')
      .select('*')
      .eq('personal_id', user.id)
      .order('start_time', { ascending: true });

    if (error) {
      return res.status(500).json({ success: false, error: 'Erro ao carregar agenda.' });
    }

    const normalized = (data || []).map(row => ({
      ...row,
      completed_dates: Array.isArray(row.completed_dates) ? row.completed_dates : [],
      missed_dates: Array.isArray(row.missed_dates) ? row.missed_dates : []
    }));

    return res.status(200).json({ success: true, sessions: normalized });
  }

  if (req.method === 'POST') {
    const body = getJsonBody(req);
    const sessions = Array.isArray(body.sessions) ? body.sessions : body.id ? [body] : [];
    const ok = await upsertSessionsSafe(supabase, user.id, sessions);
    if (!ok) {
      return res.status(500).json({ success: false, error: 'Erro ao salvar horários na nuvem.' });
    }
    return res.status(201).json({ success: true });
  }

  if (req.method === 'PUT') {
    const body = getJsonBody(req);
    const sessionId = String(body.id || req.query?.id || '').trim();
    if (!sessionId) {
      return res.status(400).json({ success: false, error: 'ID do horário obrigatório.' });
    }

    const payload = {
      student_id: body.student_id || null,
      student_name: String(body.student_name || '').trim(),
      student_phone: body.student_phone || null,
      day_of_week: Number(body.day_of_week),
      start_time: String(body.start_time || ''),
      duration_minutes: Number(body.duration_minutes || 60),
      is_recurring: body.is_recurring !== false,
      specific_date: body.specific_date || null,
      location: body.location || null,
      notes: body.notes || null,
      color: String(body.color || 'gold'),
      completed_dates: Array.isArray(body.completed_dates) ? body.completed_dates : [],
      missed_dates: Array.isArray(body.missed_dates) ? body.missed_dates : []
    };

    const { error } = await supabase
      .from('personal_schedules')
      .update(payload)
      .eq('id', sessionId)
      .eq('personal_id', user.id);

    if (!error) {
      return res.status(200).json({ success: true });
    }

    const { location: _loc, ...withoutLocation } = payload;
    const retry = await supabase
      .from('personal_schedules')
      .update(withoutLocation)
      .eq('id', sessionId)
      .eq('personal_id', user.id);

    if (retry.error) {
      return res.status(500).json({ success: false, error: 'Erro ao atualizar horário.' });
    }
    return res.status(200).json({ success: true });
  }

  if (req.method === 'DELETE') {
    const body = getJsonBody(req);
    const sessionId = String(req.query?.id || body.id || '').trim();
    if (!sessionId) {
      return res.status(400).json({ success: false, error: 'ID do horário obrigatório.' });
    }

    const { error } = await supabase
      .from('personal_schedules')
      .delete()
      .eq('id', sessionId)
      .eq('personal_id', user.id);

    if (error) {
      return res.status(500).json({ success: false, error: 'Erro ao excluir horário.' });
    }
    return res.status(200).json({ success: true });
  }

  return res.status(405).json({ success: false, error: 'Método não permitido.' });
}
