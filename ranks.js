import { GAMES } from './config.js';

// A number that orders ranks, used by the graph and "Highest ranks".
export function score(entry, game) {
  const { ladder, tiers, divisions } = GAMES[game];
  if (!ladder) return entry.rating_value === null ? null : Number(entry.rating_value);
  const tier = tiers.findIndex(t => t.toLowerCase() === entry.rank_tier?.trim().toLowerCase());
  if (tier < 0) return null;
  const d = Number(entry.division);
  return tier * 10 + (divisions.includes(d) ? divisions.length + 1 - d : 0);
}

export const day = entry => new Date(entry.captured_at).toLocaleDateString();

export function renderRanks(box, queues, entries, highest) {
  const lines = queues.flatMap(q => {
    const game = q.games.name;
    let rows = entries.filter(r => r.queue_id === q.id);
    if (highest) {
      rows = rows.filter(r => score(r, game) !== null)
        .sort((a, b) => score(b, game) - score(a, game));
    }
    const r = rows[0];
    if (!r) return [];
    const parts = [r.rank_tier, r.division && `division ${r.division}`,
      !GAMES[game].ladder && r.rating_value !== null && `rating ${r.rating_value}`,
      `logged ${day(r)}`];
    const line = document.createElement('p');
    line.textContent = `${game}, ${q.slug}: ${parts.filter(Boolean).join(', ')}`;
    return [line];
  });
  box.replaceChildren(...(lines.length ? lines : ['No ranks to show yet.']));
}
