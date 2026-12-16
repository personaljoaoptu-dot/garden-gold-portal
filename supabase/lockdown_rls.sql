-- ==============================================================================
-- GARDEN GOLD PERSONAL - FECHAMENTO DE SEGURANÇA (RLS LOCKDOWN)
-- ==============================================================================
-- IMPORTANTE: Só execute este script no SQL Editor do Supabase DEPOIS de:
--   1) Configurar a variável SUPABASE_SERVICE_ROLE_KEY na Vercel
--   2) Fazer o redeploy do projeto na Vercel com a nova variável ativa
--
-- Ao executar este script:
--   - Todo acesso direto ao banco via chave pública (anon) é BLOQUEADO.
--   - Apenas as rotas autenticadas do servidor na Vercel (service_role)
--     continuam acessando as tabelas normalmente.
-- ==============================================================================

-- 1. Remove políticas permissivas antigas ("Public access ...")
DROP POLICY IF EXISTS "Public access profiles" ON public.profiles;
DROP POLICY IF EXISTS "Public access students" ON public.students;
DROP POLICY IF EXISTS "Public access system_settings" ON public.system_settings;
DROP POLICY IF EXISTS "Public access monthly_registrations" ON public.monthly_registrations;
DROP POLICY IF EXISTS "Public access monthly_registration_students" ON public.monthly_registration_students;
DROP POLICY IF EXISTS "Public access benefit_redemptions" ON public.benefit_redemptions;
DROP POLICY IF EXISTS "Public access personal_schedules" ON public.personal_schedules;

-- 2. Garante RLS habilitado em todas as tabelas
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.monthly_registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.monthly_registration_students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.benefit_redemptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.personal_schedules ENABLE ROW LEVEL SECURITY;

-- 3. Revoga permissões diretas da API pública (anon e authenticated sem service_role)
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon, authenticated;

-- 4. Mantém acesso total apenas para service_role (usado pelas funções da Vercel)
GRANT USAGE ON SCHEMA public TO service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
