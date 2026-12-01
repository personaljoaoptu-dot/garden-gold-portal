import * as XLSX from 'xlsx';
import { BenefitTier, WelcomeBenefitConfig } from '../types';

export const WELCOME_TIER_ID = 'welcome-signup';

export const DEFAULT_WELCOME_BENEFIT: WelcomeBenefitConfig = {
  enabled: true,
  title: 'Bioimpedância Gratuita',
  description: 'Presente de boas-vindas Garden Gold no seu primeiro cadastro! Apresente este código na recepção para agendar sua avaliação de bioimpedância.',
  voucher_codes: []
};

export const DEFAULT_BENEFITS_RULES: BenefitTier[] = [
  {
    id: 'tier-1',
    min_students: 5,
    reward: 'Squeeze Térmico Exclusivo Garden Gold',
    description: 'Brinde personalizado oficial de boas-vindas para personals parceiros',
    is_recurrent: false,
    voucher_codes: []
  },
  {
    id: 'tier-2',
    min_students: 10,
    reward: 'Camiseta Dry-Fit Oficial Personal Trainer',
    description: 'Uniforme oficial premium Garden Gold exclusivo para o profissional',
    is_recurrent: false,
    voucher_codes: []
  },
  {
    id: 'tier-3',
    min_students: 15,
    reward: 'Destaque no Instagram & Mídias da Academia',
    description: 'Divulgação do perfil profissional para todos os alunos e seguidores',
    is_recurrent: true,
    voucher_codes: []
  },
  {
    id: 'tier-4',
    min_students: 20,
    reward: 'Isenção de Taxa de Avaliação Física + Bônus Especial',
    description: 'Acesso prioritário a salas de avaliação e benefício especial de fidelidade',
    is_recurrent: true,
    voucher_codes: []
  }
];

function normalizeCodeList(rawList: unknown): string[] {
  if (!Array.isArray(rawList)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of rawList) {
    const code = String(item ?? '').trim();
    if (!code) continue;
    const key = code.toUpperCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(code);
    }
  }
  return result;
}

function unwrapRawJson(raw?: string | BenefitTier[] | Record<string, any> | null): unknown {
  if (raw === undefined || raw === null || raw === '') return null;
  let parsed: unknown = raw;
  while (typeof parsed === 'string') {
    const trimmed = parsed.trim();
    if (!trimmed) return null;
    parsed = JSON.parse(trimmed);
  }
  return parsed;
}

export function parseBenefitsRules(raw?: string | BenefitTier[] | Record<string, any> | null): BenefitTier[] {
  try {
    const parsed = unwrapRawJson(raw);
    if (parsed === null) return DEFAULT_BENEFITS_RULES;

    const list = Array.isArray(parsed)
      ? parsed
      : typeof parsed === 'object' && Array.isArray((parsed as any).tiers)
      ? (parsed as any).tiers
      : null;

    if (list) {
      return list
        .map((t: any, idx: number) => ({
          id: t.id || `tier-${idx + 1}`,
          min_students: Number(t.min_students ?? t.minStudents ?? 0),
          reward: String(t.reward || ''),
          description: t.description ? String(t.description) : '',
          is_recurrent: t.is_recurrent !== undefined ? Boolean(t.is_recurrent) : true,
          voucher_codes: normalizeCodeList(t.voucher_codes)
        }))
        .sort((a: BenefitTier, b: BenefitTier) => Number(a.min_students) - Number(b.min_students));
    }
  } catch (e) {
    console.error('Erro ao decodificar regras de benefícios:', e);
  }
  return DEFAULT_BENEFITS_RULES;
}

export function parseWelcomeBenefit(raw?: string | BenefitTier[] | Record<string, any> | null): WelcomeBenefitConfig {
  try {
    const parsed = unwrapRawJson(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed) && (parsed as any).welcome) {
      const w = (parsed as any).welcome;
      return {
        enabled: w.enabled !== undefined ? Boolean(w.enabled) : DEFAULT_WELCOME_BENEFIT.enabled,
        title: typeof w.title === 'string' && w.title.trim() ? w.title : DEFAULT_WELCOME_BENEFIT.title,
        description: typeof w.description === 'string' ? w.description : DEFAULT_WELCOME_BENEFIT.description,
        voucher_codes: normalizeCodeList(w.voucher_codes)
      };
    }
  } catch (e) {
    console.error('Erro ao decodificar benefício de boas-vindas:', e);
  }
  return DEFAULT_WELCOME_BENEFIT;
}

