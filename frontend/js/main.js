const state = {
  income: 2800000,
  fixed: 1500000,
  savingGoal: 500000,
  spent: 480000,
  lastSim: { name: '맥북 프로 M3', price: 2500000 },
  expenseLog: [],
  reminders: []
};
let currentAnalysis = null;
let logIdSeq = 1;
let reminderIdSeq = 1;

const won = (value) => Math.round(value).toLocaleString('ko-KR') + '원';
const parseNum = (value) => Number(String(value).replace(/[^0-9-]/g, '')) || 0;

function showScreen(name) {
  document.querySelectorAll('.screen').forEach((screen) => screen.classList.toggle('active', screen.id === `screen-${name}`));
  document.querySelectorAll('.tab-btn').forEach((tab) => tab.classList.toggle('active', tab.dataset.tab === name));
  const screensContainer = document.getElementById('screens');
  if (screensContainer) screensContainer.scrollTop = 0;
  if (name === 'home') refreshHome();
  if (name === 'roadmap') refreshRoadmap();
  if (name === 'sim') refreshSimPreview();
}

function showToast(message, type = 'ok') {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.textContent = message;
  toast.className = `toast show${type === 'hold' ? ' hold' : ''}`;
  window.clearTimeout(toast._timer);
  toast._timer = window.setTimeout(() => {
    toast.className = 'toast';
  }, 2200);
}

function openModal(html) {
  const modal = document.getElementById('modalCard');
  const overlay = document.getElementById('modalOverlay');
  if (!modal || !overlay) return;
  modal.innerHTML = '<div class="modal-handle"></div>' + html;
  overlay.classList.remove('hidden');
}

function closeModal() {
  const overlay = document.getElementById('modalOverlay');
  if (!overlay) return;
  overlay.classList.add('hidden');
}

function monthlyAvailable() {
  return state.income - state.fixed - state.savingGoal;
}

function availableNow() {
  return state.income - state.fixed - state.savingGoal - state.spent;
}

function analyze(price) {
  const avail = availableNow();
  const nextAvail = monthlyAvailable();
  const remaining = avail - price;
  if (remaining >= 0) {
    return { status: 'ok', monthsNeeded: 0, avail, nextAvail, remaining, shortfall: 0 };
  }
  let cumulative = avail;
  let months = 0;
  while (cumulative < price && months < 24) {
    months += 1;
    cumulative += nextAvail;
  }
  const status = months <= 2 && nextAvail > 0 ? 'conditional' : 'hold';
  return { status, monthsNeeded: months, avail, nextAvail, remaining, shortfall: price - avail };
}

function refreshSimPreview() {
  document.getElementById('simAvailPreview').textContent = won(availableNow());
  document.getElementById('simSpentPreview').textContent = won(state.spent);
}

function runAnalysis() {
  const name = document.getElementById('simName').value.trim() || '이 상품';
  const price = parseNum(document.getElementById('simPrice').value);
  if (price <= 0) {
    document.getElementById('simPrice').focus();
    return;
  }
  state.lastSim = { name, price };
  buildReport(name, price);
  showScreen('report');
}

function refreshHome() {
  const avail = availableNow();
  document.getElementById('homeAvailAmount').textContent = won(avail);
  document.getElementById('homeSavingGoal').textContent = won(state.savingGoal);
  document.getElementById('homeIncome').textContent = won(state.income);
  document.getElementById('homeFixedSave').textContent = won(state.fixed + state.savingGoal);
  document.getElementById('homeSpent').textContent = won(state.spent);
  document.getElementById('homeNextAvail').textContent = won(monthlyAvailable());
  document.getElementById('homeLastSimName').textContent = `최근 분석: ${state.lastSim.name}`;

  const pool = Math.max(state.income - state.fixed - state.savingGoal, 1);
  const ratio = Math.max(0, Math.min(1, avail / pool));
  const circumference = 502.4;
  const ring = document.getElementById('homeGaugeRing');
  if (ring) ring.style.strokeDashoffset = circumference * (1 - ratio);

  const blobs = document.querySelectorAll('.wave-fill');
  const hue = ratio > 0.4 ? 'linear-gradient(180deg, var(--purple-soft), var(--purple-deep))' : ratio > 0.15 ? 'linear-gradient(180deg,#F0932B,#e07b12)' : 'linear-gradient(180deg,#EE5253,#c93f40)';
  blobs.forEach((blob) => {
    blob.style.background = hue;
  });

  renderExpenseLog();
  renderReminders();
}

