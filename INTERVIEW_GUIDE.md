# Interview Guide: Ledgerly (Portfolio Project 2)

> The code shows **what** exists. This guide records **why**, what was left out, and the trade-offs, so every decision can be explained in an interview.
> Written **alongside** the code. Each section grows phase by phase.

**Progress:** Phase 1 ✅ · Phase 2 ✅ · Phase 3 ✅ · Phase 4 ✅ · Phase 5 ✅ · Phase 6 ✅ · Phase 7 ✅ · Phase 8 ✅ · **Live:** https://ledgerly-vmp5.onrender.com

> **Adapted for a front-end project with no backend.** Ledgerly has no server database or REST API, so §3 covers the *data design* (record shapes, the saved JSON, schema versions) and §4 covers the *external currency API and the app's own module API* (the public methods of `AppState` and the services).

---

## 1. Overview

**What it is:** Ledgerly is a personal finance manager that runs entirely in the browser. You record income and expenses, set monthly budgets per category, repeat regular entries automatically, and read reports, all without an account or a server. Data stays in your browser (localStorage) and can be backed up to a JSON file.

**Who it's for:**
- *Users:* one person tracking their own money in Indian rupees, who wants budgets and reports without signing up anywhere.
- *Recruiters/interviewers:* proof of deep JavaScript skill **without a framework**: classes and modules, a single source of truth, the command pattern, real data structures (stacks, binary search, hashing), async code with error states, and automated tests.

