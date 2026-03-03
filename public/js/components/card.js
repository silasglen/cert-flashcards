export function createFlipCard(card) {
  const el = document.createElement('div');
  el.className = 'flip-card';
  el.innerHTML = `
    <div class="flip-card-inner">
      <div class="flip-card-front">
        <div class="card-meta">
          <span class="card-domain">${card.domainName}</span>
          ${card.examTip ? '<span class="card-exam-tip">Exam Tip</span>' : ''}
          <span class="card-difficulty card-difficulty--${card.difficulty}">${card.difficulty}</span>
        </div>
        <div class="card-content">
          <p class="card-question">${card.question}</p>
        </div>
        <div class="card-hint">Click or press Space to reveal</div>
      </div>
      <div class="flip-card-back">
        <div class="card-meta">
          <span class="card-domain">${card.domainName}</span>
          <span class="card-subcategory">${card.subcategory}</span>
        </div>
        <div class="card-content">
          <p class="card-answer">${card.answer}</p>
        </div>
      </div>
    </div>
  `;

  let flipped = false;
  const inner = el.querySelector('.flip-card-inner');

  function flip() {
    if (!flipped) {
      flipped = true;
      inner.classList.add('flipped');
      el.dispatchEvent(new CustomEvent('flipped'));
    }
  }

  el.addEventListener('click', flip);
  el.flip = flip;
  el.isFlipped = () => flipped;

  return el;
}
