// Unique ids for new records.
//
// Why not a counter: ids must stay unique across visits and after an import,
// and a counter would restart at 1. Time (base 36) plus a random part is
// unique enough for one person's data in one browser.
export function createId(prefix) {
  const time = Date.now().toString(36);
  const random = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${time}${random}`;
}
