# Finora

Finora is a local-first personal finance tracker built with Expo SDK 58, React Native and TypeScript. It is designed around quick manual entry, understandable balances and a small number of useful planning tools. It does not require email registration or a bank connection.

## Design direction

Finora uses a layered midnight-navy and slate-blue interface with a restrained blue-teal ambient background, indigo primary actions, green for income/positive balances and coral for expenses/liabilities. Teal is reserved for small supporting accents rather than large saturated card surfaces. The design uses a compact four-destination navigation model and a central add action. The supplied inspiration image was used only as a broad colour reference; screen layouts, components and information hierarchy are Finora-specific.

## Current product structure

- **Home:** net worth, cash/bank and savings balances, outstanding debt, monthly cash flow, budget check-in, savings progress and recent activity.
- **Transactions:** add, edit and delete income, expenses and account transfers. Search by note, category or account. Filter by type and date without horizontal scrolling; optional custom date range is available.
- **Plan:** one place for accounts, monthly budgets, savings goals, recurring schedules, custom categories and scheduled notifications.
- **Settings:** currency, optional app lock, biometrics, encrypted backup/restore, CSV export and data deletion. Account and planning-management links are intentionally not duplicated here.

## Phase 1 — Core finance functionality

- **Accounts:** track cash, bank, savings and debt using manually entered opening balances.
- **Income and expenses:** record, edit and delete transactions.
- **Transfers:** move money between accounts without counting the movement as income or spending.
- **Search and date filters:** search notes, categories and account names; filter by type, preset period or custom dates.
- **Custom categories:** create expense and income categories with vector icons and colours. A category in use cannot be deleted.
- **Monthly budgets:** set category limits and see spend, remaining amount and over-budget status.
- **Savings goals:** create targets and update saved progress. Goal progress is a tracker and does not move money between accounts.
- **Recurring items:** schedule income or expenses weekly, monthly or yearly. Optional local reminders can be enabled per schedule. A due item is recorded only when the user taps Record; no payment or transaction is posted automatically.
- **CSV export:** export transactions for spreadsheets. CSV is readable and is not encrypted.
- **Legacy import:** if the former Spendy local transaction/category keys are present and no Finora vault exists, Finora attempts a one-time migration into a Personal account. Old login/session records and passwords are not imported.

## Phase 2 — Local security and recovery

- **Encrypted financial storage:** the JSON ledger is encrypted with AES-256-GCM before being stored in AsyncStorage. The data-encryption key is stored separately in `expo-secure-store` and is device-bound.
- **Optional app PIN:** a fresh install opens directly. The user can enable a six-digit PIN in Settings. The app locks after it has been in the background for more than 30 seconds.
- **Retry throttling:** after five failed PIN attempts, Finora applies a persistent timed lockout with increasing delays, up to 15 minutes. The attempt counter is stored in SecureStore and does not reset just because the app restarts.
- **Biometric unlock:** fingerprint/face unlock can be enabled after the PIN is enabled and the device has enrolled biometrics. The PIN remains the fallback.
- **Encrypted backup:** a backup file is encrypted independently with AES-256-GCM. Finora shows a separate 64-character recovery key once; it is not placed inside the backup file.
- **Restore and recovery:** the backup can be restored from Settings. A separate recovery screen is available if the on-device vault key is missing or the encrypted vault cannot be opened.
- **Plaintext migration:** legacy Finora/Spendy data is only removed after a new encrypted vault has been written successfully. Malformed legacy data is preserved and surfaced as a recovery issue instead of being silently discarded.
- **CSV warning:** CSV exports are intentionally not encrypted because spreadsheet applications need readable data. Finora asks for confirmation before sharing one.

## Setup (Windows PowerShell or other terminal)

Use Node.js supported by Expo SDK 58 (Node.js 22.13 or newer; Node.js 24 LTS is recommended). After the first install, commit the generated `package-lock.json` so the team uses a reproducible dependency tree.

```bash
npm install
npx expo install --fix
npx expo-doctor
npm run typecheck
npx expo export --platform android
npx expo start -c
```

If native package versions are reported as mismatched, use the Expo installer rather than installing arbitrary latest versions.