const CATEGORY_PRESETS = [5000, 10000, 20000, 50000];

function openQuickAdd(category, emoji) {
  const presetsHtml = CATEGORY_PRESETS.map((value) => `<button class="chip" onclick="setQuickAmount(${value})">${value.toLocaleString('ko-KR')}원</button>`).join('');
  openModal(`
      <p class="text-[15px] font-extrabold text-[color:var(--ink)] mb-1">${emoji} ${category} 지출 추가</p>
      <p class="text-[12.5px] text-[color:var(--ink-soft)] mb-4">추가하면 이번 달 변동 지출에 바로 반영돼요.</p>
      <label class="flabel">금액</label>
      <div class="relative mb-3">
        <input id="quickAmountInput" type="text" inputmode="numeric" class="field pr-10 num" placeholder="0" />
        <span class="unit-suffix">원</span>
      </div>
      <div class="flex gap-2 flex-wrap mb-6">${presetsHtml}</div>
      <div class="flex gap-2.5">
        <button class="btn-ghost flex-1 py-3.5 text-[14px]" onclick="closeModal()">취소</button>
        <button class="btn-primary flex-1 py-3.5 text-[14px]" onclick="confirmQuickAdd('${category}','${emoji}')">추가하기</button>
      </div>
    `);
  setTimeout(() => {
    const input = document.getElementById('quickAmountInput');
    if (!input) return;
    input.addEventListener('input', function () {
      const raw = parseNum(this.value);
      this.value = raw ? raw.toLocaleString('ko-KR') : '';
    });
  }, 0);
}

function setQuickAmount(value) {
  const input = document.getElementById('quickAmountInput');
  if (!input) return;
  input.value = value.toLocaleString('ko-KR');
}

function confirmQuickAdd(category, emoji) {
  const amount = parseNum(document.getElementById('quickAmountInput').value);
  if (amount <= 0) return;
  state.spent += amount;
  state.expenseLog.unshift({ id: logIdSeq++, category, emoji, amount, time: '방금 전' });
  if (state.expenseLog.length > 20) state.expenseLog.pop();
  closeModal();
  refreshHome();
  showToast(`${emoji} ${category} ${won(amount)} 추가 완료`, 'ok');
}

function removeExpense(id) {
  const item = state.expenseLog.find((entry) => entry.id === id);
  if (!item) return;
  state.spent = Math.max(0, state.spent - item.amount);
  state.expenseLog = state.expenseLog.filter((entry) => entry.id !== id);
  refreshHome();
  showToast('지출 기록을 삭제했어요', 'ok');
}

function renderExpenseLog() {
  const wrap = document.getElementById('expenseLogWrap');
  if (!wrap) return;
  if (state.expenseLog.length === 0) {
    wrap.innerHTML = '';
    return;
  }
  const rows = state.expenseLog.slice(0, 4).map((entry) => `
      <div class="flex items-center gap-3 py-2.5">
        <div class="w-8 h-8 rounded-full bg-[color:var(--bg-grey)] flex items-center justify-center text-[14px] flex-shrink-0">${entry.emoji}</div>
        <div class="flex-1 min-w-0">
          <p class="text-[12.5px] font-bold text-[color:var(--ink)]">${entry.category}</p>
          <p class="text-[10.5px] text-[color:var(--ink-faint)]">${entry.time}</p>
        </div>
        <p class="num text-[12.5px] font-extrabold text-[color:var(--ink)]">${won(entry.amount)}</p>
        <button onclick="removeExpense(${entry.id})" class="w-6 h-6 rounded-full flex items-center justify-center text-[color:var(--ink-faint)]" style="background:var(--bg-grey)"><i class="fa-solid fa-xmark text-[10px]"></i></button>
      </div>
    `).join('<div class="border-t" style="border-color:#F1F1F3"></div>');
  wrap.innerHTML = `
    <div class="card p-5 mb-4">
      <p class="section-label mb-2">최근 지출 기록</p>
      <div>${rows}</div>
    </div>`;
}

