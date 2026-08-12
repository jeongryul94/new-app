export function renderSim() {
  const el = document.getElementById('screen-sim');
  if (!el) return;
  el.innerHTML = `
    <div class="card app-placeholder">
      <h1>시뮬레이터</h1>
      <p>상품명·가격 입력 화면 (구현 예정)</p>
    </div>
  `;
}
