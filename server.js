const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// --- Data loading ---
const CARDS_PATH = path.join(__dirname, 'data', 'cards.json');
const PROGRESS_PATH = path.join(__dirname, 'data', 'progress.json');

let allCards = [];
try {
  allCards = JSON.parse(fs.readFileSync(CARDS_PATH, 'utf-8'));
} catch (e) {
  console.error('Failed to load cards.json:', e.message);
  process.exit(1);
}

const DOMAIN_NAMES = {
  1: 'Cloud Concepts',
  2: 'Azure Architecture & Core Services',
  3: 'Compute, Storage & Networking',
  4: 'Security & Identity',
  5: 'Governance & Monitoring',
  6: 'Cost Management'
};

// --- Progress persistence ---
const ACTIVE_SIZE = 15;
const ACTIVE_MIN = 10;
const ACTIVE_MAX = 20;

function loadProgress() {
  try {
    return JSON.parse(fs.readFileSync(PROGRESS_PATH, 'utf-8'));
  } catch {
    return { cards: {}, sessions: [], activeCollections: {} };
  }
}

function saveProgress(progress) {
  fs.writeFileSync(PROGRESS_PATH, JSON.stringify(progress, null, 2));
}

function getCardProgress(progress, cardId) {
  if (!progress.cards[cardId]) {
    progress.cards[cardId] = {
      status: 'new',
      consecutiveCorrect: 0,
      easeFactor: 2.5,
      interval: 0,
      nextReviewAt: null,
      totalReviews: 0,
      totalCorrect: 0,
      lastReviewedAt: null
    };
  }
  return progress.cards[cardId];
}

// --- Spaced Repetition ---
function computeNextReview(cardProg) {
  let interval;
  if (cardProg.interval === 0) interval = 1;
  else if (cardProg.interval === 1) interval = 3;
  else interval = Math.round(cardProg.interval * cardProg.easeFactor);

  cardProg.interval = interval;
  const now = new Date();
  cardProg.nextReviewAt = new Date(now.getTime() + interval * 86400000).toISOString();

  if (interval > 21) {
    cardProg.status = 'mastered';
  } else {
    cardProg.status = 'reviewing';
  }
}

function gradeCard(progress, cardId, grade) {
  const cp = getCardProgress(progress, cardId);
  cp.totalReviews++;
  cp.lastReviewedAt = new Date().toISOString();

  switch (grade) {
    case 1: // Wrong
      cp.consecutiveCorrect = 0;
      cp.interval = 0;
      cp.easeFactor = Math.max(1.3, cp.easeFactor - 0.2);
      cp.status = 'learning';
      break;
    case 2: // Hard
      cp.consecutiveCorrect = 0;
      cp.easeFactor = Math.max(1.3, cp.easeFactor - 0.15);
      cp.status = 'learning';
      break;
    case 3: // Good
      cp.totalCorrect++;
      cp.consecutiveCorrect++;
      cp.status = 'learning';
      break;
    case 4: // Easy
      cp.totalCorrect++;
      cp.consecutiveCorrect += 2;
      cp.easeFactor = Math.min(3.0, cp.easeFactor + 0.15);
      cp.status = 'learning';
      break;
  }

  let graduated = false;
  if (cp.consecutiveCorrect >= 3) {
    computeNextReview(cp);
    graduated = true;
  }

  return { graduated, cardProgress: cp };
}

function buildActiveCollection(progress, domainIds) {
  const key = domainIds.sort().join(',');
  const now = new Date();

  // Get existing active collection
  let active = progress.activeCollections[key];
  if (active && active.cardIds.length >= ACTIVE_MIN) {
    // Check if any cards in collection need to be removed (graduated ones already removed by grade endpoint)
    return active;
  }

  // Build new or refill collection
  const domainCards = allCards.filter(c => domainIds.includes(c.domain));
  const activeIds = new Set(active ? active.cardIds : []);

  // Categorize available cards
  const learning = [];
  const newExamTip = [];
  const newBasic = [];
  const newIntermediate = [];
  const newAdvanced = [];
  const dueForReview = [];

  for (const card of domainCards) {
    if (activeIds.has(card.id)) continue;
    const cp = progress.cards[card.id];

    if (!cp || cp.status === 'new') {
      if (card.examTip) newExamTip.push(card.id);
      else if (card.difficulty === 'basic') newBasic.push(card.id);
      else if (card.difficulty === 'intermediate') newIntermediate.push(card.id);
      else newAdvanced.push(card.id);
    } else if (cp.status === 'learning') {
      learning.push(card.id);
    } else if ((cp.status === 'reviewing' || cp.status === 'mastered') && cp.nextReviewAt) {
      if (new Date(cp.nextReviewAt) <= now) {
        dueForReview.push(card.id);
      }
    }
  }

  // Priority fill order
  const fillOrder = [...learning, ...newExamTip, ...newBasic, ...newIntermediate, ...newAdvanced, ...dueForReview];

  const currentIds = active ? [...active.cardIds] : [];
  for (const id of fillOrder) {
    if (currentIds.length >= ACTIVE_SIZE) break;
    if (!currentIds.includes(id)) {
      currentIds.push(id);
      // Mark as learning if new
      const cp = getCardProgress(progress, id);
      if (cp.status === 'new') cp.status = 'learning';
      if (cp.status === 'reviewing' || cp.status === 'mastered') {
        // Re-entering review, reset to learning
        cp.status = 'learning';
        cp.consecutiveCorrect = 0;
      }
    }
  }

  // Shuffle
  for (let i = currentIds.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [currentIds[i], currentIds[j]] = [currentIds[j], currentIds[i]];
  }

  active = {
    domainIds,
    cardIds: currentIds,
    currentIndex: 0,
    sessionStats: active?.sessionStats || {
      startedAt: new Date().toISOString(),
      cardsReviewed: 0,
      correct: 0,
      wrong: 0,
      graduated: 0,
      newIntroduced: currentIds.length
    }
  };

  progress.activeCollections[key] = active;
  return active;
}

