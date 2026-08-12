export function renderHome() {
  const el = document.getElementById('screen-home');
  if (!el) return;
  el.innerHTML = `
    <div class="card app-placeholder">
      <h1>홈</h1>
      <p>Phase 5에서 API 연동 UI가 이 자리에 들어갑니다.</p>
    </div>
  `;
}
