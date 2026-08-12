export function renderSettings() {
  const el = document.getElementById('screen-settings');
  if (!el) return;
  el.innerHTML = `
    <div class="card app-placeholder">
      <h1>설정</h1>
      <p>재정 기본값 설정 화면 (구현 예정)</p>
    </div>
  `;
}