function renderReminders() {
  const wrap = document.getElementById('reminderWrap');
  if (!wrap) return;
  if (state.reminders.length === 0) {
    wrap.innerHTML = '';
    return;
  }
  const rows = state.reminders.map((reminder) => `
      <div class="card p-4 mb-2.5 flex items-center gap-3">
        <div class="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0" style="background:var(--purple-mist)">
          <i class="fa-solid fa-bell text-[color:var(--purple-deep)] text-[13px]"></i>
        </div>
        <div class="flex-1 min-w-0">
          <p class="text-[13px] font-bold text-[color:var(--ink)] truncate">${reminder.name}</p>
          <p class="text-[11px] text-[color:var(--ink-faint)]">매달 ${won(reminder.monthlyAmount)} · ${reminder.monthsLeft}개월 남음</p>
        </div>
        <button onclick="cancelReminder(${reminder.id})" class="chip" style="padding:6px 10px;">취소</button>
      </div>
    `).join('');
  wrap.innerHTML = `<p class="section-label mt-1">예정된 목표</p>${rows}`;
}

function cancelReminder(id) {
  state.reminders = state.reminders.filter((reminder) => reminder.id !== id);
  refreshHome();
  showToast('리마인더를 취소했어요', 'hold');
}

function buildReport(name, price) {
  const result = analyze(price);
  currentAnalysis = { name, price, result };

  document.getElementById('reportProductName').textContent = name;
  document.getElementById('reportPrice').textContent = won(price);
  const tag = document.getElementById('reportTag');
  const msg = document.getElementById('reportCoachMsg');
  const fill = document.getElementById('reportProgressFill');
  const gaugeLabel = document.getElementById('reportGaugeLabel');
  const pool = Math.max(result.avail + Math.max(result.nextAvail, 0) * 2, price, 1);
  const ratio = Math.max(0, Math.min(1, result.avail / pool));
  gaugeLabel.textContent = `${won(Math.max(result.avail, 0))} / ${won(price)}`;

  if (result.status === 'ok') {
    tag.className = 'tag tag-ok mb-4';
    tag.innerHTML = '<i class="fa-solid fa-circle-check"></i> 구매 가능';
    fill.style.width = '100%';
    fill.style.background = 'var(--ok)';
    msg.textContent = `지금 사도 저축 목표를 그대로 지킬 수 있어요! 구매 후에도 ${won(result.remaining)}의 여유가 남아요.`;
  } else if (result.status === 'conditional') {
    tag.className = 'tag tag-warn mb-4';
    tag.innerHTML = '<i class="fa-solid fa-hourglass-half"></i> 조건부 가능';
    fill.style.width = `${Math.round(ratio * 100)}%`;
    fill.style.background = 'var(--warn)';
    msg.textContent = `${result.monthsNeeded}개월 후 구매 시 저축 목표를 유지하면서 안전하게 구매 가능합니다! 지금 당장이 아니라 '조금만 기다리는 것'이 핵심이에요.`;
  } else {
    tag.className = 'tag tag-hold mb-4';
    tag.innerHTML = '<i class="fa-solid fa-clock"></i> 보류 추천';
    fill.style.width = `${Math.round(ratio * 100)}%`;
    fill.style.background = 'var(--hold)';
    msg.textContent = `지금 무리하게 사면 저축 목표가 흔들릴 수 있어요. 예산을 조정하거나 조금 더 긴 계획으로 접근해보는 걸 추천해요.`;
  }

  document.getElementById('statNow').textContent = won(Math.max(result.avail, 0));
  document.getElementById('statShort').textContent = result.shortfall > 0 ? won(result.shortfall) : '0원';
  document.getElementById('statMonths').textContent = result.status === 'ok' ? '지금' : `${result.monthsNeeded}개월`;
  buildAlternatives(result, price, name);
}

