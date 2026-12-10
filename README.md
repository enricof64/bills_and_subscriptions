# Bills & Subscriptions

A [Wealthfolio](https://wealthfolio.app) addon that tracks your recurring subscriptions and bills so you can see exactly where your money goes each month.

## Features

- **Subscriptions tab** — add, edit, pause, or delete recurring services (Netflix, Spotify, etc.); set a start date to track full billing history
- **Bills tab** — track irregular bills (electricity, water, rent) grouped by month; mark them paid with one click; recurring bills auto-generate the next occurrence when marked paid
- **Summary tab** — combined monthly/yearly spend card, category breakdowns with progress bars, and a 6-month bill history chart with cumulative line
- **Wealthfolio Sync** — optionally push all subscription and bill charges to any Wealthfolio cash account as withdrawal transactions; fully idempotent, safe to run multiple times
- **Multi-currency** — 20 supported currencies, shown separately (no forced conversion)
- **Favicon logos** — enter a website URL and the addon fetches the service's icon automatically
- **Offline-first** — all data lives in `localStorage`; no server, no account required

## Requirements

- [Wealthfolio](https://wealthfolio.app) **3.13.0 or newer** (desktop or Docker/web). The addon runs in Wealthfolio's sandbox and uses the host's `lucide-react` 1.x
- Node.js 20+ (for building from source)

## Permissions

Wealthfolio shows these on install. All of them are declared in `manifest.json`:

- **Account Management** (`accounts`) — reads your account list so you can pick which cash account a bill is charged to, and which accounts to scan. Never creates or edits accounts.
- **Transaction History** (`activities`) — reads transactions on the accounts you select to detect recurring charges and match bills to the real bank movement that paid them; writes withdrawal activities only when you turn on **Wealthfolio Sync**.
- **Application Settings** (`settings`) — reads your base currency so totals match the rest of the app. Read-only.
- **File Operations** (`files`) — opens the system save dialog when you export your bills and subscriptions, so you choose the destination.
- **Secrets** (`secrets`) — one-time migration of data that older versions of the addon kept in the system keyring into durable addon storage; the old entries are deleted once copied.
- **User Interface** (`ui`) — adds the sidebar entry and registers the addon's pages.

## Installation

### Zip (any platform with `zip`, or PowerShell on Windows)

```bash
git clone https://github.com/enricof64/bills_and_subscriptions
cd bills_and_subscriptions
npm ci
npm run package     # type-check, tests, build -> releases/bills-and-subscriptions-v<version>.zip
```

Install the zip from **Settings -> Addons -> Install Addon**. The zip holds `manifest.json` and `dist/addon.js` (CSS inlined).

### From source (Windows desktop only)

```bash
git clone https://github.com/enricof64/bills_and_subscriptions
cd bills_and_subscriptions
npm install
npm run ship        # builds and deploys to Wealthfolio in one step
```

Then open Wealthfolio, go to **Settings → Addons**, and enable **Bills & Subscriptions**.

### Development (watch mode)

```bash
npm run dev:deploy  # rebuilds and redeploys on every file save
```

### Tests and type-checking

```bash
npm test            # unit suite, run once per timezone (UTC + America/New_York)
npm run test:watch  # vitest in watch mode
npm run type-check  # tsc --noEmit; also runs as part of build / ship / package
```

Tests live in `test/` and cover the pure logic: date arithmetic and cycle series,
UTC-pinned formatting, migrations, backup import/export, transaction matching and
link grouping. Components are not rendered — React comes from the host at runtime.

## Project structure

```
src/
  addon.tsx                   # Entry point — registers sidebar + routes
  context.ts                  # AddonContext singleton
  lib/
    storage.ts                # Data model, CRUD, currency helpers
    sync.ts                   # Wealthfolio Sync — pushes charges as withdrawal activities
    useBaseCurrency.ts        # Hook to read Wealthfolio's base currency
  pages/
    SubscriptionsPage.tsx     # Subscriptions list + add/edit modal
    BillsPage.tsx             # Bills list grouped by month
    SummaryPage.tsx           # Stat cards, charts, category breakdown
  components/
    PageLayout.tsx            # Tab nav wrapper
    LogoAvatar.tsx            # Favicon fetching + initials fallback
    SubForm.tsx               # Subscription add/edit form
scripts/
  deploy.mjs                  # One-shot build → Wealthfolio deploy
  watch-deploy.mjs            # Watch + deploy on change
```

## Tech stack

- React 19, TypeScript 5, Tailwind CSS v4
- Vite 7 (build)
- `@wealthfolio/addon-sdk` ^3.3.0

## License

MIT — see [LICENSE](LICENSE)

## Wealthfolio Sync: do not point it at an account that is already imported

Sync writes one `WITHDRAWAL` per tracked charge. If the target account already
receives the same bank movements from an import, every charge is counted twice
(once imported, once synthetic). Sync into a dedicated cash account, or leave
Sync off and use **Links** to match bills to the imported movements instead.

## Staying in step with upstream

This is a fork of [Baykenn/bills_and_subscriptions](https://github.com/Baykenn/bills_and_subscriptions).
To pull in upstream changes:

```bash
git remote add upstream https://github.com/Baykenn/bills_and_subscriptions   # once
git fetch upstream
git merge upstream/main    # never rebase: the fork's own commits must stay
```
