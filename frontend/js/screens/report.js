export function renderReport() {
  const el = document.getElementById('screen-report');
  if (!el) return;
  el.innerHTML = `
    <div class="card app-placeholder">
      <h1>정밀 리포트</h1>
      <p>시뮬레이션 결과 화면 (구현 예정)</p>
    </div>
  `;
}
