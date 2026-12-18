# Ledgerly: Personal Finance Manager — Agreed Specification

Part A is the owner's original brief, kept word for word except for two lines that arrived cut off (marked *[restored]*). Part B lists every change agreed in planning on 2026-12-18. **Where A and B differ, B wins.**

---

## Part A: Original brief (owner)

**Complexity:** ★★★☆☆ Moderate–Hard (a framework-free single-page app with real data structures)
**Goal:** Prove deep JavaScript skill without React: OOP, array methods, async code, DSA in a real feature.
**Estimated time:** 2 weeks

### Tech stack (course only)
- HTML, CSS (+ optional Bootstrap)
- JavaScript ES6+: classes, modules (`import`/`export`), Promises, async/await, fetch, JSON, regex, DOM, localStorage
- A public currency-rate API via fetch
- Git + GitHub; deploy as a static site on Render

**Not used (and why):** no React (this project proves vanilla JS); no backend (localStorage is enough for a single user, a deliberate scope decision); no TypeScript (not practised in course).

### Features
1. **Transactions**: add / edit / delete income and expenses (amount, category, date, note, recurring flag)
2. **Budgets**: monthly budget per category with progress bars and over-budget warnings
3. **Recurring** *[restored]*: auto-generate monthly entries when the app opens
4. **Reports**: monthly totals, category breakdown, savings rate (built with `map`, `filter`, `reduce`)
5. **Multi-currency**: convert totals via a live exchange-rate API (fetch + async/await, with loading/error states)
6. **Search & filter**: by text, category, date range
7. **Undo / Redo**: for every add, edit and delete
8. **Import / export**: JSON backup and restore
9. **Client-side router**: hash routes `#/dashboard`, `#/transactions`, `#/budgets`, `#/reports`

### Architecture
- ES modules: `models/` (Transaction, Budget, Account classes), `services/` (storage, currency API), `views/` (DOM rendering per route), `router.js`, `app.js`
- Single source of truth: an `AppState` class; views re-render from state

### DSA used
| Feature | Data structure / algorithm | Why |
|---|---|---|
| Undo / Redo | Two **stacks** (command pattern) | LIFO matches undo order; O(1) push/pop |
| Date-range lookup | **Binary search** on transactions sorted by date | O(log n) to find the range start/end *[restored]* |
| Category totals | **Hashing** (object/Map keyed by category) | O(1) aggregation per transaction |

### Validation
- Regex for amounts, dates, notes; clear inline error messages

### Done when
- All features work after a page refresh (persisted)
- Undo/redo works for add, edit and delete
- Live on Render; README and INTERVIEW_GUIDE.md complete

---

## Part B: Agreed changes and details (planning, 2026-12-18)