function buildAlternatives(result, price, name) {
  const wrap = document.getElementById('altOptions');
  if (!wrap) return;
  wrap.innerHTML = '';
  const options = [];

  if (result.status === 'ok') {
    options.push({
      icon: 'fa-bolt',
      title: '바로 구매하기',
      desc: `오늘 결제해도 이번 달 목표엔 영향이 없어요. 남는 ${won(result.remaining)}은 다음 소비 여유로 남겨두세요.`,
      action: 'actionPurchaseNow()'
    });
    options.push({
      icon: 'fa-piggy-bank',
      title: '그래도 절반만 먼저',
      desc: `급하지 않다면 절반(${won(Math.round(price / 2))})만 먼저 결제하고 나머지는 다음 달에 채워도 좋아요.`,
      action: 'actionHalfPurchase()'
    });
  } else {
    const monthsN = Math.max(result.monthsNeeded, 1);
    const perMonth = Math.max(Math.ceil((price - Math.max(result.avail, 0)) / monthsN), 0);
    const cutAmount = Math.min(result.shortfall, Math.round(state.spent * 0.3)) || Math.min(result.shortfall, 100000);
    const lowerBudget = Math.max(result.avail, 0);
    options.push({
      icon: 'fa-layer-group',
      title: `${monthsN}개월 분할 모으기`,
      desc: `매달 ${won(perMonth)}씩 ${monthsN}개월 모으면 저축을 지키면서 ${name}을(를) 무리 없이 구매할 수 있어요.`,
      action: `actionSetReminder(${perMonth}, ${monthsN})`
    });
    options.push({
      icon: 'fa-utensils',
      title: '변동지출 줄이고 이번 달에',
      desc: `외식·구독·쇼핑에서 ${won(cutAmount)} 정도만 줄이면 구매 시점을 앞당길 수 있어요.`,
      action: `actionCutSpending(${cutAmount})`
    });
    options.push({
      icon: 'fa-tags',
      title: '가격 낮은 대안 찾아보기',
      desc: `목표 예산을 ${won(lowerBudget)} 선으로 낮추면 저축을 건드리지 않고 지금 구매할 수 있어요.`,
      action: `actionLowerBudget(${lowerBudget})`
    });
  }

  options.forEach((option) => {
    const button = document.createElement('button');
    button.className = 'card p-4 flex gap-3 items-start w-full text-left';
    button.style.cursor = 'pointer';
    button.setAttribute('onclick', option.action);
    button.innerHTML = `
      <div class="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0" style="background:var(--purple-mist)">
        <i class="fa-solid ${option.icon} text-[color:var(--purple-deep)] text-[13px]"></i>
      </div>
      <div class="flex-1">
        <p class="text-[13.5px] font-extrabold text-[color:var(--ink)] mb-1">${option.title}</p>
        <p class="text-[12px] leading-relaxed text-[color:var(--ink-soft)]">${option.desc}</p>
      </div>
      <i class="fa-solid fa-chevron-right text-[11px] text-[color:var(--ink-faint)] mt-1.5"></i>
    `;
    wrap.appendChild(button);
  });
}