## Financial calculation rules

- Asset balance = opening balance + income - expenses + incoming transfers - outgoing transfers.
- Debt balance is stored as the amount owed. Expenses increase it; income and transfers into the debt account reduce it; transfers out increase it.
- Net worth = asset balances - outstanding debt.
- Transfers do not affect income, expenses or category budgets.
- Historical net-worth points only include accounts from their creation date. The 30-day chart is always visible; with no history it shows a neutral flat line, and it never invents pre-account history or fills missing values with estimates.
- Budgets sum expense transactions dated in the budget month.
- Recurring schedules do not post transactions by themselves. Recording a due item creates one ledger transaction and advances its next due date.
- Savings-goal progress is tracked separately and does not change account balances or net worth.

## Security and recovery notes

- Encryption is performed in the app before ledger data is written to AsyncStorage. The AES key is stored in SecureStore, which uses Android Keystore-backed encrypted preferences and iOS Keychain. This does not protect data from a compromised/rooted device while the app is unlocked.
- Android Auto Backup is configured through the SecureStore config plugin so the SecureStore key material is not restored without its device-bound Keystore key. Use Finora's encrypted backup and its separate recovery key when moving data to another device.
- On Android, uninstalling the app removes SecureStore keys. Without an encrypted backup and recovery key, the encrypted ledger cannot be decrypted after uninstall. On iOS, Keychain persistence across reinstall can differ; do not rely on it as the only recovery route.
- The six-digit PIN is an app-access gate, not account authentication and not the encryption key. Biometric unlock verifies through the operating system. Do not advertise this as a complete security certification.
- Keep the backup file and its recovery key in separate safe places. Anyone who has both can decrypt the backup.
- This project has not undergone an independent security audit or penetration test. Complete the release checklist before calling it production-ready.

## Before publishing

- App identifiers are `com.finora.app` for both the iOS bundle ID and Android package in `app.json`; change them if publishing under a different publisher account.
- Confirm a distinct product name is available for the intended markets and app stores.
- Add a project licence only after reviewing authorship and third-party obligations. Do not claim a licence that has not been selected and reviewed.
- Add a privacy policy and support contact that accurately describe local encryption, app lock, backup recovery and CSV export.
- Replace development icon/splash artwork with final brand assets.
- Test backup creation, recovery-key copy, file restore, wrong-key rejection, vault-key loss and app reinstall behaviour on physical devices.
- Run TypeScript (`npm run typecheck`), Expo Doctor, Android export/build and iOS build using a committed lockfile.
- Add device-level tests for app lifecycle, biometrics, accessibility, large fonts, offline behaviour and accounting edge cases.
- Review CSV export, data deletion and recovery flows before release.

## Current scope limitations

Finora does not connect to bank accounts, request bank passwords/UPI PINs/OTPs, or automatically sync data to a server. Bank statement CSV import is available, but statement rows are reviewed before being added. Receipt images/PDFs can be attached and are encrypted on-device. Encrypted backups can be manually saved to a cloud-drive provider through the share sheet; this is not automatic sync. Finora does not automatically pay or post recurring transactions. Recurring reminders are optional local notifications scheduled on the device; remote push notifications are not used. Delivery can be affected by OS notification permissions and device power management.

## Phase 3 additions

Phase 3 adds monthly/yearly reports, cash-flow comparisons, category breakdowns, budget utilisation, savings-goal progress, upcoming recurring payments and opt-in local due-date reminders. The Home net-worth chart is always visible and uses recorded ledger history only. Transaction filters are grouped in a filter sheet, and each transaction clearly identifies its source or destination account.

## Phase 4 — Import, receipts, multi-currency and portability

