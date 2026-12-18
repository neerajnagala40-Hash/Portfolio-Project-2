// Binary search over a list of records kept sorted by date (oldest first).
//
// Why keep the list sorted: a date range ("1 Oct to 31 Oct") can then be
// found with two binary searches, O(log n), instead of checking every record,
// O(n). Dates are ISO strings, which sort correctly as text.
//
// All functions take any array whose items have a `.date` string.

// First index whose date is >= `date` (the "lower bound").
// If every date is smaller, returns items.length.
export function lowerBound(items, date) {
  let low = 0;
  let high = items.length; // search window is [low, high)
  while (low < high) {
    const mid = (low + high) >>> 1; // >>> 1 halves without float maths
    if (items[mid].date < date) {
      low = mid + 1;
    } else {
      high = mid;
    }
  }
  return low;
}

// First index whose date is > `date` (the "upper bound").
export function upperBound(items, date) {
  let low = 0;
  let high = items.length;
  while (low < high) {
    const mid = (low + high) >>> 1;
    if (items[mid].date <= date) {
      low = mid + 1;
    } else {
      high = mid;
    }
  }
  return low;
}

// Inserts `item` in date order and returns its index.
// Finding the spot is O(log n); splice then shifts later items, O(n).
// Why upperBound: an item added on a date that already has entries goes
// after them, so entries on the same day keep the order they were added.
export function insertSorted(items, item) {
  const index = upperBound(items, item.date);
  items.splice(index, 0, item);
  return index;
}

// Index of the record with this id, or -1. Binary search jumps to the first
// record on that date, then only records on the same date are checked:
// O(log n + k), where k is the number of records on that day.
export function indexOfRecord(items, record) {
  for (let i = lowerBound(items, record.date); i < items.length && items[i].date === record.date; i += 1) {
    if (items[i].id === record.id) {
      return i;
    }
  }
  return -1;
}

// Records from `start` to `end`, both inclusive. Either may be empty/null
// to mean "no limit". Two binary searches, then one slice.
export function rangeByDate(items, start, end) {
  const from = start ? lowerBound(items, start) : 0;
  const to = end ? upperBound(items, end) : items.length;
  return from < to ? items.slice(from, to) : [];
}
