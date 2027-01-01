import { db } from './data.js';
import { GAMES } from './config.js';

const $ = id => document.getElementById(id);
const list = text => text.split(/[,\n]/).map(s => s.trim()).filter(Boolean);
let games = [];

const current = () => games.find(g => g.id == $('game').value);

function say(text, kind = '') {
  const el = $('message');
  el.textContent = text;
  el.className = `status ${kind}`.trim();
}

async function busy(button, action) {
  if (button) button.disabled = true;
  try {
    await action();
  } catch (error) {
    say(error?.message ?? 'Something went wrong.', 'error');
  } finally {
    if (button) button.disabled = false;
  }
}

async function rpc(name, args) {
  const { data, error } = await db.rpc(name, args);
  if (error) throw error;
  return data;
}

function syncColor(inputId, labelId, onChange) {
  const val = $(inputId).value;
  $(labelId).textContent = val.toLowerCase();
  if (onChange) onChange(val);
}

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

function showGame() {
  const g = current();
  const c = g?.config ?? {};
  const accent = c.accent ?? '#7c5cff';

  $('name').value = g?.name ?? '';
  $('accent').value = accent;
  $('accentHex').textContent = accent.toLowerCase();
  if (!$('editPane').hidden) {
    $('editCard').style.setProperty('--card-accent', accent);
  }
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

function readGamePayload(ids, existingTextColor = '#ffffff') {
  const name = $(ids.name).value.trim();
  const accent = $(ids.accent).value;
  const icon = $(ids.icon).value.trim();
  const rating = $(ids.rating).value.trim();
  const tiers = list($(ids.tiers).value);
  const rawDivisions = list($(ids.divisions).value);
  const divisions = rawDivisions.map(Number).filter(Number.isFinite);
  const noDivision = list($(ids.noDivision).value);
  const queues = list($(ids.queues).value);

  if (!name) throw new Error('Enter a game name.');
  if (!icon) throw new Error('Enter an icon file path.');
  if (!queues.length) throw new Error('Enter at least one queue.');
  if (!rating && !tiers.length) throw new Error('A ranks-only game needs at least one rank.');
  if (divisions.length !== rawDivisions.length) {
    throw new Error('Divisions must be numbers separated by commas (e.g. 4,3,2,1).');
  }

  return {
    game_name: name,
    config: {
      accent,
      text: existingTextColor,
      icon,
      ladder: !rating,
      rating,
      tiers,
      divisions,
      noDivision
    },
    queue_names: queues
  };
}

async function load(selected) {
  const data = await rpc('admin_overview');
  games = data.games ?? [];
  const users = data.users ?? [];

  $('gameCount').textContent = games.length;
  $('count').textContent = users.length;
  $('userBadge').textContent = `${users.length} total`;

  $('game').replaceChildren(...games.map(g => new Option(g.name, g.id)));
  const match = games.find(g => g.name === selected);
  if (match) $('game').value = match.id;
  showGame();

  const needsImport = games.some(g => !g.config?.tiers && GAMES[g.name]);
  $('import').hidden = !needsImport;

  const date = value => value ? new Date(value).toLocaleDateString() : '—';
  const thead = document.createElement('thead');
  thead.append(row(['Username', 'Email', 'Joined', 'Last sign-in'], 'th'));
  const tbody = document.createElement('tbody');
  tbody.append(...users.map(u => row([u.username ?? '—', u.email ?? '—', date(u.joined), date(u.seen)])));
  $('users').replaceChildren(thead, tbody);

  $('panel').hidden = false;
}

// Navigation & mode tabs
$('backBtn').onclick = () => { location.href = 'index.html'; };
$('tabEdit').onclick = () => setMode('edit');
$('tabAdd').onclick = () => setMode('add');

$('game').onchange = () => {
  say('');
  showGame();
};

// Live accent colour previews
$('accent').oninput = () =>
  syncColor('accent', 'accentHex', val => {
    if (!$('editPane').hidden) $('editCard').style.setProperty('--card-accent', val);
  });

$('newAccent').oninput = () =>
  syncColor('newAccent', 'newAccentHex', val => {
    if (!$('addPane').hidden) $('editCard').style.setProperty('--card-accent', val);
  });

$('resetNewGame').onclick = () => {
  requestAnimationFrame(() =>
    syncColor('newAccent', 'newAccentHex', val => {
      if (!$('addPane').hidden) $('editCard').style.setProperty('--card-accent', val);
    })
  );
};

// Edit existing game
$('gameForm').onsubmit = event => {
  event.preventDefault();
  const g = current();
  if (!g) return;

  busy(event.submitter, async () => {
    const payload = readGamePayload({
      name: 'name',
      accent: 'accent',
      icon: 'iconPath',
      rating: 'rating',
      tiers: 'tiers',
      divisions: 'divisions',
      noDivision: 'noDivision',
      queues: 'queues'
    }, g.config?.text ?? '#ffffff');

    const oldTiers = g.config?.tiers ?? [];
    if (
      oldTiers.some(t => !payload.config.tiers.includes(t)) &&
      !confirm('You removed or renamed a rank. Old entries using it will drop off graphs. Save anyway?')
    ) {
      return;
    }

    await rpc('admin_save_game', { game: g.id, ...payload });
    await load(payload.game_name);
    say(`Saved changes to ${payload.game_name}.`, 'ok');
  });
};

// Add a new game
$('newGameForm').onsubmit = event => {
  event.preventDefault();

  busy(event.submitter, async () => {
    const payload = readGamePayload({
      name: 'newName',
      accent: 'newAccent',
      icon: 'newIconPath',
      rating: 'newRating',
      tiers: 'newTiers',
      divisions: 'newDivisions',
      noDivision: 'newNoDivision',
      queues: 'newQueues'
    });

    if (games.some(g => g.name.toLowerCase() === payload.game_name.toLowerCase())) {
      return say(`"${payload.game_name}" already exists. Switch to Edit to update it.`, 'error');
    }

    await rpc('admin_save_game', { game: null, ...payload });
    $('newGameForm').reset();
    syncColor('newAccent', 'newAccentHex');
    await load(payload.game_name);
    setMode('edit');
    say(`Added "${payload.game_name}" and started Season 1.`, 'ok');
  });
};

// Start a new season
$('seasonForm').onsubmit = event => {
  event.preventDefault();
  const g = current();
  if (!g) return;
  const label = $('season').value.trim();
  if (!label) return say('Enter a new season name.', 'error');
  if (!confirm(`End "${g.season ?? 'none'}" and start "${label}" for ${g.name}?`)) return;

  busy(event.submitter, async () => {
    await rpc('admin_new_season', { game: g.id, season_label: label });
    $('seasonForm').reset();
    await load(g.name);
    say(`Started "${label}" for ${g.name}.`, 'ok');
  });
};

// One-time import from config.js
$('import').onclick = () => {
  busy($('import'), async () => {
    const toImport = games.filter(g => !g.config?.tiers && GAMES[g.name]);
    for (const g of toImport) {
      await rpc('admin_save_game', {
        game: g.id,
        game_name: g.name,
        config: { divisions: [], noDivision: [], tiers: [], ...GAMES[g.name] },
        queue_names: g.queues ?? []
      });
    }
    await load();
    say('Settings imported from config.js.', 'ok');
  });
};

// Initial session check and load
busy(null, async () => {
  const { data, error } = await db.auth.getSession();
  if (error) throw error;
  if (!data.session) {
    say('Sign in on the tracker first, then reload this page.', 'error');
    return;
  }
  await load();
  setMode('edit');
});
