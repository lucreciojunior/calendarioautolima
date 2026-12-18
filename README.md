# Auto Lima Calendário

Escala de folgas da Auto Lima Peças e Serviços (React + Vite), com login e banco de dados no **Supabase**.
Funciona no computador e no celular.

## Configurar o banco (uma vez)
1. Crie um projeto em supabase.com.
2. Supabase > **SQL Editor** > New query > cole `supabase/schema.sql` > **Run**.
   Isso cria as tabelas, as funções de acesso e o usuário inicial **admin / admin**.
3. Copie a *Project URL* (Project Settings > Data API) e a chave *publishable* ou *anon public*
   (Project Settings > API Keys). Nunca use a chave *secret* / *service_role*.
4. Copie `.env.example` para `.env.local` e preencha as duas variáveis.
5. Na Vercel: Settings > Environment Variables > as mesmas duas variáveis, e faça um novo deploy.
6. Entre com admin / admin e troque a senha em Configurações > Conta.

Segurança: as tabelas ficam bloqueadas (RLS sem políticas); o site só usa as funções `app_*`,
que exigem uma sessão válida. Senhas com bcrypt. 5 senhas erradas bloqueiam o usuário por 5 minutos.

## Como a escala funciona
- A escala gira por **semana** (segunda a sábado): cada pessoa folga **1 dia útil** por semana.
- De uma semana para a outra o dia muda. Cada função anda num **passo diferente** (conforme a ordem
  das funções em Configurações), assim as mesmas pessoas não folgam sempre juntas.
- A **data da 1ª folga** de cada pessoa define o lugar dela no rodízio; antes dela, a pessoa trabalha.
- Domingo: folga geral. Sábado: todos trabalham. Horário e mínimos por função em Configurações.
- A semana de 16 a 18/12/2026 (início) está registrada como ajustes manuais.

## Rodar localmente
    npm install
    npm run dev       # http://localhost:5173
    npm test          # testes
    npm run build     # gera dist/

## Deploy na Vercel
Importe o repositório do GitHub em vercel.com/new (o Vite é detectado sozinho) e cadastre as
variáveis do Supabase. O `vercel.json` já trata as rotas.

## Planilha (Google Sheets)
`npm run calendario` gera `planilha/Escala-Calendario-Oficina.xlsx`. Ela ainda está sendo ajustada
para a regra semanal atual do sistema; não use por enquanto.

## Estrutura
- `src/domain`: regras da escala (rodízio semanal, folgas, cobertura, horas).
- `src/state`: estado e gravação (banco ou navegador).
- `src/auth`, `src/lib/api.ts`: login e acesso ao banco. `supabase/schema.sql`: script do banco.
- `src/pages`, `src/components`, `src/reports`: telas, componentes e relatórios (Excel e PDF).
- `public/`: logo e ícones (aba do navegador e atalho na tela inicial do celular).
