# Testing checklist: Ledgerly

A step-by-step way to check **every feature** by hand. Tick each box as you go.
Each step says what to do and what you should see. If something doesn't match, note the step number.

---

## 0. Start the app

```bash
cd ~/Downloads/"Portfolio Projects"/"Portfolio Project 2"
npm test     # automated tests: should end with "fail 0"
npm start    # leave this terminal open
```

Open <http://localhost:8080> in Chrome. Stop the server later with **Ctrl + C**.

- [ ] **0.1** `npm test` finishes with `ℹ fail 0` (about 98 tests).
- [ ] **0.2** The terminal shows `Ledgerly is running at http://localhost:8080`.

**Tools you'll use:** Chrome DevTools (**Cmd + Option + I**). Phone sizes: the phone/tablet icon (**Cmd + Shift + M**), then type a width (360, 768, 1024). To start completely fresh at any time: DevTools → **Application** → **Local storage** → `http://localhost:8080` → right-click → **Clear**, then reload.

---

## 1. First visit and sample data

- [ ] **1.1** With empty storage, the Dashboard shows a **Welcome to Ledgerly** card with **Load sample data** and **Start empty: add a transaction**.
- [ ] **1.2** All four tiles show ₹0 and Savings rate shows **—** with "No income this month yet".
- [ ] **1.3** Click **Load sample data**. A toast says "Sample data loaded…". The welcome card disappears.
- [ ] **1.4** Income shows **₹85,000** (this month's salary, added automatically from a monthly entry), and there's a red **"Entertainment is over budget"** warning.
- [ ] **1.5** **Recent transactions** shows the 5 newest entries; **Top spending this month** shows 5 bars.
- [ ] **1.6** Reload the page (Cmd + R): everything is still there (saved in localStorage).

## 2. Navigation (router)

- [ ] **2.1** Click each nav link: Dashboard, Transactions, Budgets, Reports, Settings. The page changes **without a full reload**, the current link is underlined in blue, and the browser tab title changes (e.g. "Reports · Ledgerly").
- [ ] **2.2** Browser **Back** and **Forward** move between the pages you visited.
- [ ] **2.3** Type `http://localhost:8080/#/budget` (no "s"): a **Page not found** view with a link back to the dashboard.
- [ ] **2.4** Type `http://localhost:8080/` (no hash): you land on `#/dashboard`.
- [ ] **2.5** Refresh while on `#/reports`: you stay on Reports.

## 3. Transactions: add, validate, edit, delete

- [ ] **3.1** Transactions → **Add transaction**: a dialog opens with the cursor in **Amount**. The date is today.
- [ ] **3.2** Click **Add transaction** in the dialog with everything empty: a red summary "Please fix 2 problems below: amount, category." appears; each field shows its own message; the cursor jumps to Amount.
- [ ] **3.3** Type `12.345`: the message changes live to "Use numbers only, with up to 2 decimal places…". Change it to `1,250.50`: the message disappears.
- [ ] **3.4** Pick a category. In **Note**, type `<b>hi</b>` and submit: "The note can't contain < or >." Fix the note.
- [ ] **3.5** Set the date to a future day and submit: "The date can't be in the future."
- [ ] **3.6** Switch the type to **Income**: the category list changes to Salary / Freelance / Gifts / Other income.
- [ ] **3.7** Submit a valid entry: the dialog closes, a toast says "Added: Food, ₹1,250.50" with **Undo**, and the entry appears under today's date.
- [ ] **3.8** Click **Edit** on that entry: the form opens filled in (title "Edit transaction"). Change the amount and save: toast "Edited: …".
- [ ] **3.9** Click **Delete** on a row: it disappears immediately with a toast "Deleted: …" and **Undo**.
- [ ] **3.10** Open the form and press **Esc**: it closes, and focus returns to the button that opened it. Clicking the dark backdrop also closes it.

## 4. Search and filters

- [ ] **4.1** Type `swiggy` in the search box: only matching entries remain; the line above the list shows "N transactions match · income … · expenses …".
- [ ] **4.2** Search is case-insensitive (`SWIGGY` gives the same result) and also matches category names (`rent`).
- [ ] **4.3** Type = **Income only**: only green entries. The Category list then only shows income categories.
- [ ] **4.4** Clear everything, then set **From** = the 1st of last month and **To** = the last day of last month: only last month's entries.
- [ ] **4.5** Set From after To: a message explains that nothing can match.
- [ ] **4.6** A search with no results shows "Nothing matches these filters" with **Clear filters**; clicking it resets every field.
- [ ] **4.7** With no filters, only the newest 50 entries are shown; **Show 50 more (… older not shown)** adds more until all are visible.
- [ ] **4.8** Go to another page and come back: the filters you set are still there.

## 5. Budgets

- [ ] **5.1** Budgets shows this month, with tiles (Budgeted, Spent, Left, Over budget) and one row per budgeted category.
- [ ] **5.2** Bars: **green** below 80% ("On track"), **amber** from 80% to 100% ("Near limit": Rent at exactly 100% is amber), **red** above 100% with "**Over by ₹…**" (Entertainment).
- [ ] **5.3** **Edit** a budget, change the amount, save: the bar and numbers update; toast "Edited: Food budget, …".
- [ ] **5.4** **Remove** a budget: it moves to "No budget set". **Set budget** there: submitting it empty shows an error; a valid amount moves it back, and focus lands on its **Edit** button.
- [ ] **5.5** Click **›** (next month): an empty month, with a blue banner "December … had 7 budgets not set…" and **Copy from …**. Click it: all budgets appear. Press **Undo** once: all of them disappear (one step).
- [ ] **5.6** Click **‹** back. The over-budget warning also appears on the Dashboard.

## 6. Recurring entries

- [ ] **6.1** Transactions: entries marked **Monthly** are templates; entries marked **Auto** were added automatically (Salary on the 1st, Rent on the 5th, Broadband on the 12th of each later month).
- [ ] **6.2** Add an expense dated **3 months ago on the 31st** with **Repeat every month** ticked. Reload the page: a toast "Added N monthly entries…" appears, with one copy for each month since, on the last day of shorter months (e.g. 30 Nov).
- [ ] **6.3** Reload again: **no** duplicates are added.
- [ ] **6.4** Delete one of the Auto copies and reload: it **stays deleted**.
- [ ] **6.5** Edit an Auto copy: the form says "This entry was added automatically… Changes here affect this month only" and has no "Repeat" box.

## 7. Reports and currency

- [ ] **7.1** Reports shows Income, Expenses, Net and Savings rate for the month; **‹ ›** changes the month.
- [ ] **7.2** "Spending by category" lists categories biggest first, with amounts, shares and red bars; the Total row says 100%.
- [ ] **7.3** "Last 6 months" shows a row per month, with green/red bars on one shared scale.
- [ ] **7.4** **Show totals in** → USD: briefly "Loading exchange rates…", then **Live · 1 INR = … USD · ECB rate from …**, and "≈ $…" appears under the tiles (here and on the Dashboard).
- [ ] **7.5** **Offline state:** DevTools → **Network** → throttling dropdown → **Offline**. Choose another currency, then click **Retry** if shown. Rates saved earlier show an **Offline** badge, "Using saved rates" and the date. *(Saved rates under 6 hours old are used without the network; to force a request, clear the `ledgerly:rates` key in Application → Local storage first.)*
- [ ] **7.6** **Error state:** still offline, delete the `ledgerly:rates` key and reload: "Couldn't load exchange rates… Totals are shown in rupees only." with **Retry**.
- [ ] **7.7** Turn the network back on: it retries by itself (or click **Retry**) and shows **Live** again.
- [ ] **7.8** Choose **INR**: no conversion line; "Amounts are stored in rupees…".

## 8. Undo and redo

- [ ] **8.1** At first, **Undo** and **Redo** in the header are greyed out (disabled).
- [ ] **8.2** Delete a transaction, then press **Cmd + Z** (Mac) or **Ctrl + Z**: it comes back; toast "Undone: …" with **Redo**.
- [ ] **8.3** **Cmd + Shift + Z** (or **Ctrl + Y** on Windows): it's deleted again.
- [ ] **8.4** Undo works for adds, edits and deletes of transactions **and** budgets, in reverse order.
- [ ] **8.5** Hover over **Undo**: the tooltip says what it would undo ("Undo: Deleted: Rent, ₹18,000").
- [ ] **8.6** Undo something, then make a new change: **Redo** becomes disabled (a new change clears redo).
- [ ] **8.7** Click in the search box and press Cmd + Z: only the text undoes; no transaction changes.
- [ ] **8.8** Reload the page: Undo/Redo are disabled again (history is for the current visit only).

## 9. Settings: backup, import, reset

- [ ] **9.1** **Export backup** downloads `ledgerly-backup-YYYY-MM-DD.json`. Open it: readable JSON with `"app": "Ledgerly"`, `"version": 1` and amounts in paise.
- [ ] **9.2** **Import backup…** with a file that isn't JSON (e.g. a `.txt` renamed to `.json`): a red box says "Nothing was imported… isn't valid JSON". Nothing changes.
- [ ] **9.3** Edit a copy of the backup: change one `"amount"` to `"abc"` and one date to `"2026-02-30"`. Import it: rejected, with "Transaction N has an amount…" and "Transaction M has an invalid date…".
- [ ] **9.4** **Reset all data** → confirmation "Delete all data?" → **Delete everything**: the app is empty.
- [ ] **9.5** Import the good backup: "Replace all current data?" shows the counts and export date → **Replace all data** → green "Backup restored: …". Undo/Redo are disabled (history cleared).
- [ ] **9.6** **Load sample data** while data exists asks for confirmation first.
- [ ] **9.7** "Stored in this browser" shows counts and the approximate size.

## 10. Storage problems

- [ ] **10.1** In DevTools → Application → Local storage, set `ledgerly:data` to `{oops` and reload: a warning banner says the saved data couldn't be read, Ledgerly started fresh, and a copy was kept under `ledgerly:corrupt-backup` (check the key exists).

## 11. Keyboard only (put the mouse away)

- [ ] **11.1** Reload, press **Tab**: "Skip to main content" appears at the top left. Press **Enter**, then Tab: focus goes to the first control in the page content, skipping the nav.
- [ ] **11.2** Tab through each page: every link, button and field shows a **clear blue ring** (date fields too).
- [ ] **11.3** Open the add form with **Enter**; Tab stays inside the dialog; **Esc** closes it and focus returns to the button.
- [ ] **11.4** On a row's **Delete** button press **Enter**: the row is deleted and focus moves to the **next row's Delete** button (not the top of the page).
- [ ] **11.5** After a route change (Enter on a nav link), a screen reader announces the new page title (focus moves to the heading).

## 12. Screen sizes

At each width, check every page: nothing is cut off, and there's no sideways scrolling of the whole page.

- [ ] **12.1** **360px:** nav scrolls sideways; Undo/Redo show icons only; tiles in 2 columns; transaction rows on two lines; category tables hide the bar column; the 6-month table scrolls inside its card with a "Scroll sideways" hint.
- [ ] **12.2** **768px:** comfortable spacing; the form shows 2 columns.
- [ ] **12.3** **1024px** and **1440px:** header on one line; tiles in 4 columns; dashboard and reports in 2 columns.

## 13. Accessibility and motion

- [ ] **13.1** macOS: System Settings → Accessibility → Display → **Reduce motion** on. Toasts and bars appear without animation, and nothing is invisible.
- [ ] **13.2** Optional: VoiceOver (**Cmd + F5**) on Transactions → delete a row: it reads "Deleted: …, Undo with Control+Z…".
- [ ] **13.3** Lighthouse (DevTools → Lighthouse → Mobile → Analyze) on any page: Accessibility, Best practices and SEO **100**; Performance **95+**.

---

**Results recorded during development (2026-12-18):** 98 automated tests pass; headless-Chrome flow scripts covered sections 1–11; Lighthouse (mobile, gzip server): 99 / 100 / 100 / 100 on all five pages, CLS 0, LCP 1.8 s; no horizontal overflow at 360/768/1024/1440 on any page; every text colour ≥ 4.5:1, control borders and bars ≥ 3:1.