function actionPurchaseNow() {
  if (!currentAnalysis) return;
  const { name, price } = currentAnalysis;
  openModal(`
      <p class="text-[15px] font-extrabold text-[color:var(--ink)] mb-1">${name} 구매를 확정할까요?</p>
      <p class="text-[12.5px] text-[color:var(--ink-soft)] mb-6">${won(price)}이(가) 이번 달 변동 지출에 기록돼요.</p>
      <div class="flex gap-2.5">
        <button class="btn-ghost flex-1 py-3.5 text-[14px]" onclick="closeModal()">취소</button>
        <button class="btn-primary flex-1 py-3.5 text-[14px]" onclick="confirmPurchase()">구매 확정</button>
      </div>
    `);
}

function confirmPurchase() {
  if (!currentAnalysis) return;
  const { name, price } = currentAnalysis;
  state.spent += price;
  state.expenseLog.unshift({ id: logIdSeq++, category: '구매: ' + name, emoji: '🛒', amount: price, time: '방금 전' });
  closeModal();
  showToast(`${name} 구매 완료! 지출에 반영했어요`, 'ok');
  showScreen('home');
}

function actionHalfPurchase() {
  if (!currentAnalysis) return;
  openModal(`
      <p class="text-[15px] font-extrabold text-[color:var(--ink)] mb-1">${won(Math.round(currentAnalysis.price / 2))}만 먼저 결제할까요?</p>
      <p class="text-[12.5px] text-[color:var(--ink-soft)] mb-6">나머지 ${won(currentAnalysis.price - Math.round(currentAnalysis.price / 2))}은 다음 달 리마인더로 등록돼요.</p>
      <div class="flex gap-2.5">
        <button class="btn-ghost flex-1 py-3.5 text-[14px]" onclick="closeModal()">취소</button>
        <button class="btn-primary flex-1 py-3.5 text-[14px]" onclick="confirmHalfPurchase()">먼저 결제하기</button>
      </div>
    `);
}

function confirmHalfPurchase() {
  if (!currentAnalysis) return;
  const { name, price } = currentAnalysis;
  const half = Math.round(price / 2);
  state.spent += half;
  state.expenseLog.unshift({ id: logIdSeq++, category: '구매(1/2): ' + name, emoji: '🛒', amount: half, time: '방금 전' });
  state.reminders.push({ id: reminderIdSeq++, name: name + ' 나머지 결제', monthlyAmount: price - half, monthsTotal: 1, monthsLeft: 1 });
  closeModal();
  showToast(`먼저 ${won(half)} 결제 완료! 리마인더를 등록했어요`, 'ok');
  showScreen('home');
}

function actionSetReminder(perMonth, months) {
  if (!currentAnalysis) return;
  openModal(`
      <p class="text-[15px] font-extrabold text-[color:var(--ink)] mb-1">${months}개월 저축 리마인더를 등록할까요?</p>
      <p class="text-[12.5px] text-[color:var(--ink-soft)] mb-6">매달 ${won(perMonth)}씩 모으도록 홈 화면에 알림 카드를 띄워드려요.</p>
      <div class="flex gap-2.5">
        <button class="btn-ghost flex-1 py-3.5 text-[14px]" onclick="closeModal()">취소</button>
        <button class="btn-primary flex-1 py-3.5 text-[14px]" onclick="confirmReminder(${perMonth}, ${months})">등록하기</button>
      </div>
    `);
}

function confirmReminder(perMonth, months) {
  if (!currentAnalysis) return;
  const { name } = currentAnalysis;
  state.reminders.push({ id: reminderIdSeq++, name: name + ' 목표 저축', monthlyAmount: perMonth, monthsTotal: months, monthsLeft: months });
  closeModal();
  showToast('리마인더 설정 완료! 홈에서 확인하세요', 'ok');
  showScreen('home');
}

function actionCutSpending(amount) {
  if (!currentAnalysis) return;
  openModal(`
      <p class="text-[15px] font-extrabold text-[color:var(--ink)] mb-1">변동 지출을 ${won(amount)} 줄일까요?</p>
      <p class="text-[12.5px] text-[color:var(--ink-soft)] mb-6">이번 달 지출 예산에서 바로 차감하고 리포트를 다시 계산해요.</p>
      <div class="flex gap-2.5">
        <button class="btn-ghost flex-1 py-3.5 text-[14px]" onclick="closeModal()">취소</button>
        <button class="btn-primary flex-1 py-3.5 text-[14px]" onclick="confirmCutSpending(${amount})">조정하고 재분석</button>
      </div>
    `);
}