function backfillOne(progress, domainIds, excludeIds) {
  const now = new Date();
  const domainCards = allCards.filter(c => domainIds.includes(c.domain));
  const exclude = new Set(excludeIds);

  // Priority: exam tips > basic > intermediate > advanced > due reviews
  const candidates = [];
  for (const card of domainCards) {
    if (exclude.has(card.id)) continue;
    const cp = progress.cards[card.id];
    if (!cp || cp.status === 'new') {
      candidates.push({ id: card.id, priority: card.examTip ? 0 : (card.difficulty === 'basic' ? 1 : card.difficulty === 'intermediate' ? 2 : 3) });
    } else if ((cp.status === 'reviewing' || cp.status === 'mastered') && cp.nextReviewAt && new Date(cp.nextReviewAt) <= now) {
      candidates.push({ id: card.id, priority: 4 });
    }
  }

  candidates.sort((a, b) => a.priority - b.priority);
  if (candidates.length === 0) return null;

  const picked = candidates[0].id;
  const cp = getCardProgress(progress, picked);
  if (cp.status === 'new') cp.status = 'learning';
  if (cp.status === 'reviewing' || cp.status === 'mastered') {
    cp.status = 'learning';
    cp.consecutiveCorrect = 0;
  }
  return picked;
}

// --- API Routes ---

// GET /api/domains - Domain list with mastery stats
app.get('/api/domains', (req, res) => {
  const progress = loadProgress();
  const domains = [];

  for (let d = 1; d <= 6; d++) {
    const domainCards = allCards.filter(c => c.domain === d);
    let mastered = 0, reviewing = 0, learning = 0, newCount = 0;

    for (const card of domainCards) {
      const cp = progress.cards[card.id];
      if (!cp || cp.status === 'new') newCount++;
      else if (cp.status === 'learning') learning++;
      else if (cp.status === 'reviewing') reviewing++;
      else if (cp.status === 'mastered') mastered++;
    }

    domains.push({
      id: d,
      name: DOMAIN_NAMES[d],
      total: domainCards.length,
      mastered,
      reviewing,
      learning,
      new: newCount,
      masteryPercent: domainCards.length > 0 ? Math.round((mastered / domainCards.length) * 100) : 0
    });
  }

  res.json({ domains, totalCards: allCards.length });
});

// POST /api/session/start - Create/resume active collection
app.post('/api/session/start', (req, res) => {
  const { domainIds } = req.body;
  if (!domainIds || !Array.isArray(domainIds) || domainIds.length === 0) {
    return res.status(400).json({ error: 'domainIds required' });
  }

  const progress = loadProgress();
  const active = buildActiveCollection(progress, domainIds);
  saveProgress(progress);

  const cards = active.cardIds.map(id => {
    const card = allCards.find(c => c.id === id);
    const cp = progress.cards[id];
    return { ...card, progress: cp };
  });

  res.json({
    cards,
    currentIndex: active.currentIndex,
    sessionStats: active.sessionStats,
    totalInDomains: allCards.filter(c => domainIds.includes(c.domain)).length
  });
});

// POST /api/session/grade - Grade a card
app.post('/api/session/grade', (req, res) => {
  const { cardId, grade, domainIds } = req.body;
  if (!cardId || !grade || !domainIds) {
    return res.status(400).json({ error: 'cardId, grade, and domainIds required' });
  }

  const progress = loadProgress();
  const key = domainIds.sort().join(',');
  const active = progress.activeCollections[key];

  if (!active) {
    return res.status(400).json({ error: 'No active session' });
  }

  const { graduated, cardProgress } = gradeCard(progress, cardId, grade);

  // Update session stats
  active.sessionStats.cardsReviewed++;
  if (grade >= 3) active.sessionStats.correct++;
  else active.sessionStats.wrong++;

  let backfilledCard = null;

  if (graduated) {
    active.sessionStats.graduated++;
    // Remove graduated card from active collection
    const idx = active.cardIds.indexOf(cardId);
    if (idx !== -1) {
      active.cardIds.splice(idx, 1);
    }
    // Backfill
    const newId = backfillOne(progress, domainIds, active.cardIds);
    if (newId) {
      active.cardIds.push(newId);
      active.sessionStats.newIntroduced++;
      const newCard = allCards.find(c => c.id === newId);
      backfilledCard = { ...newCard, progress: progress.cards[newId] };
    }
  }

  // Advance index
  if (active.cardIds.length > 0) {
    active.currentIndex = active.currentIndex % active.cardIds.length;
  }

  saveProgress(progress);

  res.json({
    graduated,
    cardProgress,
    backfilledCard,
    remainingCards: active.cardIds.length,
    sessionStats: active.sessionStats
  });
});

