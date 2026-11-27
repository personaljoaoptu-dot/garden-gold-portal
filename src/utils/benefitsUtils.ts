import { BenefitTier } from '../types';

export const DEFAULT_BENEFITS_RULES: BenefitTier[] = [
  {
    id: 'tier-1',
    min_students: 5,
    reward: 'Squeeze Térmico Exclusivo Garden Gold',
    description: 'Brinde personalizado oficial de boas-vindas para personals parceiros'
  },
  {
    id: 'tier-2',
    min_students: 10,
    reward: 'Camiseta Dry-Fit Oficial Personal Trainer',
    description: 'Uniforme oficial premium Garden Gold exclusivo para o profissional'
  },
  {
    id: 'tier-3',
    min_students: 15,
    reward: 'Destaque no Instagram & Mídias da Academia',
    description: 'Divulgação do perfil profissional para todos os alunos e seguidores'
  },
  {
    id: 'tier-4',
    min_students: 20,
    reward: 'Isenção de Taxa de Avaliação Física + Bônus Especial',
    description: 'Acesso prioritário a salas de avaliação e benefício especial de fidelidade'
  }
];

export function parseBenefitsRules(raw?: string): BenefitTier[] {
  if (!raw) return DEFAULT_BENEFITS_RULES;
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.sort((a, b) => Number(a.min_students) - Number(b.min_students));
    }
  } catch (e) {
    console.error('Erro ao decodificar regras de benefícios:', e);
  }
  return DEFAULT_BENEFITS_RULES;
}