function confirmCutSpending(amount) {
  if (!currentAnalysis) return;
  const { name, price } = currentAnalysis;
  state.spent = Math.max(0, state.spent - amount);
  closeModal();
  showToast('변동지출 예산을 조정하고 다시 분석했어요', 'ok');
  buildReport(name, price);
}

function actionLowerBudget(suggested) {
  if (!currentAnalysis) return;
  const { name } = currentAnalysis;
  openModal(`
      <p class="text-[15px] font-extrabold text-[color:var(--ink)] mb-1">목표 예산을 낮춰볼까요?</p>
      <p class="text-[12.5px] text-[color:var(--ink-soft)] mb-4">지금 가용액 안에서 살 수 있는 금액대로 다시 분석해요.</p>
      <label class="flabel">새 목표 예산</label>
      <div class="relative mb-6">
        <input id="lowerBudgetInput" type="text" inputmode="numeric" class="field pr-10 num" value="${suggested.toLocaleString('ko-KR')}" />
        <span class="unit-suffix">원</span>
      </div>
      <div class="flex gap-2.5">
        <button class="btn-ghost flex-1 py-3.5 text-[14px]" onclick="closeModal()">취소</button>
        <button class="btn-primary flex-1 py-3.5 text-[14px]" onclick="confirmLowerBudget()">이 금액으로 재분석</button>
      </div>
    `);
  setTimeout(() => {
    const input = document.getElementById('lowerBudgetInput');
    if (!input) return;
    input.addEventListener('input', function () {
      const raw = parseNum(this.value);
      this.value = raw ? raw.toLocaleString('ko-KR') : '';
    });
  }, 0);
}

function confirmLowerBudget() {
  if (!currentAnalysis) return;
  const { name } = currentAnalysis;
  const newPrice = parseNum(document.getElementById('lowerBudgetInput').value);
  if (newPrice <= 0) return;
  state.lastSim = { name, price: newPrice };
  document.getElementById('simPrice').value = newPrice.toLocaleString('ko-KR');
  closeModal();
  showToast('새 예산으로 다시 분석했어요', 'ok');
  buildReport(name, newPrice);
}

function refreshRoadmap() {
  const result = analyze(state.lastSim.price);
  const wrap = document.getElementById('roadmapWrap');
  if (!wrap) return;
  wrap.innerHTML = '<div class="roadmap-line"></div>';
  const phases = [];
  phases.push({ label: 'Phase 1', status: 'done', title: '이번 달 저축 목표 유지', desc: `고정 지출과 저축 ${won(state.savingGoal)}을 먼저 확보한 상태예요.` });
  if (result.status === 'ok') {
    phases.push({ label: 'Phase 2', status: 'current', title: `${state.lastSim.name} 구매`, desc: '지금 결제해도 목표엔 영향 없어요. 바로 진행 가능!' });
    phases.push({ label: 'Phase 3', status: 'next', title: '다음 목표 준비', desc: '남은 여유 자금으로 다음 저축 목표를 설정해보세요.' });
  } else {
    for (let month = 1; month <= Math.max(result.monthsNeeded, 1); month += 1) {
      phases.push({
        label: `Phase ${month + 1}`,
        status: month === Math.max(result.monthsNeeded, 1) ? 'current' : 'next',
        title: month === Math.max(result.monthsNeeded, 1) ? `${state.lastSim.name} 구매 시점` : `${month}개월차 자금 확보`,
        desc: month === Math.max(result.monthsNeeded, 1) ? '이 시점엔 저축 목표를 지키며 안전하게 구매할 수 있어요.' : '누적 가용액이 조금씩 쌓이는 구간이에요.'
      });
    }
  }
  phases.forEach((phase, index) => {
    const isLast = index === phases.length - 1;
    const dotColor = phase.status === 'done' ? 'var(--ok)' : phase.status === 'current' ? 'var(--purple-deep)' : 'var(--ink-faint)';
    const dotBg = phase.status === 'done' ? 'var(--ok-soft)' : phase.status === 'current' ? 'var(--purple-mist)' : 'var(--bg-grey)';
    const row = document.createElement('div');
    row.className = `relative flex gap-3.5 pl-0${isLast ? '' : ' mb-5'}`;
    row.innerHTML = `
      <div class="roadmap-dot" style="background:${dotBg}; color:${dotColor};">
        ${phase.status === 'done' ? '<i class="fa-solid fa-check text-[13px]"></i>' : `<span>${index + 1}</span>`}
      </div>
      <div class="pt-1.5 flex-1">
        <p class="text-[10.5px] font-extrabold" style="color:${dotColor}">${phase.label}</p>
        <p class="text-[13.5px] font-extrabold text-[color:var(--ink)] mb-0.5">${phase.title}</p>
        <p class="text-[11.5px] text-[color:var(--ink-soft)] leading-relaxed">${phase.desc}</p>
      </div>
    `;
    wrap.appendChild(row);
  });
}

