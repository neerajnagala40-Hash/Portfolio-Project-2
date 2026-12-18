# Instructions for Claude Code (Portfolio Project 2: Ledgerly)

**At the start of every session, read `PROGRESS.md`, then `PROJECT_SPEC.md`.** PROGRESS has the current phase, every decision and what's next; PROJECT_SPEC has the full agreed specification (the owner's original brief plus the agreed fixes). Update PROGRESS at the end of every phase and whenever a decision is made.

## Project rules (set by the owner, apply to every phase)
1. **Course tech only** (source: `../Coding Ninjas - What I Learned.pdf`): HTML5, CSS3, vanilla JavaScript ES6+ (classes, ES modules, Promises, async/await, fetch, JSON, regex, DOM, localStorage), Node's built-in test runner (`node:test`, `node:assert`), Node core modules (`http`, `fs`, `path`), npm scripts, Git/GitHub, Render. About 5–10% flexibility. If anything outside this seems needed, **stop and ask first**.
   - **Not allowed:** React, any framework or UI library, Bootstrap (owner's decision for this project), Tailwind, Sass, TypeScript, Webpack, Babel, Vite, Gulp (no build step needed), chart libraries, test libraries (Jest, Mocha…), GitHub Pages, any npm dependency. `package.json` has **zero dependencies**.
   - When a course tool and a new tool both fit, **use the course tool** (owner, 2026-12-18).
2. **Function declarations**, not arrow functions, everywhere, including callbacks: `list.filter(function isExpense(t) { return t.type === 'expense'; })`. Class methods are fine.
3. **Explain after each phase** in plain, non-technical words: what was built, why, and one thing the owner can change to understand it.
4. **Comment decisions in code**: a short "why" wherever a design choice is made.
5. **INTERVIEW_GUIDE.md is written alongside the code**: the 11 sections from `../Project Interview Guide Checklist for every projecct.pdf`, adapted to this project (see PROJECT_SPEC §6). Log real problems in §10 as they happen. Add every genuinely relevant question to §11 (no fixed count) and rate each one's complexity out of 5:
   - 1: recall
   - 2: explain a choice
   - 3: how it works, plus a trade-off
   - 4: deeper mechanics or a debugging story
   - 5: design under constraints or scaling
6. **README.md is for recruiters**: what it does, tech stack, screenshots, live link, how to run.
7. **Commit after every working phase** with a clear message. **Push policy:** the build-then-review plan (owner, 2026-12-18) is complete: the owner reviewed the project, then the public repo `Portfolio-Project-2` was created, `main` and `v1-live` were pushed, and the app was deployed on Render (https://ledgerly-vmp5.onrender.com). From now on, every push to `main` redeploys the live site, so **ask the owner before pushing**, and keep `v1-live` as the checkpoint of the first live version unless the owner asks to move it.
8. **Autonomy:** complete Phases 1–8 without stopping. Ask only when the owner is genuinely needed (a decision outside this spec, a login, a push).

## Fixed decisions (don't revisit without asking)
- No build step: the browser loads ES modules directly from `public/`. Render publishes `public/`.
- Plain CSS with design tokens (custom properties), as in Project 1. No Bootstrap.
- Money is stored as whole **paise** (integers), never as decimals.
- All data is stored in **INR**. Currency conversion is for viewing totals only.
- No `Account` class (dropped; listed as a future feature).
- Pure logic (models, state, DSA, validation, money and dates) must not touch the DOM or `localStorage` directly, so `node:test` can test it.
- Git identity: "Neeraj Nagala" with the GitHub noreply email (never the personal email). Repo: `Portfolio-Project-2`, public.

## Lessons carried over from Project 1
- Check every colour against **every** background it sits on (WCAG AA 4.5:1 for text; 3:1 for borders of form fields and other controls).
- Use one focus-ring rule with a `--focus-ring` custom property, and test it by tabbing through the app.
- Test at 360 / 768 / 1024 / 1440px. Test keyboard-only. Run Lighthouse in conditions like production.
- Before deploying, rehearse Render's build from a **fresh clone** (only committed files exist there).

## Commands (once Phase 1 exists)
- `npm start`: local server (`dev-server.mjs`, Node core `http`) at http://localhost:8080
- `npm test`: runs all tests in `tests/` with `node --test`
