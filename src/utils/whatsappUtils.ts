import { formatCompetenceLabel } from './dateUtils';

export const DEFAULT_WHATSAPP_TEMPLATE =
  'Olá {nome}! Passando para lembrar da atualização da sua lista de alunos de {competencia} no Portal da {academia}. O prazo limite é até o dia {dia_limite}. Qualquer dúvida, conte conosco!';

export interface WhatsAppReminderParams {
  name: string;
  competence: string;
  endDay: number;
  academyName: string;
}

export const formatWhatsAppReminder = (
  template: string | undefined,
  params: WhatsAppReminderParams
): string => {
  const tmpl = template && template.trim() ? template : DEFAULT_WHATSAPP_TEMPLATE;

  return tmpl
    .replace(/{nome}/g, params.name)
    .replace(/{competencia}/g, formatCompetenceLabel(params.competence))
    .replace(/{dia_limite}/g, String(params.endDay))
    .replace(/{academia}/g, params.academyName);
};

export const openWhatsAppUrl = (phone: string, text: string) => {
  const cleanPhone = phone.replace(/\D/g, '');
  const phoneWithDDI = cleanPhone.startsWith('55') ? cleanPhone : `55${cleanPhone}`;
  const encodedText = encodeURIComponent(text);
  window.open(`https://api.whatsapp.com/send?phone=${phoneWithDDI}&text=${encodedText}`, '_blank');
};
