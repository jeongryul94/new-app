/**
 * calc.js 단위 검증 — docs/03 §8 (5개 케이스)
 * 실행: node scripts/test-calc.js
 */

const { evaluatePurchase } = require('../backend/api/_lib/calc');

const baseFinance = {
  monthlyIncome: 2800000,
  fixedExpense: 1500000,
  savingGoal: 500000,
  variableSpent: 480000,
};

const cases = [
  {
    name: 'case 1 — ok',
    finance: baseFinance,
    price: 300000,
    expected: { status: 'ok', monthsNeeded: 0 },
  },
  {
    name: 'case 2 — hold (PRD while-loop: 3 months, >2 → hold)',
    finance: baseFinance,
    price: 2500000,
    expected: { status: 'hold', monthsNeeded: 3 },
  },
  {
    name: 'case 3 — hold (>2 months needed)',
    finance: baseFinance,
    price: 10000000,
    expected: { status: 'hold', monthsNeeded: 13 },
  },
  {
    name: 'case 4 — hold (nextAvail <= 0)',
    finance: { ...baseFinance, fixedExpense: 2300000, variableSpent: 0 },
    price: 100000,
    expected: { status: 'hold' },
  },
  {
    name: 'case 5 — ok boundary',
    finance: { ...baseFinance, variableSpent: 320000 },
    price: 320000,
    expected: { status: 'ok', monthsNeeded: 0 },
  },
];

let passed = 0;
let failed = 0;

for (const tc of cases) {
  const result = evaluatePurchase(tc.finance, tc.price);
  const okStatus = result.status === tc.expected.status;
  const okMonths =
    tc.expected.monthsNeeded === undefined || result.monthsNeeded === tc.expected.monthsNeeded;

  if (okStatus && okMonths) {
    console.log(`✓ ${tc.name}`);
    passed += 1;
  } else {
    console.error(`✗ ${tc.name}`);
    console.error('  expected:', tc.expected);
    console.error('  got:', { status: result.status, monthsNeeded: result.monthsNeeded });
    failed += 1;
  }
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