function saveSettings() {
  state.income = parseNum(document.getElementById('cfgIncome').value);
  state.fixed = parseNum(document.getElementById('cfgFixed').value);
  state.savingGoal = parseNum(document.getElementById('cfgSaving').value);
  state.spent = parseNum(document.getElementById('cfgSpent').value);
  const toast = document.getElementById('savedToast');
  if (!toast) return;
  toast.style.opacity = '1';
  window.setTimeout(() => {
    toast.style.opacity = '0';
  }, 1800);
  refreshHome();
}

function confirmResetAll() {
  openModal(`
      <p class="text-[15px] font-extrabold text-[color:var(--ink)] mb-1">기록을 모두 초기화할까요?</p>
      <p class="text-[12.5px] text-[color:var(--ink-soft)] mb-6">지출 기록과 리마인더가 모두 삭제돼요. 재정 기본값은 유지됩니다.</p>
      <div class="flex gap-2.5">
        <button class="btn-ghost flex-1 py-3.5 text-[14px]" onclick="closeModal()">취소</button>
        <button class="w-full flex-1 py-3.5 text-[14px] font-bold rounded-2xl text-white" style="background:var(--hold)" onclick="doResetAll()">초기화</button>
      </div>
    `);
}

function doResetAll() {
  state.expenseLog = [];
  state.reminders = [];
  closeModal();
  refreshHome();
  showToast('초기화했어요', 'ok');
}

window.showScreen = showScreen;
window.showToast = showToast;
window.openModal = openModal;
window.closeModal = closeModal;
window.runAnalysis = runAnalysis;
window.openQuickAdd = openQuickAdd;
window.setQuickAmount = setQuickAmount;
window.confirmQuickAdd = confirmQuickAdd;
window.removeExpense = removeExpense;
window.cancelReminder = cancelReminder;
window.actionPurchaseNow = actionPurchaseNow;
window.confirmPurchase = confirmPurchase;
window.actionHalfPurchase = actionHalfPurchase;
window.confirmHalfPurchase = confirmHalfPurchase;
window.actionSetReminder = actionSetReminder;
window.confirmReminder = confirmReminder;
window.actionCutSpending = actionCutSpending;
window.confirmCutSpending = confirmCutSpending;
window.actionLowerBudget = actionLowerBudget;
window.confirmLowerBudget = confirmLowerBudget;
window.saveSettings = saveSettings;
window.confirmResetAll = confirmResetAll;
window.doResetAll = doResetAll;

window.addEventListener('DOMContentLoaded', () => {
  refreshSimPreview();
  showScreen('home');
});
