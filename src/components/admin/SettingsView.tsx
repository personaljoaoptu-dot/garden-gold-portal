import React, { useState, useEffect } from 'react';
import { useData } from '../../context/DataContext';
import {
  Calendar,
  Lock,
  Unlock,
  Building,
  CheckCircle2,
  MessageCircle,
  Mail,
  RotateCcw,
  Sparkles,
  Info,
  Gift,
  Trophy,
  Plus,
  Trash2,
  Award
} from 'lucide-react';
import { DEFAULT_WHATSAPP_TEMPLATE, formatWhatsAppReminder } from '../../utils/whatsappUtils';
import { DEFAULT_EMAIL_SUBJECT, DEFAULT_EMAIL_TEMPLATE, formatEmailReminder } from '../../utils/emailUtils';
import { BenefitTier, WelcomeBenefitConfig } from '../../types';
import {
  DEFAULT_BENEFITS_RULES,
  WELCOME_TIER_ID,
  parseBenefitsRules,
  parseWelcomeBenefit,
  serializeBenefitsConfig
} from '../../utils/benefitsUtils';
import { formatCompetenceLabel, getCurrentCompetence } from '../../utils/dateUtils';
import { EvoVoucherPoolManager } from './EvoVoucherPoolManager';

export const SettingsView: React.FC = () => {
  const { settings, redemptions, updateSettings } = useData();

  const [activeSubTab, setActiveSubTab] = useState<'period' | 'whatsapp' | 'email' | 'benefits'>('period');
  const [activeComp, setActiveComp] = useState(settings.active_competence);
  const [startDay, setStartDay] = useState(settings.submission_start_day);
  const [endDay, setEndDay] = useState(settings.submission_end_day);
  const [isOpen, setIsOpen] = useState(settings.is_period_open);
  const [academyName, setAcademyName] = useState(settings.academy_name);
  const [contactEmail, setContactEmail] = useState(settings.contact_email);
  const [whatsappTemplate, setWhatsappTemplate] = useState(
    settings.whatsapp_reminder_template || DEFAULT_WHATSAPP_TEMPLATE
  );
  const [emailSubject, setEmailSubject] = useState(
    settings.email_reminder_subject || DEFAULT_EMAIL_SUBJECT
  );
  const [emailTemplate, setEmailTemplate] = useState(
    settings.email_reminder_template || DEFAULT_EMAIL_TEMPLATE
  );

  const [benefitsEnabled, setBenefitsEnabled] = useState<boolean>(
    settings.benefits_enabled !== undefined ? settings.benefits_enabled : true
  );
  const [benefitsTitle, setBenefitsTitle] = useState(
    settings.benefits_title || 'Programa de Benefícios & Metas'
  );
  const [benefitsRules, setBenefitsRules] = useState<BenefitTier[]>(() =>
    parseBenefitsRules(settings.benefits_rules)
  );
  const [welcomeBenefit, setWelcomeBenefit] = useState<WelcomeBenefitConfig>(() =>
    parseWelcomeBenefit(settings.benefits_rules)
  );
  const [benefitsMysteryMode, setBenefitsMysteryMode] = useState<boolean>(
    settings.benefits_mystery_mode !== undefined ? settings.benefits_mystery_mode : true
  );

  // Impede que o mesmo código de voucher seja importado em dois benefícios diferentes ou reutilizado
  const getBlockedCodesFor = (targetId: string): Set<string> => {
    const blocked = new Set<string>(redemptions.map(r => r.code.trim().toUpperCase()));
    if (targetId !== WELCOME_TIER_ID) {
      (welcomeBenefit.voucher_codes || []).forEach(c => blocked.add(c.trim().toUpperCase()));
    }
    benefitsRules.forEach(rule => {
      if (rule.id !== targetId) {
        (rule.voucher_codes || []).forEach(c => blocked.add(c.trim().toUpperCase()));
      }
    });
    return blocked;
  };

  // Mantém o formulário sincronizado quando settings carrega do Supabase
  useEffect(() => {
    if (!settings.updated_at) return;
    setActiveComp(settings.active_competence);
    setStartDay(settings.submission_start_day);
    setEndDay(settings.submission_end_day);
    setIsOpen(settings.is_period_open);
    setAcademyName(settings.academy_name);
    setContactEmail(settings.contact_email);
    setWhatsappTemplate(settings.whatsapp_reminder_template || DEFAULT_WHATSAPP_TEMPLATE);
    setEmailSubject(settings.email_reminder_subject || DEFAULT_EMAIL_SUBJECT);
    setEmailTemplate(settings.email_reminder_template || DEFAULT_EMAIL_TEMPLATE);
    setBenefitsEnabled(settings.benefits_enabled !== undefined ? settings.benefits_enabled : true);
    setBenefitsTitle(settings.benefits_title || 'Programa de Benefícios & Metas');
    setBenefitsRules(parseBenefitsRules(settings.benefits_rules));
    setWelcomeBenefit(parseWelcomeBenefit(settings.benefits_rules));
    setBenefitsMysteryMode(settings.benefits_mystery_mode !== undefined ? settings.benefits_mystery_mode : true);
  }, [settings.updated_at]);

  const [savedSuccess, setSavedSuccess] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateSettings({
      active_competence: activeComp,
      submission_start_day: Number(startDay),
      submission_end_day: Number(endDay),
      is_period_open: isOpen,
      academy_name: academyName,
      contact_email: contactEmail,
      whatsapp_reminder_template: whatsappTemplate,
      email_reminder_subject: emailSubject,
      email_reminder_template: emailTemplate,
      benefits_enabled: benefitsEnabled,
      benefits_title: benefitsTitle,
      benefits_rules: serializeBenefitsConfig(benefitsRules, welcomeBenefit),
      benefits_mystery_mode: benefitsMysteryMode
    });

    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 3000);
  };

  const handleAddBenefitRule = () => {
    const lastMin = benefitsRules.length > 0 ? Number(benefitsRules[benefitsRules.length - 1].min_students) : 0;
    const newTier: BenefitTier = {
      id: `tier-${Date.now()}`,
      min_students: lastMin + 5,
      reward: 'Novo Prêmio Exclusivo',
      description: 'Descrição e detalhes do benefício',
      is_recurrent: true
    };
    setBenefitsRules(prev => [...prev, newTier]);
  };

  const handleUpdateBenefitRule = (index: number, field: keyof BenefitTier, value: any) => {
    setBenefitsRules(prev =>
      prev.map((r, i) => (i === index ? { ...r, [field]: value } : r))
    );
  };

  const handleUpdateTierVouchers = async (index: number, nextCodes: string[]) => {
    const nextRules = benefitsRules.map((r, i) =>
      i === index ? { ...r, voucher_codes: nextCodes } : r
    );
    setBenefitsRules(nextRules);
    await updateSettings({
      benefits_rules: serializeBenefitsConfig(nextRules, welcomeBenefit)
    });
  };

  const handleUpdateWelcomeVouchers = async (nextCodes: string[]) => {
    const nextWelcome = { ...welcomeBenefit, voucher_codes: nextCodes };
    setWelcomeBenefit(nextWelcome);
    await updateSettings({
      benefits_rules: serializeBenefitsConfig(benefitsRules, nextWelcome)
    });
  };

  const handleRemoveBenefitRule = (index: number) => {
    setBenefitsRules(prev => prev.filter((_, i) => i !== index));
  };

  const handleResetBenefitsRules = () => {
    setBenefitsTitle('Programa de Benefícios & Metas');
    setBenefitsRules(DEFAULT_BENEFITS_RULES);
  };

  const insertWhatsappVariable = (variable: string) => {
    setWhatsappTemplate(prev => `${prev} ${variable}`);
  };

  const insertEmailVariable = (variable: string, target: 'subject' | 'body') => {
    if (target === 'subject') {
      setEmailSubject(prev => `${prev} ${variable}`);
    } else {
      setEmailTemplate(prev => `${prev} ${variable}`);
    }
  };

  const handleResetWhatsappTemplate = () => {
    setWhatsappTemplate(DEFAULT_WHATSAPP_TEMPLATE);
  };

  const handleResetEmailTemplate = () => {
    setEmailSubject(DEFAULT_EMAIL_SUBJECT);
    setEmailTemplate(DEFAULT_EMAIL_TEMPLATE);
  };

  // Prévia WhatsApp
  const previewWhatsappMessage = formatWhatsAppReminder(whatsappTemplate, {
    name: 'Carlos Eduardo',
    competence: activeComp,
    endDay: Number(endDay),
    academyName: academyName
  });

  // Prévia E-mail
  const previewEmail = formatEmailReminder(emailSubject, emailTemplate, {
    name: 'Carlos Eduardo Silva',
    competence: activeComp,
    endDay: Number(endDay),
    academyName: academyName
  });

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Cabeçalho */}
      <div>
        <h2 className="text-2xl font-extrabold text-garden-dark">Configurações do Sistema</h2>
        <p className="text-xs text-gray-500 mt-0.5">
          Defina as competências ativas, janelas de entrega mensal e os modelos de lembrete via WhatsApp e E-mail da academia.
        </p>
      </div>

      {savedSuccess && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2 animate-in fade-in">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <span className="font-bold">Configurações salvas e aplicadas com sucesso!</span>
        </div>
      )}

      {/* Abas Internas de Configuração */}
      <div className="flex flex-wrap items-center gap-2 border-b border-gray-200 pb-2">
        <button
          type="button"
          onClick={() => setActiveSubTab('period')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
            activeSubTab === 'period'
              ? 'bg-garden-dark text-white shadow-xs'
              : 'text-gray-600 hover:text-garden-dark hover:bg-gray-100'
          }`}
        >
          <Calendar className="w-3.5 h-3.5" />
          <span>Período & Academia</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('whatsapp')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
            activeSubTab === 'whatsapp'
              ? 'bg-emerald-600 text-white shadow-xs'
              : 'text-emerald-700 hover:bg-emerald-50 border border-emerald-200'
          }`}
        >
          <MessageCircle className="w-3.5 h-3.5" />
          <span>Lembrete WhatsApp</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('email')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
            activeSubTab === 'email'
              ? 'bg-sky-600 text-white shadow-xs'
              : 'text-sky-700 hover:bg-sky-50 border border-sky-200'
          }`}
        >
          <Mail className="w-3.5 h-3.5" />
          <span>Lembrete E-mail</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('benefits')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
            activeSubTab === 'benefits'
              ? 'bg-amber-600 text-white shadow-xs'
              : 'text-amber-800 hover:bg-amber-50 border border-amber-200'
          }`}
        >
          <Gift className="w-3.5 h-3.5" />
          <span>Benefícios & Metas</span>
        </button>
      </div>

      <form onSubmit={handleSave} className="bg-white rounded-3xl border border-gray-100 p-6 sm:p-8 shadow-card space-y-6">
        {/* Aba 1: Período & Academia */}
        {activeSubTab === 'period' && (
          <div className="space-y-6 animate-in fade-in duration-150">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <h3 className="text-sm font-bold text-garden-dark flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-gold-600" />
                  <span>Competência e Período de Abertura</span>
                </h3>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span>Virada Automática Mensal Ativa ({formatCompetenceLabel(getCurrentCompetence())})</span>
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Competência Ativa (AAAA-MM) *
                  </label>
                  <input
                    type="text"
                    placeholder={getCurrentCompetence()}
                    value={activeComp}
                    onChange={e => setActiveComp(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm font-bold text-garden-dark outline-none focus:ring-2 focus:ring-gold-500"
                    required
                  />
                  <span className="text-[11px] text-emerald-700 font-medium mt-0.5 block">
                    Gira automaticamente no dia 1º de cada mês
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Dia Inicial de Entrega *
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={31}
                    value={startDay}
                    onChange={e => setStartDay(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm font-bold text-garden-dark outline-none focus:ring-2 focus:ring-gold-500"
                    required
                  />
                  <span className="text-[11px] text-gray-400 mt-0.5 block">Padrão: dia 1</span>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Dia Limite de Encerramento *
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={31}
                    value={endDay}
                    onChange={e => setEndDay(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm font-bold text-garden-dark outline-none focus:ring-2 focus:ring-gold-500"
                    required
                  />
                  <span className="text-[11px] text-gray-400 mt-0.5 block">Padrão: dia 10</span>
                </div>
              </div>
            </div>

            {/* Chave Geral de Abertura */}
            <div className="pt-4 border-t border-gray-100 flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-gray-900 block">Status do Período de Cadastro Mensal</span>
                <span className="text-[11px] text-gray-500">
                  {isOpen
                    ? 'O envio mensal está aberto para todos os Personal Trainers preencherem.'
                    : 'O envio mensal está bloqueado temporariamente pela coordenação.'}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setIsOpen(!isOpen)}
                className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition ${
                  isOpen
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-300'
                    : 'bg-rose-50 text-rose-700 border border-rose-300'
                }`}
              >
                {isOpen ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                <span>{isOpen ? 'Período Aberto' : 'Período Bloqueado'}</span>
              </button>
            </div>

            {/* Informações Institucionais */}
            <div className="pt-4 border-t border-gray-100">
              <h3 className="text-sm font-bold text-garden-dark mb-4 flex items-center gap-2">
                <Building className="w-4 h-4 text-gold-600" />
                <span>Dados da Academia</span>
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Nome da Academia
                  </label>
                  <input
                    type="text"
                    value={academyName}
                    onChange={e => setAcademyName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm outline-none focus:ring-2 focus:ring-gold-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    E-mail para Contato da Coordenação
                  </label>
                  <input
                    type="email"
                    value={contactEmail}
                    onChange={e => setContactEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm outline-none focus:ring-2 focus:ring-gold-500"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Aba 2: Configuração da Mensagem WhatsApp */}
        {activeSubTab === 'whatsapp' && (
          <div className="space-y-6 animate-in fade-in duration-150">
            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-bold text-garden-dark flex items-center gap-2">
                  <MessageCircle className="w-4 h-4 text-emerald-600" />
                  <span>Modelo de Mensagem de Lembrete (WhatsApp)</span>
                </h3>

                <button
                  type="button"
                  onClick={handleResetWhatsappTemplate}
                  className="text-[11px] font-bold text-gray-500 hover:text-emerald-700 flex items-center gap-1 transition cursor-pointer"
                  title="Restaurar mensagem padrão recomendada"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Restaurar Padrão</span>
                </button>
              </div>

              <p className="text-xs text-gray-500 mb-4">
                Esta mensagem é aberta automaticamente no WhatsApp ao clicar no botão de cobrança de qualquer personal pendente.
              </p>

              {/* Tags de variáveis dinâmicas */}
              <div className="p-3.5 rounded-2xl bg-gray-50 border border-gray-200/80 mb-3 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-gray-700">
                  <Sparkles className="w-3.5 h-3.5 text-gold-600" />
                  <span>Variáveis disponíveis (clique para inserir no texto):</span>
                </div>
                <div className="flex flex-wrap gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => insertWhatsappVariable('{nome}')}
                    className="px-2.5 py-1 rounded-lg bg-white border border-gray-300 hover:border-gold-500 text-garden-dark font-mono font-bold transition shadow-2xs"
                  >
                    + {'{nome}'} <span className="text-[10px] text-gray-400 font-sans font-normal">(Nome)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => insertWhatsappVariable('{competencia}')}
                    className="px-2.5 py-1 rounded-lg bg-white border border-gray-300 hover:border-gold-500 text-garden-dark font-mono font-bold transition shadow-2xs"
                  >
                    + {'{competencia}'} <span className="text-[10px] text-gray-400 font-sans font-normal">(Mês ativo)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => insertWhatsappVariable('{dia_limite}')}
                    className="px-2.5 py-1 rounded-lg bg-white border border-gray-300 hover:border-gold-500 text-garden-dark font-mono font-bold transition shadow-2xs"
                  >
                    + {'{dia_limite}'} <span className="text-[10px] text-gray-400 font-sans font-normal">(Dia limite)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => insertWhatsappVariable('{academia}')}
                    className="px-2.5 py-1 rounded-lg bg-white border border-gray-300 hover:border-gold-500 text-garden-dark font-mono font-bold transition shadow-2xs"
                  >
                    + {'{academia}'} <span className="text-[10px] text-gray-400 font-sans font-normal">({academyName})</span>
                  </button>
                </div>
              </div>

              {/* Textarea de edição */}
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Texto da Mensagem:
                </label>
                <textarea
                  rows={4}
                  value={whatsappTemplate}
                  onChange={e => setWhatsappTemplate(e.target.value)}
                  className="w-full p-3.5 rounded-2xl border border-gray-200 text-xs sm:text-sm font-medium text-gray-800 outline-none focus:ring-2 focus:ring-emerald-500 leading-relaxed"
                  placeholder="Digite a mensagem padrão..."
                  required
                />
              </div>

              {/* Pré-visualização WhatsApp */}
              <div className="mt-4 p-4 rounded-2xl bg-[#EFEAE2] border border-[#DDD5CA]">
                <span className="text-[11px] font-bold uppercase tracking-wider text-gray-600 block mb-2">
                  Pré-visualização de como o Personal receberá:
                </span>
                <div className="max-w-md bg-white p-3.5 rounded-2xl rounded-tl-xs shadow-xs text-xs text-gray-900 leading-relaxed relative">
                  <p className="whitespace-pre-wrap">{previewWhatsappMessage}</p>
                  <div className="flex items-center justify-end gap-1 mt-1 text-[10px] text-gray-400">
                    <span>10:45</span>
                    <span className="text-emerald-600 font-bold">✓✓</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Aba 3: Configuração da Mensagem de E-mail */}
        {activeSubTab === 'email' && (
          <div className="space-y-6 animate-in fade-in duration-150">
            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-bold text-garden-dark flex items-center gap-2">
                  <Mail className="w-4 h-4 text-sky-600" />
                  <span>Modelo de Mensagem de Lembrete (E-mail)</span>
                </h3>

                <button
                  type="button"
                  onClick={handleResetEmailTemplate}
                  className="text-[11px] font-bold text-gray-500 hover:text-sky-700 flex items-center gap-1 transition cursor-pointer"
                  title="Restaurar assunto e corpo padrão"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Restaurar Padrão</span>
                </button>
              </div>

              <p className="text-xs text-gray-500 mb-4">
                Personalize o assunto e o conteúdo do e-mail de cobrança disparado para os profissionais com envio pendente.
              </p>

              {/* Tags de variáveis dinâmicas */}
              <div className="p-3.5 rounded-2xl bg-gray-50 border border-gray-200/80 mb-4 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-gray-700">
                  <Sparkles className="w-3.5 h-3.5 text-gold-600" />
                  <span>Variáveis disponíveis (clique para inserir no corpo):</span>
                </div>
                <div className="flex flex-wrap gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => insertEmailVariable('{nome}', 'body')}
                    className="px-2.5 py-1 rounded-lg bg-white border border-gray-300 hover:border-gold-500 text-garden-dark font-mono font-bold transition shadow-2xs"
                  >
                    + {'{nome}'}
                  </button>
                  <button
                    type="button"
                    onClick={() => insertEmailVariable('{competencia}', 'body')}
                    className="px-2.5 py-1 rounded-lg bg-white border border-gray-300 hover:border-gold-500 text-garden-dark font-mono font-bold transition shadow-2xs"
                  >
                    + {'{competencia}'}
                  </button>
                  <button
                    type="button"
                    onClick={() => insertEmailVariable('{dia_limite}', 'body')}
                    className="px-2.5 py-1 rounded-lg bg-white border border-gray-300 hover:border-gold-500 text-garden-dark font-mono font-bold transition shadow-2xs"
                  >
                    + {'{dia_limite}'}
                  </button>
                  <button
                    type="button"
                    onClick={() => insertEmailVariable('{academia}', 'body')}
                    className="px-2.5 py-1 rounded-lg bg-white border border-gray-300 hover:border-gold-500 text-garden-dark font-mono font-bold transition shadow-2xs"
                  >
                    + {'{academia}'}
                  </button>
                  <button
                    type="button"
                    onClick={() => insertEmailVariable('{link_portal}', 'body')}
                    className="px-2.5 py-1 rounded-lg bg-white border border-gray-300 hover:border-gold-500 text-garden-dark font-mono font-bold transition shadow-2xs"
                  >
                    + {'{link_portal}'} <span className="text-[10px] text-gray-400 font-sans font-normal">(Link do Portal)</span>
                  </button>
                </div>
              </div>

              {/* Campo de Assunto */}
              <div className="mb-4">
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Assunto do E-mail:
                </label>
                <input
                  type="text"
                  value={emailSubject}
                  onChange={e => setEmailSubject(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-xs sm:text-sm font-bold text-gray-800 outline-none focus:ring-2 focus:ring-sky-500"
                  required
                />
              </div>

              {/* Textarea do Corpo */}
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Corpo da Mensagem (Texto):
                </label>
                <textarea
                  rows={6}
                  value={emailTemplate}
                  onChange={e => setEmailTemplate(e.target.value)}
                  className="w-full p-3.5 rounded-2xl border border-gray-200 text-xs sm:text-sm font-medium text-gray-800 outline-none focus:ring-2 focus:ring-sky-500 leading-relaxed font-sans"
                  placeholder="Digite o texto do e-mail..."
                  required
                />
              </div>

              {/* Pré-visualização E-mail */}
              <div className="mt-5 p-5 rounded-3xl bg-slate-50 border border-slate-200 space-y-3">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                  Prévia de como o e-mail será recebido:
                </span>

                <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 shadow-sm space-y-4">
                  <div className="space-y-1.5 pb-3 border-b border-slate-100 text-xs">
                    <div className="flex items-center justify-between text-slate-500">
                      <span>De: <strong>{academyName}</strong> &lt;{contactEmail}&gt;</span>
                      <span className="text-[11px] text-slate-400">Hoje às 09:30</span>
                    </div>
                    <div className="text-slate-500">
                      <span>Para: <strong>Carlos Eduardo Silva</strong> &lt;carlos@email.com&gt;</span>
                    </div>
                    <div className="pt-1 text-slate-900 font-extrabold text-sm">
                      Assunto: {previewEmail.subject}
                    </div>
                  </div>

                  <div className="text-xs sm:text-sm text-slate-800 leading-relaxed whitespace-pre-wrap font-sans">
                    {previewEmail.body}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Aba 4: Benefícios & Metas */}
        {activeSubTab === 'benefits' && (
          <div className="space-y-6 animate-in fade-in duration-150">
            <div>
              <h3 className="text-sm font-bold text-garden-dark mb-1 flex items-center gap-2">
                <Gift className="w-4 h-4 text-amber-600" />
                <span>Programa de Benefícios & Metas para Personal Trainers</span>
              </h3>
              <p className="text-xs text-gray-500">
                Incentive os personais parceiros definindo prêmios por volume de alunos atendidos no mês.
              </p>
            </div>

            {/* Chave Liga/Desliga Geral do Programa */}
            <div className={`p-5 rounded-2xl border transition-all ${
              benefitsEnabled
                ? 'bg-gradient-to-r from-amber-50/80 to-gold-50/50 border-amber-300/80 shadow-2xs'
                : 'bg-gray-50 border-gray-200'
            }`}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-black text-gray-900 uppercase tracking-wider">
                      Status do Módulo de Benefícios
                    </span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      benefitsEnabled
                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                        : 'bg-gray-200 text-gray-600'
                    }`}>
                      {benefitsEnabled ? '🟢 Ativo no Portal' : '⚪ Desativado'}
                    </span>
                  </div>
                  <p className="text-xs text-gray-600 max-w-xl">
                    {benefitsEnabled
                      ? 'O programa de metas e prêmios está VISÍVEL para todos os Personal Trainers em suas páginas principais.'
                      : 'O programa está DESATIVADO. Ele foi COMPLETAMENTE ocultado da tela dos personais trainers.'}
                  </p>
                </div>

                <label className="relative inline-flex items-center cursor-pointer select-none shrink-0">
                  <input
                    type="checkbox"
                    checked={benefitsEnabled}
                    onChange={e => setBenefitsEnabled(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-14 h-7 bg-gray-300 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[3px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-6 after:w-6 after:transition-all peer-checked:bg-amber-600 shadow-inner"></div>
                  <span className="ml-3 text-xs font-extrabold text-gray-800">
                    {benefitsEnabled ? 'Ativado' : 'Desativado'}
                  </span>
                </label>
              </div>
            </div>

            {/* Benefício Automático de Boas-Vindas (Primeiro Cadastro) */}
            <div className={`p-4 sm:p-5 rounded-2xl border transition-all space-y-4 ${
              welcomeBenefit.enabled
                ? 'bg-emerald-50/70 border-emerald-200 shadow-2xs'
                : 'bg-gray-50 border-gray-200'
            }`}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-black text-emerald-950 uppercase tracking-wider">
                      🎁 Benefício Automático de Boas-Vindas (Primeiro Cadastro)
                    </span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      welcomeBenefit.enabled
                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                        : 'bg-gray-200 text-gray-600'
                    }`}>
                      {welcomeBenefit.enabled ? 'Ativado' : 'Desativado'}
                    </span>
                  </div>
                  <p className="text-xs text-gray-600 max-w-xl">
                    {welcomeBenefit.enabled
                      ? 'Todo personal trainer que se cadastrar e entrar no portal recebe automaticamente um voucher exclusivo (1 vez por profissional) para resgatar na recepção — sem precisar atingir meta de alunos.'
                      : 'Nenhum voucher automático será gerado no primeiro cadastro dos personais.'}
                  </p>
                </div>

                <label className="relative inline-flex items-center cursor-pointer select-none shrink-0">
                  <input
                    type="checkbox"
                    checked={welcomeBenefit.enabled}
                    onChange={e => setWelcomeBenefit(prev => ({ ...prev, enabled: e.target.checked }))}
                    className="sr-only peer"
                  />
                  <div className="w-12 h-6 bg-gray-300 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600 shadow-inner"></div>
                  <span className="ml-2.5 text-xs font-bold text-gray-800">
                    {welcomeBenefit.enabled ? 'Ativo' : 'Inativo'}
                  </span>
                </label>
              </div>

              {welcomeBenefit.enabled && (
                <div className="space-y-3 pt-3 border-t border-emerald-200/70">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-emerald-950 mb-1">
                        Nome do Benefício de Boas-Vindas *
                      </label>
                      <input
                        type="text"
                        value={welcomeBenefit.title}
                        onChange={e => setWelcomeBenefit(prev => ({ ...prev, title: e.target.value }))}
                        placeholder="Ex: Bioimpedância Gratuita"
                        className="w-full px-3.5 py-2 bg-white border border-emerald-200 focus:border-emerald-500 rounded-xl text-xs font-bold text-gray-900 focus:outline-hidden"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-emerald-950 mb-1">
                        Mensagem / Instruções para o Personal
                      </label>
                      <input
                        type="text"
                        value={welcomeBenefit.description}
                        onChange={e => setWelcomeBenefit(prev => ({ ...prev, description: e.target.value }))}
                        placeholder="Ex: Apresente o código na recepção para agendar sua avaliação"
                        className="w-full px-3.5 py-2 bg-white border border-emerald-200 focus:border-emerald-500 rounded-xl text-xs text-gray-800 focus:outline-hidden"
                      />
                    </div>
                  </div>

                  <EvoVoucherPoolManager
                    codes={welcomeBenefit.voucher_codes || []}
                    distributedCount={redemptions.filter(r => r.tier_id === WELCOME_TIER_ID).length}
                    alreadyUsedCodes={getBlockedCodesFor(WELCOME_TIER_ID)}
                    onChangeCodes={handleUpdateWelcomeVouchers}
                    accent="emerald"
                  />
                </div>
              )}
            </div>

            {/* Chave do Modo Curiosidade / Revelação Progressiva (Gamificação Secreta) */}
            <div className={`p-4 sm:p-5 rounded-2xl border transition-all ${
              benefitsMysteryMode
                ? 'bg-purple-50/70 border-purple-200/90 shadow-2xs'
                : 'bg-gray-50 border-gray-200'
            }`}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-black text-purple-950 uppercase tracking-wider flex items-center gap-1.5">
                      <span>🔒 Modo Curiosidade (Metas Futuras Borradas / Prêmio Secreto)</span>
                    </span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      benefitsMysteryMode
                        ? 'bg-purple-100 text-purple-800 border border-purple-300'
                        : 'bg-gray-200 text-gray-600'
                    }`}>
                      {benefitsMysteryMode ? 'Ativado' : 'Desativado'}
                    </span>
                  </div>
                  <p className="text-xs text-gray-600 max-w-xl">
                    {benefitsMysteryMode
                      ? 'Gera curiosidade nos profissionais: o personal vê as metas já conquistadas e a PRÓXIMA meta imediata. As metas seguintes ficam com efeito borrado e cadeado ("Prêmio Secreto"), aguçando a curiosidade até ele atingir a meta anterior.'
                      : 'Todas as metas e prêmios ficam visíveis e abertos para o personal trainer.'}
                  </p>
                </div>

                <label className="relative inline-flex items-center cursor-pointer select-none shrink-0">
                  <input
                    type="checkbox"
                    checked={benefitsMysteryMode}
                    onChange={e => setBenefitsMysteryMode(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-12 h-6 bg-gray-300 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-purple-600 shadow-inner"></div>
                  <span className="ml-2.5 text-xs font-bold text-gray-800">
                    {benefitsMysteryMode ? 'Ativo' : 'Inativo'}
                  </span>
                </label>
              </div>
            </div>

            {/* Configurações das Metas e Prêmios */}
            <div className={`space-y-6 ${!benefitsEnabled ? 'opacity-50 pointer-events-none' : ''}`}>
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Título do Programa (Exibido para os Personais) *
                </label>
                <input
                  type="text"
                  value={benefitsTitle}
                  onChange={e => setBenefitsTitle(e.target.value)}
                  placeholder="Ex: Programa de Benefícios & Metas Garden Gold"
                  className="w-full px-4 py-2.5 bg-gray-50/60 border border-gray-200 focus:border-gold-500 rounded-xl text-xs font-medium text-gray-800 focus:outline-hidden"
                />
              </div>

              {/* Tabela de Regras / Metas */}
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-extrabold text-garden-dark flex items-center gap-1.5">
                      <Trophy className="w-3.5 h-3.5 text-gold-600" />
                      <span>Faixas de Metas & Prêmios ("A cada X alunos, Y prêmio")</span>
                    </h4>
                    <p className="text-[11px] text-gray-400">
                      Defina a quantidade de alunos que o personal precisa atingir no mês para conquistar cada benefício.
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleResetBenefitsRules}
                      className="px-3 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-600 text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Restaurar Padrão</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleAddBenefitRule}
                      className="px-3.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition flex items-center gap-1.5 shadow-2xs cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Nova Meta</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-3">
                  {benefitsRules.length === 0 && (
                    <div className="p-4 rounded-2xl border-2 border-dashed border-amber-200 bg-amber-50/40 text-center space-y-1">
                      <p className="text-xs font-extrabold text-amber-900">
                        Nenhuma meta cadastrada no momento
                      </p>
                      <p className="text-[11px] text-gray-500">
                        Com o módulo ativado e 0 metas cadastradas, o personal verá apenas a aba <strong>"{benefitsTitle}"</strong> com uma mensagem de suspense/em breve para instigar a curiosidade sobre o primeiro benefício.
                      </p>
                    </div>
                  )}
                  {benefitsRules.map((rule, idx) => (
                    <div
                      key={rule.id || idx}
                      className="p-4 rounded-2xl bg-gray-50 border border-gray-200 hover:border-gold-300 transition space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="w-6 h-6 rounded-lg bg-amber-100 text-amber-900 font-extrabold text-xs flex items-center justify-center">
                            {idx + 1}
                          </span>
                          <span className="text-xs font-extrabold text-gray-800">
                            Meta: a partir de {rule.min_students} alunos
                          </span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            rule.is_recurrent !== false
                              ? 'bg-blue-100 text-blue-800 border border-blue-200'
                              : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                          }`}>
                            {rule.is_recurrent !== false ? '🔄 Recorrente Mensal' : '🌟 Resgate Único'}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleRemoveBenefitRule(idx)}
                          className="text-gray-400 hover:text-rose-600 p-1.5 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                          title="Remover esta meta"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 text-xs">
                        <div className="sm:col-span-2">
                          <label className="block text-[11px] font-bold text-gray-600 mb-1">
                            Alunos Mínimos *
                          </label>
                          <div className="relative">
                            <input
                              type="number"
                              min="1"
                              value={rule.min_students}
                              onChange={e => handleUpdateBenefitRule(idx, 'min_students', Number(e.target.value))}
                              className="w-full px-3 py-2 bg-white border border-gray-200 focus:border-gold-500 rounded-xl font-bold text-gray-800 focus:outline-hidden"
                            />
                            <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] text-gray-400 font-semibold pointer-events-none">
                              al.
                            </span>
                          </div>
                        </div>

                        <div className="sm:col-span-4">
                          <label className="block text-[11px] font-bold text-gray-600 mb-1">
                            Prêmio / Benefício *
                          </label>
                          <input
                            type="text"
                            value={rule.reward}
                            onChange={e => handleUpdateBenefitRule(idx, 'reward', e.target.value)}
                            placeholder="Ex: Camiseta Dry-Fit Oficial"
                            className="w-full px-3 py-2 bg-white border border-gray-200 focus:border-gold-500 rounded-xl font-semibold text-gray-800 focus:outline-hidden"
                          />
                        </div>

                        <div className="sm:col-span-3">
                          <label className="block text-[11px] font-bold text-gray-600 mb-1">
                            Detalhes / Descrição
                          </label>
                          <input
                            type="text"
                            value={rule.description || ''}
                            onChange={e => handleUpdateBenefitRule(idx, 'description', e.target.value)}
                            placeholder="Ex: Uniforme premium oficial"
                            className="w-full px-3 py-2 bg-white border border-gray-200 focus:border-gold-500 rounded-xl text-gray-700 focus:outline-hidden"
                          />
                        </div>

                        <div className="sm:col-span-3">
                          <label className="block text-[11px] font-bold text-gray-600 mb-1">
                            Tipo de Objetivo *
                          </label>
                          <select
                            value={rule.is_recurrent !== false ? 'recurrent' : 'once'}
                            onChange={e => handleUpdateBenefitRule(idx, 'is_recurrent', e.target.value === 'recurrent')}
                            className="w-full px-2.5 py-2 bg-white border border-gray-200 focus:border-gold-500 rounded-xl font-bold text-gray-800 focus:outline-hidden text-xs cursor-pointer"
                          >
                            <option value="recurrent">🔄 Recorrente (A cada mês)</option>
                            <option value="once">🌟 Único (1 vez só / Boas-vindas)</option>
                          </select>
                        </div>
                      </div>

                      {/* Estoque de Vouchers desta Meta */}
                      <EvoVoucherPoolManager
                        codes={rule.voucher_codes || []}
                        distributedCount={redemptions.filter(r => r.tier_id === rule.id).length}
                        alreadyUsedCodes={getBlockedCodesFor(rule.id)}
                        onChangeCodes={(nextCodes) => handleUpdateTierVouchers(idx, nextCodes)}
                        accent="amber"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Pré-visualização ao Vivo do Card do Personal */}
              <div className="p-5 rounded-2xl bg-amber-50/50 border border-amber-200/80 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-amber-900 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                    <span>Prévia de como o Personal Trainer verá na tela dele (Exemplo com 11 alunos):</span>
                  </span>
                  <span className="text-[10px] bg-amber-200/80 text-amber-900 px-2 py-0.5 rounded-full font-bold">
                    Simulação Visual
                  </span>
                </div>

                <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-xs space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-gray-100 pb-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center font-bold">
                        <Gift className="w-5 h-5 text-amber-600" />
                      </div>
                      <div>
                        <h4 className="font-extrabold text-sm text-gray-900">{benefitsTitle}</h4>
                        <p className="text-[11px] text-gray-500">Conquiste prêmios exclusivos atingindo as metas mensais</p>
                      </div>
                    </div>
                    <span className="px-3 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-900 border border-amber-200">
                      Você possui <strong>11 alunos ativos</strong>
                    </span>
                  </div>

                  {benefitsRules.length === 0 ? (
                    <div className="p-5 rounded-2xl border-2 border-dashed border-amber-300/80 bg-gradient-to-br from-amber-50/60 via-white to-purple-50/40 text-center space-y-2">
                      <div className="w-10 h-10 mx-auto rounded-2xl bg-amber-100/90 border border-amber-300 flex items-center justify-center shadow-2xs">
                        <Sparkles className="w-4 h-4 text-amber-700" />
                      </div>
                      <div>
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-purple-100 text-purple-800 border border-purple-200 text-[10px] font-black uppercase tracking-wider">
                          <Lock className="w-3 h-3" />
                          <span>Em breve • Primeiro Benefício Secreto</span>
                        </span>
                      </div>
                      <h4 className="text-xs sm:text-sm font-extrabold text-gray-900">
                        Novas metas e prêmios exclusivos estão sendo preparados!
                      </h4>
                      <p className="text-[11px] text-gray-500 max-w-md mx-auto leading-relaxed">
                        Qual será o primeiro benefício? Continue mantendo sua lista de alunos atualizada — em breve a coordenação da Garden Gold revelará as metas e recompensas oficiais aqui!
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {(() => {
                        const sorted = [...benefitsRules].sort((a, b) => Number(a.min_students) - Number(b.min_students));
                        let foundFirstUnachieved = false;

                      return sorted.slice(0, 4).map((rule, idx) => {
                        const achieved = 11 >= rule.min_students;
                        let isNext = false;
                        let isMysterious = false;

                        if (!achieved) {
                          if (!foundFirstUnachieved) {
                            foundFirstUnachieved = true;
                            isNext = true;
                          } else if (benefitsMysteryMode) {
                            isMysterious = true;
                          }
                        }

                        if (isMysterious) {
                          return (
                            <div
                              key={rule.id || idx}
                              className="p-3.5 rounded-2xl border-2 border-dashed border-purple-200 bg-gradient-to-b from-purple-50/70 via-purple-50/30 to-white relative overflow-hidden flex flex-col justify-between shadow-2xs group"
                            >
                              <div>
                                <div className="flex items-center justify-between text-xs mb-2">
                                  <span className="font-extrabold text-purple-900 text-[11px] flex items-center gap-1.5">
                                    <Lock className="w-3.5 h-3.5 text-purple-600" />
                                    <span>A partir de {rule.min_students} alunos</span>
                                  </span>
                                  <span className="text-[10px] font-black text-purple-800 bg-purple-100 border border-purple-300 px-2.5 py-0.5 rounded-full flex items-center gap-1 shadow-2xs">
                                    <span>🔒 Prêmio Secreto</span>
                                  </span>
                                </div>

                                <div className="py-1.5 space-y-1.5">
                                  <div className="flex items-center gap-2">
                                    <span className="font-extrabold text-xs text-purple-950 flex items-center gap-1.5">
                                      <span>🎁 Recompensa Confidencial</span>
                                    </span>
                                    <span className="px-1.5 py-0.5 rounded bg-purple-200/80 text-[9px] font-mono font-bold text-purple-800">
                                      RESTRITO
                                    </span>
                                  </div>
                                  
                                  <div className="space-y-1.5 select-none pointer-events-none py-1">
                                    <div className="h-3.5 w-4/5 bg-purple-300/50 rounded-md blur-[3px]" />
                                    <div className="h-2.5 w-3/5 bg-purple-200/60 rounded-md blur-[2px]" />
                                  </div>

                                  <p className="text-[11px] text-purple-700/80 font-medium">
                                    O que é este prêmio? Atingindo a meta anterior, ele será revelado para você!
                                  </p>
                                </div>
                              </div>

                              <div className="mt-2.5 pt-2 border-t border-purple-100/80 flex items-center justify-between text-[10px] text-purple-800 font-bold">
                                <span className="flex items-center gap-1">
                                  <Info className="w-3.5 h-3.5 text-purple-500" />
                                  <span>Desbloqueie a meta anterior para abrir</span>
                                </span>
                                <span className="text-purple-400 font-mono font-black text-xs">???</span>
                              </div>
                            </div>
                          );
                        }

                        return (
                          <div
                            key={rule.id || idx}
                            className={`p-3 rounded-xl border transition ${
                              achieved
                                ? 'bg-emerald-50/60 border-emerald-300 shadow-2xs'
                                : isNext
                                ? 'bg-amber-50/60 border-amber-300 shadow-2xs'
                                : 'bg-gray-50/80 border-gray-200 opacity-80'
                            }`}
                          >
                            <div className="flex items-center justify-between text-xs mb-1">
                              <span className="font-bold text-gray-700">{rule.min_students}+ alunos</span>
                              {achieved ? (
                                <span className="text-[10px] font-bold text-emerald-700 flex items-center gap-1">
                                  <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                  <span>Conquistado!</span>
                                </span>
                              ) : (
                                <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full">
                                  Próxima Meta • Faltam {rule.min_students - 11} alunos
                                </span>
                              )}
                            </div>
                            <p className="font-bold text-xs text-gray-900">{rule.reward}</p>
                            {rule.description && (
                              <p className="text-[11px] text-gray-500 mt-0.5">{rule.description}</p>
                            )}
                          </div>
                        );
                      });
                    })()}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="pt-4 border-t border-gray-100 flex justify-end">
          <button
            type="submit"
            className="px-6 py-3 rounded-xl gold-gradient text-garden-black text-xs font-extrabold shadow-gold-sm hover:brightness-105 active:scale-[0.99] transition cursor-pointer"
          >
            Salvar Configurações da Academia
          </button>
        </div>
      </form>
    </div>
  );
};
