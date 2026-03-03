import { api } from '../api.js';
import { state } from '../app.js';
import { createFlipCard } from '../components/card.js';
import { showToast } from '../components/toast.js';

export function renderStudy(container) {
  if (!state.sessionCards || state.sessionCards.length === 0) {
    window.location.hash = '#/';
    return;
  }

  container.innerHTML = `
    <div class="study">
      <div class="study-header">
        <div class="study-progress">
          <div class="progress-bar">
            <div class="progress-bar__fill" id="progress-fill"></div>
          </div>
          <span id="progress-text">Card 1 of ${state.sessionCards.length}</span>
        </div>
        <button class="btn btn--small btn--outline" id="end-session-btn">End Session</button>
      </div>
      <div class="card-area" id="card-area"></div>
      <div class="grade-buttons hidden" id="grade-buttons">
        <button class="btn grade-btn grade-btn--wrong" data-grade="1">
          <span class="grade-key">1</span> Wrong
        </button>
        <button class="btn grade-btn grade-btn--hard" data-grade="2">
          <span class="grade-key">2</span> Hard
        </button>
        <button class="btn grade-btn grade-btn--good" data-grade="3">
          <span class="grade-key">3</span> Good
        </button>
        <button class="btn grade-btn grade-btn--easy" data-grade="4">
          <span class="grade-key">4</span> Easy
        </button>
      </div>
    </div>
  `;

  const cardArea = container.querySelector('#card-area');
  const gradeButtons = container.querySelector('#grade-buttons');
  const progressFill = container.querySelector('#progress-fill');
  const progressText = container.querySelector('#progress-text');
  const endBtn = container.querySelector('#end-session-btn');
  let currentCard = null;
  let grading = false;
  let reviewedCount = 0;
  const totalToReview = state.sessionCards.length;

  function showCard() {
    if (state.currentIndex >= state.sessionCards.length) {
      // All cards reviewed this pass, loop back
      state.currentIndex = 0;
    }

    const card = state.sessionCards[state.currentIndex];
    cardArea.innerHTML = '';
    gradeButtons.classList.add('hidden');
    grading = false;

    currentCard = createFlipCard(card);
    currentCard.addEventListener('flipped', () => {
      gradeButtons.classList.remove('hidden');
    });
    cardArea.appendChild(currentCard);

    const pct = totalToReview > 0 ? Math.min(100, Math.round((reviewedCount / totalToReview) * 100)) : 0;
    progressFill.style.width = `${pct}%`;
    progressText.textContent = `Card ${reviewedCount + 1} of ${totalToReview}`;
  }

  async function handleGrade(grade) {
    if (grading) return;
    grading = true;

    const card = state.sessionCards[state.currentIndex];
    try {
      const result = await api.gradeCard(card.id, grade, state.selectedDomains);
      reviewedCount++;

      if (result.graduated) {
        showToast('Card graduated! Nice work!', 'success');
        // Remove graduated card from local array
        state.sessionCards.splice(state.currentIndex, 1);
        // Add backfilled card if any
        if (result.backfilledCard) {
          state.sessionCards.push(result.backfilledCard);
        }
        // Don't advance index since we spliced
        if (state.sessionCards.length === 0) {
          showToast('All cards mastered in this set!', 'success');
          await endSession();
          return;
        }
        if (state.currentIndex >= state.sessionCards.length) {
          state.currentIndex = 0;
        }
      } else {
        state.currentIndex++;
        if (state.currentIndex >= state.sessionCards.length) {
          state.currentIndex = 0;
        }
      }

      state.sessionStats = result.sessionStats;
      showCard();
    } catch (e) {
      grading = false;
      showToast('Failed to grade card', 'error');
    }
  }

  async function endSession() {
    try {
      const result = await api.endSession(state.selectedDomains);
      state.summary = result.summary;
      window.location.hash = '#/summary';
    } catch {
      window.location.hash = '#/';
    }
  }

  // Button click handlers
  gradeButtons.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-grade]');
    if (btn) handleGrade(parseInt(btn.dataset.grade));
  });

  endBtn.addEventListener('click', endSession);

  // Keyboard shortcuts
  function onKeydown(e) {
    if (e.key === ' ' || e.key === 'Spacebar') {
      e.preventDefault();
      if (currentCard && !currentCard.isFlipped()) {
        currentCard.flip();
      }
    } else if (e.key >= '1' && e.key <= '4') {
      if (currentCard && currentCard.isFlipped()) {
        handleGrade(parseInt(e.key));
      }
    }
  }

  document.addEventListener('keydown', onKeydown);
  showCard();

  return () => {
    document.removeEventListener('keydown', onKeydown);
  };
}
