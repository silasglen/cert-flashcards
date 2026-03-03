import { renderLanding } from './views/landing.js';
import { renderStudy } from './views/study.js';
import { renderSummary } from './views/summary.js';
import { renderDashboard } from './views/dashboard.js';

const container = document.getElementById('view-container');

// Shared state
export const state = {
  selectedDomains: [],
  sessionCards: [],
  currentIndex: 0,
  sessionStats: null,
  summary: null,
  totalInDomains: 0
};

const routes = {
  '/': renderLanding,
  '/study': renderStudy,
  '/summary': renderSummary,
  '/dashboard': renderDashboard
};

let currentCleanup = null;

function navigate() {
  const hash = window.location.hash.slice(1) || '/';
  const render = routes[hash];
  if (!render) {
    window.location.hash = '#/';
    return;
  }
  if (currentCleanup) {
    currentCleanup();
    currentCleanup = null;
  }
  container.innerHTML = '';
  const cleanup = render(container, state);
  if (typeof cleanup === 'function') {
    currentCleanup = cleanup;
  }
}

window.addEventListener('hashchange', navigate);
window.addEventListener('DOMContentLoaded', navigate);
