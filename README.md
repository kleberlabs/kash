<p align="center">
  <a href="#bugs-e-prs">
    <img src="https://img.shields.io/badge/%F0%9F%90%9E%20Bugs%20e%20PRs-leia%20antes%20de%20abrir-ef4444?style=for-the-badge" alt="Bugs e PRs: leia antes de abrir">
  </a>
</p>

<div align="center">

<img src="public/logo.svg" alt="Kash" width="96" />

# Kash

**Finanças pessoais, casal e investimentos no seu computador — local-first, grátis e open source.**

Controle contas, faturas, parcelas, dívidas, recorrentes, carteira B3/BTC, DARF/IRPF e projeção de 12 meses sem nuvem obrigatória. Roda em **Linux, Windows, macOS e celular (PWA/Tailscale)**, em **10 idiomas**.

[![Licença GPLv3](https://img.shields.io/badge/licen%C3%A7a-GPLv3-22c55e?style=flat-square)](./LICENSE)
[![Node 20+](https://img.shields.io/badge/node-20%2B-3b82f6?style=flat-square&logo=node.js&logoColor=white)](https://nodejs.org)
[![Next.js 14](https://img.shields.io/badge/next.js-14-111111?style=flat-square&logo=nextdotjs&logoColor=white)](https://nextjs.org)
[![SQLite Local](https://img.shields.io/badge/banco-SQLite%20local-003B57?style=flat-square&logo=sqlite&logoColor=white)](./prisma/schema.prisma)
[![10 Idiomas](https://img.shields.io/badge/idiomas-10-8b5cf6?style=flat-square)](#o-que-o-kash-reúne)
[![Open source](https://img.shields.io/badge/open%20source-100%25%20local-D7F120?style=flat-square&labelColor=141816)](#)

<br />

<a href="#instalação-rápida"><img src="https://img.shields.io/badge/%E2%AC%87%20Como%20instalar-141816?style=for-the-badge" alt="Como instalar" height="42" /></a>
&nbsp;
<a href="https://kleberlabs.github.io/kash/"><img src="https://img.shields.io/badge/%F0%9F%9A%80%20Site%20Oficial%20%26%20Sheets-D7F120?style=for-the-badge&labelColor=141816" alt="Site Oficial" height="42" /></a>
&nbsp;
<a href="https://github.com/kleberlabs/kash-android"><img src="https://img.shields.io/badge/App%20Android%20100%25%20Offline-10b981?style=for-the-badge&logo=android&logoColor=white" alt="App Android" height="42" /></a>

<br /><br />

<img src=".github/imagens/dashboard.png" alt="Kash — Visão geral" width="100%" />

</div>

---

## Instalação rápida

Precisa apenas do [Node.js 20+](https://nodejs.org) (Linux, Windows ou macOS).

```bash
git clone https://github.com/kleberlabs/kash.git
cd kash
cp .env.example .env
npm install
npx prisma db push
npm run db:seed
npm run build && npm run start
```

Abra **http://localhost:3000** e entre com `demo@kash.local` / `Kash@Local2026!` *(troque a senha em **Configurações** logo no primeiro acesso)*.

> **Atalhos prontos por sistema operacional (em `scripts/`):**
> - **Linux:** `bash scripts/abrir-kash.sh` · Widget: `bash scripts/abrir-kash-widget.sh` · Rede/Tailscale: `bash scripts/abrir-kash-rede.sh`
> - **Windows:** clique duplo em `scripts\abrir-kash.bat` · Widget: `scripts\abrir-kash-widget.bat` · Rede: `scripts\abrir-kash-rede.bat`
> - **macOS:** clique duplo em `scripts/abrir-kash.command` · Widget: `scripts/abrir-kash-widget.command` · Rede: `scripts/abrir-kash-rede.command`

**Já tem o Kash instalado?** Faça uma cópia de `prisma/dev.db` (ou baixe um `.kash.enc` em Configurações) e rode:
```bash
git pull && npm install && npx prisma db push && npm run build && npm run start
```
Seu banco não é apagado — apenas recebe novas colunas e tabelas.

---

## O que o Kash reúne

- **Visão geral & Central de comando:** patrimônio total (contas + investimentos), resultado do mês, alertas unificados, lançamento rápido por frase (`"geladeira 2850 em 10x nubank"`), **criação de contas, cartões e VA/VR por frase** (`"cartão crédito santander limite 20k vence dia 05"`, `"vale alimentacao alelo saldo 1200"`), **entrada por voz** e perguntas em linguagem natural.
- **Contas, Cartões & Benefícios (VA/VR):** logos SVG locais dos bancos brasileiros e principais cartões de benefício (**Alelo, Pluxee/Sodexo, Ticket, VR, Flash, Caju, iFood Benefícios e Swile**), ciclo aberta/fechada, vencimento, **limite total e disponível**, quitação da fatura em 1 clique e detalhamento dos lançamentos do ciclo.
- **Transações & Regras que aprendem:** entradas, saídas, transferências, tags, filtros combinados, conciliação (`✓`), comprovantes anexados, importação **CSV/OFX** com anti-duplicidade e aprendizado automático de categoria.
- **Dívidas & Financiamentos (`/debts`):** controle separado de empréstimos, financiamentos e acordos com saldo devedor, `%` da renda comprometida, alertas de atraso e **data prevista livre de dívidas**.
- **Recorrentes com "Pular mês" (`/recurring`):** fila de contas a confirmar (com ajuste de valor para contas variáveis como luz/água) e opção de **pular apenas um mês** sem pausar a regra.
- **Projeção & Reserva de emergência (`/projection`):** horizontes de `30d`, `60d`, `90d`, `6 meses` e `12 meses`, resumo mês a mês, metas consolidadas e meses de reserva cobertos.
- **Orçamentos (`/budgets`):** limite fixo em reais **ou `% da renda do mês`** (referência 50/30/20).
- **Modo Casal & Família (`/couple`):** escopo `Pessoal` vs. `Casa`, gestão de membros da família (parceiro/a, filhos, mãe, pai), rateio automático e acerto do mês para 2 ou mais pessoas.
- **Investimentos (`/investments`):** B3, FIIs, ETFs, renda fixa e BTC com fita de cotações, **calendário de proventos com sincronização (Brapi)**, régua de renda, **Simulador Efeito Bola de Neve**, **Impostos (DARF) & Resumo IRPF** e edição manual.
- **Widget Desktop (`/widget`) & Alertas Linux:** janela compacta flutuante com resumo do patrimônio/faturas/DARF e notificação nativa desktop via `scripts/notificar-kash.sh` (`notify-send`).
- **Privacidade, Backups & Aparência:** `bcryptjs` + cookie `httpOnly`, bloqueio por inatividade, modo privacidade (borra valores), **backup criptografado AES-256-GCM (`.kash.enc`)**, exportação JSON (`schemaVersion: 1`), tema claro/escuro, **6 paletas** e **10 idiomas**.

---

## Telas do sistema

| Contas & Cartões | Investimentos, Proventos & DARF |
| :---: | :---: |
| <img src=".github/imagens/accounts.png" alt="Contas e cartões" width="100%" /> | <img src=".github/imagens/investments.png" alt="Investimentos" width="100%" /> |

<p align="center">
  <img src=".github/imagens/debts.png" alt="Dívidas e financiamentos" width="90%" />
</p>

---

## Novidades por versão

- **v0.3.0:** fita de cotações, calendário e sincronização de proventos, régua de renda, Simulador Efeito Bola de Neve, apuração de DARF/IRPF, alertas unificados, modo `/widget`, suporte nativo Linux/Windows/macOS, 10 idiomas e logo foguete.
- **v0.2.0:** módulo de Dívidas (`/debts`), "Pular mês" em recorrentes, backup criptografado AES-256-GCM (`.kash.enc`), exportação JSON portátil, entrada por voz, orçamento por `%` da renda, 6 paletas, modo casal (`/couple`), limite de cartões e projeção até 12 meses.
- **v0.1.0:** base local-first (Next.js + Prisma + SQLite), dashboard, transações, contas, cartões, importação CSV/OFX, investimentos e backups locais.

Veja o histórico completo em [CHANGELOG.md](./CHANGELOG.md).

---

## Testes e verificação

```bash
npx tsc --noEmit
npm test          # 25 grupos de testes unitários (tests/run.mjs)
npm run build
```

---

## Ecossistema Kash

| Projeto | Plataforma | Foco |
| :--- | :--- | :--- |
| **[Kash](https://github.com/kleberlabs/kash)** *(este repo)* | Linux, Windows, macOS & PWA | Central completa local-first + investimentos + DARF + casal |
| **[Kash Android](https://github.com/kleberlabs/kash-android)** | Android nativo (Kotlin + Compose) | 100% offline (zero permissão `INTERNET`), biometria, `FLAG_SECURE`, widget Glance |

---

## Bugs e PRs

Encontrou um problema ou quer sugerir uma melhoria?
- Abra uma [Issue](https://github.com/kleberlabs/kash/issues/new/choose) usando os templates prontos.
- Antes de abrir um PR, leia [CONTRIBUTING.md](./CONTRIBUTING.md) e rode `npx tsc --noEmit && npm test && npm run build`.
- **Nunca** inclua `.env`, `prisma/dev.db`, arquivos `*.kash.enc` ou dados pessoais nos commits.

## Licença

[GNU GPLv3](./LICENSE) — Copyright (c) 2026 Kleber (`kleberlabs`). Qualquer modificação distribuída deve permanecer open source sob a mesma licença.
