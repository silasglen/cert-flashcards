import { api } from '../api.js';
import { state } from '../app.js';
import { createProgressRing } from '../components/progress-ring.js';

export function renderLanding(container) {
  container.innerHTML = `
    <div class="landing">
      <h1>AZ-900 Study Session</h1>
      <p class="subtitle">Select domains to study</p>
      <div class="domain-grid" id="domain-grid"></div>
      <div class="landing-actions">
        <button class="btn btn--primary" id="start-btn" disabled>Start Studying</button>
        <button class="btn btn--secondary" id="weak-btn">Study Weak Areas</button>
      </div>
    </div>
  `;

  const grid = container.querySelector('#domain-grid');
  const startBtn = container.querySelector('#start-btn');
  const weakBtn = container.querySelector('#weak-btn');
  const selected = new Set();

  api.getDomains().then(({ domains }) => {
    for (const d of domains) {
      const card = document.createElement('label');
      card.className = 'domain-card';
      card.innerHTML = `
        <input type="checkbox" value="${d.id}" class="domain-check">
        <div class="domain-card-inner">
          <div class="domain-ring-wrap"></div>
          <h3>${d.name}</h3>
          <div class="domain-stats">
            <span>${d.total} cards</span>
            <span class="stat-mastered">${d.mastered} mastered</span>
          </div>
        </div>
      `;

      const ringWrap = card.querySelector('.domain-ring-wrap');
      ringWrap.appendChild(createProgressRing(d.masteryPercent));

      const checkbox = card.querySelector('.domain-check');
      checkbox.addEventListener('change', () => {
        if (checkbox.checked) selected.add(d.id);
        else selected.delete(d.id);
        card.classList.toggle('domain-card--selected', checkbox.checked);
        startBtn.disabled = selected.size === 0;
      });

      grid.appendChild(card);
    }
  });

  startBtn.addEventListener('click', async () => {
    if (selected.size === 0) return;
    state.selectedDomains = [...selected];
    startBtn.disabled = true;
    startBtn.textContent = 'Loading...';
    try {
      const data = await api.startSession(state.selectedDomains);
      state.sessionCards = data.cards;
      state.currentIndex = 0;
      state.sessionStats = data.sessionStats;
      state.totalInDomains = data.totalInDomains;
      window.location.hash = '#/study';
    } catch (e) {
      startBtn.disabled = false;
      startBtn.textContent = 'Start Studying';
    }
  });

  weakBtn.addEventListener('click', async () => {
    // Start session with all domains, server prioritizes weak cards
    state.selectedDomains = [1, 2, 3, 4, 5, 6];
    weakBtn.disabled = true;
    weakBtn.textContent = 'Loading...';
    try {
      const data = await api.startSession(state.selectedDomains);
      state.sessionCards = data.cards;
      state.currentIndex = 0;
      state.sessionStats = data.sessionStats;
      state.totalInDomains = data.totalInDomains;
      window.location.hash = '#/study';
    } catch (e) {
      weakBtn.disabled = false;
      weakBtn.textContent = 'Study Weak Areas';
    }
  });
}
