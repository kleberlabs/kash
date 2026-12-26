# DESIGN.md — Sistema Visual do Kash

Documento de referência visual do ecossistema **Kash** (*"Seu dinheiro, sob seu controle."*), compartilhado entre **Kash Desktop/Web**, **Kash Android** e **Kash Sheets**.

---

## 1. Mundo Visual e Princípios

- **Material:** grafite fosco de estúdio (`#0B0D0C` / `#141816`) no modo escuro e papel mineral limpo (`#F6F8F6` / `#FFFFFF`) no modo claro.
- **Luz e Acento Único:** verde-lima elétrico (`#D7F120` no escuro, `#C9E61A` no claro) reservado exclusivamente para a ação principal, patrimônio em destaque e indicador de tela ativa. Nunca misturar dois acentos concorrentes.
- **Sinalização Semântica:**
  - Receita / positivo: `#10B981`
  - Despesa / alerta crítico / fatura: `#F43F5E`
  - Atenção / vencimento próximo: `#F59E0B`
- **Privacidade por Design:** todo valor monetário recebe a classe `.money` (`font-variant-numeric: tabular-nums`), permitindo ocultação instantânea (`data-privacy="1"` → blur 8px, revela no hover).

---

## 2. Tokens por Papel

| Papel | Modo Escuro | Modo Claro | Uso |
| :--- | :--- | :--- | :--- |
| `--bg` | `#0B0D0C` | `#F6F8F6` | Fundo da aplicação |
| `--bg2` | `#101413` | `#EEF2EF` | Degradê de fundo |
| `--card` | `#141816` | `#FFFFFF` | Cartões principais |
| `--card2` | `#191E1C` | `#FBFCFB` | Superfície elevada / hover / inputs |
| `--line` | `#252B29` | `#E4E9E6` | Bordas de cartões e divisores |
| `--line2` | `#323A37` | `#D8E2DD` | Bordas de inputs e controles |
| `--ink` | `#F3F5F4` | `#121816` | Texto principal e títulos |
| `--ink2` | `#D7DDDA` | `#33403B` | Texto secundário |
| `--muted` | `#8A9490` | `#6B7A74` | Metadados, rótulos e legendas |
| `--accent` | `#D7F120` | `#C9E61A` | Ação primária e destaque |
| `--accent-ink` | `#141A05` | `#1A2208` | Texto sobre `--accent` |

Paletas opcionais de acento (`data-accent`): `lime` (padrão), `emerald`, `sky`, `violet`, `amber`, `rose`.

---

## 3. Tipografia e Ritmo

- **Fonte:** `DM Sans` (pesos 400, 500, 600, 700, 800) com `tabular-nums` obrigatório em todo valor financeiro.
- **Escala (razão ~1,25):**
  - Hero Patrimônio: `44px` (`font-bold`, `tracking-tight`)
  - Título de página (`.page-title`): `30px` (`font-bold`)
  - KPI / Saldo de card: `24px` (`font-bold`)
  - Título de seção: `16px–18px` (`font-semibold`)
  - Corpo / Tabela: `14px`
  - Metadados / Eyebrow: `11px–12px`
- **Base espacial:** múltiplos de `4px` / `8px` (`p-5` = 20px nos cartões, `gap-6` = 24px entre blocos, `rounded-2xl` = 16px nos cartões, `rounded-xl` = 12px em botões e inputs).

---

## 4. Moldura e Estrutura Dominante por Tela

- **Moldura fixa:** sidebar esquerda de `246px` no desktop com marca (**foguete + Kash + slogan**), grupos de navegação, rodapé com usuário e **botões rápidos de 1 clique** (Olho de privacidade + Sol/Lua de tema). No mobile, barra superior compacta + navegação inferior fixa.
- **Dashboard (`/dashboard`):** Central de Comando de largura total no topo + Hero Card de Patrimônio (com barra proporcional Contas vs. Investimentos) seguido por grade assimétrica de alertas, evolução e gastos por categoria.
- **Contas & Cartões (`/accounts`):** carrossel horizontal de cartões físicos (crédito + benefícios VA/VR) com degradê da bandeira oficial no topo; abaixo, formulário lateral fixo (`420px`) + grade de contas.
- **Investimentos (`/investments`):** fita de cotações, resumo da carteira, tabela de posições editáveis inline, calendário de proventos, régua de renda, simulador Bola de Neve e painel DARF/IRPF.
- **Casal & Família (`/couple`):** cartões de saldo por membro + cartão de acerto sugerido + tabela de despesas compartilhadas.

---

## 5. Checklist de Qualidade Visual

1. Nenhum texto truncado ou estourando em `360px`, `390px` e `1440px`.
2. Contraste AA/AAA verificado nos modos escuro e claro.
3. Todo valor financeiro usando `.money` para responder ao modo privacidade.
4. Ícones vetoriais limpos (`public/banks/*.svg`) para bancos e bandeiras de benefícios (Alelo, Pluxee, Ticket, VR, Flash, Caju, iFood, Swile).
5. Zero referências a marcas de terceiros no copy do produto.
