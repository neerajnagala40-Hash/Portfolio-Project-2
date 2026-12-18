// A single income or expense.
//
// Why frozen (immutable): undo/redo keeps references to the "before" and
// "after" versions of a record. If any code could change a record in place,
// the saved "before" would silently change too and undo would restore the
// wrong thing. Edits create a new Transaction with `withChanges()` instead.

export class Transaction {
  constructor({ id, type, amount, category, date, note = '', recurring = false, templateId = null }) {
    this.id = id;
    this.type = type;             // 'income' | 'expense'
    this.amount = amount;         // whole paise, always positive; `type` gives the sign
    this.category = category;
    this.date = date;             // 'YYYY-MM-DD'
    this.note = note;
    this.recurring = recurring;   // true: repeat this entry every month (it is a "template")
    this.templateId = templateId; // set on entries generated from a recurring template
    Object.freeze(this);
  }

  get isIncome() {
    return this.type === 'income';
  }

  // Positive for income, negative for expenses: handy for totals.
  get signedAmount() {
    return this.isIncome ? this.amount : -this.amount;
  }

  withChanges(changes) {
    return new Transaction(Object.assign(this.toJSON(), changes));
  }

  // Plain object for JSON.stringify (localStorage and backups).
  toJSON() {
    return {
      id: this.id,
      type: this.type,
      amount: this.amount,
      category: this.category,
      date: this.date,
      note: this.note,
      recurring: this.recurring,
      templateId: this.templateId
    };
  }

  static fromJSON(data) {
    return data instanceof Transaction ? data : new Transaction(data);
  }
}
