import { getJsonBody, getSupabaseClient, requireAdmin, requireAuth } from './_shared/security.js';

function validateStudentPhone(phone) {
  const trimmed = String(phone || '').trim();
  const digits = trimmed.replace(/\D/g, '');
  if (!trimmed) {
    return { valid: false, error: 'O telefone do aluno é obrigatório.' };
  }
  if (digits.length < 10) {
    return { valid: false, error: 'Informe um telefone válido com DDD para o aluno (mínimo 10 dígitos).' };
  }
  return { valid: true, phone: trimmed };
}

export default async function handler(req, res) {
  const supabase = getSupabaseClient();
  const action = String(req.query?.action || '').toLowerCase();

  if (req.method === 'GET') {
    const user = await requireAuth(req, res);
    if (!user) return;

    let q = supabase.from('students').select('*').eq('is_active', true);
    if (user.role === 'admin') {
      const pid = String(req.query?.personal_id || '').trim();
      if (pid) q = q.eq('personal_id', pid);
    } else {
      q = q.eq('personal_id', user.id);
    }

    const { data, error } = await q.order('created_at', { ascending: false });
    if (error) {
      return res.status(500).json({ success: false, error: 'Erro ao carregar alunos.' });
    }
    return res.status(200).json({ success: true, students: data || [] });
  }

  if (req.method === 'POST') {
    const body = getJsonBody(req);

    if (action === 'verify') {
      const admin = await requireAdmin(req, res);
      if (!admin) return;

      const id = String(body.id || req.query?.id || '').trim();
      const isVerified = Boolean(body.is_verified);
      if (!id) {
        return res.status(400).json({ success: false, error: 'ID do aluno é obrigatório.' });
      }

      const { error } = await supabase
        .from('students')
        .update({
          is_verified: isVerified,
          verified_at: isVerified ? new Date().toISOString() : null
        })
        .eq('id', id);

      if (error) {
        return res.status(500).json({ success: false, error: 'Erro ao verificar aluno.' });
      }
      return res.status(200).json({ success: true });
    }

    if (action === 'verify_all') {
      const admin = await requireAdmin(req, res);
      if (!admin) return;

      const personalId = String(body.personal_id || req.query?.personal_id || '').trim();
      if (!personalId) {
        return res.status(400).json({ success: false, error: 'personal_id é obrigatório.' });
      }

      const { error } = await supabase
        .from('students')
        .update({
          is_verified: true,
          verified_at: new Date().toISOString()
        })
        .eq('personal_id', personalId);

      if (error) {
        return res.status(500).json({ success: false, error: 'Erro ao verificar alunos.' });
      }
      return res.status(200).json({ success: true });
    }

    const user = await requireAuth(req, res);
    if (!user) return;

    const fullName = String(body.full_name || '').trim();
    if (!fullName) {
      return res.status(400).json({ success: false, error: 'Informe o nome completo do aluno.' });
    }

    const phoneCheck = validateStudentPhone(body.phone);
    if (!phoneCheck.valid) {
      return res.status(400).json({ success: false, error: phoneCheck.error });
    }

    const targetPersonalId =
      user.role === 'admin' && body.personal_id ? String(body.personal_id).trim() : user.id;

    const newStudent = {
      id: `std-${Date.now()}`,
      personal_id: targetPersonalId,
      full_name: fullName,
      phone: phoneCheck.phone,
      notes: body.notes ? String(body.notes).trim() : null,
      is_verified: false,
      is_active: true
    };

    const { data, error } = await supabase.from('students').insert(newStudent).select().single();
    if (error || !data) {
      return res.status(500).json({ success: false, error: 'Erro ao salvar aluno.' });
    }

    return res.status(201).json({ success: true, student: data });
  }

  if (req.method === 'PUT') {
    const user = await requireAuth(req, res);
    if (!user) return;

    const body = getJsonBody(req);
    const id = String(body.id || req.query?.id || '').trim();
    const fullName = String(body.full_name || '').trim();
    if (!id || !fullName) {
      return res.status(400).json({ success: false, error: 'ID e nome completo do aluno são obrigatórios.' });
    }

    const phoneCheck = validateStudentPhone(body.phone);
    if (!phoneCheck.valid) {
      return res.status(400).json({ success: false, error: phoneCheck.error });
    }

    const { data: existing } = await supabase
      .from('students')
      .select('id, personal_id')
      .eq('id', id)
      .maybeSingle();

    if (!existing) {
      return res.status(404).json({ success: false, error: 'Aluno não encontrado.' });
    }
    if (existing.personal_id !== user.id && user.role !== 'admin') {
      return res.status(403).json({ success: false, error: 'Você não tem permissão para editar este aluno.' });
    }

    const { error } = await supabase
      .from('students')
      .update({
        full_name: fullName,
        phone: phoneCheck.phone,
        notes: body.notes ? String(body.notes).trim() : null,
        updated_at: new Date().toISOString()
      })
      .eq('id', id);

    if (error) {
      return res.status(500).json({ success: false, error: 'Erro ao atualizar aluno.' });
    }
    return res.status(200).json({ success: true });
  }

  if (req.method === 'DELETE') {
    const user = await requireAuth(req, res);
    if (!user) return;

    const body = getJsonBody(req);
    const id = String(req.query?.id || body.id || '').trim();
    if (!id) {
      return res.status(400).json({ success: false, error: 'ID do aluno é obrigatório.' });
    }

    const { data: existing } = await supabase
      .from('students')
      .select('id, personal_id')
      .eq('id', id)
      .maybeSingle();

    if (!existing) {
      return res.status(404).json({ success: false, error: 'Aluno não encontrado.' });
    }
    if (existing.personal_id !== user.id && user.role !== 'admin') {
      return res.status(403).json({ success: false, error: 'Você não tem permissão para remover este aluno.' });
    }

    const { error } = await supabase.from('students').update({ is_active: false }).eq('id', id);
    if (error) {
      return res.status(500).json({ success: false, error: 'Erro ao remover aluno.' });
    }
    return res.status(200).json({ success: true });
  }

  return res.status(405).json({ success: false, error: 'Método não permitido.' });
}
