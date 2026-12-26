# Contribuindo com o Kash

Obrigado por contribuir! Este projeto segue uma filosofia **local-first**, simples e sem dependências de nuvem obrigatórias.

## Setup local

```bash
cp .env.example .env
npm install
npx prisma db push
npm run db:seed
npm run dev
```

## Verificação antes de abrir PR

Execute sempre:

```bash
npx tsc --noEmit
npm test
npm run build
```

## Convenções

- **Regras de negócio puras em `lib/`:** facilite testes unitários mantendo funções de cálculo desacopladas do banco/UI.
- **Testes:** toda nova regra em `lib/` deve ganhar um grupo de verificação em `tests/run.mjs`.
- **Segurança:**
  - **Nunca** commite `.env`, `prisma/dev.db`, arquivos `*.db`, `*.kash.enc`, `data/` ou comprovantes.
  - Mantenha todas as queries Prisma filtradas por `householdId`.
  - Não adicione telemetria, analytics ou serviços externos obrigatórios.
- **Estilo visual:** utilize as variáveis CSS (`--card`, `--card2`, `--line`, `--ink`, `--muted`, `--accent`, `--accent-soft`) e classes utilitárias (`.kpi`, `.card`, `.pill`, `.money`, `.btn-primary`, `.btn-ghost`) para compatibilidade automática com modo claro/escuro e todas as paletas.
