import { db } from './data.js';
import { GAMES } from './config.js';

const $ = id => document.getElementById(id);
const say = text => $('message').textContent = text;
const list = text => text.split(/[,\n]/).map(s => s.trim()).filter(Boolean);
let games = [];

const current = () => games.find(g => g.id == $('game').value);

async function rpc(name, args) {
  const { data, error } = await db.rpc(name, args);
  if (error) { say(error.message); throw error; }
  return data;
}

function showGame() {
  const g = current();
  const c = g?.config ?? {};
  $('name').value = g?.name ?? '';
  $('accent').value = c.accent ?? '#7c5cff';
  $('iconPath').value = c.icon ?? '';
  $('rating').value = c.rating ?? '';
  $('tiers').value = (c.tiers ?? []).join('\n');
  $('divisions').value = (c.divisions ?? []).join(',');
  $('noDivision').value = (c.noDivision ?? []).join(', ');
  $('queues').value = (g?.queues ?? []).join(', ');
  $('seasonBox').hidden = !g;
  $('current').textContent = g?.season ?? 'none';
}

function row(cells, tag = 'td') {
  const tr = document.createElement('tr');
  tr.append(...cells.map(text => Object.assign(document.createElement(tag), { textContent: text })));
  return tr;
}

async function load(selected) {
  const data = await rpc('admin_overview');
  games = data.games;
  $('game').replaceChildren(...games.map(g => new Option(g.name, g.id)), new Option('➕ Add a new game', ''));
  const match = games.find(g => g.name === selected);
  if (match) $('game').value = match.id;
  showGame();
  $('import').hidden = !games.some(g => !g.config.tiers && GAMES[g.name]);
  const date = value => value ? new Date(value).toLocaleDateString() : '—';
  $('count').textContent = data.users.length;
  $('users').replaceChildren(row(['Username', 'Email', 'Joined', 'Last sign-in'], 'th'),
    ...data.users.map(u => row([u.username ?? '—', u.email, date(u.joined), date(u.seen)])));
  $('panel').hidden = false;
}

$('game').onchange = () => { say(''); showGame(); };

$('gameForm').onsubmit = async event => {
  event.preventDefault();
  const g = current();
  const old = g?.config.tiers ?? [];
  const tiers = list($('tiers').value);
  if (old.some(t => !tiers.includes(t)) &&
      !confirm('You removed or renamed a rank. Old entries using it will drop off graphs. Save anyway?')) return;
  const accent = $('accent').value;
  const rating = $('rating').value.trim();
  const name = $('name').value.trim();
  await rpc('admin_save_game', {
    game: g?.id ?? null,
    game_name: name,
    config: { accent, text: g?.config.text ?? '#ffffff', icon: $('iconPath').value.trim(),
      ladder: !rating, rating, tiers,
      divisions: list($('divisions').value).map(Number), noDivision: list($('noDivision').value) },
    queue_names: list($('queues').value)
  });
  await load(name);
  setMode('edit');
  say(`Added "${payload.game_name}"`, 'ok');
};

$('seasonForm').onsubmit = async event => {
  event.preventDefault();
  const g = current();
  const label = $('season').value.trim();
  if (!confirm(`End "${g.season}" and start "${label}" for ${g.name}?`)) return;
  await rpc('admin_new_season', { game: g.id, season_label: label });
  $('seasonForm').reset();
  await load(g.name);
  say('New season started');
};

$('import').onclick = async () => {
  for (const g of games.filter(g => !g.config.tiers && GAMES[g.name])) {
    await rpc('admin_save_game', { game: g.id, game_name: g.name,
      config: { divisions: [], noDivision: [], tiers: [], ...GAMES[g.name] }, queue_names: g.queues ?? [] });
  }
  await load();
  say('Settings imported');
};

function setMode(mode) {
  const adding = mode === 'add';
  $('editPane').hidden = adding;
  $('addPane').hidden = !adding;
  $('tabEdit').setAttribute('aria-selected', String(!adding));
  $('tabAdd').setAttribute('aria-selected', String(adding));
  $('gamePanelTitle').textContent = adding ? 'Add a new game' : 'Edit existing game';

  const color = adding ? $('newAccent').value : $('accent').value;
  $('editCard').style.setProperty('--card-accent', color);
  say('');
}

$('newAccent').oninput = () =>
  syncColor('newAccent', 'newAccentHex', val => {
    if (!$('addPane').hidden) $('editCard').style.setProperty('--card-accent', val);
  });

$('tabEdit').onclick = () => setMode('edit');
$('tabAdd').onclick = () => setMode('add');

const { data } = await db.auth.getSession();
if (!data.session) say('Sign in on the tracker first, then reload this page.');
else load().then(() => say('')).catch(() => {});
