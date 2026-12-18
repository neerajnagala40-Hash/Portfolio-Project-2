// Realistic sample data: about 3 months of entries ending today.
//
// Why: a recruiter opening the live site would otherwise see an empty app.
// Why deterministic (a seeded random generator, not Math.random): the same
// day always produces the same data, so tests can check it and screenshots
// are repeatable.
//
// Recurring entries (salary, rent, broadband) are added only as *templates*
// in the first month. The recurring service then fills in the later months,
// exactly as it would for real data, so the sample also demonstrates it.

import { addMonths, monthOf, daysInMonth } from '../utils/dates.js';

// Park–Miller "minimal standard" generator. seed × 16807 stays below 2^53,
// so the maths is exact in JavaScript numbers.
function createRandom(seed) {
  let state = seed;
  return function random() {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

function pad(number) {
  return String(number).padStart(2, '0');
}

export function buildSampleData(today) {
  const random = createRandom(20261218);
  const currentMonth = monthOf(today);
  const months = [addMonths(currentMonth, -2), addMonths(currentMonth, -1), currentMonth];
  const transactions = [];
  let counter = 0;

  // Whole rupees in [min, max], rounded to `step`, returned in paise.
  function amount(min, max, step = 10) {
    const rupees = min + Math.round((random() * (max - min)) / step) * step;
    return rupees * 100;
  }

  function pick(list) {
    return list[Math.floor(random() * list.length)];
  }

  function add(fields) {
    if (fields.date > today) return; // never invent future entries
    counter += 1;
    transactions.push(Object.assign({
      id: `sample-${String(counter).padStart(3, '0')}`,
      note: '',
      recurring: false,
      templateId: null
    }, fields));
  }

  // Recurring templates, dated in the first month.
  const first = months[0];
  transactions.push(
    { id: 'sample-salary', type: 'income', amount: 8500000, category: 'Salary', date: `${first}-01`, note: 'Monthly salary', recurring: true, templateId: null },
    { id: 'sample-rent', type: 'expense', amount: 1800000, category: 'Rent', date: `${first}-05`, note: 'Flat rent', recurring: true, templateId: null },
    { id: 'sample-broadband', type: 'expense', amount: 99900, category: 'Bills', date: `${first}-12`, note: 'Broadband', recurring: true, templateId: null }
  );

  months.forEach(function fillMonth(month, monthIndex) {
    const [year, monthNumber] = month.split('-').map(Number);
    for (let day = 1; day <= daysInMonth(year, monthNumber); day += 1) {
      const date = `${month}-${pad(day)}`;
      if (random() < 0.55) {
        add({ type: 'expense', category: 'Food', amount: amount(120, 850), date, note: pick(['Groceries', 'Lunch with team', 'Swiggy order', 'Vegetables and fruit', 'Coffee', 'Dinner out', 'Zomato order', 'Bakery']) });
      }
      if (random() < 0.3) {
        add({ type: 'expense', category: 'Transport', amount: amount(60, 450), date, note: pick(['Metro card top-up', 'Auto rickshaw', 'Cab to office', 'Petrol']) });
      }
      if (day === 9 || day === 23) {
        add({ type: 'expense', category: 'Shopping', amount: amount(900, 3200, 50), date, note: pick(['Clothes', 'Online order', 'Shoes', 'Home supplies']) });
      }
      if (day === 10) {
        add({ type: 'expense', category: 'Bills', amount: amount(1400, 2200), date, note: 'Electricity bill' });
      }
      if (day === 15) {
        add({ type: 'expense', category: 'Bills', amount: 39900, date, note: 'Mobile recharge' });
      }
      if (day === 18) {
        add({ type: 'expense', category: 'Health', amount: amount(300, 1500), date, note: 'Pharmacy' });
      }
      if (day === 14 || day === 27) {
        add({ type: 'expense', category: 'Entertainment', amount: amount(250, 650), date, note: pick(['Movie tickets', 'Streaming subscription', 'Bowling with friends']) });
      }
      if (day === 20 && monthIndex !== 1) {
        add({ type: 'income', category: 'Freelance', amount: monthIndex === 0 ? 1800000 : 1250000, date, note: 'Website project' });
      }
      if (day === 20 && monthIndex === 1) {
        add({ type: 'expense', category: 'Education', amount: 249900, date, note: 'Online JavaScript course' });
      }
      if (day === 25 && monthIndex === 1) {
        add({ type: 'income', category: 'Gifts', amount: 500000, date, note: 'Birthday gift from family' });
      }
    }
  });

  // One over-budget category this month, so the warnings are visible.
  add({ type: 'expense', category: 'Entertainment', amount: 240000, date: today, note: 'Concert tickets' });

  const budgetAmounts = {
    Food: 900000, Rent: 1800000, Transport: 300000, Shopping: 500000, Bills: 400000, Health: 200000, Entertainment: 150000
  };
  const budgets = [];
  for (const month of months) {
    for (const [category, value] of Object.entries(budgetAmounts)) {
      budgets.push({ id: `${month}:${category}`, month, category, amount: value });
    }
  }

  return { transactions, budgets, recurringLog: {}, settings: {} };
}
