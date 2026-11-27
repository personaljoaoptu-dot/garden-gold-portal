# Garden Gold Academia • Portal de Controle de Alunos de Personal Trainers

Aplicação web profissional, moderna, responsiva e de alta performance desenvolvida para a **Garden Gold Academia** para realizar o cadastro, gestão de alunos e o fechamento da relação mensal de alunos atendidos por cada Personal Trainer credenciado.

---

## 🏛️ 1. Arquitetura do Sistema e Tecnologias

- **Frontend:** React 19 + TypeScript + Vite.
- **Estilização e Identidade Visual:** Tailwind CSS seguindo rigorosamente a identidade institucional da **Garden Gold** (fundo predominantemente claro, preto e dourado institucional `#D4AF37`, cards arredondados e tipografia moderna).
- **Ícones:** Lucide React.
- **Relatórios & Exportação:**
  - Exportação para planilha Excel (`.xlsx`) via SheetJS (`xlsx`).
  - Emissão de relatórios timbrados em PDF via `jspdf` e `jspdf-autotable`.
- **Backend & Banco de Dados:**
  - Supabase (PostgreSQL 15+).
  - Autenticação nativa com Supabase Auth baseada em **CREF**.
  - Camada de segurança avançada com **Row Level Security (RLS)**.
  - Modo Híbrido com Fallback LocalStorage ativo para testes e homologação imediatos sem travar a interface.

---

## 📋 2. Estrutura do Banco de Dados (Supabase / PostgreSQL)

O script completo com criação de tabelas, índices, triggers e políticas RLS encontra-se em `supabase/schema.sql`.

### Tabelas Principais:

1. **`profiles`**
   - `id`: UUID (Chave primária referenciando `auth.users(id)` com delete cascade).
   - `full_name`: Nome completo do profissional.
   - `cref`: Registro no Conselho Regional de Educação Física (único no sistema).
   - `role`: Perfil de acesso (`'admin'` ou `'personal'`).
   - `phone`: Telefone/WhatsApp de contato.
   - `is_active`: Situação do acesso na academia.
   - `created_at` / `updated_at`: Timestamps automáticos.

2. **`students`**
   - `id`: UUID.
   - `personal_id`: Chave estrangeira para `profiles(id)`.
   - `full_name`: Nome completo do aluno.
   - `phone`: Telefone/WhatsApp opcional.
   - `notes`: Observações adicionais.
   - `is_active`: Controle de exclusão/desativação lógica.

3. **`system_settings`**
   - `id`: UUID.
   - `active_competence`: Competência mensal ativa (ex: `'2026-11'`).
   - `submission_start_day`: Dia de abertura do prazo mensal (padrão: 1).
   - `submission_end_day`: Dia de encerramento do prazo mensal (padrão: 10).
   - `is_period_open`: Booleano para bloqueio/desbloqueio geral do período pela administração.
   - `academy_name`: Nome institucional da academia.

4. **`monthly_registrations`**
   - `id`: UUID.
   - `personal_id`: Chave estrangeira para `profiles(id)`.
   - `reference_month`: Mês de competência (`'YYYY-MM'`).
   - `status`: Situação do envio (`'draft'` ou `'confirmed'`).
   - `student_count`: Quantidade de alunos vinculados na declaração.
   - `confirmed_at`: Data e hora exata da confirmação pelo profissional.
   - `notes`: Observações enviadas para a coordenação.
   - **Restrição de Integridade:** `UNIQUE(personal_id, reference_month)` impedindo duplicidades.

5. **`monthly_registration_students`**
   - `id`: UUID.
   - `registration_id`: Chave estrangeira para `monthly_registrations(id)`.
   - `student_id`: Referência ao aluno na tabela de alunos.
   - `student_name_snapshot`: **Snapshot imutável do nome do aluno no momento da confirmação**, garantindo que alterações ou exclusões futuras em outros meses não modifiquem relatórios passados.
   - **Restrição de Integridade:** `UNIQUE(registration_id, student_id)`.

---

## 🔒 3. Políticas de Segurança (Row Level Security - RLS)

- **Personal Trainers:**
  - Podem visualizar e alterar **apenas** seu próprio perfil.
  - Podem visualizar, adicionar e atualizar **apenas** seus próprios alunos.
  - Podem criar e editar seus próprios registros mensais apenas se a competência estiver com status `'draft'`.
  - Após confirmação (`status = 'confirmed'`), o registro mensal fica em modo **somente leitura**.
- **Administradores:**
  - Acesso total de leitura e auditoria a todos os perfis, alunos, registros mensais e relatórios.
  - Permissão exclusiva para alterar a competência ativa e os prazos em `system_settings`.

---

## 🚀 4. Como Executar o Projeto Localmente

Na pasta do projeto (`C:\Users\skali\.gemini\antigravity\scratch\garden-gold-portal`):

```bash
# 1. Instalar as dependências (já instaladas)
npm install

# 2. Iniciar o servidor de desenvolvimento
npm run dev

# 3. Compilar para produção
npm run build
```

---

## 🔑 5. Contas de Acesso Pré-configuradas (Para Teste Rápido)

A tela de login possui botões de atalho rápido com as seguintes contas demonstrativas:

| Perfil | Identificador de Acesso (CREF) | Senha | Função |
| :--- | :--- | :--- | :--- |
| **Personal Trainer Carlos** | `012345-G/SP` | `123456` | Personal com cadastro já confirmado em Novembro/2026 (4 alunos). |
| **Personal Trainer Mariana** | `023456-G/SP` | `123456` | Personal com cadastro pendente para envio em Novembro/2026. |
| **Personal Trainer Roberto** | `034567-G/SP` | `123456` | Personal com cadastro pendente para envio em Novembro/2026. |
| **Coordenação / Admin** | `ADMIN-001` | `admin123` | Painel Geral, Gráficos, Gestão de Personais e Exportação de Relatórios. |

---

## 🌐 6. Conectando a uma Instância Real do Supabase

1. Crie um projeto no [Supabase](https://supabase.com).
2. Abra o **SQL Editor** do seu painel Supabase e execute o arquivo:
   - `supabase/schema.sql` (cria tabelas, triggers e RLS).
   - `supabase/seed.sql` (configuração inicial da competência).
3. No Supabase, vá em **Project Settings > API** e copie a URL do projeto e a chave anônima (`anon public`).
4. Abra o arquivo `.env` na raiz do projeto e preencha:
   ```env
   VITE_SUPABASE_URL=https://seu-projeto.supabase.co
   VITE_SUPABASE_ANON_KEY=sua-chave-anon-aqui
   ```
5. Reinicie o servidor com `npm run dev`. O sistema detectará automaticamente a conexão e chaveará para o Supabase em tempo real.
