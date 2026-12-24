import { GAMES } from './config.js';
import { score, day } from './ranks.js';

const charts = {};

function draw(id, rows, datasets, options = {}) {
  charts[id]?.destroy();
  const canvas = document.getElementById(id);
  canvas.hidden = !rows.length;
  if (rows.length) {
    charts[id] = new Chart(canvas, { type: 'line', data: { labels: rows.map(day), datasets }, options });
  }
}

export function drawRankChart(entries, game) {
  const { ladder, tiers, accent } = GAMES[game];
  const rows = entries.filter(r => score(r, game) !== null).reverse();
  draw('chart', rows,
    [{ label: ladder ? 'Rank' : 'Rating', data: rows.map(r => score(r, game)),
       borderColor: accent, backgroundColor: accent + '33', fill: true, tension: 0.3 }],
    ladder ? {
      scales: { y: { ticks: { stepSize: 1, callback: v => v % 10 === 0 ? tiers[v / 10] ?? '' : '' } } },
      plugins: { tooltip: { callbacks: {
        label: c => `${rows[c.dataIndex].rank_tier} ${rows[c.dataIndex].division ?? ''}` } } }
    } : {});
}

// Win rate over the most recent sessions that add up to at least 20 matches.
export function drawWinChart(entries, game) {
  const rows = entries.filter(r => r.wins + r.losses > 0).reverse();
  const points = rows.map((_, i) => {
    let wins = 0, played = 0;
    for (let j = i; j >= 0 && played < 20; j--) {
      wins += rows[j].wins;
      played += rows[j].wins + rows[j].losses;
    }
    return { rate: Math.round(100 * wins / played), played };
  });
  draw('winChart', rows, [
    { label: 'Recent win rate %', data: points.map(p => p.rate), borderColor: GAMES[game].accent, tension: 0.3 },
    { label: '50%', data: rows.map(() => 50), borderColor: '#a4abc8', borderDash: [6, 6], pointRadius: 0 }
  ], {
    scales: { y: { min: 0, max: 100 } },
    plugins: { tooltip: { callbacks: {
      afterLabel: c => c.datasetIndex === 0 ? `${points[c.dataIndex].played} matches` : '' } } }
  });
}
