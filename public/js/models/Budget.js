// A monthly spending limit for one expense category.
//
// Why the id is built from month + category ("2026-12:Food"): the rule is
// "one budget per category per month", and a predictable id makes that rule
// impossible to break. Setting the same budget twice can only replace it.

export class Budget {
  constructor({ month, category, amount }) {
    this.id = Budget.idFor(month, category);
    this.month = month;       // 'YYYY-MM'
    this.category = category; // an expense category
    this.amount = amount;     // whole paise
    Object.freeze(this);      // immutable, for the same undo reason as Transaction
  }

  static idFor(month, category) {
    return `${month}:${category}`;
  }

  withAmount(amount) {
    return new Budget({ month: this.month, category: this.category, amount });
  }

  toJSON() {
    return { id: this.id, month: this.month, category: this.category, amount: this.amount };
  }

  static fromJSON(data) {
    return data instanceof Budget ? data : new Budget(data);
  }
}
