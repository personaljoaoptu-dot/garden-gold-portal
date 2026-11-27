import { formatCompetenceLabel } from './dateUtils';

export const DEFAULT_EMAIL_SUBJECT =
  '[Garden Gold Academia] Lembrete: Atualização da relação de alunos ({competencia})';

export const DEFAULT_EMAIL_TEMPLATE =
`Olá {nome},

Passando para lembrar que o prazo para atualização da sua lista de alunos atendidos referente a {competencia} na {academia} encerra no dia {dia_limite}.

Para atualizar ou confirmar seus alunos, acesse o portal:
{link_portal}

Se você já realizou o procedimento recentemente, por favor desconsidere esta mensagem.

Qualquer dúvida, conte com a coordenação.

Atenciosamente,
Coordenação • {academia}`;

export interface EmailReminderParams {
  name: string;
  competence: string;
  endDay: number;
  academyName: string;
  portalLink?: string;
}

export const formatEmailReminder = (
  subjectTemplate: string | undefined,
  bodyTemplate: string | undefined,
  params: EmailReminderParams
): { subject: string; body: string } => {
  const portalUrl = params.portalLink || (typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5173');
  const compLabel = formatCompetenceLabel(params.competence);

  const rawSubject = subjectTemplate && subjectTemplate.trim() ? subjectTemplate : DEFAULT_EMAIL_SUBJECT;
  const rawBody = bodyTemplate && bodyTemplate.trim() ? bodyTemplate : DEFAULT_EMAIL_TEMPLATE;

  const replaceVars = (text: string) => {
    return text
      .replace(/{nome}/g, params.name)
      .replace(/{competencia}/g, compLabel)
      .replace(/{dia_limite}/g, String(params.endDay))
      .replace(/{academia}/g, params.academyName)
      .replace(/{link_portal}/g, portalUrl);
  };

  return {
    subject: replaceVars(rawSubject),
    body: replaceVars(rawBody)
  };
};

export const openEmailClient = (toEmail: string, subject: string, body: string) => {
  const mailtoUrl = `mailto:${encodeURIComponent(toEmail)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  window.open(mailtoUrl, '_self');
};
