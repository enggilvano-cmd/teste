# BDI Calc

Calculadora de **BDI (Benefícios e Despesas Indiretas)** para orçamentos de obras públicas, com:

- **Fórmula do Acórdão TCU 2.622/2013-Plenário**
  `BDI = [(1+AC+S+R+G) × (1+DF) × (1+L) / (1−I)] − 1`
- **Limites do TCU**: cada componente (AC, S+G, R, DF, L) é comparado ao 1º quartil / médio / 3º quartil
  do tipo de obra; o BDI total é comparado à faixa publicada **e** a uma *faixa ajustada* (quartis aplicados
  à mesma carga tributária do cálculo, inclusive CPRB e ISS efetivo).
- **Desoneração da folha atualizada — Lei 14.973/2024** (reoneração gradual da construção civil, CPRB 4,5%):

  | Ano   | CPRB efetiva | CPP sobre a folha |
  |-------|--------------|-------------------|
  | 2024  | 4,50%        | 0%                |
  | 2025  | 3,60%        | 5%                |
  | 2026  | 2,70%        | 10%               |
  | 2027  | 1,80%        | 15%               |
  | 2028+ | —            | 20% (onerado)     |

  Comparativo onerado × desonerado por ano, com ponto de equilíbrio folha/receita.
- **Verificações automáticas**: ISS entre 2% e 5% (LC 116/2003 e LC 157/2016), bloqueio de IRPJ/CSLL
  (Súmula TCU 254), BDI diferenciado para fornecimento (Súmula 253), alertas da reforma tributária
  (CBS/IBS teste em 2026; substituição de PIS/COFINS a partir de 2027).
- **Personalizável**: todos os percentuais, regime de PIS/COFINS, base do ISS, CPRB manual, tributos extras,
  faixas de referência editáveis (ou novas faixas próprias) e cronograma de reoneração editável — salvos por usuário.
- Cálculos e **modelos** salvos no Supabase, exportação CSV/JSON e impressão da memória de cálculo.

## Stack (mesmo padrão do `blank-canvas-creator-206`)

Vite + React 18 + TypeScript · Tailwind + shadcn/ui (Radix) · TanStack Query · React Router ·
**Supabase Auth** (email/senha, cadastro, recuperação de senha, `profiles` + `user_roles` separados, RLS,
`ProtectedRoute`, logout sincronizado entre abas) · Vitest.

## Como rodar

```bash
cd bdi-app
npm install --legacy-peer-deps
cp .env.example .env.local   # preencha VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY
npm run dev                  # http://localhost:8080
npm run test:run             # testes do motor de cálculo
npm run build
```

### Banco de dados

Aplique a migration `supabase/migrations/20261101000000_bdi_schema.sql`
(`supabase db push` ou cole no SQL Editor). Ela cria `profiles`, `user_roles`, `bdi_calculos`,
`bdi_config_usuario`, o trigger `handle_new_user` e as políticas RLS (cada usuário só vê os próprios dados).

No painel do Supabase, em *Authentication → URL Configuration*, adicione `<seu-domínio>/reset-password`
às Redirect URLs.

## Estrutura

```
src/lib/bdi/           motor de cálculo (puro, testado)
  referencias.ts       faixas do Acórdão 2.622/2013
  desoneracao.ts       cronograma Lei 14.973/2024 e comparativo de regimes
  calculo.ts           fórmula, faixa ajustada, alertas de conformidade
src/hooks/             useAuth, useCalculos, useBdiConfig
src/pages/             Auth, ResetPassword, Calculadora, MeusCalculos, Desoneracao, Referencias
```

> Aviso: ferramenta de apoio. Confirme alíquotas municipais de ISS, a alíquota efetiva de PIS/COFINS
> (Lucro Real) e eventuais mudanças legais/jurisprudenciais antes de usar em orçamento oficial.