**Main user flows:**
1. First visit → Dashboard welcome card → **Load sample data** (or start empty) → dashboard fills in.
2. Dashboard → this month's income, expenses, net and savings rate → an over-budget warning → **View budgets**.
3. Transactions → **Add transaction** → form in a dialog (type, amount, category, date, note, repeat monthly) → inline errors if anything is wrong → saved → toast "Added: Food, ₹250".
4. Transactions → search "swiggy", filter by type and category → matching count and totals → Edit or Delete a row (focus moves to the next row's button).
5. Budgets → pick a month (◀ ▶) → see each category's limit, spending, a green/amber/red bar and "Over by ₹X" → Set / Edit / Remove a budget → **Copy from last month** in one step.
6. Add a transaction with **Repeat every month** → each time the app opens, missed months are added automatically ("Added 3 monthly entries: Rent").
7. Reports → choose a month → income, expenses, net, savings rate → spending and income by category (tables with CSS bars) → last 6 months → **Show totals in USD** → converted totals appear ("≈ $921.91"), with Live / Offline / error + Retry states.
8. Delete or edit anything → **Undo** (toast, header button or Ctrl/⌘+Z) → **Redo** (Ctrl/⌘+Shift+Z or Ctrl+Y), up to 50 steps.
9. Transactions → **From / To** dates → only that range (found with binary search).
10. Settings → **Export backup** (JSON download) → later **Import backup** → file checked → "Replace all current data?" → restored. A bad file is rejected whole with its problems listed.
11. Any page → nav (Dashboard · Transactions · Budgets · Reports · Settings) without a page reload; Back/Forward work; unknown addresses show "Page not found".

---

## 2. Architecture

**Shape of the project:** a static single-page app. There is no build step: the browser loads the ES modules in `public/js/` directly.

```
 Phase 1 (data layer, no DOM)                       tested by node:test
┌──────────────────────────────────────────────────────────────────────┐
│ utils/   money.js · dates.js · validation.js · ids.js                │
│ models/  Transaction.js · Budget.js · categories.js                  │
│ dsa/     sortedByDate.js (binary search)                             │
│ state/   AppState.js · changes.js · schema.js                        │
│ services/storage.js (localStorage passed in)                         │
└──────────────────────────────────────────────────────────────────────┘
```

```
 Phase 2+ (the page)
┌──────────────────────────────────────────────────────────────────────┐
│ index.html  ── loads ──▶ app.js (the only module that knows everything)│
│                             │ builds ctx { state, today, convert,      │
│                             │   openTransactionForm, deleteTransaction…}│
│              router.js ◀────┤ hashchange → renderRoute(name)           │
│              views/*.js ◀───┘ render(main, ctx)                         │
│              views/dom.js (el), ui.js (toast, banner, dialog)          │
└──────────────────────────────────────────────────────────────────────┘
```

**One-way data flow (the core idea):**

```
 view (click/submit) ──builds──▶ change object ──▶ state.apply(change)
        ▲                                              │
        │                                              ▼
  re-render ◀── listener (app.js) ◀── state emits ── data updated
                     │
                     └──▶ storage.save(state.toJSON())
```

- **Views never change data directly.** They build a *change* (`{ type: 'add', entity: 'transaction', item }`) and hand it to `AppState.apply`. One entry point means one place to save, one place to test and (Phase 6) one place to add undo.
- **Pure logic never touches the page.** Everything in `utils/`, `models/`, `dsa/` and `state/` is plain JavaScript with no `document` or `localStorage`, so Node can test it.
- **Views get a `ctx` object, not imports of each other.** `ctx` holds the state and the actions a view may trigger (`openTransactionForm`, `deleteTransaction`, `loadSampleData`, `convert`). Views stay small and swappable; only `app.js` wires things together.
- **Rendering = rebuild the view.** On every state change the current view is rebuilt from the state (like a tiny `render(state)` in React, by hand). Simple and always correct; focus is preserved by remembering the focused element's `id` or `data-focus-key` and focusing its replacement.
- **Dependency injection for storage.** `createStorage(backend)` receives the storage object. The app passes `window.localStorage`; tests pass a fake with the same three methods (`getItem`, `setItem`, `removeItem`).

**Folder structure**

| Path | Purpose |
|---|---|
| `public/` | Exactly what Render publishes. No build step |
| `public/js/utils/` | Money (paise), dates (ISO strings), validation rules, ids |
| `public/js/models/` | `Transaction` and `Budget` classes (immutable) and the category lists |
| `public/js/dsa/` | Data-structure code: binary search over sorted dates (`sortedByDate.js`), undo/redo stacks (`history.js`) |
| `public/js/state/` | `AppState` (single source of truth), change objects, the saved-data schema |
| `public/js/services/` | Storage (localStorage), sample data, recurring entries (`recurring.js`, pure) |
| `public/js/services/currency.js` | Exchange rates: fetch with timeout, v2 → v1 fallback, cache, four states (pure, injected `fetch`) |
| `public/js/views/reports.js`, `currencyControl.js` | Reports screen; the "Show totals in" picker and rate status (shared with Settings) |
| `public/js/services/importExport.js` | Backup format, file name, `parseBackup()` (uses the same schema check as localStorage) |
| `public/js/views/settings.js` | Currency, export, import (with error list), sample data, reset, storage use, shortcuts |
| `public/js/views/budgets.js`, `budgetForm.js` | Budgets screen (month switcher, progress bars, copy from last month) and its dialog |
| `public/js/state/selectors.js` | Read-only calculations: month totals, category totals, budget progress, 6-month series |
| `public/js/router.js` | Hash router: `parseRoute()` (pure, tested) and `startRouter()` |
| `public/js/app.js` | Entry point: load → state → subscribe (save + re-render) → router |
| `public/js/views/transactionForm.js` | Add/edit form in a `<dialog>`: inline validation, error summary, focus on the first problem |
| `public/js/views/` | One module per screen (`render(main, ctx)`), plus `dom.js` (safe element builder), `ui.js` (toasts, banners, dialogs), `components.js` (shared pieces) |
| `public/css/style.css` | Design tokens + components, mobile-first, 10 labelled sections |
| `tests/` | `node:test` files, run with `npm test` |
| `dev-server.mjs` | Local server using Node's core `http`, `fs`, `path`, `zlib` |
| `package.json` | `"type": "module"`, two scripts, **zero dependencies** |

---

## 3. Data design

**Transaction**

| Field | Type | Example | Why |
|---|---|---|---|
| `id` | string | `"t-mbx3k2a9f1"` | Unique across visits (time + random part, see `utils/ids.js`) |
| `type` | `"income"` \| `"expense"` | `"expense"` | The amount is always positive; `type` gives the sign |
| `amount` | integer (paise) | `1500000` (₹15,000) | No decimal errors (see below) |
| `category` | string from a fixed list | `"Rent"` | Totals can't split on typos |
| `date` | `"YYYY-MM-DD"` | `"2026-12-05"` | A calendar day, not a moment; sorts correctly as text |
| `note` | string, ≤120 chars, no `<` `>` | `"December rent"` | Optional |
| `recurring` | boolean | `true` | Marks a *template* that repeats monthly |
| `templateId` | string \| null | `null` | Set on entries generated from a template |

**Budget:** `{ id: "2026-12:Food", month: "2026-12", category: "Food", amount: 500000 }`. The id is built from month + category, so "one budget per category per month" can't be broken.

**Why paise:** binary floating point can't store most decimals exactly: `0.1 + 0.2 === 0.30000000000000004`, and `"0.29" * 100` is `28.999999999999996`. Integers up to 2⁵³ are exact, so amounts are whole paise. Text is turned into paise by splitting at the dot (`"12.5"` → `12 * 100 + 50`), never with `parseFloat`. Rupees appear only when formatting for the screen.

**Why ISO date strings, not `Date` objects:** a `Date` is a moment in time. "5 Dec" created at midnight in India is still 4 Dec in UTC, so dates can shift by a day between time zones. ISO strings also compare correctly as plain text, so "is this in the future?" is just `date > today`.

**Saved format** (one localStorage key, `ledgerly:data`):

```json
{
  "version": 1,
  "transactions": [ { "id": "…", "type": "expense", "amount": 25000, "category": "Food", "date": "2026-12-10", "note": "", "recurring": false, "templateId": null } ],
  "budgets": [ { "id": "2026-12:Food", "month": "2026-12", "category": "Food", "amount": 500000 } ],
  "recurringLog": { "t-abc": "2026-12" },
  "settings": { "currency": "INR" }
}
```

- **One key, one JSON string:** a save is all-or-nothing, so transactions and budgets can never come from two different moments.
- **Schema version:** a future version can recognise `version: 1` data and upgrade it in `migrate()` (`state/schema.js`) instead of misreading it. Data from a *newer* version is refused rather than guessed at.
- **Validated on every load:** the same check (`validateSavedData`) guards localStorage and imported files: types, ranges, real dates, known categories, duplicate ids. Unknown fields are dropped.
- **Corrupted data** is moved to `ledgerly:corrupt-backup` (not deleted), and the app starts fresh with a message.

**Recurring entries:** a transaction with `recurring: true` is a *template*. Copies are ordinary transactions with `templateId` set and a predictable id, `<templateId>-YYYY-MM`. `recurringLog` maps each template to the last month generated (`{ "t-abc": "2026-12" }`).
- *Why both the id and the log?* The predictable id guarantees no month is added twice, even if generation runs twice. But if the user **deletes** a copy, the id alone would let it come back on the next visit. The log says "November is done", so generation always starts after it.
- *Why copies and not "virtual" entries computed on the fly?* Copies can be edited or deleted individually (one month's rent was different), and every report, filter and export treats them like any other entry.

**Immutable records:** `Transaction` and `Budget` call `Object.freeze(this)`. Undo keeps references to "before" versions; if code could change a record in place, the saved "before" would silently change too. Edits create a new object (`withChanges`, `withAmount`).

**"Indexes":** there's no database, but the same idea appears in memory. `AppState` keeps transactions in an **array sorted by date** (for range queries) *and* a **`Map` from id to record** (for O(1) lookups). Both are updated together inside `AppState`, the only place that writes.

---

## 4. External API and module reference

### External API: Frankfurter exchange rates

Free, no API key, CORS-enabled (`access-control-allow-origin: *`), European Central Bank reference rates, updated once per working day. **Verified 2026-12-18** before use:

| | Request | Response (trimmed) | Notes |
|---|---|---|---|
| **Primary: v2** | `GET https://api.frankfurter.dev/v2/rates?base=INR&quotes=USD,EUR,GBP,AED,SGD,AUD,CAD,JPY` | `[{"date":"2026-12-19","base":"INR","quote":"USD","rate":0.010846}, …]` | Current version; includes AED. Answered **521** (origin down) 2 times out of 3 during testing |
| **Fallback: v1** | `GET https://api.frankfurter.dev/v1/latest?base=INR&symbols=USD,EUR,GBP,SGD,AUD,CAD,JPY` | `{"amount":1,"base":"INR","date":"2026-12-17","rates":{"USD":0.010835,…}}` | Stable; sends a `deprecation` header; **no AED** |
| Old domain | `api.frankfurter.app/latest` | `301` → `api.frankfurter.dev/v1` | Not used |

**Auth:** none, and none is possible: a static site can't hide a secret, so a keyed API would leak its key.

**Error handling:**

| Situation | What the user sees |
|---|---|
| Request in progress | Spinner + "Loading exchange rates…" (`role="status"`) |
| Success | "Live · 1 INR = 0.01085 USD · ECB rate from …" and "≈ $…" under each total |
| v2 fails (network, 5xx, timeout, bad JSON) | Nothing: v1 is tried automatically |
| Both fail, rates saved earlier | "Offline · Using saved rates … · Retry" (converted totals still shown) |
| Both fail, nothing saved | "Couldn't load exchange rates. The exchange-rate service couldn't be reached. Totals are shown in rupees only. · Retry" |
| Browser reports offline | No request; offline/error state straight away; retried automatically on the `online` event |
| Currency not in the answer (AED from v1) | "A AED rate isn't available right now" + Retry |

Each request times out after **8 seconds** (`Promise.race` with a `setTimeout`). Saved rates younger than **6 hours** are used without a request.

### AppState (`state/AppState.js`)

| Member | What it does |
|---|---|
| `new AppState(data)` | Builds state from validated plain data |
| `transactions` | Copy of all transactions, oldest first |
| `getTransaction(id)` | O(1) lookup via the `Map` |
| `transactionsBetween(start, end)` | Date range via two binary searches |
| `budgets`, `getBudget(month, category)`, `budgetsForMonth(month)` | Budget queries |
| `apply(change)` | **The only way user edits change data**; records the change in the history |
| `undo()`, `redo()` | Apply the inverse of the latest change / re-apply the latest undone one; return the change or `null` |
| `canUndo`, `canRedo`, `nextUndo`, `nextRedo` | For the buttons' disabled state and labels ("Undo: Deleted: Rent, ₹15,000") |
| `replaceAll(data, reason)` | Import, sample data, reset; **clears the undo history** |
| `addGenerated(items, log)` | Adds recurring entries (not undoable) |
| `updateSettings(patch)` | Display currency, etc. |
| `subscribe(listener)` | Returns an `unsubscribe` function |
| `toJSON()` | Plain data for saving |

### Change objects (`state/changes.js`)

`addTransaction(item)`, `updateTransaction(before, after)`, `removeTransaction(item)`, the same three for budgets, `batch(changes, label)`, plus `invert(change)` and `describeChange(change)` ("Deleted: Rent, ₹15,000").

### Rates service (`services/currency.js`)

`createRatesService({ fetchFn, backend, now, isOnline, timeoutMs })` returns `{ load(force), rateFor(code), subscribe(listener), state }`. `state.status` is `idle`, `loading`, `ready`, `offline` or `error`. Concurrent `load()` calls share one request.

### Backup file format (`services/importExport.js`)

`{ "app": "Ledgerly", "version": 1, "exportedAt": "2026-12-18T16:35:00.000Z", "transactions": […], "budgets": […], "recurringLog": {…}, "settings": {…} }`, the saved format plus two metadata fields. `parseBackup(text)` returns `{ ok, data, errors (first 5), errorCount, exportedAt }`.

### Storage (`services/storage.js`)

`createStorage(backend)` returns `{ load, save, clear }`. `load()` never throws; it returns a status: `ok`, `empty`, `corrupt` or `unavailable`. `save()` throws `StorageFullError` or `StorageUnavailableError` (custom error classes) so the app can show a visible warning.

---

## 5. Technical decisions

| Decision | Alternatives considered | Why this one |
|---|---|---|
| Store money as integer paise | Floats; a decimal library | Floats give `0.30000000000000004`; a library breaks the zero-dependency rule. Integers are exact and simple |
| Every edit through `AppState.apply(change)` | Views calling `state.transactions.push()` | One entry point: saving, tests and undo/redo all hook in once. Undo was planned for Phase 6, and this avoided rewriting every feature then |
| Change objects as plain data | Each change as a class with `do()`/`undo()` methods | Plain data is easy to log, test and invert with one `invert()` function |
| Immutable models (`Object.freeze`) | Mutable objects | Undo stores references to old versions; freezing guarantees they never change |
| Transactions kept sorted on insert | Sort on every read | Reads (rendering, ranges) happen far more often than writes |
| One localStorage key with a version | One key per record | All-or-nothing saves; one place to version and validate |
| Storage object injected | Using `window.localStorage` directly | Node has no `localStorage`; injection lets tests use a fake |
| `node:test` + `node:assert` | Jest, Mocha | Built into Node, from the course, nothing to install |
| Dev server with Node `http` | `npx serve`, `http-server`, Python | Course tool, zero dependencies, ~70 lines; also gzips like Render |
| ISO date strings | `Date` objects | No time-zone shifts; they compare and sort as text |
| Hash routing (`#/reports`) | History API (`/reports`) | The part after `#` never reaches the server, so a static host always serves `index.html` and a refresh can't 404. History routes need a server rewrite rule |
| Re-render the whole view on change | Patch individual DOM nodes; a virtual DOM | Views are small (≤ a few hundred nodes); rebuilding is fast and can't get out of sync. Focus is restored by key |
| `el()` helper that sets text with text nodes | `innerHTML` with template strings | `innerHTML` parses user text as HTML (XSS risk). The helper is ~60 lines and reads almost like markup |
| `<dialog>` + `showModal()` | A custom modal `div`; `window.confirm` | Built-in focus trap, Esc to close, backdrop and focus return. `confirm()` can't be styled and its buttons only say OK/Cancel |
| Seeded random sample data | `Math.random()`; a fixed JSON file | Same output every time (testable, repeatable screenshots), yet dates stay relative to today so the demo always looks current |
| System font stack | A web font | Zero font downloads, no layout shift, native look on every OS |
| Our own validation with `novalidate` | The browser's built-in validation bubbles | Built-in bubbles can't be styled, disappear on their own, differ per browser and don't match the import rules. Ours: one rule set, messages under each field, linked with `aria-describedby` |
| Errors appear on submit, then update as you type | Validate on every keystroke from the start | Showing "Enter an amount" before the user has typed anything is nagging. After the first submit, each flagged field re-checks live so the message disappears as soon as it's fixed |
| Delete with Undo, no "Are you sure?" | A confirmation dialog | A confirmation on every delete is slow and people click through it anyway. An immediate delete with Undo (toast, button, Ctrl+Z) is faster and just as safe. Confirmations are kept for big, all-at-once actions (replace all data, reset) |
| Filters kept in the view module for the visit | Saved in localStorage; in the URL | They're view settings, not data: kept while moving between pages, not saved, not undoable |
| Recurring: real copies with predictable ids + a log | Computing repeats on the fly; a scheduler | Copies can be edited/deleted one by one and need no special cases in reports. A static site has no server to run a scheduler, so generation runs when the app opens (and when a tab becomes visible again) |
| Generated entries are not undoable | Putting them on the undo stack | They aren't user actions. If Ctrl+Z removed "this month's rent", the next open would add it back. The user can still delete one; the log keeps it deleted |
| Budget id = month + category | A random id plus a uniqueness check | The rule "one per category per month" is enforced by the key itself; setting it again can only replace |
| Copy last month's budgets as one batch change | One change per budget | One Undo removes all copied budgets, which matches what the user did (one click) |
| Budget thresholds 80% / 100% | Only "over" | Amber at 80% warns before it's too late; red only when actually over. Each state also has a text badge, so colour isn't the only signal (WCAG 1.4.1) |
| Primary API gets 3 s, fallback 8 s | 8 s for both | A hanging primary would otherwise delay every first load by 8 s |
| Show 50 transactions at a time | Render everything; virtual scrolling | Keeps re-renders fast and the page usable; simpler than virtual scrolling, which is overkill at this size |
| Frankfurter v2 with automatic v1 fallback | v1 only; v2 only; a keyed API (Open Exchange Rates, etc.) | v2 is current and has AED but was unreliable when tested; v1 is reliable but deprecated. Trying both keeps a public demo working when one is down or retired. A keyed API is impossible on a static site |
| Cache rates for 6 hours, keep the last good rates for offline | Fetch on every visit; no cache | ECB rates change once a day; fewer requests, instant reports, and a useful offline state |
| Rates fetched only when a non-INR currency is chosen | Fetch on every load | Most visits never need them; no network traffic until the user asks |
| Tables *are* the charts (a bar inside each row) | A chart plus a hidden table with the same numbers | One element serves sighted and screen-reader users, so the two can never disagree |
| Undo/redo as two stacks of change objects | Snapshots of all data per step; a single list with a pointer | Change objects are tiny (one record) instead of a full copy per step. Two stacks map directly onto "undo the latest" / "redo the latest undone" |
| History cap 50, this visit only, cleared on import/sample/reset | Unlimited; saved in localStorage | Bounded memory; after a reload or a full replace, old steps could refer to records that no longer exist |
| Shortcuts ignored inside fields and dialogs | Always active | In a text field Ctrl+Z must undo typing, not delete a transaction |
| Import: validate everything, reject the whole file on any error | Import the good records, skip the bad | A half-imported backup is worse than none: the user can't tell what's missing. All or nothing, with the first 5 problems listed |
| Import replaces (after a confirmation) | Merge with current data | Merging raises id conflicts and duplicates; a backup restore is expected to replace |
| CSS bars (width = percentage) | A chart library; canvas | No library (course rule); each bar sits beside text or in a table with the same numbers, so it's accessible |

---

## 6. What we didn't use and why

| Not used | Why |
|---|---|
| React / Vue / any framework | The project's purpose is to show the platform underneath: modules, classes, DOM and state by hand |
| Bootstrap | The owner chose plain CSS with design tokens for this project; "zero frameworks" is the point |
| A build tool (Webpack, Vite, Babel, Gulp) | Browsers load ES modules natively; with no build step, what is in `public/` is exactly what ships |
| A backend or database | One user, one browser: localStorage is enough. A deliberate scope decision (see §9 for what changes with a backend) |
| TypeScript | Not practised in the course; JSDoc-style comments and validation at the boundaries cover the main risks |
| Test libraries (Jest, Mocha) | `node:test` is built in and covers everything needed |
| A virtual DOM / templating library | Rebuilding a small view from state is fast enough; `el()` gives safe templating |
| npm packages of any kind | `package.json` has zero dependencies: nothing to install, audit or keep updated |

---

## 7. DSA in the project

| Feature | File | Structure / algorithm | Time | Space | Why it fits |
|---|---|---|---|---|---|
| Find where a new transaction goes | `dsa/sortedByDate.js` → `insertSorted` | Binary search (upper bound) | O(log n) to find, O(n) to shift on insert | O(1) extra | Keeps the list sorted so range queries are fast |
| Find a record to edit/delete | `dsa/sortedByDate.js` → `indexOfRecord` | Binary search to the date, then scan that day | O(log n + k) | O(1) | k = records on that day, usually 1–3 |
| Date range | `dsa/sortedByDate.js` → `rangeByDate` | Two binary searches (lower and upper bound) + slice | O(log n + m) | O(m) | m = results; no full scan |
| Category breakdown for reports | `state/selectors.js` → `categoryTotals` | Hash map: one pass, `Map.get/set` per transaction, then sort the categories | O(n + c log c) | O(c) | c ≤ 13 categories, so the sort is trivial; avoids one filter per category (O(n × c)) |
| Month totals for 6 months | `state/selectors.js` → `monthlySeries` | 6 × (two binary searches + reduce) | O(6 log n + m) | O(m) | m = transactions in those months; never scans the whole history |
| Undo / redo | `dsa/history.js` + `state/AppState.js` | Two stacks (arrays with `push`/`pop`) | O(1) per undo/redo/record (O(50) when the cap drops the oldest) | O(50) changes | LIFO is exactly undo's order |
| Date-range filter (UI) | `views/transactions.js` → `state/selectors.js` → `filterTransactions` | Two binary searches, then `filter()` for type/category/text | O(log n + m) | O(m) | The range shrinks the list before the linear checks |
| Lookup by id | `state/AppState.js` → `#transactionsById` | Hash map (`Map`) | O(1) average | O(n) | Edits and deletes come with an id |
| Category check | `models/categories.js` | Hash set (`Set`) | O(1) | O(categories) | Runs for every record on load and import |
| No duplicate recurring copies | `services/recurring.js` | `Set` of existing ids + predictable ids | O(n) to build, O(1) per check | O(n) | Idempotent: safe to run on every open |
| Spent per budget | `state/selectors.js` → `budgetProgress` | `Map` category → total, built in one pass | O(n + b) | O(categories) | One pass over the month instead of one pass per budget |
| Number formatters | `utils/money.js` | `Map` cache keyed by `"currency|digits"` | O(1) | O(currencies) | `Intl.NumberFormat` is slow to create, fast to reuse |

**Binary search, in one line:** keep halving the part of the list that could hold the answer. `mid = (low + high) >>> 1` (unsigned shift) halves without floating-point maths. *Lower bound* = first index with date ≥ target; *upper bound* = first index with date > target. Inserting at the upper bound puts a new entry *after* others on the same day, so same-day entries keep the order they were added (a stable insert).

---

## 8. Security, testing and deployment

**Security**
- User text is validated (`< >` refused in notes) and always shown through `el()` (`views/dom.js`), which only ever creates text nodes for strings. `innerHTML` is not used anywhere in the app.
- **Imported files are untrusted:** size-capped (5 MB), parsed in a `try/catch`, every record validated, unknown fields dropped, the whole file rejected on any error, and a confirmation before anything is replaced. A test imports a note containing `<img src=x onerror=alert(1)>` and checks it's rejected.
- Data loaded from localStorage is treated as untrusted and fully validated: it could have been edited in DevTools or corrupted.
- The dev server refuses paths that escape `public/` (`/../package.json`).
- **Content Security Policy** (in `render.yaml` for production, mirrored by the dev server so violations show up locally): scripts, styles, images and fonts only from the site itself; network requests only to the site and `api.frankfurter.dev`; no plugins, no framing (`frame-ancestors 'none'`, plus `X-Frame-Options: DENY` against clickjacking); `nosniff`; a strict referrer policy. Even if a script were somehow injected, it couldn't load code from elsewhere or send data anywhere but the rates API. The app needed no changes to pass it: no inline scripts or styles in the HTML, and bar widths are set through the DOM (`element.style.width`), which CSP allows.
- **No secrets in the browser:** the currency API needs no key. Responses are validated (`base === 'INR'`, every rate a positive finite number) before use, and cached rates are validated again when read.

**Testing:** `npm test` runs `node --test`, which finds every `tests/*.test.js`.

| File | What it proves |
|---|---|
| `money.test.js` | Paise parsing without float errors, commas, limits, INR formatting |
| `dates.test.js` | Real dates and leap years, month arithmetic across years, clamping the 31st |
| `validation.test.js` | Every form rule and message; stored-record checks |
| `models.test.js` | Immutability, JSON round trip, budget ids |
| `sortedByDate.test.js` | Lower/upper bound, stable insert, inclusive ranges |
| `appState.test.js` | add/update/remove, a change + its inverse restores data exactly, listeners |
| `storage.test.js` | Save/load round trip, corrupt data moved aside, full and blocked storage, schema checks |
| `router.test.js` | Hash parsing: default, case, trailing slash, unknown routes |
| `selectors.test.js` | Month boundaries (1st and 31st), totals, savings rate with no income, category totals, budget levels at 79/80/100/101% |
| `sampleData.test.js` | Sample data passes import validation, is deterministic, never in the future |
| `recurring.test.js` | Catch-up across months, 31st → 30/28, not before the day arrives, idempotent, deleted copy stays deleted, template edits affect future months only |
| `currency.test.js` | `withTimeout`, both response formats, v2 → v1 fallback on 5xx and timeout, loading → ready, fresh cache skips the request, Retry forces one, offline with saved rates, error with none, offline browser sends nothing, one request for two loads, corrupt cache, friendly error text |
| `history.test.js` | LIFO undo, redo after undo, a new change empties redo, the cap drops the oldest; AppState undo/redo of add/edit/delete, budgets and batches; `replaceAll` clears history; generated entries aren't undoable; 50-step default |
| `importExport.test.js` | Export → import round trip is identical; not-JSON, other apps' JSON and files with bad records are rejected whole with numbered problems |
| `selectors.test.js` (filters) | Type + category + text (note or category, any case, trimmed) + date range combine correctly; grouping by day |

**Quality pass (Phase 7):**

| Check | How | Result |
|---|---|---|
| Colour contrast | Script computing WCAG contrast for every text/background token pair (39 pairs) | All text ≥ 4.5:1 (lowest 4.97); control borders and bars ≥ 3:1 |
| Screen sizes | Every route at 360 / 768 / 1024 / 1440 px: horizontal overflow, duplicate ids, controls without a name, targets under 24 px, one `<h1>` | 0 issues after fixes (24 combinations) |
| Keyboard only | Scripted Tab through every page reading each focused element's computed outline; skip link; dialog focus trap; Esc; delete → focus on next row; ⌘Z | Every control shows the ring (after the date-input fix) |
| Lighthouse (mobile, through the gzip dev server) | 5 pages | Performance 99, Accessibility 100, Best practices 100, SEO 100; CLS 0; LCP 1.8 s |
| Reduced motion | `prefers-reduced-motion: reduce` emulated | Toasts fully visible (opacity 1), no animation |
| Failure paths | Corrupt localStorage, blocked API (offline + error states), invalid imports | Banner + backup key; correct states; nothing imported |
| Code rules | `grep` for `=>`, `innerHTML`, `console.`, TODO | None |
| Manual checklist | `TESTING.md`: 13 sections, ~80 steps | For the owner's final review |

**Browser checks during development:** a small script drives headless Chrome through the DevTools Protocol (Node's built-in `WebSocket`, no packages): it loads each route, clicks through flows, reads `localStorage`, checks for console errors and horizontal overflow at 360px, and takes screenshots. `Emulation.setDeviceMetricsOverride` gives a true 360px viewport (Project 1 lesson: headless windows can't be narrower than ~500px).

**Deployment (Render static site):**

| Setting | Value | Why |
|---|---|---|
| Service type | Static Site | No server code runs in production: just files |
| Build command | `npm test` | There's nothing to build, but a failing test stops the deploy |
| Publish directory | `public` | Only the app is served: tests, docs and `package.json` are not public |
| Headers | CSP + `nosniff` + referrer policy + `X-Frame-Options` (in `render.yaml`) | Security, see above |
| Config file | `render.yaml` (Blueprint) | The deploy settings are in the repo, reviewable and reproducible |

**Live:** https://ledgerly-vmp5.onrender.com. Checked after deploy: the headers arrive, files outside `public/` return 404, Lighthouse (mobile) 99–100 / 100 / 100 / 100 with CLS 0. Every push to `main` redeploys. Render serves files over HTTPS with compression and a CDN. Because routing uses the hash (`#/reports`), the server only ever receives `/`, so no rewrite rules are needed for deep links or refreshes.

**Fresh-clone rehearsal** (Project 1 lesson: only committed files exist on Render): `git clone` into an empty folder, `npm test` (passes with no `npm install`, because there are no dependencies), then serve `public/` from the clone and load every route. This caught stray test screenshots that had been committed by mistake; they were removed and `/*.png` added to `.gitignore`.

---

## 9. Known limitations and scaling

| Limitation | Impact | How I'd scale it |
|---|---|---|
| One browser, one user | No sync between phone and laptop | A backend (Node + a database) with accounts; local changes queued and synced |
| localStorage holds ~5 MB and is synchronous | Roughly 25,000+ transactions before it's full; a large save blocks the page briefly | IndexedDB (asynchronous, much larger) or a server |
| Inserting into a sorted array shifts items, O(n) | Unnoticeable at personal scale | A balanced tree or a B-tree index (what databases use) |
| Recurring entries are only generated when the app is opened | A month with the app never opened is caught up later, not on the day | With a backend, a scheduled job would generate them on time and could send reminders |
| Exchange rates depend on a free third-party service | If both versions are down and nothing is cached, conversion is unavailable (rupee totals still work) | A small backend proxy that caches rates and can switch providers, and could use a keyed API safely |
| Undo history is lost on reload | Can't undo yesterday's delete | Keep a persistent change log (event sourcing) with a server; also enables sync between devices |
| Saves rewrite all data each time | Fine for thousands of records | Save only what changed (per-record keys or IndexedDB) |

---

## 10. Challenges and fixes

| # | Problem | Cause | Fix |
|---|---|---|---|
| 1 | The "Skip to main content" link would have shown "Page not found" | A skip link is `href="#main"`, but in a hash router every hash change is treated as a route, so `#main` looked like a page called "main" | The link's click handler calls `event.preventDefault()` and focuses `<main>` directly, leaving the URL alone. Found while designing the router |
| 2 | A seeded random generator for sample data could silently lose precision | The common LCG constant (1103515245 × a 31-bit seed) exceeds 2⁵³, where JavaScript numbers stop being exact integers | Switched to Park–Miller (`seed × 16807 % 2147483647`): the largest product is about 3.6 × 10¹³, far below 2⁵³ |
| 3 | Rebuilding a view after a change lost keyboard focus (e.g. after editing via a row's Edit button) | `replaceChildren()` removes the focused element, so focus falls back to `<body>` | Before re-rendering, remember the focused element's `id` or `data-focus-key`; afterwards, focus the new element with the same key |
| 4 | The form's Category dropdown was empty, so every submit said "Choose a category" | `select.replaceChildren(firstOption, arrayOfOptions)`: DOM methods accept nodes or strings, so the array was turned into one text string (`"[object HTMLOptionElement],…"`), which a `<select>` ignores | Used my `append()` helper, which flattens arrays. Searched the code for every other `replaceChildren(` call. Found by the headless-Chrome flow test |
| 5 | After deleting a row, keyboard focus fell to the top of the page | The deleted row's Delete button no longer exists, so "restore focus by key" found nothing | Focus moves to the same kind of button on the next row (then the previous row, then the heading). Verified by the flow test: delete → focus is on the next row's Delete |
| 6 | A deleted recurring copy would have come back on the next visit | The plan was "predictable ids prevent duplicates", but after a delete the id no longer exists, so the generator would happily add it again | A separate `recurringLog` (template → last month generated); generation starts after it. A test deletes a copy and checks it stays deleted. Found while writing the recurring tests, before any UI used it |
| 7 | After setting a budget, focus jumped to a different category's "Set budget" button | The category moves from "No budget set" to the budgeted list, so its button key changes (`setbudget-Food` → `editbudget-Food`) and the "next row" fallback picked a neighbour | A one-time `pendingFocus` hint: the save action names the element to focus after the re-render (the new Edit button). Verified in the browser flow test |
| 8 | Exchange-rate errors said "Failed to fetch" | `fetch` rejects with a browser `TypeError` whose message is meant for developers | Network failures are re-thrown as `RatesError("The exchange-rate service couldn't be reached.")`; timeouts keep their own message. Found by blocking the API in the headless-Chrome test |
| 9 | The planned currency API had changed since planning | `api.frankfurter.app` now redirects to `.dev/v1`, which is deprecated and has no AED; the new v2 has AED but returned 521 errors 2 times out of 3 | Verified both before writing code, then used v2 with automatic v1 fallback, each with an 8 s timeout, plus a cache for offline. Also noticed v2 labels today's rates with tomorrow's date; the app shows the date as given rather than altering data |
| 10 | After a successful Retry, focus jumped to the page heading | The Retry button only exists in the offline/error states, so it vanished on success | `retryRates` sets the one-time `pendingFocus` to the currency picker |
| 11 | On a 360px phone, the category table's bars were cut off and the 6-month table hid two columns | Tables can't shrink below their content | Below 30rem the decorative bar column is hidden (the % column says the same); the 6-month table scrolls inside a focusable region with a visible "Scroll sideways" hint (Project 1 lesson) |
| 12 | Undo had to be added late without breaking anything | The original brief put undo in Phase 6, after every feature that changes data | Planned for in Phase 1: all edits already went through `apply(change)` with self-describing change objects. Phase 6 added one field (`#history`), `undo()`/`redo()`, and `history.record()` inside `apply`. No view changed |
| 13 | A date filter that ran on every keystroke would flash "0 results" | A date input fires `input` while the date is still incomplete | The date fields listen to `change` instead, and an incomplete date reads as "" (no limit). A From date after the To date shows a clear message instead of an unexplained empty list |
| 14 | Date fields showed no focus ring when tabbed to | Chrome moves focus *inside* a date input's shadow DOM (the day, month and year parts), so the `<input>` itself matches neither `:focus-visible` nor `:focus` | `.input:focus-within` draws the ring (it matches when anything inside has focus). Found by the scripted Tab walk reading computed outlines |
| 15 | Converted totals took 8+ seconds to appear | During the quality pass, v2 started **hanging** (no answer in 10 s, 5 of 5 tries) instead of failing fast, so the full 8 s timeout ran before the v1 fallback even started | The primary gets 3 s (`PRIMARY_TIMEOUT_MS`), the reliable fallback keeps 8 s. Rates now appear in about 0.3 s. A test checks a hanging primary only costs the short timeout. During the fresh-clone rehearsal **both** versions hung for a few minutes: the app waited 3 + 8 s, then showed the error state ("Totals are shown in rupees only" + Retry) exactly as designed, and everything else kept working |
| 16 | Lighthouse: Cumulative Layout Shift 0.12 on Reports and Settings | The view is rendered by JavaScript after load. Until then `<main>` was empty, so the footer sat near the top and then jumped down | `.main { min-height: 100vh }` keeps the footer below the fold from the first paint. CLS is now 0 on every page |
| 17 | Lighthouse: "page can't enter the back/forward cache" | The dev server sent `Cache-Control: no-store` | Changed to `no-cache` (still always revalidates). Render's own headers don't use `no-store` |
| 18 | "See all" / "Full report" links were 21 px tall | Plain inline links in a section header | `min-height: 1.5rem` makes them 24 px (WCAG 2.5.8 target size). Found by the size check script |
| 19 | The transactions page rendered every entry (100+ rows; 1,000+ after a year) | No limit on the list | Shows the newest 50 with "Show 50 more (N older not shown)"; counts and totals still cover every match |
| 20 | The shortcuts table was cut off on a 360px phone | Three columns of key names can't fit | Replaced with a two-item list ("Undo: Ctrl + Z (Mac: ⌘ + Z)") |

---

## 11. Likely interview questions

*(Grows every phase. No fixed number: any question that is genuinely relevant to this project gets added.)*

**Question count by complexity:** 1/5: 1 · 2/5: 19 · 3/5: 43 · 4/5: 15 · 5/5: 1 · **Total: 79**

**Complexity rating** (how hard the question is to answer well in an interview):

| Rating | Meaning |
|---|---|
| 1/5 | Recall: a definition or a single fact |
| 2/5 | Explain a choice: what I did and why |
| 3/5 | Explain how it works, including a trade-off or an alternative |
| 4/5 | Deeper mechanics, browser internals, or a debugging story with cause → fix |
| 5/5 | Design under constraints: scaling, architecture, or weighing several competing trade-offs |

**Q1. Why store money as paise instead of rupees with decimals?** · *Complexity: 3/5*
JavaScript numbers are binary floating point, which can't represent most decimals exactly: `0.1 + 0.2` is `0.30000000000000004`, and those errors add up in totals. Integers are exact up to 2⁵³, so ₹12.50 is stored as `1250`. I also avoid `parseFloat` when reading input, because `"0.29" * 100` is `28.999…`. I split the text at the dot and combine two whole numbers. Rupees only appear when formatting for display.

**Q2. What is a "single source of truth" and how does Ledgerly implement it?** · *Complexity: 2/5*
All data lives in one `AppState` object. Views read from it and re-render when it changes, but never change it themselves. So there's never a question of which copy is correct, and saving is just `JSON.stringify(state.toJSON())`.

**Q3. Explain `AppState.apply(change)`. Why one method for every edit?** · *Complexity: 3/5*
Every add, edit and delete is described as a plain object, `{ type: 'update', entity: 'transaction', before, after }`, and passed to `apply`. It's the command pattern. Because everything goes through one door, saving, re-rendering, tests and undo all hook in once. Undo was planned for a later phase. Because the change objects existed from day one, adding it only meant adding two stacks around `apply`, with no feature rewritten.

**Q4. How do you undo a change without storing a copy of all the data?** · *Complexity: 3/5*
Each change holds exactly what it needs to be reversed. The inverse of `add` is `remove` with the same item; the inverse of `update` swaps `before` and `after`; the inverse of a batch is each part inverted, in reverse order. A test applies a change and then its inverse and checks the saved JSON is byte-for-byte identical.

**Q5. Why are your model objects frozen?** · *Complexity: 3/5*
Undo keeps references to old versions of records. If any code could do `transaction.amount = 5`, the "before" stored in history would change too, and undo would restore the wrong value. `Object.freeze(this)` in the constructor makes that impossible (it throws in strict mode, and modules are always strict). Edits create a new object with `withChanges()`.

**Q6. How do you test code that uses localStorage in Node, which doesn't have it?** · *Complexity: 3/5*
Dependency injection. `createStorage(backend)` takes the storage object as a parameter. The app passes `window.localStorage`; tests pass a small fake with `getItem`, `setItem` and `removeItem` backed by a `Map`. The same trick lets me simulate a full or blocked storage by making `setItem` throw.

**Q7. What can go wrong with localStorage, and how does Ledgerly handle each case?** · *Complexity: 4/5*
(1) **Full** (about 5 MB): `setItem` throws a `QuotaExceededError`; browsers name it differently, so I check the name and legacy codes, and throw my own `StorageFullError`, which the app shows as a visible warning. (2) **Blocked** (some private modes or settings): even reading can throw; I return an `unavailable` status and the app runs without saving. (3) **Corrupted** (edited by hand, or an old bug): the JSON is parsed and every record validated; bad data is moved to a backup key, not deleted, and the app starts fresh with a message.

**Q8. Why do you put a version number in the saved data?** · *Complexity: 2/5*
So a future version can recognise old data and upgrade it instead of misreading it. `migrate()` is where version 1 → 2 would go. Data from a newer version is rejected with a clear message rather than guessed at.

**Q9. What are custom error classes and why use them?** · *Complexity: 2/5*
Classes that `extend Error` with their own `name`, like `StorageFullError`. Code can check `error instanceof StorageFullError` to choose the right message, instead of comparing message strings, which break when wording changes.

**Q10. How does your binary search work?** · *Complexity: 3/5*
Transactions are kept sorted by date. To find the first date ≥ X (lower bound), I keep a window `[low, high)` and look at the middle: if it's before X, the answer is to the right (`low = mid + 1`); otherwise it's at mid or to the left (`high = mid`). Each step halves the window, so 10,000 records take about 14 steps. Upper bound is the same with `<=`. A date range is two searches plus a slice.

**Q11. Inserting into a sorted array: what's the real complexity?** · *Complexity: 3/5*
Finding the position is O(log n) with binary search, but `splice` shifts every later element, which is O(n). So insertion is O(n) overall. I accepted that because n is a few thousand at most and reads (ranges, rendering) are far more frequent than writes. At scale I'd use a balanced tree or let a database index handle it.

**Q12. Why keep both a sorted array and a Map of the same records?** · *Complexity: 3/5*
They answer different questions quickly. The sorted array answers "everything between two dates" in O(log n). The `Map` answers "the record with this id" in O(1). The cost is keeping both in step, which is safe because only `AppState`'s private methods write to them. It's the same trade-off as a database index: extra memory and write work for faster reads.

**Q13. Why are dates stored as strings like "2026-12-18"?** · *Complexity: 3/5*
A transaction happens on a calendar day, not at a moment. A `Date` created at midnight in India is the previous day in UTC, so dates can shift by one when converted. ISO strings have no time zone, and because the biggest unit comes first they sort and compare correctly as plain text, which is exactly what the binary search and the "not in the future" check need.

**Q14. What does `>>> 1` do in `(low + high) >>> 1`?** · *Complexity: 1/5*
An unsigned right shift by one bit, which divides by two and drops the remainder. It gives an integer middle index without `Math.floor`.

**Q15. Why does `package.json` have no dependencies?** · *Complexity: 2/5*
Everything needed is built into the browser or Node: ES modules, `Intl` for formatting, `node:test` for tests, `http` for the dev server. No dependencies means nothing to install, nothing to audit for vulnerabilities, and nothing that breaks when a package updates.

**Q16. Why does the dev server exist if Render serves the site?** · *Complexity: 2/5*
Browsers refuse to load ES modules from `file://` URLs, so opening `index.html` directly fails. A ~70-line server using Node's `http`, `fs` and `path` serves `public/` locally. It also blocks paths that escape `public/` and gzips responses so local performance tests match production.

**Q17. How do you stop the dev server from serving files outside `public/`?** · *Complexity: 4/5*
A request like `/../package.json` could escape the folder after `path.join` resolves the `..`. The server joins the path, then checks the result still starts with the `public/` folder path plus a separator (so `public-secrets/` can't match by prefix) and refuses anything else. `new URL()` also normalises `..` before the check, so both layers would have to fail.

**Q18. Why hash routing instead of the History API?** · *Complexity: 3/5*
Everything after `#` stays in the browser and is never sent to the server. On a static host like Render, every URL therefore loads the same `index.html`, and refreshing `#/reports` can't 404. With History routes (`/reports`), the server must be told to send `index.html` for every path (a rewrite rule). The trade-off is slightly less tidy URLs, which doesn't matter for a personal app.

**Q19. How does your router work?** · *Complexity: 2/5*
One `hashchange` listener. A pure function `parseRoute(hash)` turns `#/Reports/` into `reports` (tested in Node). The app looks the name up in a `VIEWS` object; unknown names render a "Not found" view. An empty hash is replaced (`location.replace`) with `#/dashboard`, so it doesn't add a Back-button entry. Links are plain `<a href="#/budgets">`, so Back/Forward, new tabs and bookmarks all just work.

**Q20. What should happen to keyboard focus when a single-page app changes route?** · *Complexity: 3/5*
A real page load puts screen-reader users at the top of the new page. A SPA only swaps content, so they'd stay on the link they clicked, with no idea anything changed. After each route change I update `document.title`, scroll to the top and move focus to the new `<h1>` (which has `tabindex="-1"` so it can take focus from code but isn't in the Tab order). On the very first load I don't move focus, so the page behaves normally.

**Q21. How do you prevent XSS without a framework?** · *Complexity: 3/5*
Frameworks escape text automatically; by hand, the rule is: never put user data into `innerHTML`. My `el()` helper adds strings as text nodes, which the browser never parses as HTML, so a note like `<img src=x onerror=alert(1)>` would show as literal text. As a second layer, validation refuses `<` and `>` in notes, and imported files are fully validated before use.

**Q22. Why use the `<dialog>` element for forms and confirmations?** · *Complexity: 2/5*
`showModal()` gives, for free: focus trapped inside the dialog, Esc to close, a backdrop, the rest of the page made inert, and focus returned to the opener on close. Building that by hand is error-prone. I use it instead of `window.confirm()` too, because `confirm()` blocks the page, can't be styled, and its buttons can only say OK/Cancel instead of "Replace all data".

**Q23. Your skip link broke in a hash router. Why, and how did you fix it?** · *Complexity: 4/5*
A skip link is `<a href="#main">`. In a hash router, every hash change is a route change, so clicking it would navigate to a route called "main" and show "Page not found". The fix: its click handler calls `preventDefault()` and focuses `<main>` (which has `tabindex="-1"`) directly. Focus moves, the URL doesn't change, and the router never sees it.

**Q24. How did you make the sample data realistic but repeatable?** · *Complexity: 3/5*
A seeded pseudo-random generator (Park–Miller: `seed = seed × 16807 mod 2³¹−1`) picks amounts and notes, so the same seed always gives the same data, which means it's testable and screenshots are repeatable. Dates are generated relative to *today* (the last three months), so the demo always looks current. I chose Park–Miller because its multiplication stays below 2⁵³, where JavaScript integers are exact; a common LCG constant would overflow that and silently lose precision.

**Q25. You rebuild the whole view after every change. Isn't that slow, and what about focus?** · *Complexity: 4/5*
A view here is a few hundred elements; rebuilding takes a couple of milliseconds, well under one frame, and it can never show stale data, which is the main bug class of hand-patched DOM. The real cost is focus: the focused button is destroyed. So before re-rendering I record the focused element's `id` or `data-focus-key` (e.g. `edit-t-abc`), and afterwards focus the new element with the same key. That's the same idea as React's `key` prop. If the list grew to thousands of rows, I'd render only the visible rows or patch just the list.

**Q26. Why pass views a `ctx` object instead of letting them import what they need?** · *Complexity: 3/5*
Views only *describe* the screen and call actions like `ctx.deleteTransaction(t)`. They don't import storage, other views or the router. So the wiring lives in one place (`app.js`), views are easy to change or replace, and an action like "delete" behaves identically wherever it's triggered (dashboard or transactions list). It's lightweight dependency injection.

**Q27. How do screen-reader users find out something happened, like a deletion?** · *Complexity: 3/5*
A visually hidden `aria-live="polite"` region. Writing text into it makes screen readers read it when they're idle. Two details: I clear it and set the text after a short delay, because a live region only speaks when its content *changes* (the same message twice would be silent); and the visible toast has no live role, so the message isn't read twice.

**Q28. What is the savings rate when there's no income?** · *Complexity: 2/5*
Undefined. Net ÷ income would divide by zero and give `Infinity` or `NaN`. `savingsRate()` returns `null` when income is 0, and the UI shows "—" with the hint "No income this month yet". A test covers it.

**Q29. How does the add/edit form validate input?** · *Complexity: 3/5*
The form has `novalidate`, so the browser's own bubbles don't appear. On submit, the raw values go to `validateTransactionForm()` (a pure, tested function shared with the import checks), which returns every error at once. Each message is written into a `<p>` under its field, linked by `aria-describedby`, and the field gets `aria-invalid="true"`. A summary at the top lists the problems, and focus moves to the first invalid field. After that first submit, flagged fields re-check as you type.

**Q30. Walk me through the amount regex `^\d{1,7}(\.\d{1,2})?$`.** · *Complexity: 2/5*
`^` and `$` anchor the whole string. `\d{1,7}` is 1 to 7 digits of rupees (up to ₹99,99,999). `(\.\d{1,2})?` is an optional group: a literal dot (escaped) followed by 1 or 2 digits of paise. So `250`, `249.5` and `249.50` pass; `.5`, `5.`, `1.234`, `-5` and `1e3` fail. Commas are stripped before the test, and a separate check rejects zero.

**Q31. Why can't the regex alone validate a date?** · *Complexity: 3/5*
`^\d{4}-\d{2}-\d{2}$` only checks the *shape*: `2026-02-31` and `2026-13-01` match it. So after the regex, I split the string and check the month is 1–12 and the day is within that month's length (`new Date(Date.UTC(year, month, 0))` gives the last day, which handles leap years). Then "not in the future" is just `date > today`, because ISO strings compare correctly as text.

**Q32. Why delete immediately with Undo rather than asking "Are you sure?"** · *Complexity: 2/5*
A confirmation on every delete slows everyone down, and people learn to click "OK" without reading. Deleting immediately and offering Undo (in the toast, the header button and Ctrl+Z) is faster and just as safe. I still confirm actions that replace *all* data (import, sample data, reset), because those are bigger and rarer.

**Q33. How does search work, and how do the filters combine?** · *Complexity: 3/5*
All filters are ANDed in one pure function, `filterTransactions(state, filters)`. The date range runs first, using two binary searches, so the list shrinks in O(log n). Then a single `filter()` checks type, category and the text. Text search is case-insensitive and matches the note or the category name. Typing re-renders only the results, so the search box keeps focus and its caret. The result count is in a `role="status"` element, so screen readers hear "9 transactions match".

**Q34. A DOM call silently produced an empty dropdown. What happened?** · *Complexity: 4/5*
I wrote `select.replaceChildren(firstOption, optionsArray)`. `replaceChildren`, `append` and similar methods take nodes or strings, and anything else is converted with `String()`. So the array became one text node, `"[object HTMLOptionElement],…"`, which a `<select>` doesn't display. No error, just an empty list, and every submit said "Choose a category". My headless-Chrome flow test caught it. The fix was my `append()` helper, which flattens arrays, plus a search for every other `replaceChildren(` call.

**Q35. After deleting a row, where should keyboard focus go?** · *Complexity: 4/5*
Not to the top of the page, which is where browsers drop it when the focused element is removed. Before re-rendering, I record the focused element's `data-focus-key` (`delete-t-abc`) plus the keys of the same action on the next and previous rows. Afterwards, I focus the first of those that still exists. So deleting several rows in a row is just Enter, Enter, Enter, which is what a keyboard user expects.

**Q36. Why are amounts typed into a text field rather than `type="number"`?** · *Complexity: 3/5*
`type="number"` accepts `1e5` and `-3`, changes the value when you scroll the mouse wheel over it, hides invalid text from JavaScript (it reports `""`) and can't accept "15,000". A text field with `inputmode="decimal"` still shows the numeric keypad on phones, and my regex decides what's valid with a clear message.

**Q37. How do recurring entries work without a server?** · *Complexity: 4/5*
A transaction ticked "Repeat every month" is a template. When the app opens (and when a tab becomes visible again), `generateRecurring()` walks every month from the template's month (or the last month already generated) up to today and creates a copy dated on the same day. Each copy has a predictable id, `<templateId>-YYYY-MM`, so running it twice can't duplicate anything. A static site has no scheduler, so "when the app opens" is the trigger, with a catch-up for months the app wasn't opened.

**Q38. What happens to a monthly entry on the 31st in February?** · *Complexity: 2/5*
The day is clamped to the month's length: `Math.min(day, daysInMonth(year, month))`, so 31 becomes 28 (or 29 in a leap year), and 30 in April. `daysInMonth` uses `new Date(Date.UTC(year, month, 0))`, because day 0 of the next month is the last day of this one. The template keeps day 31, so March is back on the 31st.

**Q39. Why do you need a `recurringLog` if ids already prevent duplicates?** · *Complexity: 4/5*
The ids stop the same month being added twice *while it exists*. But if the user deletes November's rent copy, its id is gone, and the next run would recreate it, which undoes the user's decision. The log remembers "this template is done up to November", so generation always starts after that month. I found this while writing the tests, and one test deletes a copy and checks it stays deleted.

**Q40. Why aren't generated entries on the undo stack?** · *Complexity: 4/5*
Undo is for the user's own actions. Generation happens automatically on open; if Ctrl+Z removed "this month's salary", the log already says the month is done, so the user would silently lose it. Or, without the log, it would come straight back on the next open. Keeping generation outside history keeps undo predictable. The user can still delete a copy normally, and that delete *is* undoable.

**Q41. "Idempotent": what does it mean and where do you rely on it?** · *Complexity: 3/5*
Running an operation once or many times gives the same result. `generateRecurring` is idempotent: predictable ids plus a `Set` of existing ids mean a second run adds nothing (tested). That's what makes it safe to call on every page load and every time the tab becomes visible, without tracking "did I already run today?".

**Q42. How does a budget know how much has been spent?** · *Complexity: 3/5*
Spending isn't stored: it's computed from the transactions each time, so it can never drift out of sync. `budgetProgress(state, month)` takes the month's transactions (two binary searches), builds a `Map` of category → total in one pass, then maps each budget to `{ spent, remaining, ratio, level }`. Level is `ok` below 80%, `warn` from 80% to 100%, `over` above 100%.

**Q43. How do you make the budget colours accessible?** · *Complexity: 2/5*
Colour is never the only signal (WCAG 1.4.1): each row has a text badge ("On track", "Near limit", "Over budget") and numbers ("Over by ₹1,290"). The bar itself is `aria-hidden` because the text already says everything. The bar colours still have at least 3:1 contrast against the track.

**Q44. How is "Copy budgets from last month" undone in one step?** · *Complexity: 3/5*
It's one `batch` change containing one `addBudget` per category. `apply()` runs each part; `invert()` of a batch is each part inverted in reverse order. So Ctrl+Z removes all copied budgets at once, matching the single click that created them.

**Q45. A tab is left open overnight past the 1st. Does the new month's rent appear?** · *Complexity: 3/5*
Yes, when the user comes back. The app listens for `visibilitychange`, and when the page becomes visible it re-runs the (idempotent) recurring generator. `ctx.today()` is a function, not a value captured at startup, so dates are always current.

**Q46. Why does your currency feature need no API key, and why does that matter?** · *Complexity: 2/5*
Everything in a static site is downloaded to the browser, so any "secret" key is readable in DevTools and can be abused. Frankfurter needs no key and allows cross-origin requests (`access-control-allow-origin: *`), so the browser can call it directly. If a keyed API were required, I'd add a small backend proxy that holds the key.

**Q47. How does the request timeout work?** · *Complexity: 3/5*
`fetch` has no timeout of its own. `withTimeout(promise, ms)` races the fetch against a promise that rejects with a `TimeoutError` after 8 seconds: `Promise.race` settles with whichever finishes first. A `finally` clears the timer either way. The trade-off: the losing request isn't cancelled (that would need `AbortController`); it finishes in the background and its result is ignored.

**Q48. `fetch` resolved but the data was an error page. How do you handle that?** · *Complexity: 3/5*
`fetch` only rejects on network failure; a 500 or a Cloudflare 521 still resolves. So I check `response.ok` and throw a `RatesError` with the status. Then I validate the JSON's shape (`base` is INR, every rate a positive finite number) before trusting it. A test feeds a 521 to prove the fallback runs.

**Q49. Walk me through the four states of the currency panel.** · *Complexity: 3/5*
`loading` (spinner, "Loading exchange rates…"), `ready` ("Live · 1 INR = 0.01085 USD · ECB rate from …"), `offline` (a request failed but rates were saved earlier: show them with their date and a Retry) and `error` (failed with nothing saved: rupee totals only, plus Retry). The status sits in a `role="status"` element, so screen readers hear the change from "Loading" to the result. If the browser says it's offline, no request is made, and when the `online` event fires it retries automatically.

**Q50. Why try two API versions?** · *Complexity: 4/5*
When I verified the API before coding, the planned URL redirected to a deprecated v1 without AED, and the current v2 (with AED) failed with 521 errors two times out of three. For a public demo, I wanted it to keep working if either is down or retired. So `fetchRates` tries v2, and any failure (network, timeout, 5xx, bad JSON) falls through to v1. Both formats are normalised to `{ base, date, rates }`, so the rest of the app doesn't know which answered. Tests cover both fallback paths.

**Q51. How do you test async code that calls the network?** · *Complexity: 4/5*
The service gets its dependencies as parameters: `fetchFn`, storage, a clock (`now`) and `isOnline`. Tests pass a fake `fetch` that returns canned responses, a never-settling promise (to trigger the timeout with a 20 ms limit) or a rejection. A fake clock makes the "6-hour fresh cache" testable without waiting. Async tests just `await` the result and assert on it. No network, no mocking library.

**Q52. What happens if the user clicks Retry twice quickly?** · *Complexity: 3/5*
The service keeps the in-flight promise. A second `load()` while a request is running returns that same promise instead of starting another, so two clicks make one request (tested). The promise is cleared in `finally`.

**Q53. Why aren't converted amounts stored?** · *Complexity: 2/5*
Rates change daily, so a stored converted amount would be wrong tomorrow, and mixing currencies in totals invites errors. Everything is stored in INR paise, and conversion happens only when formatting a total for display, with "≈" to make clear it's approximate.

**Q54. Your charts are tables. Why?** · *Complexity: 3/5*
A visual chart needs a text alternative anyway. The usual approach is a chart plus a hidden table, which is two things to keep in sync. I made the table *the* chart: each row has the category, amount, share and a CSS bar (`width` set from the share). Screen readers get a real table with headers and a caption; sighted users get bars. On phones the bar column is hidden and the % column carries the meaning.

**Q55. How do you compute "spending by category" efficiently?** · *Complexity: 3/5*
One pass with a `Map`: for each transaction, `map.set(category, (map.get(category) || 0) + amount)`. That's O(n), instead of filtering the list once per category (O(n × c)). Then the few categories are sorted by amount and each gets its share of the total. The month's transactions themselves come from two binary searches, not a full scan.

**Q56. How does undo/redo work?** · *Complexity: 3/5*
Two stacks of change objects. `apply(change)` pushes onto the undo stack and empties the redo stack. `undo()` pops the latest change, applies its inverse (`add` ↔ `remove`, `update` swaps `before`/`after`, a batch inverts its parts in reverse) and pushes it onto the redo stack. `redo()` pops from redo, re-applies it and pushes it back onto undo. Every operation is O(1).

**Q57. Why does a new change clear the redo stack?** · *Complexity: 2/5*
After undoing A and doing B, "redo A" would apply A on top of B, a sequence of events that never happened, and could conflict with B. Every editor (Word, VS Code) works this way.

**Q58. Why store change objects instead of snapshots of the whole data?** · *Complexity: 3/5*
A snapshot per step copies everything (thousands of records × 50 steps). A change object holds one record or two (before/after), so memory stays tiny. The trade-off is that every change type needs a correct inverse, which the round-trip tests prove: apply then invert must give byte-identical JSON.

**Q59. Why is undo history cleared on import or reset?** · *Complexity: 3/5*
Old steps refer to records by id. After a full replace those records may not exist, so undoing "edit transaction t-abc" would fail or corrupt data. Clearing is the honest option, and the import confirmation says so. As a second safety net, if an undo step ever can't be applied, the history is cleared rather than left pointing at missing records.

**Q60. How do the keyboard shortcuts avoid clashing with normal typing?** · *Complexity: 3/5*
One `keydown` listener on `document`. It ignores events whose target is an input, textarea, select or contenteditable (there, Ctrl+Z should undo the typing) and events while a dialog is open. It accepts Ctrl or ⌘ (so it works on Mac and Windows), `Shift+Z` or `Ctrl+Y` for redo, and calls `preventDefault()` so the browser doesn't do anything else with the key. The buttons advertise them with `aria-keyshortcuts`.

**Q61. How do screen-reader users know an undo is possible?** · *Complexity: 3/5*
After every change, the live region announces e.g. "Deleted: Rent, ₹15,000. Undo with Control+Z, or the Undo button." The Undo button's accessible name says what it would undo ("Undo: Deleted: Rent, ₹15,000"), and it starts with the visible word "Undo" (WCAG 2.5.3, label in name). When there's nothing to undo, the button is `disabled`.

**Q62. How do you export data from a browser with no server?** · *Complexity: 3/5*
`JSON.stringify` the state, wrap it in a `Blob` (a file in memory), create a temporary URL with `URL.createObjectURL`, and click a temporary `<a download="ledgerly-backup-2026-12-18.json">`. Then remove the link and `revokeObjectURL` to free the memory.

**Q63. How do you import a file safely?** · *Complexity: 4/5*
Treat it as hostile. Size cap (5 MB). Read it with `await file.text()`. `JSON.parse` inside `try/catch`. Run the same `validateSavedData` that guards localStorage: version check, every field's type and range, real dates, known categories, duplicate ids, notes without `<` or `>`. Unknown fields are dropped. If anything fails, nothing changes and the first five problems are listed ("Transaction 2 has an invalid date"). Only a fully valid file reaches a confirmation dialog, and only then is the data replaced.

**Q64. Why reject the whole file instead of importing the valid records?** · *Complexity: 3/5*
A partial import silently loses data. The user thinks they restored their backup, but some months are missing and totals are wrong. All-or-nothing with a clear list of problems lets them fix the file or choose another. Databases make the same choice with transactions (atomicity).

**Q65. How does the date-range filter use binary search?** · *Complexity: 3/5*
Transactions are always sorted by date. "From" uses a lower bound (first index with date ≥ From) and "To" an upper bound (first index with date > To); `slice(from, to)` is the range. That's O(log n) to find, plus the size of the result. The type, category and text checks then run only on that slice.

**Q66. What's the difference between the `input` and `change` events, and where did it matter?** · *Complexity: 2/5*
`input` fires on every edit; `change` fires when the value is committed (on blur, or on picking a date). For the text search I use `input` (live results). For the date fields I use `change`, because while someone is still typing a date it's incomplete, and filtering on every keystroke would flash empty results.

**Q67. How did you test accessibility beyond Lighthouse?** · *Complexity: 3/5*
Lighthouse catches maybe a third of issues. I also scripted headless Chrome to Tab through every page and read each focused element's *computed* outline, which found date inputs with no ring. A size check found 21 px links (WCAG asks for 24 px), and other checks looked for buttons without an accessible name, duplicate ids and one `<h1>` per page. Then: a contrast calculation for every token pair, reduced-motion emulation, and keyboard flows (skip link, dialog focus trap, Esc, focus after delete).

**Q68. Why didn't the date input show your focus ring?** · *Complexity: 4/5*
A date input is built from a shadow DOM with separate day, month and year fields. Tabbing focuses those inner parts, so the `<input>` host matches neither `:focus-visible` nor `:focus` in Chrome. `:focus-within` matches an element when it *or anything inside it* has focus, including shadow descendants, so `.input:focus-within` fixed it. I only found it by reading computed styles during a scripted Tab walk; it looked fine with a mouse.

**Q69. What is CLS, and how did you get it to 0?** · *Complexity: 4/5*
Cumulative Layout Shift measures how much visible content moves unexpectedly while a page loads. Mine was 0.12 (above the 0.1 "good" limit) on two pages. The culprit, per Lighthouse, was the footer: the HTML loads with an empty `<main>`, so the footer is near the top until JavaScript renders the view and pushes it down. Reserving `min-height: 100vh` on `<main>` keeps the footer below the fold from the first paint. CLS is now 0 everywhere.

**Q70. How fast is the app, and why?** · *Complexity: 3/5*
Lighthouse mobile performance is 99 with LCP 1.8 s on a simulated slow phone. There's no framework or bundle: about 20 small ES modules (gzip-compressed), one CSS file, a system font (no download) and an inline SVG logo. Exchange rates are fetched only when a non-INR currency is chosen, and are cached for 6 hours.

**Q71. A third-party API you depend on starts hanging. How do you limit the damage?** · *Complexity: 5/5*
Layers. (1) Timeouts on every request, because a hang is worse than an error. (2) A shorter timeout for the less reliable primary, so the fallback starts after 3 s, not 8. (3) A fallback provider normalised to the same shape. (4) A cache of the last good answer, with its date shown, so users see an "Offline" state instead of nothing. (5) The core feature (rupee totals) never depends on the API at all. (6) Automatic retry when the browser comes back online, plus a manual Retry. With a backend, I'd add a server-side cache shared by all users, a circuit breaker that stops calling a failing provider for a while, and monitoring.

**Q72. Why show only 50 transactions at a time?** · *Complexity: 3/5*
After a year there are over 1,000 entries. Rendering them all slows every re-render (the view rebuilds on each change) and makes a very long page. Showing the newest 50 with "Show 50 more" keeps it fast, and the counts and totals still cover every match. Virtual scrolling (rendering only visible rows) is the next step at much larger sizes, but it's complex and overkill here.

**Q73. How do you check colour contrast systematically?** · *Complexity: 3/5*
A small script computes the WCAG contrast ratio, (L1 + 0.05) / (L2 + 0.05) from relative luminance, for every text token on every background it sits on: 39 pairs, including text on tinted banners, links in the dark toast and disabled buttons. Text needs 4.5:1; control borders and meaningful graphics like the bars need 3:1. Project 1 taught me to check every *background*, not just white.

**Q74. What's in your manual test checklist, and why have one when you have automated tests?** · *Complexity: 2/5*
`TESTING.md` has 13 sections and about 80 steps, each with an expected result, covering every feature, the offline and error states, keyboard-only use, four screen widths and reduced motion. Automated tests prove the logic; the checklist covers what only a person judges well (does it look right, is the message clear) and lets anyone reproduce my checks.

**Q75. How is Ledgerly deployed, and why is `npm test` the build command?** · *Complexity: 2/5*
As a Render static site that publishes the `public/` folder. There is no build step, because browsers load the ES modules directly. Making the build command `npm test` turns Render into a basic CI: if any test fails, the deploy fails and the previous version stays live. The settings live in `render.yaml` so they're versioned with the code.

**Q76. Why don't you need server rewrite rules for routes like `/reports`?** · *Complexity: 3/5*
The router uses the hash: `/#/reports`. The part after `#` is never sent to the server, so every request is for `/`, and `index.html` is always served. With History API routing (`/reports`), a refresh would ask the server for `/reports`, and a static host would return 404 unless it was configured to rewrite every path to `index.html`.

**Q77. What is a Content Security Policy, and what does yours allow?** · *Complexity: 4/5*
A response header that tells the browser which sources a page may load from or connect to. Mine allows only the site itself for scripts, styles, images and fonts; adds `api.frankfurter.dev` for `fetch`; and blocks plugins, `<base>` tricks and being framed. It's defence in depth against XSS: even if an attacker injected markup, an inline `<script>` wouldn't run and couldn't send data elsewhere. It worked without changes because the app has no inline scripts or `style=""` attributes in its HTML. The dev server sends the same header, so a violation shows up during development instead of after deploy.

**Q78. Why rehearse the deploy from a fresh clone?** · *Complexity: 2/5*
Your working folder has files Git doesn't track (ignored, uncommitted or generated), so "works on my machine" can hide a missing file. A fresh clone has exactly what Render will get. The rehearsal here passed the tests with no install step, and it also showed that stray test screenshots had been committed, which I then removed.

**Q79. If you had another month, what would you build next?** · *Complexity: 3/5*
In order of value: (1) accounts (cash, bank, card) with transfers, which the data model already leaves room for; (2) CSV import from bank statements, reusing the same validate-everything pipeline as JSON import; (3) a PWA service worker, so it installs and works fully offline; (4) optional sync: a small Node backend storing the same change objects, giving multi-device use and persistent undo history; (5) charts drawn with `<canvas>` or SVG by hand (no library) for trends.
