# Changelog

Todas as mudanças relevantes deste projeto são documentadas aqui.

## [0.3.0] — 2026-12-26

### Adicionado
- **Investimentos avançados (inspirado no Carteirada):**
  - **Fita de cotações (`TickerTape`)** no topo de `/investments` com referências CDI/IPCA e variação dos ativos.
  - **Calendário de proventos** mensal + **Régua "De onde vem sua renda"** por ativo.
  - **Simulador Efeito Bola de Neve** (`SnowballSimulator`) para 5, 10, 15 e 20 anos.
  - **Impostos (DARF) & Resumo IRPF:** apuração mensal de vendas (isenção R$ 20k ações / R$ 35k cripto, FIIs 20%, ETFs 15%, compensação de prejuízo) e tabela consolidada de posição para IRPF.
  - **Card de pendências** para ativos com quantidade ou preço médio incompleto.
- **Modo Widget Desktop (`/widget` + `scripts/abrir-kash-widget.sh`):** painel estreito estilo barra de menus / bandeja do sistema com patrimônio total, olho de privacidade, faturas, DARF do mês e próximos vencimentos.
- Suíte expandida para **20 grupos de testes** (`lib/investments.ts`).

## [0.2.0] — 2026-12-26

### Adicionado
- **Dívidas e financiamentos (`/debts`):** controle de empréstimos, financiamentos e acordos com saldo devedor, comprometimento % da renda, alertas de atraso, registro de pagamento (opcionalmente gerando despesa na conta) e previsão livre de dívidas.
- **Pular mês em recorrentes (`RecurringSkip`):** pule uma cobrança específica do mês sem pausar a regra inteira; integrado à geração mensal e à projeção de saldo.
- **Backup criptografado AES-256-GCM (`.kash.enc`):** geração e restauração autenticada com senha (`scrypt` + `aes-256-gcm`).
- **Exportação JSON completa (`/api/export/json`):** snapshot estruturado com `schemaVersion: 1` pronto para interoperabilidade com o futuro app Android.
- **Entrada por voz na Central de Comando:** transcrição em `pt-BR` via Web Speech API integrada ao parser de frases.
- **Orçamento por % da renda:** cálculo automático do limite mensal pela porcentagem da renda do mês e card de comprometimento (ref. 50/30/20).
- **Paletas de destaque:** 6 paletas (`lime`, `emerald`, `sky`, `violet`, `amber`, `rose`) além de claro/escuro.
- **Limite de cartão de crédito:** campo `creditLimit`, barra de uso, atalho para quitar só a fatura fechada e detalhamento dos lançamentos do ciclo.
- **Projeção expandida (30d–12m):** resumo mês a mês, metas consolidadas e cálculo da reserva de emergência.
- **Modo casal reativado (`/couple`):** escopo `Pessoal` / `Casa`, rateio automático e acerto mensal.
- **Edição manual de posições em Investimentos (`/investments?edit=<id>`).**
- **Acesso em rede local / Tailscale:** `scripts/abrir-kash-rede.sh` e `npm run start:network`.
- **Documentação para GitHub e roadmap Android:** `docs/ARCHITECTURE.md`, `docs/ANDROID_ROADMAP.md`, `CONTRIBUTING.md`, `CHANGELOG.md` e `README.md` atualizado.

### Corrigido
- Bug em `lib/forecast.ts` que podia gerar parcelas futuras além de `installmentCount`.
- Logos dos bancos (`inter.svg` e `itau.svg`) e cache agressivo do Service Worker (`kash-static-v2` com `network-first` em `/banks/`).
- `middleware.ts` liberando manifesto PWA, `sw.js`, ícones e `/banks/` sem exigir sessão.
- `scripts/abrir-kash.sh` otimizado para rodar build de produção (`npm run start`).

### Testes
- Suíte expandida de 10 para **17 grupos de testes** cobrindo dívidas, AES-256-GCM, skips em projeção, limites de cartão, modo casal, importação CSV/OFX e backup.

## [0.1.0] — 2026-12-25
- Versão inicial local-first (dashboard, contas, transações, categorias, orçamentos, metas, recorrentes, faturas, parcelamentos, investimentos, importação CSV/OFX e backup `.db`).