### 1. Tech decisions
| # | Decision | Why |
|---|---|---|
| B1 | **No Bootstrap, no Gulp, no build step.** Plain CSS with design tokens; the browser loads ES modules directly from `public/` | The point of the project is "zero frameworks". Fewer moving parts |
| B2 | **Automated tests with Node's built-in `node:test` + `node:assert`** (in the course) | Proves the logic works; no test library needed |
| B3 | **Local server written with Node's core `http`, `fs` and `path` modules** (`dev-server.mjs`, ~30 lines, in the course) | ES modules don't load from `file://`. A course tool is used instead of a new package |
| B4 | **Zero npm dependencies.** `package.json` only holds `"type": "module"` and scripts | Nothing to install, nothing to audit |
| B5 | **`Account` class dropped** (future feature, guide §9) | No feature used it; keeps the 2-week scope |
| B6 | **Currency:** all data stored in **INR**. Conversion (USD, EUR, GBP, AED, SGD…) changes only how totals are *displayed* | No mixed-currency maths; one source of truth |
| B7 | **Categories:** a fixed list. Expenses: Food, Rent, Transport, Shopping, Bills, Health, Entertainment, Education, Other. Income: Salary, Freelance, Gifts, Other income | Keeps budgets and reports consistent; custom categories are a future feature |
| B8 | **Phases: 8** (the brief's 7 plus a quality pass), see §5 | Project 1's quality pass found 7 real bugs |

### 2. Fixes to problems found in the brief
| # | Problem | Fix (using course skills only) |
|---|---|---|
| F1 | Two lines arrived cut off | Restored in Part A, marked *[restored]* |
| F2 | Undo/redo comes in Phase 6, but every add/edit/delete before it would need rewriting | From Phase 1, every change to data goes through **one method**, `AppState.apply(change)`. A change is a plain object that knows how to do and undo itself (`{ type: 'add', item }`). Phase 6 only adds the two stacks around `apply` |
| F3 | Search & filter (feature 6) wasn't in any phase | Text and category search: Phase 3. Date range with binary search: Phase 6 |
| F4 | No quality phase | Phase 7: screen sizes, keyboard-only, accessibility, Lighthouse, full regression, `TESTING.md` |
| F5 | No chart tool in the course | Bars drawn with **plain CSS** (width from a percentage), each chart with an accessible table of the same numbers |
| F6 | Decimal maths errors (`0.1 + 0.2 = 0.30000000000000004`) | Amounts stored as whole **paise** (₹12.50 → `1250`); converted only for display with `Intl.NumberFormat` |
| F7 | Recurring entries: duplicates, the 31st in short months, months the app wasn't opened | Each generated entry gets a predictable id (`<templateId>-2027-02`), so it can never be added twice. The day is clamped to the month's last day (31 → 28/29 in Feb). On opening, the app **catches up** every missed month up to today. Generated entries are **not** put on the undo stack. Editing a recurring template affects future months only; unticking "recurring" stops it |
| F8 | An empty app looks bad to a recruiter | First screen offers **"Load sample data"** (about 3 months of realistic entries) or "Start empty". A **"Reset all data"** option sits in Settings, with confirmation |
| F9 | localStorage can be full, blocked (private mode) or corrupted | All data is saved under one key with a **schema version** (`{ version: 1, … }`). Saving is wrapped in `try/catch`, and a failure shows a visible warning. Corrupted data is backed up under a separate key and the app starts fresh with a message. Custom error classes (in the course) name each failure |
| F10 | Imported files can't be trusted | Every record is checked (types plus the same regex rules as the form) before anything changes. A bad file is rejected **whole**, with the first few problems listed. A good file asks "Replace all current data?" and clears the undo/redo history |

### 3. Feature details (to avoid gaps or confusion)
- **Transaction fields:** type (income / expense), amount, category, date, note (optional, max 120 characters), recurring (yes/no).
- **Validation (regex plus checks), with inline messages under each field:**
  - Amount `^\d{1,7}(\.\d{1,2})?$`, greater than 0, up to ₹99,99,999.99.
  - Date `^\d{4}-\d{2}-\d{2}$`, which must also be a real calendar date and not in the future.
  - Note: at most 120 characters, no `<` or `>`.
  - User text is always shown with `textContent`, never `innerHTML` (XSS-safe).
- **Budgets:** one amount per expense category per month. Each budget has a progress bar: green below 80%, amber from 80%, red with "Over by ₹X" above 100%. The dashboard warns about any category that is over.
- **Reports:** choose a month. Shows income, expenses, net and **savings rate** (net ÷ income; "—" when income is 0), a category breakdown (hashing: one pass with a `Map`), and the last 6 months' totals. Built with `map`, `filter` and `reduce`.
- **Currency:** a free exchange-rate API that needs **no key** (a static site can't hide secrets). Candidate: Frankfurter (ECB rates); to be verified in Phase 5 before use. The screen has four states:
  - loading
  - success
  - **offline**: shows the last saved rates and their date
  - error, with a Retry button

  Requests time out after 8 seconds (`Promise.race` with `setTimeout`).
- **Search & filter:** text (matches the note or category, case-insensitive), category, type and a date range. All filters work together, the result count is shown, and "Clear filters" resets them.
- **Undo / Redo:**
  - Covers add, edit and delete of **transactions and budgets**.
  - Shortcuts: Ctrl/Cmd+Z and Ctrl/Cmd+Shift+Z (also Ctrl+Y). They do nothing while typing in a field.
  - The buttons are disabled when there's nothing to undo or redo.
  - A short message is announced to screen readers ("Deleted: Rent, ₹15,000 — Undo").
  - The history is capped at 50 steps, kept for the current visit only (not saved), and cleared by import, sample data or reset.
  - A new change after an undo empties the redo stack.
- **Binary search:** transactions are kept **sorted by date**. Each new item is placed with a binary search (O(log n) to find the spot; inserting shifts items, O(n)). A date range uses two binary searches (first index ≥ start, first index > end), then slices.
- **Export / import:**
  - Export downloads `ledgerly-backup-YYYY-MM-DD.json`.
  - Import uses a file picker; the file is checked as in F10.
- **Router:**
  - Routes: `#/dashboard` (default), `#/transactions`, `#/budgets`, `#/reports`, `#/settings` (import, export, reset, currency).
  - An unknown hash shows a "Not found" view.
  - On each route change, the page title is updated and focus moves to the new heading (accessibility).
- **Accessibility:**
  - Real `<button>`s, labelled form fields and a skip link.
  - Visible focus and colours that pass WCAG AA.
  - Charts have an accessible table.
  - Works at 360px.
  - Respects `prefers-reduced-motion`.

### 4. Planned folder structure
```
Portfolio Project 2/
├── public/                  ← exactly what Render publishes (no build)
│   ├── index.html           ← one page; each view renders into <main>
│   ├── css/style.css        ← design tokens + components
│   └── js/
│       ├── app.js           ← starts everything
│       ├── router.js        ← hash routes (hashchange event)
│       ├── state/AppState.js        ← single source of truth + apply(change)
│       ├── models/Transaction.js, Budget.js
│       ├── dsa/history.js           ← undo/redo stacks
│       ├── dsa/sortedByDate.js      ← binary search insert + range
│       ├── services/storage.js      ← localStorage (passed in, so tests can fake it)
│       ├── services/currency.js     ← fetch + timeout + cache
│       ├── services/sampleData.js, recurring.js
│       ├── utils/money.js, dates.js, validation.js
│       └── views/dashboard.js, transactions.js, budgets.js, reports.js, settings.js
├── tests/                   ← node:test files, run with `npm test`
├── dev-server.mjs           ← local server (Node core http)
├── package.json             ← "type": "module"; scripts: start, test; no dependencies
├── README.md, INTERVIEW_GUIDE.md, PROGRESS.md, CLAUDE.md, PROJECT_SPEC.md
└── TESTING.md               ← written in Phase 7
```

### 5. Phases
| # | Phase | Owner can check |
|---|---|---|
| 1 | Setup (Git, repo, package.json, dev server) + models + money/date/validation utils + AppState with `apply(change)` + storage service + **tests** + guide/README started | `npm test` passes; `npm start` shows a placeholder page. **Pushed after the owner runs it** |
| 2 | App layout + hash router + dashboard + sample data | Moving between routes without reloading |
| 3 | Transactions add/edit/delete + validation + text/category/type search | Data survives a refresh; error messages |
| 4 | Budgets with progress bars and warnings + recurring entries (catch-up, no duplicates) | Over-budget warnings; recurring entries appear |
| 5 | Reports (map/filter/reduce, CSS bars + tables) + currency conversion (4 states) | Turn Wi-Fi off to see the offline state |
| 6 | Undo/redo (two stacks) + binary-search date-range filter + JSON import/export | Ctrl+Z / Ctrl+Shift+Z; backup and restore |
| 7 | Quality pass: 360/768/1024/1440, keyboard-only, accessibility, Lighthouse, full regression, `TESTING.md` | The full checklist |
| 8 | Render static site (publish `public`; build command `npm test`, so a failing test blocks a deploy; to verify on Render), fresh-clone rehearsal, README screenshots, guide finished → **owner's checks** → push → `v1-live` branch | Live link |

### 6. Interview guide: how the 11 sections map to this project
1. **Overview:** the app, who it's for, the main user flows.
2. **Architecture:** a module diagram; one-way data flow (view → `apply(change)` → state → save → re-render); why views never change data directly.
3. **Data design** (instead of "Database"): the shapes of a transaction and a budget, the saved JSON format, schema version and migration, why paise.
4. **External API and module reference** (instead of "API reference"): the currency endpoint, request and response, error states; the public methods of `AppState` and the services.
5. **Technical decisions:** alternatives considered and rejected.
6. **What we didn't use and why:** React, Bootstrap, a backend or database, TypeScript, chart libraries, test libraries, a build tool.
7. **DSA:** stacks (undo/redo), binary search (sorted insert, date range), hashing (category totals), with file, complexity and reason for each.
8. **Security, testing and deployment:** XSS with `textContent`, import validation, no API keys; `node:test` coverage; Render.
9. **Known limitations and scaling:**
   - one browser and one user only
   - about 5 MB of localStorage
   - an O(n) insert when items shift
   - what changes with a backend and sync
10. **Challenges and fixes:** recorded as they happen.
11. **Likely interview questions:** no cap, each rated out of 5.
