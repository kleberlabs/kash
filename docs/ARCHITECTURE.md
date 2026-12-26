# Arquitetura — Kash

O **Kash** é uma aplicação financeira **local-first** construída com Next.js 14 (App Router), TypeScript, Tailwind CSS, Prisma e SQLite. Todos os dados permanecem no dispositivo do usuário sem nuvem obrigatória.

## Visão geral das camadas

```text
Navegador (Desktop / PWA Mobile)
        │
        ├── middleware.ts (cookie httpOnly kash_session; libera assets públicos e PWA)
        ├── App Router (app/**/page.tsx) — Server Components + Server Actions
        └── Route Handlers (app/api/**) — Upload, Backup AES-256, Export JSON/CSV, Cotações, Comando
                │
                ├── lib/ (regras puras testáveis + Prisma singleton)
                │     ├── auth.ts          (bcrypt + sessões em SQLite)
                │     ├── cards.ts         (ciclos de fatura, vencimento e limite)
                │     ├── debts.ts         (saldo devedor, % renda, data livre de dívidas)
                │     ├── forecast.ts      (projeção 30–365d, reserva de emergência, skips)
                │     ├── couple.ts        (rateio e acerto mensal do casal)
                │     ├── categorize.ts    (aprendizado de regras por palavra-chave)
                │     ├── quickAdd.ts      (parser de frases e parcelas)
                │     ├── command.ts       (perguntas em linguagem natural)
                │     ├── insights.ts      (alertas automáticos)
                │     ├── importParse.ts   (parser CSV/OFX)
                │     ├── quotes.ts        (cotações B3 ~15 min e BTC ao vivo)
                │     ├── backup.ts        (backup local .db)
                │     └── cryptoBackup.ts  (AES-256-GCM com derivação scrypt)
                │
                └── prisma/dev.db (SQLite local)
```

## Estrutura de pastas

```text
Kash/
├── app/                   # Páginas (App Router) e APIs REST
│   ├── api/               # Endpoints de backup, export, import, cotações, anexos, comando
│   ├── accounts/          # Contas, bancos e limite de cartões
│   ├── budgets/           # Orçamento mensal (valor fixo ou % da renda)
│   ├── cards/             # Faturas abertas/fechadas, pagamento e lançamentos do ciclo
│   ├── categories/        # Categorias e regras aprendidas
│   ├── couple/            # Modo casal (despesas compartilhadas e acerto mensal)
│   ├── dashboard/         # Visão geral e central de comando
│   ├── debts/             # Dívidas e financiamentos
│   ├── goals/             # Metas financeiras
│   ├── import/            # Importação CSV/OFX com prévia e anti-duplicidade
│   ├── installments/      # Parcelamentos ativos
│   ├── investments/       # Carteira B3/FII/ETF/BTC + edição manual
│   ├── login/             # Autenticação local
│   ├── privacy/           # Controles de privacidade
│   ├── projection/        # Projeção 30d–12m, resumo mensal e reserva de emergência
│   ├── recurring/         # Recorrentes, fila de confirmação e "pular mês"
│   ├── reports/           # Relatórios imprimíveis
│   ├── settings/          # Backup, AES-256, JSON, aparência/paletas e Tailscale
│   └── transactions/      # Transações, filtros, conciliação e anexos
├── components/            # Componentes React reutilizáveis (client/server)
├── docs/                  # Arquitetura, plano e roadmap Android
├── lib/                   # Regras de negócio puras e integrações
├── prisma/                # Schema Prisma, seed e scripts demo
├── public/                # PWA (manifest, sw.js) e SVGs locais dos bancos
├── scripts/               # Utilitários Linux (abrir, rede/Tailscale, backup)
└── tests/                 # Suíte de testes automatizados (node tests/run.mjs)
```

## Segurança local-first

- **Autenticação:** senhas armazenadas com hash `bcryptjs` e sessões aleatórias (`crypto.randomBytes(32)`) em cookie `httpOnly` + `sameSite: "lax"`.
- **Middleware:** protege todas as rotas autenticadas, liberando apenas `/login`, `/api/auth`, `/manifest.webmanifest`, `/sw.js`, ícones PWA e `/banks/`.
- **Backup criptografado (`.kash.enc`):**
  - Formato binário: `[8B magic "KASHENC1"][16B salt][12B iv][16B authTag][ciphertext]`.
  - Derivação de chave via `crypto.scryptSync(password, salt, 32)` e cifra autenticada `aes-256-gcm`.
  - Validação da tag GCM e do header `SQLite format 3\0` antes da substituição atômica do banco.
- **Service Worker (`public/sw.js`):** nunca faz cache de `/api/` nem de dados financeiros; usa `network-first` para `/banks/`.
- **Rede externa:** opcional e sob demanda apenas para cotações públicas (B3 `cotacao.b3.com.br`, CoinGecko e Binance).

## Exportação portátil (Desktop ↔ Android)

A rota `GET /api/export/json` gera um snapshot completo com `schemaVersion: 1`, pensado para interoperabilidade futura com o app Android nativo.
