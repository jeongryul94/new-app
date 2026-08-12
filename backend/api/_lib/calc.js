/**
 * PRD.md §6 3단계 판정 공식 — 단일 진실 공급원
 * 판정 로직은 이 파일에만 존재해야 한다.
 */

function monthlyAvailable(finance) {
  return finance.monthlyIncome - finance.fixedExpense - finance.savingGoal;
}

function availableNow(finance) {
  return monthlyAvailable(finance) - finance.variableSpent;
}

/**
 * @param {object} finance - { monthlyIncome, fixedExpense, savingGoal, variableSpent }
 * @param {number} price
 * @returns {{
 *   status: 'ok'|'conditional'|'hold',
 *   monthsNeeded: number,
 *   availNow: number,
 *   nextMonthAvailable: number,
 *   remaining: number,
 *   shortfall: number
 * }}
 */
function evaluatePurchase(finance, price) {
  const avail = availableNow(finance);
  const nextAvail = monthlyAvailable(finance);
  const remaining = avail - price;

  if (remaining >= 0) {
    return {
      status: 'ok',
      monthsNeeded: 0,
      availNow: avail,
      nextMonthAvailable: nextAvail,
      remaining,
      shortfall: 0,
    };
  }

  let cumulative = avail;
  let months = 0;
  while (cumulative < price && months < 24) {
    months += 1;
    cumulative += nextAvail;
  }

  const status = months <= 2 && nextAvail > 0 ? 'conditional' : 'hold';

  return {
    status,
    monthsNeeded: months,
    availNow: avail,
    nextMonthAvailable: nextAvail,
    remaining,
    shortfall: price - avail,
  };
}

/**
 * GET /api/finance 응답용 계산 필드
 */
function buildFinanceSummary(finance) {
  const avail = availableNow(finance);
  const nextAvail = monthlyAvailable(finance);
  return {
    monthlyIncome: finance.monthlyIncome,
    fixedExpense: finance.fixedExpense,
    savingGoal: finance.savingGoal,
    variableSpent: finance.variableSpent,
    availableNow: avail,
    nextMonthAvailable: nextAvail,
  };
}

module.exports = {
  monthlyAvailable,
  availableNow,
  evaluatePurchase,
  buildFinanceSummary,
};
