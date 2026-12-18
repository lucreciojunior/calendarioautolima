# Escala da Oficina

Sistema de escala de folgas (React + Vite) com login e banco de dados no **Supabase**.

## Configurar o banco (uma vez)
1. Crie um projeto em supabase.com.
2. Supabase > **SQL Editor** > New query > cole `supabase/schema.sql` > **Run**.
   Isso cria as tabelas, as funções de acesso e o usuário inicial **admin / admin**.
3. Supabase > **Project Settings > API**: copie a *Project URL* e a chave *anon public* (ou *publishable*).
4. Copie `.env.example` para `.env.local` e preencha as duas variáveis.
5. Na Vercel: Settings > Environment Variables > as mesmas duas variáveis, e faça um novo deploy.
6. Entre com admin / admin e troque a senha em Configurações > Conta.

Segurança: as tabelas ficam bloqueadas (RLS sem políticas); o site só usa as funções `app_*`,
que exigem uma sessão válida. Senhas com bcrypt. 5 senhas erradas bloqueiam o usuário por 5 minutos.

## Como a escala funciona
- A escala começa na data de início (padrão 16/12/2026) e gira em **ciclos de 7 dias** a partir dela.
- Em cada ciclo, cada pessoa folga **1 dia útil** (seg–sex). O dia muda a cada ciclo (rodízio).
- Cada função anda em um **passo diferente** (4, 3, 2…, conforme a ordem das funções). Assim ninguém folga dois dias seguidos e as mesmas pessoas não folgam sempre juntas.
- A **data da 1ª folga** de cada pessoa define o lugar dela no rodízio.
- Domingo: folga geral. Sábado: todos trabalham. Horário e mínimos por função em Configurações.

## Rodar localmente
    npm install
    npm run dev       # http://localhost:5173
    npm test          # regras de negócio e telas
    npm run build     # gera dist/

## Deploy na Vercel
Envie a pasta para o GitHub, importe em vercel.com/new e confirme (Vite é detectado sozinho),
ou rode `npx vercel --prod`. O `vercel.json` já trata as rotas.

## Planilhas (Google Sheets)
`npm run calendario` gera `planilha/Escala-Calendario-Oficina.xlsx` (mesma regra do sistema).
As planilhas antigas em `planilha/` (`Escala-Oficina*.xlsx`, `Escala-Calendario.xlsx`) são versões anteriores.

## Estrutura
- `src/domain`: regras puras (ciclo, folgas, cobertura, horas).
- `src/state`: estado, reducer e persistência.
- `src/pages`, `src/components`, `src/reports`: telas, UI e relatórios/exportação (Excel e PDF).
# calendarioautolima
# calendarioautolima
# calendarioautolima
