import { BenefitTier, WelcomeBenefitConfig } from '../types';

export const WELCOME_TIER_ID = 'welcome-signup';

export const DEFAULT_WELCOME_BENEFIT: WelcomeBenefitConfig = {
  enabled: true,
  title: 'Bioimpedância Gratuita',
  description: 'Presente de boas-vindas Garden Gold no seu primeiro cadastro! Apresente este código na recepção para agendar sua avaliação de bioimpedância.'
};

export const DEFAULT_BENEFITS_RULES: BenefitTier[] = [
  {
    id: 'tier-1',
    min_students: 5,
    reward: 'Squeeze Térmico Exclusivo Garden Gold',
    description: 'Brinde personalizado oficial de boas-vindas para personals parceiros',
    is_recurrent: false // Pontual / Único (boas-vindas)
  },
  {
    id: 'tier-2',
    min_students: 10,
    reward: 'Camiseta Dry-Fit Oficial Personal Trainer',
    description: 'Uniforme oficial premium Garden Gold exclusivo para o profissional',
    is_recurrent: false // Pontual / Único (uniforme oficial)
  },
  {
    id: 'tier-3',
    min_students: 15,
    reward: 'Destaque no Instagram & Mídias da Academia',
    description: 'Divulgação do perfil profissional para todos os alunos e seguidores',
    is_recurrent: true // Recorrente mensal
  },
  {
    id: 'tier-4',
    min_students: 20,
    reward: 'Isenção de Taxa de Avaliação Física + Bônus Especial',
    description: 'Acesso prioritário a salas de avaliação e benefício especial de fidelidade',
    is_recurrent: true // Recorrente mensal
  }
];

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
          is_recurrent: t.is_recurrent !== undefined ? Boolean(t.is_recurrent) : true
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
        description: typeof w.description === 'string' ? w.description : DEFAULT_WELCOME_BENEFIT.description
      };
    }
  } catch (e) {
    console.error('Erro ao decodificar benefício de boas-vindas:', e);
  }
  return DEFAULT_WELCOME_BENEFIT;
}

export function serializeBenefitsConfig(tiers: BenefitTier[], welcome: WelcomeBenefitConfig): string {
  return JSON.stringify({
    tiers,
    welcome
  });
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
