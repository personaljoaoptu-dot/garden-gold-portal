-- ==============================================================================
-- GARDEN GOLD ACADEMIA - SCHEMA DO BANCO DE DADOS (SUPABASE / POSTGRESQL)
-- ==============================================================================

-- 1. Habilitar extensão para geração de UUID
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. TABELA: profiles (Perfis de Usuários: Personal Trainers e Administradores)
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL,
    cref TEXT UNIQUE NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('admin', 'personal')) DEFAULT 'personal',
    phone TEXT,
    email TEXT,
    cref_expiry TEXT DEFAULT '2027-12-31',
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Índices para otimização de busca rápida por CREF e Role
CREATE INDEX IF NOT EXISTS idx_profiles_cref ON public.profiles(cref);
CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);

-- 3. TABELA: students (Cadastro mestre de alunos vinculados aos personais)
CREATE TABLE IF NOT EXISTS public.students (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    personal_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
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

-- 4. TABELA: system_settings (Configuração de competências e regras da Academia)
CREATE TABLE IF NOT EXISTS public.system_settings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    active_competence VARCHAR(7) NOT NULL, -- Exemplo: '2026-11'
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

-- 5. TABELA: monthly_registrations (Controle de envios mensais por Personal)
CREATE TABLE IF NOT EXISTS public.monthly_registrations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    personal_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    reference_month VARCHAR(7) NOT NULL, -- 'YYYY-MM', ex: '2026-11'
    status TEXT NOT NULL CHECK (status IN ('draft', 'confirmed')) DEFAULT 'draft',
    student_count INT DEFAULT 0,
    confirmed_at TIMESTAMPTZ,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    
    -- Restrição crucial: Um personal só pode ter 1 registro por competência mensal
    CONSTRAINT uq_personal_reference_month UNIQUE (personal_id, reference_month)
);

CREATE INDEX IF NOT EXISTS idx_registrations_ref_month ON public.monthly_registrations(reference_month);
CREATE INDEX IF NOT EXISTS idx_registrations_personal ON public.monthly_registrations(personal_id);
CREATE INDEX IF NOT EXISTS idx_registrations_status ON public.monthly_registrations(status);

-- 6. TABELA: monthly_registration_students (Snapshots dos alunos vinculados a cada competência)
CREATE TABLE IF NOT EXISTS public.monthly_registration_students (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    registration_id UUID NOT NULL REFERENCES public.monthly_registrations(id) ON DELETE CASCADE,
    student_id UUID REFERENCES public.students(id) ON DELETE SET NULL,
    student_name_snapshot TEXT NOT NULL, -- Preserva o nome exato histórico mesmo se o aluno for editado depois
    created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,

    -- Impede adicionar o mesmo aluno duplicado na mesma lista mensal
    CONSTRAINT uq_registration_student UNIQUE (registration_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_reg_students_registration ON public.monthly_registration_students(registration_id);

-- ==============================================================================
-- 7. FUNÇÕES E TRIGGERS AUTOMÁTICOS
-- ==============================================================================

-- Atualização automática de updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = TIMEZONE('utc'::text, NOW());
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE TRIGGER update_profiles_updated_at
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE OR REPLACE TRIGGER update_students_updated_at
    BEFORE UPDATE ON public.students
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE OR REPLACE TRIGGER update_monthly_registrations_updated_at
    BEFORE UPDATE ON public.monthly_registrations
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ==============================================================================
-- 8. ROW LEVEL SECURITY (RLS) - POLÍTICAS DE SEGURANÇA
-- ==============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.monthly_registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.monthly_registration_students ENABLE ROW LEVEL SECURITY;

-- Helper: Verifica se o usuário atual é Administrador
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.profiles
        WHERE id = auth.uid() AND role = 'admin'
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- --- POLÍTICAS PARA PROFILES ---
-- Qualquer usuário autenticado pode ler seu próprio perfil
CREATE POLICY "Users can view own profile"
    ON public.profiles FOR SELECT
    USING (auth.uid() = id OR public.is_admin());

-- Usuário pode atualizar apenas o próprio perfil
CREATE POLICY "Users can update own profile"
    ON public.profiles FOR UPDATE
    USING (auth.uid() = id OR public.is_admin());

-- Permitir criação de perfil no cadastro (auth hook ou inserção pós signup)
CREATE POLICY "Enable insert for authenticated users with matching id"
    ON public.profiles FOR INSERT
    WITH CHECK (auth.uid() = id OR public.is_admin());

-- --- POLÍTICAS PARA STUDENTS ---
-- Personal vê somente seus alunos; Administrador vê todos
CREATE POLICY "Personals can view own students"
    ON public.students FOR SELECT
    USING (personal_id = auth.uid() OR public.is_admin());

CREATE POLICY "Personals can insert own students"
    ON public.students FOR INSERT
    WITH CHECK (personal_id = auth.uid() OR public.is_admin());

CREATE POLICY "Personals can update own students"
    ON public.students FOR UPDATE
    USING (personal_id = auth.uid() OR public.is_admin());

CREATE POLICY "Personals can delete own students"
    ON public.students FOR DELETE
    USING (personal_id = auth.uid() OR public.is_admin());

-- --- POLÍTICAS PARA MONTHLY_REGISTRATIONS ---
CREATE POLICY "Personals can view own registrations"
    ON public.monthly_registrations FOR SELECT
    USING (personal_id = auth.uid() OR public.is_admin());

CREATE POLICY "Personals can insert own registrations"
    ON public.monthly_registrations FOR INSERT
    WITH CHECK (personal_id = auth.uid() OR public.is_admin());

CREATE POLICY "Personals can update own draft registrations"
    ON public.monthly_registrations FOR UPDATE
    USING (
        (personal_id = auth.uid() AND status = 'draft')
        OR public.is_admin()
    );

-- --- POLÍTICAS PARA MONTHLY_REGISTRATION_STUDENTS ---
CREATE POLICY "Users can view registration items they own or admin"
    ON public.monthly_registration_students FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.monthly_registrations r
            WHERE r.id = registration_id AND (r.personal_id = auth.uid() OR public.is_admin())
        )
    );

CREATE POLICY "Users can modify registration items for draft registrations"
    ON public.monthly_registration_students FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM public.monthly_registrations r
            WHERE r.id = registration_id AND (
                (r.personal_id = auth.uid() AND r.status = 'draft')
                OR public.is_admin()
            )
        )
    );

-- --- POLÍTICAS PARA SYSTEM_SETTINGS ---
-- Todos os usuários autenticados podem consultar os prazos e competência ativa
CREATE POLICY "Everyone can read system settings"
    ON public.system_settings FOR SELECT
    TO authenticated
    USING (true);

-- Apenas administradores podem alterar configurações do sistema
CREATE POLICY "Only admin can update system settings"
    ON public.system_settings FOR UPDATE
    USING (public.is_admin());

CREATE POLICY "Only admin can insert system settings"
    ON public.system_settings FOR INSERT
    WITH CHECK (public.is_admin());
