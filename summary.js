import { GAMES } from './config.js';
import { score, day } from './ranks.js';

// One card per game the person has logged, with the best entry in each queue.
export function renderSummary(box, queues, entries) {
  const cards = Object.entries(GAMES).flatMap(([game, settings]) => {
    const lines = queues.filter(q => q.games.name === game).flatMap(q => {
      const best = entries
        .filter(r => r.queue_id === q.id && score(r, game) !== null)
        .sort((a, b) => score(b, game) - score(a, game))[0];
      if (!best) return [];
      const parts = [best.rank_tier, best.division && `division ${best.division}`,
        !settings.ladder && best.rating_value !== null && `${settings.rating} ${best.rating_value}`,
        `on ${day(best)}`];
      const line = document.createElement('p');
      line.textContent = `${q.slug}: ${parts.filter(Boolean).join(', ')}`;
      return [line];
    });
    if (!lines.length) return [];

    const card = document.createElement('article');
    card.style.borderColor = settings.accent;
    const title = document.createElement('h3');
    const icon = Object.assign(document.createElement('img'), { src: settings.icon, alt: '' });
    title.append(icon, game);
    card.append(title, ...lines);
    return [card];
  });
  box.replaceChildren(...(cards.length ? cards : ['No ranks logged this season yet.']));
}
