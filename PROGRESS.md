# Project Progress Log: Ledgerly (Portfolio Project 2)

> **Read this first when coming back to the project**, then `PROJECT_SPEC.md`. This file records what's done, what's next, every decision so far, and how to pick up where we left off. It is updated at the end of every phase and whenever a decision is made.

**Last updated:** 2026-12-18
**Current status:** ✅ All 8 phases done. **Live:** https://ledgerly-vmp5.onrender.com · **Repo:** https://github.com/neerajnagala40-Hash/Portfolio-Project-2 (public; branches `main` and `v1-live`).

---

## Phase checklist

| # | Phase | Status | Date |
|---|---|---|---|
| 0 | Planning: course check, spec fixes, decisions | ✅ Done | 2026-12-18 |
| 1 | Setup + models + utils + AppState `apply(change)` + storage + `node:test` tests | ✅ Done | 2026-12-18 |
| 2 | Layout + hash router + dashboard + sample data | ✅ Done | 2026-12-18 |
| 3 | Transactions CRUD + validation + text/category/type search | ✅ Done | 2026-12-18 |
| 4 | Budgets + recurring entries | ✅ Done | 2026-12-18 |
| 5 | Reports + currency conversion | ✅ Done | 2026-12-18 |
| 6 | Undo/redo stacks + binary-search date range + import/export | ✅ Done | 2026-12-18 |
| 7 | Quality pass + `TESTING.md` | ✅ Done | 2026-12-18 |
| 8 | Render deploy + README + guide finished → owner checks → push → `v1-live` | ✅ Done (pushed and deployed) | 2026-12-18 |

Full details of every phase: `PROJECT_SPEC.md` §5.

---

## Decisions made (and who decided)

