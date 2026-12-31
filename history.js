import { db } from './data.js';
import { GAMES } from './config.js';
import { score } from './ranks.js';

const $ = id => document.getElementById(id);
const charts = {};
let latest = 0;

function bars(id, labels, values, accent, options) {
  charts[id]?.destroy();
  $(id).hidden = !labels.length;
  if (!labels.length) return;
  charts[id] = new Chart($(id), {
    type: 'bar',
    data: { labels, datasets: [{ data: values, backgroundColor: accent, borderRadius: 6, maxBarThickness: 60 }] },
    options: { ...options, plugins: { legend: { display: false }, ...options.plugins } }
  });
}

// Every season for one queue, oldest first.
export async function renderHistory(queue) {
  const request = ++latest;
  const { data, error } = await db.from('rank_snapshots')
    .select('rank_tier, division, rating_value, wins, losses, seasons!inner(label, starts_at)')
    .eq('queue_id', queue.id)
    .is('voided_at', null)
    .order('captured_at', { ascending: false });
  if (request !== latest) return; // the person has already switched queue
  if (error) { $('message').textContent = error.message; return; }

  const game = queue.games.name;
  const { accent, ladder, tiers } = GAMES[game];
  data.sort((a, b) => a.seasons.starts_at.localeCompare(b.seasons.starts_at));
  const seasons = new Map();
  for (const r of data) {
    const s = seasons.get(r.seasons.label) ?? { best: null, wins: 0, played: 0 };
    if (score(r, game) !== null && (!s.best || score(r, game) > score(s.best, game))) s.best = r;
    s.wins += r.wins ?? 0;
    s.played += (r.wins ?? 0) + (r.losses ?? 0);
    seasons.set(r.seasons.label, s);
  }

  const name = r => (ladder ? [r.rank_tier, r.division] : [r.rank_tier, r.division, r.rating_value])
    .filter(Boolean).join(' ');
  const peaks = [...seasons].filter(([, s]) => s.best);
  bars('peakChart', peaks.map(([label]) => label), peaks.map(([, s]) => score(s.best, game)), accent, {
    scales: { y: { beginAtZero: true, ticks: ladder
      ? { stepSize: 1, callback: v => v % 10 === 0 ? tiers[v / 10] ?? '' : '' } : {} } },
    plugins: { tooltip: { callbacks: { label: c => name(peaks[c.dataIndex][1].best) } } }
  });
  $('peakList').replaceChildren(...peaks.map(([label, s]) =>
    Object.assign(document.createElement('p'), { textContent: `${label}: ${name(s.best)}` })));

  const played = [...seasons].filter(([, s]) => s.played);
  bars('seasonWinChart', played.map(([label]) => label),
    played.map(([, s]) => Math.round(100 * s.wins / s.played)), accent, {
      scales: { y: { min: 0, max: 100 } },
      plugins: { tooltip: { callbacks: { label: c => `${c.raw}% of ${played[c.dataIndex][1].played} matches` } } }
    });
}