// POST /api/session/end - End session, record summary
app.post('/api/session/end', (req, res) => {
  const { domainIds } = req.body;
  const progress = loadProgress();
  const key = domainIds.sort().join(',');
  const active = progress.activeCollections[key];

  if (!active) {
    return res.json({ summary: null });
  }

  const summary = {
    ...active.sessionStats,
    endedAt: new Date().toISOString(),
    domainIds,
    accuracy: active.sessionStats.cardsReviewed > 0
      ? Math.round((active.sessionStats.correct / active.sessionStats.cardsReviewed) * 100)
      : 0
  };

  // Save to session history
  if (!progress.sessions) progress.sessions = [];
  progress.sessions.push(summary);

  // Reset collection for fresh start next time
  delete progress.activeCollections[key];

  saveProgress(progress);
  res.json({ summary });
});

// GET /api/dashboard - Full progress stats
app.get('/api/dashboard', (req, res) => {
  const progress = loadProgress();

  let totalMastered = 0, totalReviewing = 0, totalLearning = 0, totalNew = 0;
  const domainStats = {};
  const weakAreas = [];

  for (let d = 1; d <= 6; d++) {
    const domainCards = allCards.filter(c => c.domain === d);
    let mastered = 0, reviewing = 0, learning = 0, newCount = 0;
    let domainWrong = 0, domainReviews = 0;

    for (const card of domainCards) {
      const cp = progress.cards[card.id];
      if (!cp || cp.status === 'new') newCount++;
      else if (cp.status === 'learning') learning++;
      else if (cp.status === 'reviewing') reviewing++;
      else if (cp.status === 'mastered') mastered++;

      if (cp) {
        domainReviews += cp.totalReviews;
        domainWrong += (cp.totalReviews - cp.totalCorrect);
      }
    }

    totalMastered += mastered;
    totalReviewing += reviewing;
    totalLearning += learning;
    totalNew += newCount;

    domainStats[d] = {
      id: d,
      name: DOMAIN_NAMES[d],
      total: domainCards.length,
      mastered,
      reviewing,
      learning,
      new: newCount,
      masteryPercent: domainCards.length > 0 ? Math.round((mastered / domainCards.length) * 100) : 0
    };

    if (domainReviews > 0 && (domainWrong / domainReviews) > 0.3) {
      weakAreas.push({ domain: d, name: DOMAIN_NAMES[d], errorRate: Math.round((domainWrong / domainReviews) * 100) });
    }
  }

  // Find individual weak cards
  const weakCards = [];
  for (const [cardId, cp] of Object.entries(progress.cards)) {
    if (cp.totalReviews >= 3 && (cp.totalCorrect / cp.totalReviews) < 0.5) {
      const card = allCards.find(c => c.id === cardId);
      if (card) {
        weakCards.push({
          id: cardId,
          question: card.question,
          domain: card.domain,
          accuracy: Math.round((cp.totalCorrect / cp.totalReviews) * 100)
        });
      }
    }
  }
  weakCards.sort((a, b) => a.accuracy - b.accuracy);

  const total = allCards.length;
  const sessions = progress.sessions || [];
  const recentSessions = sessions.slice(-10).reverse();

  // Streak calculation
  let currentStreak = 0;
  const today = new Date().toDateString();
  const sessionDates = [...new Set(sessions.map(s => new Date(s.startedAt).toDateString()))].sort().reverse();
  for (let i = 0; i < sessionDates.length; i++) {
    const expected = new Date();
    expected.setDate(expected.getDate() - i);
    if (sessionDates[i] === expected.toDateString()) {
      currentStreak++;
    } else {
      break;
    }
  }

  res.json({
    total,
    mastered: totalMastered,
    reviewing: totalReviewing,
    learning: totalLearning,
    new: totalNew,
    overallMastery: total > 0 ? Math.round((totalMastered / total) * 100) : 0,
    domainStats,
    weakAreas,
    weakCards: weakCards.slice(0, 10),
    recentSessions,
    currentStreak,
    totalSessions: sessions.length
  });
});

// POST /api/progress/reset
app.post('/api/progress/reset', (req, res) => {
  const fresh = { cards: {}, sessions: [], activeCollections: {} };
  saveProgress(fresh);
  res.json({ success: true });
});

app.listen(PORT, () => {
  console.log(`AZ-900 Flashcard app running at http://localhost:${PORT}`);
});
