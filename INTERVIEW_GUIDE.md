# Interview Guide: Ledgerly (Portfolio Project 2)

> The code shows **what** exists. This guide records **why**, what was left out, and the trade-offs, so every decision can be explained in an interview.
> Written **alongside** the code. Each section grows phase by phase.

**Progress:** Phase 1 ✅

> **Adapted for a front-end project with no backend.** Ledgerly has no server database or REST API, so §3 covers the *data design* (record shapes, the saved JSON, schema versions) and §4 covers the *external currency API and the app's own module API* (the public methods of `AppState` and the services).

---

## 1. Overview

**What it is:** Ledgerly is a personal finance manager that runs entirely in the browser. You record income and expenses, set monthly budgets per category, repeat regular entries automatically, and read reports, all without an account or a server. Data stays in your browser (localStorage) and can be backed up to a JSON file.

**Who it's for:**
- *Users:* one person tracking their own money in Indian rupees, who wants budgets and reports without signing up anywhere.
- *Recruiters/interviewers:* proof of deep JavaScript skill **without a framework**: classes and modules, a single source of truth, the command pattern, real data structures (stacks, binary search, hashing), async code with error states, and automated tests.

**Main user flows:** *(filled in as the screens are built)*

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
- **Dependency injection for storage.** `createStorage(backend)` receives the storage object. The app passes `window.localStorage`; tests pass a fake with the same three methods (`getItem`, `setItem`, `removeItem`).

**Folder structure**

| Path | Purpose |
|---|---|
| `public/` | Exactly what Render publishes. No build step |
| `public/js/utils/` | Money (paise), dates (ISO strings), validation rules, ids |
| `public/js/models/` | `Transaction` and `Budget` classes (immutable) and the category lists |
| `public/js/dsa/` | Data-structure code: binary search over sorted dates |
| `public/js/state/` | `AppState` (single source of truth), change objects, the saved-data schema |
| `public/js/services/` | Storage (localStorage) |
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

**Immutable records:** `Transaction` and `Budget` call `Object.freeze(this)`. Undo keeps references to "before" versions; if code could change a record in place, the saved "before" would silently change too. Edits create a new object (`withChanges`, `withAmount`).

**"Indexes":** there's no database, but the same idea appears in memory. `AppState` keeps transactions in an **array sorted by date** (for range queries) *and* a **`Map` from id to record** (for O(1) lookups). Both are updated together inside `AppState`, the only place that writes.

---

## 4. External API and module reference

### AppState (`state/AppState.js`)

| Member | What it does |
|---|---|
| `new AppState(data)` | Builds state from validated plain data |
| `transactions` | Copy of all transactions, oldest first |
| `getTransaction(id)` | O(1) lookup via the `Map` |
| `transactionsBetween(start, end)` | Date range via two binary searches |
| `budgets`, `getBudget(month, category)`, `budgetsForMonth(month)` | Budget queries |
| `apply(change)` | **The only way user edits change data** |
| `replaceAll(data, reason)` | Import, sample data, reset |
| `addGenerated(items, log)` | Adds recurring entries (not undoable) |
| `updateSettings(patch)` | Display currency, etc. |
| `subscribe(listener)` | Returns an `unsubscribe` function |
| `toJSON()` | Plain data for saving |

### Change objects (`state/changes.js`)

`addTransaction(item)`, `updateTransaction(before, after)`, `removeTransaction(item)`, the same three for budgets, `batch(changes, label)`, plus `invert(change)` and `describeChange(change)` ("Deleted: Rent, ₹15,000").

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
| npm packages of any kind | `package.json` has zero dependencies: nothing to install, audit or keep updated |

---

## 7. DSA in the project

| Feature | File | Structure / algorithm | Time | Space | Why it fits |
|---|---|---|---|---|---|
| Find where a new transaction goes | `dsa/sortedByDate.js` → `insertSorted` | Binary search (upper bound) | O(log n) to find, O(n) to shift on insert | O(1) extra | Keeps the list sorted so range queries are fast |
| Find a record to edit/delete | `dsa/sortedByDate.js` → `indexOfRecord` | Binary search to the date, then scan that day | O(log n + k) | O(1) | k = records on that day, usually 1–3 |
| Date range | `dsa/sortedByDate.js` → `rangeByDate` | Two binary searches (lower and upper bound) + slice | O(log n + m) | O(m) | m = results; no full scan |
| Lookup by id | `state/AppState.js` → `#transactionsById` | Hash map (`Map`) | O(1) average | O(n) | Edits and deletes come with an id |
| Category check | `models/categories.js` | Hash set (`Set`) | O(1) | O(categories) | Runs for every record on load and import |
| Number formatters | `utils/money.js` | `Map` cache keyed by `"currency|digits"` | O(1) | O(currencies) | `Intl.NumberFormat` is slow to create, fast to reuse |

**Binary search, in one line:** keep halving the part of the list that could hold the answer. `mid = (low + high) >>> 1` (unsigned shift) halves without floating-point maths. *Lower bound* = first index with date ≥ target; *upper bound* = first index with date > target. Inserting at the upper bound puts a new entry *after* others on the same day, so same-day entries keep the order they were added (a stable insert).

---

## 8. Security, testing and deployment

**Security**
- User text is validated (`< >` refused in notes) and will always be shown with `textContent`, never `innerHTML`.
- Data loaded from localStorage is treated as untrusted and fully validated: it could have been edited in DevTools or corrupted.
- The dev server refuses paths that escape `public/` (`/../package.json`).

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

**Deployment:** *(Phase 8)*

---

## 9. Known limitations and scaling

| Limitation | Impact | How I'd scale it |
|---|---|---|
| One browser, one user | No sync between phone and laptop | A backend (Node + a database) with accounts; local changes queued and synced |
| localStorage holds ~5 MB and is synchronous | Roughly 25,000+ transactions before it's full; a large save blocks the page briefly | IndexedDB (asynchronous, much larger) or a server |
| Inserting into a sorted array shifts items, O(n) | Unnoticeable at personal scale | A balanced tree or a B-tree index (what databases use) |
| Saves rewrite all data each time | Fine for thousands of records | Save only what changed (per-record keys or IndexedDB) |

---

## 10. Challenges and fixes

| # | Problem | Cause | Fix |
|---|---|---|---|

---

## 11. Likely interview questions

*(Grows every phase. No fixed number: any question that is genuinely relevant to this project gets added.)*

**Question count by complexity:** 1/5: 1 · 2/5: 5 · 3/5: 9 · 4/5: 2 · 5/5: 0 · **Total: 17**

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