export function serializeBenefitsConfig(tiers: BenefitTier[], welcome: WelcomeBenefitConfig): string {
  return JSON.stringify({
    tiers: tiers.map(t => ({
      ...t,
      voucher_codes: normalizeCodeList(t.voucher_codes)
    })),
    welcome: {
      ...welcome,
      voucher_codes: normalizeCodeList(welcome.voucher_codes)
    }
  });
}

const IGNORED_HEADERS = new Set([
  'codigo',
  'código',
  'codigos',
  'códigos',
  'voucher',
  'vouchers',
  'cupom',
  'cupons',
  'code',
  'codes',
  'chave',
  'token',
  'status',
  'situacao',
  'situação',
  'validade',
  'beneficio',
  'benefício',
  'descricao',
  'descrição',
  'nome',
  'data',
  'valor'
]);

function isIgnoredHeader(val: string): boolean {
  const norm = val
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
  return IGNORED_HEADERS.has(norm) || norm.startsWith('codigo ') || norm.startsWith('voucher ');
}

/**
 * Extrai códigos de vouchers colados (1 por linha, separados por vírgula, ponto-e-vírgula ou tab).
 */
export function extractVoucherCodesFromText(rawText: string): string[] {
  const tokens = rawText
    .split(/[\r\n,;\t]+/)
    .map(s => s.replace(/^["'\s]+|["'\s]+$/g, '').trim())
    .filter(s => s.length >= 2 && !isIgnoredHeader(s));

  return normalizeCodeList(tokens);
}

/**
 * Extrai códigos de vouchers de uma planilha Excel (.xlsx / .xls) ou CSV exportada pela EVO.
 * Detecta automaticamente colunas com cabeçalho "Código", "Voucher" ou "Cupom".
 */
export function extractVoucherCodesFromSpreadsheet(buffer: ArrayBuffer): string[] {
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) return [];

  const sheet = workbook.Sheets[firstSheetName];
  const rows = XLSX.utils.sheet_to_json<any[]>(sheet, { header: 1, defval: '' });
  if (!rows || rows.length === 0) return [];

  // Tenta localizar a coluna de código/voucher pelo cabeçalho da primeira linha
  const headerRow = rows[0] || [];
  let targetColIdx = -1;
  let hasHeaderRow = false;

  for (let c = 0; c < headerRow.length; c++) {
    const cellText = String(headerRow[c] ?? '').trim();
    if (/c[oó]digo|voucher|cupom|code|chave/i.test(cellText)) {
      targetColIdx = c;
      hasHeaderRow = true;
      break;
    }
  }

  if (targetColIdx === -1) {
    // Se não achou cabeçalho explícito, usa a primeira coluna com dados
    targetColIdx = 0;
    const firstCell = String(headerRow[0] ?? '').trim();
    hasHeaderRow = isIgnoredHeader(firstCell);
  }

  const startRow = hasHeaderRow ? 1 : 0;
  const extracted: string[] = [];
  for (let r = startRow; r < rows.length; r++) {
    const row = rows[r];
    if (!Array.isArray(row)) continue;
    const rawVal = String(row[targetColIdx] ?? '').replace(/^["'\s]+|["'\s]+$/g, '').trim();
    if (rawVal.length >= 2 && !isIgnoredHeader(rawVal)) {
      extracted.push(rawVal);
    }
  }

  return normalizeCodeList(extracted);
}

/**
 * Mescla novos códigos EVO ao estoque existente, ignorando duplicados e códigos já utilizados.
 */
export function mergeUniqueVoucherCodes(
  existing: string[],
  incoming: string[],
  alreadyUsedCodes: Set<string> = new Set()
): {
  merged: string[];
  addedCount: number;
  skippedDuplicates: number;
  skippedUsed: number;
} {
  const existingKeys = new Set(existing.map(c => c.trim().toUpperCase()));
  const merged = [...existing];
  let addedCount = 0;
  let skippedDuplicates = 0;
  let skippedUsed = 0;

  for (const raw of incoming) {
    const code = raw.trim();
    if (!code) continue;
    const key = code.toUpperCase();
    if (alreadyUsedCodes.has(key)) {
      skippedUsed++;
      continue;
    }
    if (existingKeys.has(key)) {
      skippedDuplicates++;
      continue;
    }
    existingKeys.add(key);
    merged.push(code);
    addedCount++;
  }

  return { merged, addedCount, skippedDuplicates, skippedUsed };
}

export function generateRedemptionCode(rewardTitle: string): string {
  const letters = rewardTitle
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z]/g, '')
    .slice(0, 3)
    .toUpperCase() || 'BEN';

  const randomNum = Math.floor(1000 + Math.random() * 9000);
  return `GG-${randomNum}-${letters}`;
}
