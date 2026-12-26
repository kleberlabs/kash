# Decisões (Kash)

## 2026-12-25
- Foco inicial: **Linux Mint 27 local-first**. Poco F7 fica para fase 2 (PWA/Tailscale), sem reescrever.
- Stack: Next.js + TypeScript + Tailwind + Prisma + SQLite. Simples, roda local, fácil de evoluir.
- Banco: SQLite (`prisma/dev.db`) para backup fácil.
- Auth: login local por e-mail/senha, sessão por cookie httpOnly, senha hash bcrypt.
- Modelo de casal: household com 2 membros; transação tem `scope` (PERSONAL/SHARED), `paidBy`, `splitMode` e splits.
- Acerto do casal: calculado sobre despesas compartilhadas do mês (quem pagou vs quanto devia).
- MVP antes de polish (método Matheus): lançar transação, ver saldo, ver acerto do casal.
- Sem nuvem obrigatória; dados ficam no PC.
