import { state } from '../app.js';

export function renderSummary(container) {
  const s = state.summary;
  if (!s) {
    window.location.hash = '#/';
    return;
  }

  const accuracy = s.accuracy || 0;
  const ringColor = accuracy >= 80 ? '#22c55e' : accuracy >= 50 ? '#eab308' : '#ef4444';

  container.innerHTML = `
    <div class="summary">
      <h1>Session Complete</h1>
      <div class="summary-ring">
        <svg width="140" height="140" class="progress-ring">
          <circle cx="70" cy="70" r="60" fill="none" stroke="#1e2030" stroke-width="8"/>
          <circle cx="70" cy="70" r="60" fill="none" stroke="${ringColor}" stroke-width="8"
            stroke-linecap="round"
            stroke-dasharray="${2 * Math.PI * 60}"
            stroke-dashoffset="${2 * Math.PI * 60 - (accuracy / 100) * 2 * Math.PI * 60}"
            transform="rotate(-90 70 70)"
          />
          <text x="50%" y="50%" text-anchor="middle" dy=".35em"
            fill="#e2e8f0" font-size="28px" font-weight="700">${accuracy}%</text>
        </svg>
        <p class="summary-accuracy-label">Accuracy</p>
      </div>
      <div class="summary-stats">
        <div class="stat-card">
          <span class="stat-value">${s.cardsReviewed}</span>
          <span class="stat-label">Cards Reviewed</span>
        </div>
        <div class="stat-card">
          <span class="stat-value">${s.correct}</span>
          <span class="stat-label">Correct</span>
        </div>
        <div class="stat-card">
          <span class="stat-value">${s.wrong}</span>
          <span class="stat-label">Incorrect</span>
        </div>
        <div class="stat-card">
          <span class="stat-value">${s.graduated}</span>
          <span class="stat-label">Graduated</span>
        </div>
        <div class="stat-card">
          <span class="stat-value">${s.newIntroduced}</span>
          <span class="stat-label">New Introduced</span>
        </div>
      </div>
      <div class="summary-actions">
        <button class="btn btn--primary" id="continue-btn">Study Again</button>
        <a href="#/" class="btn btn--secondary">Back to Home</a>
        <a href="#/dashboard" class="btn btn--outline">View Dashboard</a>
      </div>
    </div>
  `;

  container.querySelector('#continue-btn').addEventListener('click', async () => {
    const { api } = await import('../api.js');
    const data = await api.startSession(state.selectedDomains);
    state.sessionCards = data.cards;
    state.currentIndex = 0;
    state.sessionStats = data.sessionStats;
    state.totalInDomains = data.totalInDomains;
    window.location.hash = '#/study';
  });
}
