# Finora

**Your money, your business.**

Finora is a local-first, privacy-focused personal finance tracker for Android & iOS. No bank passwords, no cloud sync, no accounts, no tracking — your entire financial life lives encrypted on your device, and leaves it only when *you* choose to share it.

![Platform](https://img.shields.io/badge/platform-Android%20%7C%20iOS-5D62EE) ![Expo](https://img.shields.io/badge/Expo%20SDK-58-000020) ![React Native](https://img.shields.io/badge/React%20Native-0.81-61DAFB) ![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6)

---

## Table of contents

- [Why Finora](#why-finora)
- [Feature tour](#feature-tour)
  - [Dashboard](#dashboard)
  - [Accounts](#accounts)
  - [Transactions](#transactions)
  - [Budgets](#budgets)
  - [Savings goals](#savings-goals)
  - [Recurring payments](#recurring-payments)
  - [Reports & insights](#reports--insights)
  - [Notifications](#notifications)
  - [Settings](#settings)
- [Security & privacy deep-dive](#security--privacy-deep-dive)
- [Data model](#data-model)
- [Backup & restore](#backup--restore)
- [CSV import & export](#csv-import--export)
- [Theming](#theming)
- [Tech stack](#tech-stack)
- [Project structure](#project-structure)
- [Getting started](#getting-started)
- [Building & releasing](#building--releasing)
- [Validation](#validation)
- [Changelog](#changelog)
- [Roadmap](#roadmap)
- [FAQ](#faq)
- [License](#license)

---

## Why Finora

Most finance apps want your bank credentials, a cloud account and a subscription. Finora takes the opposite approach:

| Typical finance app | Finora |
| --- | --- |
| Links to your bank | You enter balances manually |
| Stores data in the cloud | AES-256-GCM encrypted vault on-device |
| Requires an account | No sign-up, ever |
| Analytics & tracking | Zero network calls, zero telemetry |
| Subscription for export | Free encrypted backup, always |

Everything is designed around one promise: **your financial data is yours, and it never leaves your device unless you explicitly export it.**

---

## Feature tour

### Dashboard

The home tab greets you by name (`Hi, <name>` — set during first-run setup) and shows:

- **Net worth hero card** — animated gradient surface with your total across all accounts, 30-day change indicator and a net-worth sparkline
- **Cash & bank / Savings / Outstanding debt** summary tiles
- **This month** card — income vs expense with proportional bars
- **Budget check-in** — top monthly budgets with spend progress
- **Savings goals** — nearest goals by remaining amount
- **Top spending** — this month's biggest categories
- **Recent transactions** — last 4 entries with a "View all" shortcut
- Tapping the logo button opens Settings; the screen scrolls back to top whenever you switch tabs

### Accounts

Four account types — **Bank**, **Cash**, **Savings**, **Debt** — each with its own currency. Balances are computed from the opening amount plus every transaction.

- Tap an account to open the **low-balance alert** sheet: set a threshold and Finora notifies you (once per day) when the balance drops below it
- Long-press to delete (transactions and recurring items linked to it are cleaned up too)
- Exchange rates for foreign-currency accounts are managed in Settings → Currency & exchange rates

### Transactions

- **Add transaction** supports income, expense and transfer (between any two accounts, including different currencies with an explicit conversion amount)
- Attach a **receipt photo** — copied into the app's private document directory
- Every transaction gets a category, note, date and account

The **Activity** tab is the full ledger:

- Search by note, category, account or kind
- Filter by type (income / expense / transfer), date range (7d / 30d / month / custom `YYYY-MM-DD`), and account — via a bottom-sheet filter panel
- Transactions grouped by day; tap to edit, long-press to delete
- The search field uses a distinct elevated style; tab switch returns to top

### Budgets

Monthly spending limits per category:

- Create budgets for any month (`YYYY-MM`) and category
- Progress bars turn red at 100%
- **Overspend alerts**: the moment a transaction pushes a category past its budget, Finora fires a notification — once per budget per month — and logs it in the notification history

### Savings goals

- Named goals with target amount, optional target date and custom color
- Progress bars track `savedAmount / targetAmount`
- **Goal pace nudges**: once per week, goals with a target date inside 30 days that are under 80% funded get a check-in notification ("₹X to go · N days left · P% saved")

### Recurring payments

- Schedule repeating income or expenses (weekly / monthly / yearly) with an anchor day
- `nextDate` advances automatically after each recorded occurrence
- **Remind me** toggle schedules a local notification for each due date
- Reminders are **auto-resynced** whenever recurring items change — edits, CSV imports and data restores can never leave stale notifications behind
- The in-app **Notifications** screen lists upcoming scheduled reminders

### Reports & insights

- Monthly and yearly views with income, expense, net and category breakdowns
- Cash-flow chart and per-category progress
- All charts respect the active theme (light/dark) and brand palette

### Notifications

Finora uses **local notifications only** — nothing is sent to a server. There are five alert types:

| Alert | Trigger | Frequency |
| --- | --- | --- |
| Bill due | Recurring item reaches `nextDate` | Per item, opt-in |
| Budget exceeded | Transaction crosses monthly category budget | Once per budget/month |
| Weekly summary | Every Sunday 18:00 | Weekly, skipped if no activity |
| Goal check-in | Dated goal under 80% with ≤30 days left | Once per goal/week |
| Low balance | Account balance < configured threshold | Once per account/day |

The **Notifications** screen (Plan tab) shows upcoming scheduled reminders and a **Recent alerts** history (last 50 fired alerts, clearable). Note: notifications that fire while the app is closed appear in the Android system shade — Finora logs the ones it generates in-app so you always have a record inside the app too.

> Expo Go on Android SDK 53+ doesn't fully support `expo-notifications`. Local notifications work in development builds and the APK — use `eas build --profile preview` or `development` for the complete experience.

### Settings

- **Appearance** — Dark / Light / System theme
- **Security** — enable/change/disable PIN, toggle biometrics
- **Notifications** — request permission, themed notification icons
- **Currency & exchange rates** — reporting currency + per-currency rates
- **Data** — CSV export (with plaintext warning), encrypted backup creation (shows a one-time 64-hex recovery key), backup restore via file picker + key, erase all data
- First-run users see a one-time **"Secure Finora"** prompt offering PIN + biometric setup; the dashboard greeting uses the name collected during setup

---

## Security & privacy deep-dive

### Encryption at rest

All user data is serialized to a single JSON payload, encrypted with **AES-256-GCM** (via `expo-crypto`), and stored in AsyncStorage under `@finora_data_v1`. The encryption key is derived with **PBKDF2 (120,000 iterations)** and stored in `expo-secure-store`, which on Android is backed by the Keystore and on iOS by the Keychain.

### App lock

- Optional 6-digit PIN — the hash stored is `SHA-256(pin + device key)`, so the PIN never touches storage in plaintext
- PINs reject repeated digits and obvious sequences (`123456`, `654321`, `111111`…)
- Auto-locks **30 seconds** after the app backgrounds
- **5-strike lockout** with exponential backoff
- Optional biometric unlock (fingerprint / face) layered on top of the PIN — biometrics can only be enabled after a PIN exists
- **Vault recovery** flow for forgotten PINs: restore from an encrypted backup with its recovery key

### Backup format

```
.finora-backup  (JSON)
├── version: 1
├── createdAt: ISO-8601
├── kdf: { algo: "PBKDF2", iterations: 120000, salt: <hex> }
├── cipher: { algo: "AES-256-GCM", iv: <hex> }
├── data: <base64 ciphertext || tag>
└── receipts: [{ name, mimeType, size, data: <base64> }]
```

The payload is encrypted with a key derived from the user-supplied **64-hex recovery key** — Finora never sees or stores it. Restore requires the file *and* the key.

### What never leaves the device

- Transaction data, balances, budgets, goals, categories, recurring items
- PIN hash, device key, biometric preference
- Notification history and alert log
- Receipt images (stored in the app-private document directory)

The only outward paths are **explicit user actions**: CSV export (plaintext, with a warning dialog) and encrypted backup file sharing.

---

## Data model

```ts
type Data = {
  accounts:   Account[]     // id, name, type (bank|cash|savings|debt), opening, currency, lowBalanceThreshold?
  txns:       Txn[]         // id, accountId, toAccountId?, kind (income|expense|transfer),
                            // amount, toAmount?, categoryId, note, date, receipt?
  categories: Category[]    // id, name, icon, color, kind (expense|income), isCustom?
  recurring:  RecurringItem[] // id, accountId, kind, title, amount, frequency, anchorDay,
                            // nextDate, active, reminderEnabled
  budgets:    Budget[]      // id, month (YYYY-MM), categoryId, amount
  goals:      Goal[]        // id, name, targetAmount, savedAmount, targetDate?, color
  currency:   string        // reporting currency (ISO code)
  exchangeRates: Record<string, number> // code → units per 1 reporting unit
  displayName?: string      // first name for the greeting
}
```

All timestamps are ISO-8601; `month` fields use `YYYY-MM`; `nextDate` uses `YYYY-MM-DD`.

---

## CSV import & export

**Export** (Settings → Export CSV): dumps all transactions with columns `date,type,amount,currency,to_amount,to_currency,category,from_account,to_account,note,receipt_filename`. Cells are quoted and formula-injection-safe (`'` prefix on `= + - @` leading characters). A warning dialog reminds you the file is plaintext.

**Import** (Plan → not linked directly; via `CsvImport` screen): paste or pick a CSV → preview rows → per-row validation → duplicate detection against existing transactions → commit. Errors are reported per row, never silently dropped.

---

## Theming

`src/theme.ts` is the single source of truth — a `ThemeColors` token set for `dark` and `light`, resolved via `getThemeMode()` / `useTheme()`. Tokens include `bgTop/bgBottom`, `card/cardAlt/cardSoft`, `border/borderStrong`, `text/muted/faint`, semantic `pos/neg/amber/violet/teal`, `accent/accentDeep/accentSoft`, `heroTop/heroBottom/heroBorder`, `chartSurface/chartBorder`, `track`, and glass-sheen values.

Screen-level accents that need theme-awareness use `getThemeMode() === "light" ? … : …` inline (e.g. filter chips, settings buttons, search field).

---

## Tech stack

| Layer | Choice |
| --- | --- |
| Framework | Expo SDK 58 · React Native · TypeScript (strict) |
| Navigation | React Navigation — native stack (modals/details) + bottom tabs |
| State | React context store (`src/store.tsx`) with encrypted persistence |
| Storage | AsyncStorage (vault payload, prefs, alert log) + expo-secure-store (keys, PIN) |
| Crypto | expo-crypto — AES-256-GCM, SHA-256, PBKDF2 |
| Biometrics | expo-local-authentication |
| Notifications | expo-notifications (local scheduled only, Android channel `finora-payments`) |
| Charts/UI | react-native-svg, expo-linear-gradient, @expo/vector-icons (Ionicons) |
| Files | expo-file-system, expo-sharing, expo-image-picker (receipts) |
| Build | EAS Build — remote Android credentials, shared keystore |

---

## Project structure

```
finora-app/
├── app.json                  # Expo config — name, package id, version, permissions
├── eas.json                  # development / preview / production build profiles
├── package.json
├── assets/
│   ├── icon.png              # legacy icon
│   ├── adaptive-icon.png     # Android adaptive icon foreground
│   ├── splash-icon.png       # splash logo
│   ├── finora-logo.png       # in-app logo (dashboard/settings button)
│   └── notification-icon.png # monochrome status-bar icon
└── src/
    ├── App.tsx               # bootstrap, splash, intro, PIN/security gates, navigators
    ├── store.tsx             # encrypted store, theme state, all finance actions
    ├── theme.ts              # ThemeColors tokens, dark/light palettes
    ├── types.ts              # Data model types
    ├── lib/
    │   ├── finance.ts        # balances, net worth, budgets, currency conversion
    │   ├── format.ts         # money/date/greeting helpers
    │   ├── insights.ts       # monthly/yearly report calculations
    │   ├── csvImport.ts      # CSV parse → preview → dedupe → import
    │   ├── migration.ts      # legacy Spendy data migration
    │   ├── security.ts       # PIN hash/verify, biometric preference
    │   ├── secureData.ts     # vault encrypt/decrypt, key management
    │   ├── receipts.ts       # receipt file copy/delete/restore
    │   ├── backup.ts         # backup create/select/decrypt/restore
    │   └── reminders.ts      # scheduling, alert log, weekly/goal/low-balance checks
    ├── components/ui.tsx     # Screen, Card, Button, Field, Chip, IconTile,
    │                         # Sparkline, Delta, Empty, Label
    └── screens/
        ├── IntroScreen.tsx   # animated brand intro
        ├── LockScreen.tsx    # PIN + biometric unlock
        ├── SecuritySetup.tsx # first-run name → PIN → biometrics
        ├── VaultRecovery.tsx # restore via backup + recovery key
        ├── Dashboard.tsx     # home tab
        ├── Activity.tsx      # transactions tab + filter sheet
        ├── Plan.tsx          # plan hub tab
        ├── Settings.tsx      # settings tab
        ├── Accounts.tsx      # account list + low-balance editor
        ├── AddAccount.tsx    # new account form
        ├── AddTransaction.tsx# transaction form (income/expense/transfer)
        ├── Budgets.tsx       # monthly budgets
        ├── Goals.tsx         # savings goals
        ├── Recurring.tsx     # recurring payments
        ├── Categories.tsx    # custom categories
        ├── Insights.tsx      # reports
        ├── Currencies.tsx    # reporting currency + exchange rates
        ├── Notifications.tsx # scheduled reminders + alert history
        └── CsvImport.tsx     # CSV import wizard
```

---

## Getting started

### Prerequisites

- Node.js 20+
- npm
- For device testing: Expo Go (limited notifications) or a development build
- For APKs: an Expo account (`eas login`)

### Install & run

```bash
git clone https://github.com/avantika1036/Finora.git
cd Finora/finora-app
npm install
npx expo start
```

Scan the QR code with Expo Go (Android) or the Camera app (iOS). For full notification support use a dev build:

```bash
eas build -p android --profile development --platform android
```

### Validation

```bash
npm run typecheck    # strict TS — must be zero errors
npx expo-doctor      # project health — currently 20/20 checks
```

---

## Building & releasing

`eas.json` profiles:

| Profile | Output | Use |
| --- | --- | --- |
| `development` | Dev-client APK | Local debugging with native modules |
| `preview` | APK | Sideload / internal testing |
| `production` | AAB | Google Play submission |

```bash
eas login
eas build -p android --profile preview      # → APK download URL
eas build -p android --profile production   # → AAB for Play Console
```

**Release flow:** bump `version` in `app.json` **and** `package.json` → commit → `eas build`. Android credentials (keystore) are managed remotely by EAS and reused across builds, so new APKs install as updates over previous installs — user data is preserved.

---

## Changelog

### v1.8.2 — current
- Required-name onboarding with personalised `Hi, <name>` greeting
- First-run "Secure Finora" prompt; PIN + biometric setup
- In-app notification centre: scheduled reminders + recent-alert history with Clear
- Recurring reminder auto-resync on every data change
- Budget-overspend alerts (once per budget/month)
- Weekly spending summary (Sunday 18:00)
- Goal pace nudges (weekly, dated goals <80% with ≤30 days left)
- Low-balance alerts (per-account threshold, once/day)
- Theme system: dark/light palettes, hero/chart tokens, glass cards
- Tab screens scroll to top on switch; centred empty states
- Filter sheet: theme-aware accents, singular/plural result count
- Settings: lighter buttons, danger-button border, PIN/security flows

### v1.8.0 / v1.8.1
- Animated intro, branded splash + adaptive icon
- Dashboard hero chart, net-worth sparkline, month summary cards
- Multi-currency accounts, exchange rates, CSV import/export
- Encrypted backup/restore with recovery key, receipt attachments
- PIN lock + biometric unlock + vault recovery
- Reports & insights, budgets, goals, recurring payments, categories

---

## Roadmap

- [ ] Widgets (home-screen balance / budget glance)
- [ ] Recurring-template auto-posting option
- [ ] Multi-currency per-transaction conversion UI polish
- [ ] iOS build profile + TestFlight pipeline
- [ ] Optional cloud backup (end-to-end encrypted, user-held keys)
- [ ] Budget rollover rules and category groups
- [ ] Dark-mode OLED pure-black option

---

## FAQ

**Is my data really private?**
Yes. Everything is encrypted on-device; the app makes no network requests for data. The only outbound actions are exports you trigger yourself.

**What happens if I lose my phone?**
Your vault is encrypted — without the device key (in Keystore/Keychain) or a backup + recovery key, the data is unreadable. That's the point.

**Can I restore on a new phone?**
Yes — create an encrypted backup on the old device, copy the `.finora-backup` file and your 64-hex recovery key to the new one, then use Settings → Restore backup.

**Why don't notifications work in Expo Go?**
Expo Go on Android SDK 53+ doesn't fully support `expo-notifications`. Use a development build or the APK — all notification types work there.

**Does Finora sync across devices?**
No — by design. Local-first means local-only. Encrypted backup files are the migration path.

---

## License

MIT — see [LICENSE](LICENSE) if present, otherwise all rights reserved by the author.
