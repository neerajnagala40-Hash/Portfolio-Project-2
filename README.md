# Ledgerly

**A personal finance manager built with plain JavaScript: no framework, no build step, zero npm dependencies.**

Track income and expenses, set monthly budgets, see where your money goes, view totals in nine currencies with live exchange rates, and undo anything. Your data stays in your browser.

**Live demo:** [ledgerly-vmp5.onrender.com](https://ledgerly-vmp5.onrender.com) · Click **Load sample data** on the dashboard to explore with three months of example entries.

![Ledgerly dashboard showing monthly income, expenses, net balance, savings rate, an over-budget warning, recent transactions and top spending categories](docs/screenshots/dashboard.png)

## Features

- **Transactions:** add, edit and delete income and expenses, with clear, field-by-field validation
- **Search and filters:** text, type, category and a date range; the range is found with **binary search** on date-sorted data
- **Budgets:** a monthly limit per category with green / amber / red progress, "over by ₹…" warnings, and copying last month's budgets in one click
- **Recurring entries:** mark an entry "repeat every month" and Ledgerly adds each month's copy automatically, even after months away, without duplicates
- **Reports:** spending by category and a six-month income vs expenses comparison, drawn with plain CSS bars (no chart library)
- **Currency conversion:** totals in USD, EUR, GBP, AED and four more, using the free Frankfurter API, with loading, offline (saved rates) and error states
- **Undo / redo:** up to 50 steps, with buttons, toasts and the shortcuts Ctrl/⌘ + Z and Ctrl/⌘ + Shift + Z
- **Backup:** export to a JSON file and import it back; a damaged file is rejected whole, with its problems listed
- **Accessible:** usable by keyboard alone, screen-reader announcements for every change, visible focus everywhere, WCAG AA contrast, respects reduced motion
- **Works on any screen**, from a 360 px phone to a wide desktop

| Budgets | Reports |
|---|---|
| ![Budgets page with colour-coded progress bars per category](docs/screenshots/budgets.png) | ![Reports page with spending by category and a six-month comparison](docs/screenshots/reports.png) |

| Transactions | Form validation | Phone |
|---|---|---|
| ![Transactions list grouped by date with search and filters](docs/screenshots/transactions.png) | ![Add transaction form showing error messages for missing fields](docs/screenshots/validation.png) | ![Dashboard on a phone-sized screen](docs/screenshots/mobile.png) |

## Tech stack

| | |
|---|---|
| **Front end** | HTML5, CSS3 (custom properties as design tokens, Grid, Flexbox), JavaScript ES2020+ as native **ES modules** |
| **Data** | `localStorage` with a versioned schema, full validation on load and import |
| **API** | [Frankfurter](https://frankfurter.dev) exchange rates via `fetch`, with timeout, fallback and a 6-hour cache |
| **Tests** | Node's built-in test runner (`node:test`, `node:assert`): **98 tests**, no test library |
| **Dev server** | 90 lines on Node's core `http` module, with gzip and the same security headers as production |
| **Hosting** | Render static site; `npm test` is the build command, so a failing test blocks the deploy |

## Engineering highlights

- **One source of truth with change objects.** Every edit is a small plain object (`{ type: 'transaction/remove', before }`) passed to `AppState.apply()`. Each change knows its inverse, so undo/redo is two stacks, and saving, re-rendering and announcing all hang off one subscription.
- **Data structures with a purpose.** Transactions are kept sorted by date, so month and date-range queries use binary search (O(log n)); a `Map` gives O(1) lookup by id; category totals use a `Map` as a hash table; undo/redo is a pair of stacks.
- **Money as integers.** Amounts are stored in paise (₹1 = 100 paise), so `0.1 + 0.2` errors can't happen; parsing is done with a regex, never with `parseFloat`.
- **Pure logic, tested without a browser.** Models, state, selectors, validation, dates and money never touch the DOM or `localStorage`; storage and `fetch` are passed in, so tests run in Node with fakes.
- **Failure handled on purpose.** Corrupt saved data is set aside with a backup and a clear banner; a full or blocked `localStorage` gets its own messages; the API calls have timeouts, a fallback endpoint and an offline mode.
- **Safe by construction.** All DOM is built with a small `el()` helper that only creates text nodes, so there's no `innerHTML` anywhere. A strict Content Security Policy is served in production.

**Quality:** Lighthouse (mobile) 99 Performance · 100 Accessibility · 100 Best practices · 100 SEO on every page. See [TESTING.md](TESTING.md) for the full manual checklist.

## Run it locally

You need [Node.js](https://nodejs.org) 20.11 or newer. **There is nothing to install.**

```bash
git clone https://github.com/neerajnagala40-Hash/Portfolio-Project-2.git
cd Portfolio-Project-2
npm test     # runs the 98 automated tests
npm start    # serves the app at http://localhost:8080
```

## Project structure

```
public/            the app (this is all that's deployed)
  index.html
  css/style.css
  js/
    app.js         wiring: storage, router, views, shortcuts
    router.js      hash router
    models/        Transaction, Budget, categories
    state/         AppState, change objects, selectors, schema
    dsa/           binary search on sorted dates, undo/redo stacks
    services/      storage, exchange rates, recurring entries, import/export, sample data
    views/         one module per page, plus forms, dialogs and toasts
    utils/         money, dates, validation, ids
tests/             node:test suites
dev-server.mjs     local server (Node core http)
render.yaml        deploy settings and security headers
```

## License

MIT
