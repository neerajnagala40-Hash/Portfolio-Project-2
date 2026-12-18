// Recurring entries: a transaction ticked "Repeat every month" is a template.
// When the app opens, every month since the template (up to today) gets its
// own copy. Pure function, tested with node:test.
//
// The four rules (PROJECT_SPEC F7):
// 1. No duplicates: each copy's id is predictable, "<templateId>-YYYY-MM",
//    so the same month can never be added twice, even if this runs again.
// 2. Short months: the day is clamped (the 31st becomes 28/29 Feb, 30 Apr…).
// 3. Catch-up: if the app wasn't opened for three months, all three are added.
// 4. A deleted copy stays deleted: `recurringLog` remembers the last month
//    generated per template, and generation always starts after it. (Without
//    the log, the predictable id alone would re-create a deleted copy.)
//
// Copies are NOT undoable (they aren't user edits) and copy the template's
// values at generation time, so editing a template changes future months only.

import { monthOf, addMonths, monthsBetween, dateInMonth } from '../utils/dates.js';

export function generateRecurring(transactions, recurringLog, today) {
  const existingIds = new Set(transactions.map(function id(t) { return t.id; }));
  const log = Object.assign({}, recurringLog);
  const items = [];
  const thisMonth = monthOf(today);

  const templates = transactions.filter(function isTemplate(t) { return t.recurring && !t.templateId; });

  for (const template of templates) {
    const day = Number(template.date.slice(8, 10));
    const templateMonth = monthOf(template.date);
    // Start after whichever is later: the template's own month or the last
    // month already generated.
    const lastDone = log[template.id] && log[template.id] > templateMonth ? log[template.id] : templateMonth;

    for (const month of monthsBetween(addMonths(lastDone, 1), thisMonth)) {
      const date = dateInMonth(month, day);
      if (date > today) {
        break; // this month's day hasn't arrived yet; it will on a later visit
      }
      const id = `${template.id}-${month}`;
      if (!existingIds.has(id)) {
        items.push({
          id,
          type: template.type,
          amount: template.amount,
          category: template.category,
          date,
          note: template.note,
          recurring: false,
          templateId: template.id
        });
        existingIds.add(id);
      }
      log[template.id] = month;
    }
  }

  return { items, log, changed: items.length > 0 || JSON.stringify(log) !== JSON.stringify(recurringLog || {}) };
}
