# Plano de Evolução — Kash

## Concluído ✅ (v0.2.0)

### Base & Segurança
- [x] Next.js 14 (App Router) + TypeScript + Tailwind CSS + Prisma + SQLite
- [x] Login local com `bcryptjs`, sessão `httpOnly` e `middleware.ts` liberando assets PWA
- [x] Bloqueio por inatividade e modo privacidade (oculta valores)
- [x] Backup local `.db`, restauração segura e script de auto-backup (`cron`)
- [x] Backup criptografado **AES-256-GCM (`.kash.enc`)** e restauração autenticada
- [x] Exportação JSON completa (`schemaVersion: 1`) e exportação CSV

### Finanças do Dia a Dia
- [x] Contas com logos SVG locais dos bancos e cores automáticas
- [x] Transações CRUD completo, transferências, filtros avançados, tags, conciliação e anexos
- [x] Cartões de crédito com ciclo aberta/fechada, vencimento, limite total/disponível e detalhamento da fatura
- [x] Parcelamentos ativos e correção de projeção de parcelas futuras
- [x] Recorrentes mensais/anuais com fila **"Contas a confirmar"** e **"Pular mês"**
- [x] Dívidas e financiamentos (`/debts`) com saldo devedor, % da renda comprometida e previsão livre de dívidas
- [x] Orçamento mensal por valor fixo **ou % da renda** (referência 50/30/20)
- [x] Metas financeiras e cálculo da reserva de emergência
- [x] Projeção de saldo para `30d`, `60d`, `90d`, `6 meses` e `12 meses` com resumo mês a mês
- [x] Modo casal (`/couple`) com escopo `Pessoal` / `Casa`, rateio e acerto mensal

### Produtividade & Patrimônio
- [x] Central de comando por frase natural + perguntas em linguagem natural + **entrada por voz** (`pt-BR`)
- [x] Importação CSV e OFX com prévia, anti-duplicidade e categorização automática aprendida
- [x] Investimentos (B3, FII, ETF, Renda Fixa e BTC) com cotações sob demanda, proventos, aportes, alocação-alvo e **edição manual**
- [x] Relatórios imprimíveis
- [x] 6 paletas de destaque + tema claro/escuro persistidos localmente
- [x] PWA + script `scripts/abrir-kash-rede.sh` para acesso via Tailscale/LAN
- [x] Suíte de 17 grupos de testes automatizados (`npm test`)

## Próximas fases 🚧
- [ ] Importador direto do `.xlsx`/`.csv` oficial exportado da Área do Investidor da B3
- [ ] Gestão/convite de usuários pela tela de Configurações
- [ ] Testes de integração E2E para rotas API (`app/api/*`)
- [ ] ESLint configurado em `devDependencies`
- [ ] App nativo Android (Kotlin + Compose + Room + Glance + Whisper.cpp) — ver [ANDROID_ROADMAP.md](./ANDROID_ROADMAP.md)
