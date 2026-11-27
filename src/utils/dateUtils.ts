// Utilitários de Data e Competências Mensais

const MONTH_NAMES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
];

/**
 * Converte competência 'YYYY-MM' para formato amigável 'Novembro de 2026'
 */
export function formatCompetenceLabel(competence: string): string {
  if (!competence || !competence.includes('-')) return competence || '';
  const [yearStr, monthStr] = competence.split('-');
  const monthIdx = parseInt(monthStr, 10) - 1;
  const year = parseInt(yearStr, 10);
  
  if (monthIdx >= 0 && monthIdx < 12) {
    return `${MONTH_NAMES[monthIdx]} de ${year}`;
  }
  return competence;
}

/**
 * Retorna mês anterior no formato 'YYYY-MM'
 */
export function getPreviousCompetence(competence: string): string {
  if (!competence || !competence.includes('-')) return '';
  const [yearStr, monthStr] = competence.split('-');
  let year = parseInt(yearStr, 10);
  let month = parseInt(monthStr, 10) - 1;

  if (month === 0) {
    month = 12;
    year -= 1;
  }

  const mm = month < 10 ? `0${month}` : `${month}`;
  return `${year}-${mm}`;
}

/**
 * Retorna próximo mês no formato 'YYYY-MM'
 */
export function getNextCompetence(competence: string): string {
  if (!competence || !competence.includes('-')) return '';
  const [yearStr, monthStr] = competence.split('-');
  let year = parseInt(yearStr, 10);
  let month = parseInt(monthStr, 10) + 1;

  if (month > 12) {
    month = 1;
    year += 1;
  }

  const mm = month < 10 ? `0${month}` : `${month}`;
  return `${year}-${mm}`;
}

/**
 * Retorna a competência do mês corrente no formato 'YYYY-MM'
 */
export function getCurrentCompetence(): string {
  const d = new Date();
  const year = d.getFullYear();
  const month = d.getMonth() + 1;
  const mm = month < 10 ? `0${month}` : `${month}`;
  return `${year}-${mm}`;
}

/**
 * Formata data e hora ISO para exibição amigável em pt-BR
 */
export function formatDateTime(isoString?: string): string {
  if (!isoString) return '-';
  try {
    const d = new Date(isoString);
    return d.toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return isoString;
  }
}

/**
 * Formata data ISO simples DD/MM/AAAA
 */
export function formatDateOnly(isoString?: string): string {
  if (!isoString) return '-';
  try {
    const d = new Date(isoString);
    return d.toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    });
  } catch {
    return isoString;
  }
}
