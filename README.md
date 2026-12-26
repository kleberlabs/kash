# Kash — Finanças Pessoais & Casal (Local-First)

Sistema financeiro **local-first** multiplataforma (**Linux, Windows, macOS e PWA**), com foco em privacidade total, zero dependência de nuvem, **10 idiomas** e preparação para aplicativo **Android nativo** (inspirado nos princípios de privacidade do [Cryo](https://github.com/H3yK0/cryo) e em recursos de investimentos do Carteirada).

![Stack](https://img.shields.io/badge/Next.js-14-black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-blue)
![SQLite](https://img.shields.io/badge/SQLite-Prisma-2D3748)
![License](https://img.shields.io/badge/License-MIT-green)

## Principais funcionalidades

- **Dashboard & Central de Comando:** saldo consolidado, alertas inteligentes, lançamento rápido por frase natural (`"geladeira 2850 em 10x nubank"`), **entrada por voz (`pt-BR`)** e perguntas em linguagem natural (`"quanto gastei com mercado?"`).
- **Contas, Cartões & Faturas:** logos SVG locais dos bancos, controle de ciclo (aberta/fechada), vencimento, **limite total/disponível**, atalho para quitar fatura fechada e lançamentos do ciclo.
- **Transações:** CRUD completo, transferências, tags, filtros avançados, conciliação e anexos/comprovantes.
- **Recorrentes & "Pular mês":** regras mensais/anuais, fila de confirmação com ajuste de valor variável e opção de **pular apenas um mês** sem pausar a regra.
- **Dívidas e Financiamentos (`/debts`):** saldo devedor, comprometimento `% da renda`, parcelas em atraso, baixa de pagamento integrada às contas e data prevista para zerar dívidas.
- **Orçamentos (`/budgets`):** limite fixo em reais **ou `% da renda do mês`** (referência 50/30/20).
- **Projeção & Reserva de Emergência (`/projection`):** horizontes de `30d`, `60d`, `90d`, `6m` e `12m`, resumo mês a mês, metas consolidadas e meses de reserva.
- **Modo Casal (`/couple`):** escopo `Pessoal` / `Casa`, rateio automático (`50/50`, `100% pagador`, `100% outro`) e acerto mensal.
- **Investimentos (`/investments`):** ações B3, FIIs, ETFs, renda fixa e BTC com cotações sob demanda (B3 ~15 min, CoinGecko/Binance ao vivo), **calendário de proventos com sincronização automática (Brapi)**, régua de renda, **simulador Efeito Bola de Neve**, **impostos (DARF) & resumo IRPF**, aportes recorrentes, rebalanceamento e **edição manual**.
- **Alertas & Widget Desktop (`/widget`):** alertas unificados de vencimentos (recorrentes, faturas, dívidas e proventos), notificação nativa Linux (`scripts/notificar-kash.sh`) e janela compacta flutuante (`/widget`).
- **Importação & Regras:** CSV/OFX com prévia, anti-duplicidade e categorização automática que aprende com suas correções.
- **Privacidade & Backups:**
  - Senhas com `bcryptjs` e sessão `httpOnly`.
  - Bloqueio por inatividade e modo privacidade (oculta valores na tela).
  - Backup local `.db`, CSV, **JSON completo (`schemaVersion: 1`)** e **backup criptografado AES-256-GCM (`.kash.enc`)**.
- **Aparência & Idiomas:** tema claro/escuro, **6 paletas de destaque** e **10 idiomas** (`pt-BR`, `en`, `es`, `fr`, `de`, `it`, `ja`, `zh`, `ko`, `ru`).

## Como rodar

### Desenvolvimento
```bash
cp .env.example .env
npm install
npx prisma db push
npm run db:seed
npm run dev
# http://localhost:3000
```

> Credencial inicial criada pelo seed: `kleber@local` / `Kash@Local2026!` (altere em **Configurações** após o primeiro login).

### Produção (Linux, Windows e macOS)
```bash
npm run build
npm run start
```
Atalhos prontos em `scripts/`:
- **Linux:** `bash scripts/abrir-kash.sh` • Widget: `bash scripts/abrir-kash-widget.sh` • Rede/Tailscale: `bash scripts/abrir-kash-rede.sh`
- **Windows:** clique duplo em `scripts\abrir-kash.bat` • Widget: `scripts\abrir-kash-widget.bat` • Rede/Tailscale: `scripts\abrir-kash-rede.bat`
- **macOS:** clique duplo em `scripts/abrir-kash.command` • Widget: `scripts/abrir-kash-widget.command` • Rede/Tailscale: `scripts/abrir-kash-rede.command`

### Docker
```bash
cp .env.example .env
docker compose up --build
```

## Testes e validação

```bash
npx tsc --noEmit
npm test        # 17 grupos de testes unitários em tests/run.mjs
npm run build   # build de produção completo
```

## Documentação

- [Arquitetura do sistema](docs/ARCHITECTURE.md)
- [Roadmap Android nativo (linha Cryo)](docs/ANDROID_ROADMAP.md)
- [Plano de evolução](docs/PLANO.md)
- [Guia de contribuição](CONTRIBUTING.md)
- [Changelog](CHANGELOG.md)

## Segurança

- Nunca commite `.env`, `prisma/dev.db`, arquivos `*.db`, `*.kash.enc` ou `data/` (já protegidos pelo `.gitignore`).
- Para guardar cópias fora do computador (Drive, Nextcloud, pendrive), utilize o backup criptografado **`.kash.enc` (AES-256-GCM)**.

## Licença

MIT — veja [LICENSE](LICENSE).
