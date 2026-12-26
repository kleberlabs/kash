# Roadmap Android — Kash Mobile (linha Cryo)

Este documento define a estratégia para levar o **Kash** ao Android mantendo os mesmos princípios de privacidade, offline-first e usabilidade do [Cryo](https://github.com/H3yK0/cryo), sem perder os diferenciais do Kash (investimentos, modo casal, importação OFX/CSV e regras automáticas).

---

## Fase 1 — PWA + Tailscale (disponível hoje)

Antes de escrever o app nativo, você já pode usar o Kash no celular sem expor portas na internet:

1. Instale o **Tailscale** no Linux e no Android na mesma tailnet.
2. No Linux, inicie o Kash em rede:
   ```bash
   bash scripts/abrir-kash-rede.sh
   ```
3. Abra `http://<ip-tailscale>:3000` no Chrome/Brave do Android e selecione **Instalar aplicativo** (PWA).

**Limitações da Fase 1:** depende do PC ligado para acessar o banco e não possui widgets nativos, biometria do SO nem bloqueio de screenshot (`FLAG_SECURE`).

---

## Fase 2 — App Nativo Android (Kotlin + Jetpack Compose)

Para atingir paridade real com o Cryo no celular (100% offline, zero permissão de internet por padrão):

### Stack recomendada
- **Linguagem / UI:** Kotlin + Jetpack Compose + Material 3 (Material You + paletas customizáveis equivalentes às 6 paletas do Kash web).
- **Banco local:** Room (SQLite nativo no aparelho).
- **Widgets:** Jetpack Glance (resumo de saldo, fatura, botão rápido de lançamento).
- **Segurança:**
  - `BiometricPrompt` (digital / rosto / PIN do dispositivo) com timeout configurável.
  - `WindowManager.LayoutParams.FLAG_SECURE` no modo privacidade (tela preta em prints e gravações).
  - Permissão `INTERNET` removida do build padrão (offline puro), ou flavor opcional apenas para cotações/sync LAN.
- **Voz offline:** `whisper.cpp` (modelo `tiny`/`base` em português) rodando em memória sem salvar áudio em disco, alimentando o mesmo parser de frases do Kash (`quickAdd`).
- **Backups:** `Storage Access Framework` (pasta local, Nextcloud, Google Drive) com o **mesmo formato `.kash.enc` (AES-256-GCM)** do desktop.

### Estrutura sugerida no repositório
Quando iniciar a implementação nativa, criar uma pasta dedicada na raiz (monorepo simples):

```text
Kash/
├── app/, components/, lib/, prisma/   # Web / Desktop local-first (atual)
├── docs/
│   ├── ARCHITECTURE.md
│   ├── ANDROID_ROADMAP.md
│   └── PLANO.md
└── android/                           # Futuro módulo Android nativo (Gradle)
    ├── app/
    │   └── src/main/java/.../
    │       ├── data/                  # Room entities, DAOs e CryptoBackup (.kash.enc)
    │       ├── domain/                # Regras puras (cards, debts, forecast, quickAdd)
    │       ├── ui/                    # Compose screens + temas/paletas
    │       ├── voice/                 # Integração Whisper.cpp offline
    │       └── widget/                # Jetpack Glance home widgets
    └── build.gradle.kts
```

---

## Contrato de dados compartilhado (Desktop ↔ Android)

Para sincronizar dados sem nuvem de terceiros (via arquivo local, cabo USB, Syncthing ou pasta Nextcloud):

### 1. Exportação / Importação JSON (`schemaVersion: 1`)
Endpoint atual no Desktop: `GET /api/export/json`.

Entidades incluídas:
- `household`
- `accounts` (inclui `closingDay`, `dueDay`, `creditLimit`)
- `categories` e `categoryRules`
- `transactions` (com `splits` para modo casal)
- `budgets`
- `recurring` e `recurringSkips`
- `goals`
- `debts`
- `investments` e `investmentMovements`

### 2. Backup criptografado portátil (`.kash.enc`)
Especificação binária idêntica nos dois lados:
- **Magic header:** `KASHENC1` (8 bytes ASCII)
- **Salt:** 16 bytes aleatórios
- **IV / Nonce:** 12 bytes aleatórios
- **Auth Tag:** 16 bytes (GCM)
- **Ciphertext:** payload criptografado com **AES-256-GCM** e chave derivada via `scrypt(password, salt, 32)`.

---

## Checklist de marcos Android

- [x] Fase 1: PWA instalável + `scripts/abrir-kash-rede.sh` (Tailscale/LAN)
- [x] Contrato de exportação JSON `schemaVersion: 1` (`/api/export/json`)
- [x] Formato de backup criptografado `.kash.enc` (AES-256-GCM)
- [ ] Fase 2.1: Skeleton `android/` (Kotlin + Compose + Room)
- [ ] Fase 2.2: Importar/exportar JSON e `.kash.enc` no Android
- [ ] Fase 2.3: Telas principais (Início, Transações, Cartões, Dívidas, Recorrentes)
- [ ] Fase 2.4: Biometria + `FLAG_SECURE` + widgets Jetpack Glance
- [ ] Fase 2.5: Voz offline com Whisper.cpp + parser `quickAdd` em Kotlin