- **Receipt attachments:** attach one image or PDF to an income/expense transaction. Files are encrypted separately using the device vault key, kept in the app's private documents directory, and previewed through the operating system. The per-file limit is 12 MB. Removing a transaction or account also removes its linked receipt file; abandoning an unsaved attachment removes the newly created encrypted file.
- **Encrypted portable backup:** the backup file is encrypted with a one-time recovery key. Phase 4 backups include receipt contents, not just local file paths; restoring on another device re-encrypts each receipt with the new device's vault key. Version 1 backups remain supported, although old backups without embedded receipt payloads cannot restore those attachments.
- **CSV bank-statement import:** import a CSV exported by a bank, choose a default Finora account, preview the first rows and confirm before importing. It recognises Date plus Amount (negative for expense/positive for income), or separate Debit and Credit columns. Optional Description, Type, Category and Account columns are mapped when recognised. Indian numeric dates default to DD/MM/YYYY. Duplicate rows are skipped against the existing ledger and within the imported file. Transfers are not inferred from bank CSVs; create them explicitly in Finora.
- **Multi-currency accounts:** each account stores its own currency and transaction amounts remain in that currency. The user chooses a reporting currency and enters manual rates under Settings. Net worth, dashboards, category spend and reports convert to the reporting currency. Cross-currency transfers store the actual amount credited separately from the amount debited. Missing rates are not guessed and are flagged in the interface.
- **Cloud storage hand-off:** the encrypted backup can be saved to Google Drive, OneDrive or another provider using the operating-system share sheet. This is a manual encrypted backup, not automatic cloud sync. Automatic multi-device sync needs a backend, provider authentication and conflict/recovery design; it is deliberately not represented as implemented.

## Phase 4 validation

- Run `npm run typecheck`, `npx expo-doctor` and `npx expo export --platform android` after installing dependencies. Test receipt picking/preview/backup/restore and CSV file picking on physical devices; automated unit tests are not bundled in this package.


## Appearance and currency preferences (v1.7.0)

Finora supports Dark and Light appearance modes. The choice is saved on the device and does not affect financial records. Currency settings are grouped on one dedicated screen with a responsive reporting-currency selector and manual rates only for currencies used by accounts.


## Branded launch intro (v1.8.0)

Finora now includes a short animated launch intro using the transparent brand mark in `assets/finora-logo.png`. The intro runs once on each cold launch, after the encrypted local store is ready and before the existing PIN/recovery gate or main app. The animation uses React Native's built-in `Animated` API and `expo-linear-gradient`; no additional runtime dependency is required.

Brand assets: `assets/icon.png` (app icon), `assets/adaptive-icon.png` (Android adaptive foreground), `assets/splash-icon.png` (native splash mark), `assets/notification-icon.png` (monochrome Android notification glyph), and `assets/finora-logo.png` (transparent logo used in the animated intro and the dashboard shortcut).

## First-run setup, notifications and release build (v1.8.x)

- **One-time setup prompt:** after the intro, new users see a setup flow that asks for a display name (required, stored inside the encrypted vault and used for the Home greeting), then offers six-digit PIN creation with confirmation, plus optional biometric unlock on devices with enrolled biometrics. "Maybe later" skips the PIN only; the prompt reappears for installs that have neither a name nor a PIN.
- **Personalised greeting:** Home shows "Hi, \<name\>" when a display name is set, otherwise a time-based greeting (night/morning/afternoon/evening) that refreshes every minute.
- **Themed notifications:** recurring-payment reminders and budget alerts use the app accent colour and the monochrome `notification-icon.png` on Android via the `expo-notifications` config plugin (`app.json`).
- **In-app notification centre:** Plan → Notifications lists every reminder scheduled on the device with its fire time, plus a "Recent alerts" history of notifications Finora has fired (budget overspend alerts are logged automatically, kept to the last 50 entries) with a Clear action.
- **Recurring reminder sync:** scheduled payment reminders are re-synced automatically whenever recurring items change, so edits and imports never leave stale reminders.
- **Budget alerts:** when a transaction pushes a category over its monthly budget, Finora fires an immediate local notification — once per budget per month.
- **Richer theme:** primary actions (buttons, chips, the add FAB, report toggle) use the brand violet→blue gradient from the logo; dark mode has richer ambient glows and a deep chart surface. Light mode keeps a restrained palette.
- **EAS Build:** `eas.json` defines `preview` (Android APK) and `production` (Android AAB) profiles. The project is linked to the Expo account in `app.json` (`extra.eas.projectId`); Android package and iOS bundle ID are `com.finora.app`.
