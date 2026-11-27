-- ==============================================================================
-- GARDEN GOLD ACADEMIA - DADOS INICIAIS / SEED (SUPABASE)
-- ==============================================================================

-- Configuração padrão do sistema (Competência atual e prazos de 1 a 10 de cada mês)
INSERT INTO public.system_settings (id, active_competence, submission_start_day, submission_end_day, is_period_open, academy_name)
VALUES (
    'a0000000-0000-0000-0000-000000000001',
    TO_CHAR(CURRENT_DATE, 'YYYY-MM'),
    1,
    10,
    true,
    'Garden Gold Academia'
)
ON CONFLICT (id) DO UPDATE SET
    active_competence = EXCLUDED.active_competence,
    is_period_open = EXCLUDED.is_period_open;
