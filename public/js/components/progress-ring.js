export function createProgressRing(percent, size = 80, strokeWidth = 6, color = '#6366f1') {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (percent / 100) * circumference;

  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('width', size);
  svg.setAttribute('height', size);
  svg.setAttribute('class', 'progress-ring');
  svg.innerHTML = `
    <circle
      cx="${size / 2}" cy="${size / 2}" r="${radius}"
      fill="none" stroke="#1e2030" stroke-width="${strokeWidth}"
    />
    <circle
      cx="${size / 2}" cy="${size / 2}" r="${radius}"
      fill="none" stroke="${color}" stroke-width="${strokeWidth}"
      stroke-linecap="round"
      stroke-dasharray="${circumference}"
      stroke-dashoffset="${offset}"
      transform="rotate(-90 ${size / 2} ${size / 2})"
      class="progress-ring__circle"
    />
    <text x="50%" y="50%" text-anchor="middle" dy=".35em"
      fill="#e2e8f0" font-size="${size * 0.22}px" font-weight="600">
      ${percent}%
    </text>
  `;

  return svg;
}
