-- ==============================================================================
-- GARDEN GOLD ACADEMIA - SCHEMA & SEED COMPLETO (SUPABASE / POSTGRESQL)
-- Copie e cole todo este arquivo no SQL Editor do Supabase e clique em "RUN".
-- ==============================================================================

-- 1. Extensões
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. Tabela: profiles
CREATE TABLE IF NOT EXISTS public.profiles (
    id TEXT PRIMARY KEY,
    full_name TEXT NOT NULL,
    cref TEXT UNIQUE NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('admin', 'personal')) DEFAULT 'personal',
    phone TEXT,
    email TEXT,
    password_hash TEXT NOT NULL DEFAULT '123456',
    cref_expiry TEXT DEFAULT '2027-12-31',
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_profiles_cref ON public.profiles(cref);
CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);

-- 3. Tabela: students
CREATE TABLE IF NOT EXISTS public.students (
    id TEXT PRIMARY KEY,
    personal_id TEXT NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL,
    phone TEXT,
    notes TEXT,
    is_verified BOOLEAN DEFAULT false,
    verified_at TIMESTAMPTZ,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_students_personal_id ON public.students(personal_id);
CREATE INDEX IF NOT EXISTS idx_students_full_name ON public.students(full_name);

-- 4. Tabela: system_settings
CREATE TABLE IF NOT EXISTS public.system_settings (
    id TEXT PRIMARY KEY DEFAULT 'sys-001',
    active_competence VARCHAR(7) NOT NULL DEFAULT '2026-11',
    submission_start_day INT DEFAULT 1 CHECK (submission_start_day BETWEEN 1 AND 31),
    submission_end_day INT DEFAULT 10 CHECK (submission_end_day BETWEEN 1 AND 31),
    is_period_open BOOLEAN DEFAULT true,
    academy_name TEXT DEFAULT 'Garden Gold Academia',
    contact_email TEXT DEFAULT 'contato@gardengold.com.br',
    whatsapp_reminder_template TEXT DEFAULT 'Olá {nome}! Passando para lembrar da atualização da sua lista de alunos de {competencia} no Portal da {academia}. O prazo limite é até o dia {dia_limite}. Qualquer dúvida, conte conosco!',
    email_reminder_subject TEXT DEFAULT '[Garden Gold Academia] Lembrete: Atualização da relação de alunos ({competencia})',
    email_reminder_template TEXT DEFAULT 'Olá {nome}!\n\nPassando para lembrar que o prazo para atualização da sua lista de alunos atendidos referente a {competencia} na {academia} encerra no dia {dia_limite}.\n\nPara atualizar ou confirmar seus alunos, acesse o portal:\n{link_portal}\n\nQualquer dúvida, conte com a coordenação.\n\nAtenciosamente,\nCoordenação • {academia}',
    benefits_enabled BOOLEAN DEFAULT true,
    benefits_title TEXT DEFAULT 'Programa de Benefícios & Metas',
    benefits_rules JSONB DEFAULT '[{"id":"b1","minStudents":5,"reward":"Squeeze Térmico Exclusivo Garden Gold","description":"Brinde personalizado oficial de boas-vindas para personais parceiros","active":true},{"id":"b2","minStudents":10,"reward":"Camiseta Dry-Fit Oficial Personal Trainer","description":"Uniforme oficial premium Garden Gold exclusivo para o profissional","active":true},{"id":"b3","minStudents":15,"reward":"Destaque no Instagram & Mídias da Academia","description":"Divulgação do perfil profissional para todos os alunos e seguidores","active":true},{"id":"b4","minStudents":20,"reward":"Isenção de Taxa de Avaliação Física + Bônus Especial","description":"Acesso prioritário a salas de avaliação e benefício especial de fidelidade","active":true}]'::jsonb,
    benefits_mystery_mode BOOLEAN DEFAULT true,
    fee_per_student NUMERIC DEFAULT 0,
    pix_key TEXT DEFAULT 'financeiro@gardengold.com.br',
    updated_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- 5. Tabela: monthly_registrations
CREATE TABLE IF NOT EXISTS public.monthly_registrations (
    id TEXT PRIMARY KEY,
    personal_id TEXT NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    reference_month VARCHAR(7) NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('draft', 'confirmed')) DEFAULT 'draft',
    student_count INT DEFAULT 0,
    confirmed_at TIMESTAMPTZ,
    notes TEXT,
    payment_status TEXT DEFAULT 'pending',
    created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    CONSTRAINT uq_personal_reference_month UNIQUE (personal_id, reference_month)
);

CREATE INDEX IF NOT EXISTS idx_registrations_ref_month ON public.monthly_registrations(reference_month);
CREATE INDEX IF NOT EXISTS idx_registrations_personal ON public.monthly_registrations(personal_id);

-- 6. Tabela: monthly_registration_students
CREATE TABLE IF NOT EXISTS public.monthly_registration_students (
    id TEXT PRIMARY KEY,
    registration_id TEXT NOT NULL REFERENCES public.monthly_registrations(id) ON DELETE CASCADE,
    student_id TEXT,
    student_name_snapshot TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    CONSTRAINT uq_registration_student UNIQUE (registration_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_reg_students_registration ON public.monthly_registration_students(registration_id);

-- 6.1 Tabela: benefit_redemptions (Resgates de Benefícios & Vouchers para Recepção)
CREATE TABLE IF NOT EXISTS public.benefit_redemptions (
    id TEXT PRIMARY KEY,
    personal_id TEXT NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    personal_name TEXT,
    personal_cref TEXT,
    tier_id TEXT NOT NULL,
    reward_title TEXT NOT NULL,
    code TEXT NOT NULL UNIQUE,
    reference_month VARCHAR(7) NOT NULL,
    is_recurrent BOOLEAN DEFAULT true,
    status TEXT NOT NULL DEFAULT 'pending',
    created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    delivered_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_redemptions_personal ON public.benefit_redemptions(personal_id);
CREATE INDEX IF NOT EXISTS idx_redemptions_code ON public.benefit_redemptions(code);
CREATE INDEX IF NOT EXISTS idx_redemptions_status ON public.benefit_redemptions(status);

-- 7. Políticas de Segurança (Row Level Security)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.monthly_registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.monthly_registration_students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.benefit_redemptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public access profiles" ON public.profiles;
CREATE POLICY "Public access profiles" ON public.profiles FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access students" ON public.students;
CREATE POLICY "Public access students" ON public.students FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access system_settings" ON public.system_settings;
CREATE POLICY "Public access system_settings" ON public.system_settings FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access monthly_registrations" ON public.monthly_registrations;
CREATE POLICY "Public access monthly_registrations" ON public.monthly_registrations FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access monthly_registration_students" ON public.monthly_registration_students;
CREATE POLICY "Public access monthly_registration_students" ON public.monthly_registration_students FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access benefit_redemptions" ON public.benefit_redemptions;
CREATE POLICY "Public access benefit_redemptions" ON public.benefit_redemptions FOR ALL USING (true) WITH CHECK (true);

-- 8. Seed Inicial (Administrador Padrão e Configurações Iniciais)
INSERT INTO public.system_settings (id, active_competence, submission_start_day, submission_end_day, is_period_open, academy_name, contact_email)
VALUES ('sys-001', '2026-11', 1, 10, true, 'Garden Gold Academia', 'contato@gardengold.com.br')
ON CONFLICT (id) DO UPDATE SET active_competence = EXCLUDED.active_competence;

INSERT INTO public.profiles (id, full_name, cref, role, phone, email, password_hash, is_active)
VALUES 
    ('user-admin-01', 'Administração Garden Gold', 'ADMIN-001', 'admin', '(11) 98765-4321', 'admin@gardengold.com.br', '123456', true),
    ('user-personal-1795731052457', 'João Pedro de Oliveira Silva', '050621-G/MG', 'personal', '38997297065', 'joaopedro.personal@gmail.com', '123456', true)
ON CONFLICT (cref) DO NOTHING;

-- Alunos iniciais de teste para João Pedro
INSERT INTO public.students (id, personal_id, full_name, phone, is_verified, is_active)
VALUES
    ('std-01', 'user-personal-1795731052457', 'Cesar Henrique De Melo', '(38) 99111-0001', true, true),
    ('std-02', 'user-personal-1795731052457', 'Clara Rabelo', '(38) 99111-0002', true, true),
    ('std-03', 'user-personal-1795731052457', 'Helio Junior', '(38) 99111-0003', true, true),
    ('std-04', 'user-personal-1795731052457', 'Francisco Aparecido Jesus', '(38) 99111-0004', true, true),
    ('std-05', 'user-personal-1795731052457', 'Lucas Gabriel Antunes', '(38) 99111-0005', true, true),
    ('std-06', 'user-personal-1795731052457', 'Mariana Fonseca', '(38) 99111-0006', true, true),
    ('std-07', 'user-personal-1795731052457', 'Rafael Duarte Costa', '(38) 99111-0007', true, true),
    ('std-08', 'user-personal-1795731052457', 'Fernanda Lima Castro', '(38) 99111-0008', true, true),
    ('std-09', 'user-personal-1795731052457', 'Thiago Meireles', '(38) 99111-0009', true, true),
    ('std-10', 'user-personal-1795731052457', 'Beatriz Silveira', '(38) 99111-0010', false, true)
ON CONFLICT (id) DO NOTHING;


-- 6.2 Tabela: personal_schedules (Agenda Privada - Bônus Exclusivo do Personal Trainer)
CREATE TABLE IF NOT EXISTS public.personal_schedules (
    id TEXT PRIMARY KEY,
    personal_id TEXT NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    student_id TEXT,
    student_name TEXT NOT NULL,
    student_phone TEXT,
    day_of_week INT NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
    start_time VARCHAR(5) NOT NULL,
    duration_minutes INT NOT NULL DEFAULT 60,
    is_recurring BOOLEAN NOT NULL DEFAULT true,
    specific_date VARCHAR(10),
    location TEXT,
    notes TEXT,
    color VARCHAR(20) NOT NULL DEFAULT 'gold',
    completed_dates JSONB DEFAULT '[]'::jsonb,
    missed_dates JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_schedules_personal ON public.personal_schedules(personal_id);

ALTER TABLE public.personal_schedules ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public access personal_schedules" ON public.personal_schedules;
CREATE POLICY "Public access personal_schedules" ON public.personal_schedules FOR ALL USING (true) WITH CHECK (true);

-- 9. Concessão de Privilégios aos papéis da API Supabase (anon e authenticated)
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;

ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO anon, authenticated;
