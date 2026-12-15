const COMMON_DOMAIN_TYPOS: Record<string, string> = {
  'hotmail.con': 'hotmail.com',
  'hotmail.com.con': 'hotmail.com',
  'hotmal.com': 'hotmail.com',
  'hotmial.com': 'hotmail.com',
  'hotamil.com': 'hotmail.com',
  'gmal.com': 'gmail.com',
  'gamil.com': 'gmail.com',
  'gnail.com': 'gmail.com',
  'gmail.con': 'gmail.com',
  'gmail.com.con': 'gmail.com',
  'gmial.com': 'gmail.com',
  'outlok.com': 'outlook.com',
  'outlook.con': 'outlook.com',
  'iclod.com': 'icloud.com',
  'icloud.con': 'icloud.com',
  'yaho.com': 'yahoo.com',
  'yahoo.con': 'yahoo.com',
  'yahoo.con.br': 'yahoo.com.br',
  'live.con': 'live.com',
  'uol.con.br': 'uol.com.br',
  'bol.con.br': 'bol.com.br'
};

export function validateEmailWithTypoCheck(rawEmail: string): { valid: boolean; clean: string; error?: string } {
  const clean = rawEmail.trim().toLowerCase();
  if (!clean) {
    return { valid: false, clean, error: 'O e-mail é obrigatório.' };
  }
  const basicRegex = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i;
  if (!basicRegex.test(clean)) {
    return {
      valid: false,
      clean,
      error: 'Informe um endereço de e-mail válido (ex: seuemail@exemplo.com).'
    };
  }

  const [localPart, domain] = clean.split('@');
  if (domain && COMMON_DOMAIN_TYPOS[domain]) {
    return {
      valid: false,
      clean,
      error: `Confira o e-mail digitado: "${clean}". Você quis dizer "${localPart}@${COMMON_DOMAIN_TYPOS[domain]}"?`
    };
  }

  if (domain && (domain.endsWith('.con') || domain.endsWith('.con.br'))) {
    const fixedDomain = domain.replace(/\.con(\.br)?$/, '.com$1');
    return {
      valid: false,
      clean,
      error: `Confira o final do e-mail "${clean}". Você quis dizer "${localPart}@${fixedDomain}"?`
    };
  }

  return { valid: true, clean };
}

export function sanitizeCrefInput(raw: string): string {
  return raw
    .replace(/^\s*CREF[\s:\-]*/i, '')
    .trim()
    .toUpperCase();
}
