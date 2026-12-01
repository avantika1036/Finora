# Finora

**Your money, your business.** Finora is a local-first, privacy-focused personal finance tracker for Android & iOS. No bank passwords, no cloud sync, no tracking — your ledger lives encrypted on your device.

![Platform](https://img.shields.io/badge/platform-Android%20%7C%20iOS-5D62EE) ![Expo](https://img.shields.io/badge/Expo%20SDK-58-000020) ![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6) ![License](https://img.shields.io/badge/license-MIT-green)

## Why Finora

Most finance apps want your bank credentials and a cloud account. Finora takes the opposite approach:

- **Manual-first** — you enter accounts, transactions, budgets and goals yourself. Nothing syncs anywhere.
- **Encrypted vault** — your data is encrypted at rest with AES-256-GCM; the key lives in Android Keystore / iOS Keychain via `expo-secure-store`.
- **Optional app lock** — 6-digit PIN with brute-force throttling, plus fingerprint/face unlock.
- **Encrypted backup** — export a versioned, checksummed `.finora-backup` file with a 64-hex recovery key you choose to keep.
- **Receipts** — attach photos to transactions; originals are copied into the app's document directory.

## Features

### Core finance
- Bank, cash, savings and debt accounts with multi-currency balances and editable exchange rates
- Income, expense and transfer transactions with categories, notes, dates and receipt attachments
- Monthly budgets per category with progress tracking and overspend alerts
- Savings goals with target dates, colors and progress
- Recurring income/expenses with automatic next-date calculation
- Net-worth trend chart, monthly cash-flow breakdown and top-spending insights
- Transaction search, filters (type / date range / account) and CSV export
- CSV import with preview, duplicate detection and per-row error reporting
- Reports by month and year with category breakdowns

### Security & privacy
- AES-256-GCM encrypted vault (PBKDF2-derived key, 120k iterations)
- Optional 6-digit PIN lock (auto-locks 30s after backgrounding, 5-strike lockout)
- Biometric unlock via `expo-local-authentication`
- First-run setup: name → optional PIN → biometrics, with a one-time "Secure Finora" prompt for existing installs
- Personalised greeting ("Hi, name") on the dashboard
- Encrypted backup/restore with recovery key and receipt re-attachment
- All data stays on device — no accounts, no analytics, no network calls

### Notifications
- **Bill-due reminders** — per recurring item, auto-resynced on every change
- **Budget-overspend alerts** — fires once per budget per month, logged in-app
- **Weekly spending summary** — Sunday-evening recap of spend vs income
- **Goal pace nudges** — weekly check-in when a dated goal is behind schedule
- **Low-balance warnings** — per-account threshold alerts, once per day
- In-app **Notifications** screen: upcoming scheduled reminders + recent alert history with Clear

### Design
- Dark & light themes with a consistent token system (`src/theme.ts`)
- Branded gradient surfaces, glass cards, ambient glows and smooth intro animation
- Tab screens scroll to top on switch; all screens SafeArea-aware
- Adaptive launcher icon, themed splash and notification icons

## Tech stack

| Layer | Choice |
| --- | --- |
| Framework | Expo SDK 58 · React Native · TypeScript |
| Navigation | React Navigation (native stack + bottom tabs) |
| Storage | AsyncStorage (encrypted payload) + expo-secure-store (keys/PIN) |
| Crypto | expo-crypto (AES-256-GCM, SHA-256 PIN hash) |
| Notifications | expo-notifications (local scheduled only) |
| Charts/UI | react-native-svg, expo-linear-gradient, @expo/vector-icons |
| Build | EAS Build (APK/AAB), remote Android credentials |

## Project structure

```
finora-app/
├── app.json / eas.json / package.json
├── assets/                # logo, adaptive icon, splash, notification icon
└── src/
    ├── App.tsx            # bootstrap, intro, PIN/security gates, navigators
    ├── store.tsx          # encrypted data store, theme, finance actions
    ├── theme.ts           # dark/light palettes, brand tokens
    ├── types.ts           # shared data model
    ├── lib/
    │   ├── finance.ts     # balances, net worth, budgets, currencies
    │   ├── format.ts      # money/date/greeting helpers
    │   ├── insights.ts    # monthly/yearly reports
    │   ├── csvImport.ts   # CSV parse/preview/import
    │   ├── migration.ts   # legacy Spendy data migration
    │   ├── security.ts    # PIN hashing/verify, biometrics
    │   ├── secureData.ts  # encrypted vault read/write
    │   ├── receipts.ts    # receipt file management
    │   ├── backup.ts      # encrypted backup create/select/restore
    │   └── reminders.ts   # notifications + in-app alert log
    ├── components/ui.tsx  # Screen, Card, Button, Field, Chip, charts
    └── screens/           # Intro, Lock, SecuritySetup, VaultRecovery,
                           # Dashboard, Activity, Plan, Settings, Accounts,
                           # AddTransaction, AddAccount, Budgets, Goals,
                           # Recurring, Categories, Insights, Currencies,
                           # Notifications, CsvImport
```

## Getting started

```bash
npm install
npx expo start          # dev server (use a dev build for full notifications)
```

### Validation

```bash
npm run typecheck       # strict TypeScript, zero errors
npx expo-doctor         # project health — 20/20 checks
```

### Building an APK

```bash
eas login
eas build -p android --profile preview    # APK for sideloading
eas build -p android --profile production # AAB for Play Store
```

`eas.json` defines three profiles: `development` (dev client), `preview` (APK), `production` (AAB). Android credentials are managed remotely by EAS — the same keystore is reused across builds so updates install cleanly over previous versions.

## Versioning

Releases are tagged by bumping `version` in `app.json` and `package.json` together, then building via EAS. Current: **v1.8.2**.

- **v1.8.x** — required-name onboarding, personalised greeting, in-app notification centre, recurring-reminder sync, budget alerts, theme system, scroll-to-top tabs

## Privacy model

```
Device storage
├── AsyncStorage @finora_data_v1   → AES-256-GCM encrypted vault payload
├── SecureStore  device key        → vault encryption key (Keystore-backed)
├── SecureStore  PIN hash          → SHA-256(pin + device key)
└── Document dir  receipts/        → receipt images, managed by the app
```

No analytics, no crash reporting, no accounts. CSV export is plaintext by design and warns before sharing.

## License

MIT
