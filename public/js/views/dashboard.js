import { api } from '../api.js';
import { createProgressRing } from '../components/progress-ring.js';
import { showToast } from '../components/toast.js';

export function renderDashboard(container) {
  container.innerHTML = `<div class="dashboard"><p class="loading">Loading dashboard...</p></div>`;

  api.getDashboard().then(data => {
    const d = data;
    container.innerHTML = `
      <div class="dashboard">
        <h1>Progress Dashboard</h1>

        <div class="dash-overview">
          <div class="dash-mastery" id="mastery-ring"></div>
          <div class="dash-stats-row">
            <div class="stat-card"><span class="stat-value">${d.total}</span><span class="stat-label">Total Cards</span></div>
            <div class="stat-card"><span class="stat-value">${d.mastered}</span><span class="stat-label">Mastered</span></div>
            <div class="stat-card"><span class="stat-value">${d.reviewing}</span><span class="stat-label">Reviewing</span></div>
            <div class="stat-card"><span class="stat-value">${d.learning}</span><span class="stat-label">Learning</span></div>
            <div class="stat-card"><span class="stat-value">${d.new}</span><span class="stat-label">New</span></div>
            <div class="stat-card"><span class="stat-value">${d.currentStreak}</span><span class="stat-label">Day Streak</span></div>
          </div>
        </div>

        <h2>Domains</h2>
        <div class="dash-domains" id="dash-domains"></div>

        ${d.weakCards.length > 0 ? `
        <h2>Weak Cards</h2>
        <div class="weak-cards-list" id="weak-cards"></div>
        ` : ''}

        ${d.recentSessions.length > 0 ? `
        <h2>Recent Sessions</h2>
        <div class="recent-sessions" id="recent-sessions"></div>
        ` : ''}

        <div class="dash-actions">
          <a href="#/" class="btn btn--primary">Study Now</a>
          <button class="btn btn--danger" id="reset-btn">Reset All Progress</button>
        </div>
      </div>
    `;

    // Mastery ring
    const ringWrap = container.querySelector('#mastery-ring');
    ringWrap.appendChild(createProgressRing(d.overallMastery, 120, 10));

    // Domain bars
    const domainsEl = container.querySelector('#dash-domains');
    for (const [, ds] of Object.entries(d.domainStats)) {
      const bar = document.createElement('div');
      bar.className = 'domain-bar';
      const masteredPct = ds.total > 0 ? (ds.mastered / ds.total) * 100 : 0;
      const reviewingPct = ds.total > 0 ? (ds.reviewing / ds.total) * 100 : 0;
      const learningPct = ds.total > 0 ? (ds.learning / ds.total) * 100 : 0;
      bar.innerHTML = `
        <div class="domain-bar-header">
          <span>${ds.name}</span>
          <span>${ds.masteryPercent}%</span>
        </div>
        <div class="stacked-bar">
          <div class="stacked-bar__seg stacked-bar__seg--mastered" style="width:${masteredPct}%"></div>
          <div class="stacked-bar__seg stacked-bar__seg--reviewing" style="width:${reviewingPct}%"></div>
          <div class="stacked-bar__seg stacked-bar__seg--learning" style="width:${learningPct}%"></div>
        </div>
        <div class="domain-bar-legend">
          <span>${ds.mastered} mastered</span>
          <span>${ds.reviewing} reviewing</span>
          <span>${ds.learning} learning</span>
          <span>${ds.new} new</span>
        </div>
      `;
      domainsEl.appendChild(bar);
    }

    // Weak cards
    const weakEl = container.querySelector('#weak-cards');
    if (weakEl) {
      for (const wc of d.weakCards) {
        const item = document.createElement('div');
        item.className = 'weak-card-item';
        item.innerHTML = `<span class="weak-card-q">${wc.question}</span><span class="weak-card-acc">${wc.accuracy}% accuracy</span>`;
        weakEl.appendChild(item);
      }
    }

    // Recent sessions
    const sessEl = container.querySelector('#recent-sessions');
    if (sessEl) {
      for (const s of d.recentSessions) {
        const item = document.createElement('div');
        item.className = 'session-item';
        const date = new Date(s.startedAt).toLocaleDateString();
        item.innerHTML = `
          <span class="session-date">${date}</span>
          <span>${s.cardsReviewed} reviewed</span>
          <span>${s.accuracy}% accuracy</span>
          <span>${s.graduated} graduated</span>
        `;
        sessEl.appendChild(item);
      }
    }

    // Reset button
    container.querySelector('#reset-btn').addEventListener('click', async () => {
      if (confirm('Are you sure? This will erase all progress.')) {
        await api.resetProgress();
        showToast('Progress reset', 'info');
        window.location.hash = '#/';
      }
    });
  });
}
