import { BenefitTier } from '../types';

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

export function parseBenefitsRules(raw?: string | BenefitTier[] | null): BenefitTier[] {
  if (raw === undefined || raw === null || raw === '') return DEFAULT_BENEFITS_RULES;
  try {
    let parsed: unknown = raw;
    // Se vier como string JSON (ou string duplamente serializada do JSONB)
    while (typeof parsed === 'string') {
      const trimmed = parsed.trim();
      if (!trimmed) return DEFAULT_BENEFITS_RULES;
      parsed = JSON.parse(trimmed);
    }

    if (Array.isArray(parsed)) {
      return parsed
        .map((t: any, idx: number) => ({
          id: t.id || `tier-${idx + 1}`,
          min_students: Number(t.min_students ?? t.minStudents ?? 0),
          reward: String(t.reward || ''),
          description: t.description ? String(t.description) : '',
          is_recurrent: t.is_recurrent !== undefined ? Boolean(t.is_recurrent) : true
        }))
        .sort((a, b) => Number(a.min_students) - Number(b.min_students));
    }
  } catch (e) {
    console.error('Erro ao decodificar regras de benefícios:', e);
  }
  return DEFAULT_BENEFITS_RULES;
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
