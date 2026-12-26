# Kash — Finanças pessoais + casal (Linux-first)

Sistema local-first para gerenciamento financeiro **pessoal e de casal**, foco em **Linux Mint 27** (Poco F7 depois via PWA/Tailscale, sem reescrever).

## Método aplicado (insights)
- **Matheus Mongarde:** contexto + referência + objetivo; v1 funcional antes de polish; separar consultor (regras/fluxo) de executor (código); validar por critério de aceite.
- **Ana Jords:** controle de margem/caixa/indicadores; “conta do lucro” e decisão por números.
- **GrokBOT/Direct Response:** medir, comparar, registrar; sistema > esforço.
- **Boas práticas:** local-first, sem expor dados, backup, LGPD/senha hash.

## Dia 1 — Fluxo/escopo (definido)

### Regras do casal
- **Household:** “Casa” (1 household).
- **Usuários:** 2 (você + parceira/o), login local.
- **Escopo da transação:** `PESSOAL` (só dono vê no pessoal) ou `CASA` (compartilhada).
- **Quem pagou:** usuário A, usuário B ou conta conjunta.
- **Rateio (para despesas da Casa):** `50/50` (padrão), `PERSONALIZADO` (% por pessoa), ou `100%` (um assume).
- **Acerto do mês:** calcula quanto cada um deveria pagar vs quanto pagou nas despesas compartilhadas. Resultado: “A deve R$ X para B”.

### Categorias padrão (iniciais)
Receitas: Salário, Freelance, Rendimentos, Outros.
Despesas: Moradia, Mercado, Alimentação fora, Transporte, Saúde, Educação, Assinaturas, Lazer, Compras, Pessoal, Impostos/Taxas, Outros.
Transferência: Transferência entre contas.

### Telas MVP
1. Login
2. Dashboard (mês): saldo, receitas x despesas, gráfico categoria, vencimentos, acerto do casal
3. Transações (lista + filtros + nova/editar)
4. Contas
5. Categorias
6. Orçamento mensal
7. Recorrentes
8. Acerto do casal (detalhe)
9. Importar CSV/OFX + Exportar/Backup
10. Configurações (usuários/household)

### Critério de aceite (MVP)
- [ ] Sobe local no Linux Mint 27.
- [ ] Login com 2 usuários.
- [ ] Cadastra contas/categorias.
- [ ] Lança/edita/exclui transação.
- [ ] Registra transferência entre contas.
- [ ] Filtra por mês/conta/categoria/pessoa/escopo.
- [ ] Mostra dashboard do mês.
- [ ] Mostra orçamento por categoria (limite x realizado).
- [ ] Mostra acerto do casal.
- [ ] Importa CSV e exporta CSV/backup `.db`.

## Rodar (dev)
```bash
cp .env.example .env
npm install
npx prisma migrate dev
npm run db:seed
npm run dev
# abrir http://localhost:3000
```

## Rodar (Docker)
```bash
cp .env.example .env
docker compose up --build
# abrir http://localhost:3000
```

## Segurança
- Local-first, sem nuvem obrigatória.
- Senhas com hash (bcrypt).
- Não expor porta publicamente; para celular usar Tailscale (fase 2).
