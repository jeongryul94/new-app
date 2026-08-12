export function renderRoadmap() {
  const el = document.getElementById('screen-roadmap');
  if (!el) return;
  el.innerHTML = `
    <div class="card app-placeholder">
      <h1>로드맵</h1>
      <p>Phase 타임라인 화면 (구현 예정)</p>
    </div>
  `;
}
