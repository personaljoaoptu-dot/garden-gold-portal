import { getSupabaseClient, verifyChallengeToken } from '../_shared/resetHelper.js';
import { hashPassword } from '../_shared/security.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Método não permitido.' });
  }

  const { challengeToken, code, newPassword } = req.body || {};

  if (!challengeToken || !code) {
    return res.status(400).json({
      success: false,
      error: 'Informe o código de 6 dígitos enviado para o seu e-mail.'
    });
  }

  if (!newPassword || String(newPassword).length < 6) {
    return res.status(400).json({
      success: false,
      error: 'A nova senha deve conter no mínimo 6 caracteres.'
    });
  }

  const check = verifyChallengeToken(challengeToken, String(code).trim());
  if (!check.valid || !check.profileId) {
    return res.status(400).json({ success: false, error: check.error || 'Código inválido.' });
  }

  try {
    const supabase = getSupabaseClient();
    const { error } = await supabase
      .from('profiles')
      .update({
        password_hash: hashPassword(String(newPassword)),
        updated_at: new Date().toISOString()
      })
      .eq('id', check.profileId);

    if (error) {
      return res.status(500).json({
        success: false,
        error: 'Erro ao salvar a nova senha no banco de dados.'
      });
    }

    return res.status(200).json({ success: true });
  } catch (err) {
    console.error('Erro ao confirmar redefinição de senha:', err);
    return res.status(500).json({
      success: false,
      error: 'Erro interno ao atualizar a senha.'
    });
  }
}