| Decision | Choice | Decided |
|---|---|---|
| Course fit | Spec checked against `../Coding Ninjas - What I Learned.pdf`: about 90–95% in-course. Stretches: hand-built hash router, the "change object" (command) pattern, Render static site | Planning, 2026-12-18 |
| Course tools first | Where a course tool and a new tool both fit, use the course tool: `node:test` for tests, Node core `http` for the local server | User, 2026-12-18 |
| Spec fixes | Fix every problem found in planning using course skills only (`PROJECT_SPEC.md` Part B, F1–F10) | User, 2026-12-18 |
| Phases | 8 (the brief's 7 plus a quality pass) | User, 2026-12-18 |
| Styling | Plain CSS with design tokens; **no Bootstrap, no Gulp, no build step** | User, 2026-12-18 |
| Accounts | `Account` class dropped (future feature) | User, 2026-12-18 |
| Currency | Store everything in INR; conversion for display only; last rates cached for offline use | User, 2026-12-18 |
| Tests | Automated tests with `node:test` | User, 2026-12-18 |
| Push policy | ~~Push Phase 1 after the owner runs it~~ **Changed:** build all 8 phases autonomously with local commits; the owner reviews and tests in the browser at the end; only then create/push `Portfolio-Project-2`, deploy, and make `v1-live` | User, 2026-12-18 |
| Workspace | Work happens in a Claude Code session opened inside `Portfolio Project 2` | User, 2026-12-18 |
| Money | Stored as integer paise | Planning, 2026-12-18 |
| Categories | Fixed list (`PROJECT_SPEC.md` B7) | Planning, 2026-12-18 |
| Undo scope | Add/edit/delete of transactions and budgets; 50 steps; current visit only; cleared by import, sample data or reset | Planning, 2026-12-18 |
| First-run | "Load sample data" or "Start empty" (for recruiters visiting the live site) | Planning, 2026-12-18 |
| Dependencies | Zero npm dependencies | Planning, 2026-12-18 |
| Change objects | Plain data (`{ type, entity, item / before, after }`) plus one `invert()` function, rather than classes with do/undo methods | Phase 1, 2026-12-18 |
| Models | Immutable (`Object.freeze`); edits create new objects | Phase 1, 2026-12-18 |
| Amount input | Commas are accepted and ignored ("15,000") | Phase 1, 2026-12-18 |
| Routing and rendering | Hash routing; the current view is rebuilt on every change; focus restored by `data-focus-key` | Phase 2, 2026-12-18 |
| Deleting | Immediate, with Undo (no confirmation); confirmations only for replace-all actions | Phase 3, 2026-12-18 |
| Budgets copy | "Copy from last month" is one batch change (one Undo) | Phase 4, 2026-12-18 |
| Currency API | Frankfurter **v2** first, automatic **v1** fallback; 8 s timeout each; rates cached 6 h; currencies INR, USD, EUR, GBP, AED, SGD, AUD, CAD, JPY (AED only via v2) | Phase 5, 2026-12-18 |
| Import | All-or-nothing validation, then "Replace all current data?"; replaces (no merge); 5 MB cap | Phase 6, 2026-12-18 |
| Reset | Deletes data **and** settings, after a confirmation; not undoable | Phase 6, 2026-12-18 |
| Long lists | Transactions show the newest 50, "Show 50 more" | Phase 7, 2026-12-18 |
| API timeouts | Primary (v2) 3 s, fallback (v1) 8 s | Phase 7, 2026-12-18 |
| Deploy | Render static site from `render.yaml`; build `npm test`; publish `public`; CSP etc. as headers | Phase 8, 2026-12-18 |
| Recurring bookkeeping | A separate `recurringLog` (template id → last month generated), so a deleted generated entry is never re-created | Phase 1, 2026-12-18 |

---

## How to resume

1. Open a terminal and go into this folder:
   ```bash
   cd ~/Downloads/"Portfolio Projects"/"Portfolio Project 2"
   claude
   ```
2. Say: **"Read PROGRESS.md and start the next phase."**

Once Phase 1 exists: `npm test` runs the tests, and `npm start` runs the app at http://localhost:8080.

---

## Session log

### 2026-12-18: Phases 1–8 (one autonomous session)
- Owner changed the push policy: build everything, then review, then push (CLAUDE.md rule 7 updated).
- **Phase 1:** git repo (local), `package.json` (zero deps), `dev-server.mjs` (Node http + gzip, path-escape check), utils (money, dates, validation, ids), models, `dsa/sortedByDate.js`, `state/` (AppState, changes, schema), `services/storage.js`, 48 tests passing. Interview guide started (17 questions), README started.
- **Phase 2:** `index.html` shell (skip link, sticky header, nav, undo/redo buttons placeholder, live region), `style.css` (tokens, 10 sections, mobile-first), `router.js`, `app.js` (load → state → save + re-render → router, focus restore), `views/` (dom `el()`, ui toasts/banners/dialogs, components, dashboard, not-found, placeholders), `state/selectors.js`, `services/sampleData.js` (seeded, relative to today). 62 tests. Checked in headless Chrome at 1280 and 360px: no console errors, no overflow. Guide: 28 questions.
- **Phase 3:** `views/transactions.js` (search, type and category filters, grouped by day, counts and totals), `views/transactionForm.js` (dialog form, inline errors, summary, focus on first problem), add/edit/delete through `apply()` with toasts; focus moves to the next row after a delete. Bug found by the browser flow test: empty category dropdown (array passed to `replaceChildren`). 64 tests. Guide: 36 questions, 5 challenges.
- **Phase 4:** `services/recurring.js` (catch-up, clamping, predictable ids, `recurringLog`; runs on open and on `visibilitychange`), budgets view (month switcher, tiles, green/amber/red bars, set/edit/remove, copy last month as one batch), budget dialog, `pendingFocus` hint. 72 tests. Guide: 45 questions, 7 challenges.
- **Phase 5:** Frankfurter verified (v2 current + AED but flaky; v1 stable, deprecated, no AED) → `services/currency.js` with v2→v1 fallback, 8 s timeout, 6 h cache, 4 states, shared in-flight request, `online` retry. Reports view (month switcher, tiles with "≈" conversions, category tables with CSS bars, 6-month table), currency picker shared with Settings. Small-screen table fixes. 84 tests. Guide: 55 questions, 11 challenges.
- **Phase 6:** `dsa/history.js` (two stacks, cap 50) + `AppState.undo/redo` (history cleared on replaceAll); header buttons with descriptive names, toasts with Undo/Redo, shortcuts (ignored in fields/dialogs); From/To date filter (binary search, `change` event, backwards-range message); `services/importExport.js` + Settings view (export via Blob, import with full validation + confirmation, sample data, reset, storage use, shortcuts table). Placeholder view removed. 97 tests. Guide: 66 questions, 13 challenges.
- **Phase 7 (quality pass):** contrast script (39 pairs, all pass); 4 widths × 6 routes (overflow, ids, names, target size, h1); scripted keyboard walk (computed outlines); Lighthouse mobile 99/100/100/100, CLS 0, LCP 1.8 s on all 5 pages; reduced motion; corrupt-storage and API failure paths. Fixes: date-input focus ring (`:focus-within`), v2 hanging → 3 s primary timeout, CLS footer jump (`min-height`), 24 px link targets, dev server `no-cache`, "Show 50 more" paging, shortcuts list on phones. `TESTING.md` written (13 sections). 98 tests. Guide: 74 questions, 20 challenges.
- **Phase 8:** Recruiter README (features, 6 screenshots in `docs/screenshots/`, highlights, structure), MIT `LICENSE`, `render.yaml` (static site, `npm test` build, publish `public`, CSP + security headers), the dev server mirrors those headers (full flow checked under CSP: no violations). Fresh-clone rehearsal: 98/98 tests with no install, only `public/` served, all pages work; it found 4 stray test screenshots committed in Phase 5 (removed; `/*.png` ignored). During the rehearsal api.frankfurter.dev hung for a few minutes (v2 and v1): the app showed the error state as designed; v1 recovered. Guide: 79 questions (one 5/5), 20 challenges, deployment section done. **Stopped here for the owner's review.** Owner approved: public repo created, `main` and `v1-live` pushed, deployed on Render as a Blueprint (build ran 98/98 tests). Live checks: CSP and security headers sent, gzip, `package.json`/`tests/`/`README.md` return 404, every route works, data survives reload, no CSP violations, no overflow at 360px; Lighthouse live: 99–100 / 100 / 100 / 100, CLS 0. Frankfurter was down again during the live check (both versions); the app showed its error state.

### 2026-12-18: Planning (done from the Project 1 session)
- Read both course PDFs; checked the Project 2 brief against them, item by item.
- Found 10 problems in the brief; agreed fixes using course skills only (`PROJECT_SPEC.md` F1–F10).
- The owner approved all 7 recommended decisions, plus using course tools (`node:test`, Node `http`) instead of new ones.
- Wrote `CLAUDE.md`, `PROJECT_SPEC.md` and this file so the next session starts with full context.

**Open items / reminders for next session**
- Phase 1 includes: `git init`, Git identity (Neeraj Nagala + GitHub noreply email), the public GitHub repo `Portfolio-Project-2`, and starting `INTERVIEW_GUIDE.md` (11 sections, as in `PROJECT_SPEC.md` §6) and `README.md`.
- ~~Phase 5: verify a no-key currency API~~ Done (see decisions).
- Phase 8: verify Render accepts `npm test` as a static site's build command with publish directory `public`.
