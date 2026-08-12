/**
 * OpenAI 코칭 문구 생성 — docs/04
 * Phase 1: 스텁 (Phase 4에서 전체 구현)
 */

const FALLBACK = {
  ok: (r) =>
    `지금 사도 저축 목표를 그대로 지킬 수 있어요! 구매 후에도 ${formatWon(r.remaining)}의 여유가 남아요.`,
  conditional: (r) =>
    `${r.monthsNeeded}개월 후 구매 시 저축 목표를 유지하면서 안전하게 구매 가능합니다!`,
  hold: () =>
    '지금 무리하게 사면 저축 목표가 흔들릴 수 있어요. 예산을 조정하거나 조금 더 긴 계획으로 접근해보는 걸 추천해요.',
};

function formatWon(n) {
  return `${Number(n).toLocaleString('ko-KR')}원`;
}

async function generateCoaching(_context) {
  return {
    coachMessage: FALLBACK.hold({ monthsNeeded: 0, remaining: 0 }),
    alternatives: [],
  };
}

module.exports = { generateCoaching, FALLBACK, formatWon };
