import { db, loadQueues } from './data.js';
import { GAMES } from './config.js';
import { renderRanks } from './ranks.js';
import { renderSummary } from './summary.js';
import { drawRankChart } from './charts.js';

const $ = id => document.getElementById(id);
const style = document.documentElement.style;
let queues = [];
let entries = [];
let ownColours = null;

function showQueue() {
  const q = queues.find(x => x.id == $('friendQueue').value);
  if (!q) return;
  const game = GAMES[q.games.name];
  style.setProperty('--accent', game.accent);
  style.setProperty('--button-text', game.text ?? '#ffffff');
  drawRankChart(entries.filter(r => r.queue_id === q.id), q.games.name, 'friendChart');
}

export async function viewFriend(friend) {
  const [all, result] = await Promise.all([loadQueues(), db.rpc('friend_entries', { other: friend.id })]);
  if (result.error) throw result.error;
  entries = result.data;
  queues = all.filter(q => GAMES[q.games.name] && entries.some(r => r.queue_id === q.id));
  ownColours ??= [style.getPropertyValue('--accent'), style.getPropertyValue('--button-text')];

  $('app').hidden = true;
  $('friendView').hidden = false;
  $('friendTitle').textContent = `${friend.username}’s ranks`;
  $('friendQueue').replaceChildren(...queues.map(q => new Option(`${q.games.name}: ${q.slug}`, q.id)));
  $('friendQueue').hidden = $('friendChart').hidden = !queues.length;
  renderSummary($('friendBest'), queues, entries);
  renderRanks($('friendLatest'), queues, entries, false);
  showQueue();
}

$('friendQueue').onchange = showQueue;
$('closeFriendView').onclick = () => {
  $('friendView').hidden = true;
  $('app').hidden = false;
  style.setProperty('--accent', ownColours[0]);
  style.setProperty('--button-text', ownColours[1]);
  ownColours = null;
};
