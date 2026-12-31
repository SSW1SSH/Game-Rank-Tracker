import { db } from './data.js';
import { GAMES } from './config.js';
import { score } from './ranks.js';
import { viewFriend } from './friend-view.js';

const $ = id => document.getElementById(id);
const say = text => $('message').textContent = text;
const el = (tag, text = '') => Object.assign(document.createElement(tag), { textContent: text });

async function rpc(name, args) {
  const { data, error } = await db.rpc(name, args);
  if (error) say(error.message);
  return error ? null : data;
}

function button(text, action) {
  const b = el('button', text);
  b.type = 'button';
  b.className = 'small';
  b.onclick = action;
  return b;
}

let shown = null; // id of the friend whose comparison is open

async function toggleComparison(friend) {
  shown = shown === friend.id ? null : friend.id;
  $('comparison').replaceChildren();
  if (shown) await compare(friend);
  await list();
}

async function openView(friend) {
  try {
    say('');
    await viewFriend(friend);
    if (!wide.matches) show(false); // the panel would cover the view
  } catch (error) {
    say(error.message);
  }
}

async function change(name, id) {
  shown = null;
  await rpc(name, { other: id });
  $('comparison').replaceChildren();
  await list();
}

async function loadFeed() {
  const updates = await rpc('friend_feed');
  if (!updates) return;
  const cards = updates.filter(u => GAMES[u.game]).map(u => {
    const { accent, icon, ladder, rating } = GAMES[u.game];
    const card = el('article');
    card.style.borderColor = accent;
    const title = el('h3');
    title.append(Object.assign(el('img'), { src: icon, alt: u.game }), el('span', u.username));
    const rank = [u.rank_tier, u.division,
      !ladder && u.rating_value !== null && `${u.rating_value} ${rating ?? ''}`];
    card.append(title,
      el('p', `${u.queue}: ${rank.filter(Boolean).join(' ')}`),
      el('small', new Date(u.captured_at).toLocaleDateString()));
    return card;
  });
  $('feed').replaceChildren(...(cards.length ? cards : ['No updates from friends yet.']));
}

async function list() {
  loadFeed();
  const friends = await rpc('my_friends');
  if (!friends) return [];
  $('friendList').replaceChildren(...friends.map(f => {
    const row = el('p');
    const status = f.accepted ? '' : f.incoming ? ' wants to be friends' : ' (request sent)';
    row.append(el('span', f.username + status));
    if (f.accepted) row.append(button('View', () => openView(f)), button(shown === f.id ? 'Hide' : 'Compare', () => toggleComparison(f)));
    else if (f.incoming) row.append(button('Accept', () => change('accept_friend', f.id)));
    row.append(button(f.accepted ? 'Remove' : f.incoming ? 'Decline' : 'Cancel', () => {
      if (!f.accepted || window.confirm(`Remove ${f.username}?`)) change('remove_friend', f.id);
    }));
    return row;
  }));
  if (!friends.length) $('friendList').textContent = 'No friends yet. Add one by username.';
  const waiting = friends.filter(f => !f.accepted && f.incoming).length;
  $('friendsTab').textContent = waiting ? `👥 Friends (${waiting})` : '👥 Friends';
  return friends;
}

// Each player's best rank for every game, queue and season, newest season first.
async function compare(friend) {
  const rows = await rpc('compare_ranks', { other: friend.id });
  if (!rows) return;
  rows.sort((a, b) => b.starts_at.localeCompare(a.starts_at));
  const tables = new Map();
  for (const r of rows) {
    if (!GAMES[r.game] || score(r, r.game) === null) continue;
    const title = `${r.game}: ${r.queue}`;
    if (!tables.has(title)) tables.set(title, new Map());
    const seasons = tables.get(title);
    if (!seasons.has(r.season)) seasons.set(r.season, {});
    const pair = seasons.get(r.season);
    const who = r.mine ? 'me' : 'them';
    if (!pair[who] || score(r, r.game) > score(pair[who], r.game)) pair[who] = r;
  }

  const show = (r, other) => {
    if (!r) return '—';
    const text = GAMES[r.game].ladder || r.rank_tier
      ? [r.rank_tier, r.division].filter(Boolean).join(' ') : '';
    const rating = !GAMES[r.game].ladder && r.rating_value !== null ? `${r.rating_value}` : '';
    const ahead = other && score(r, r.game) > score(other, r.game) ? ' ★' : '';
    return [text, rating].filter(Boolean).join(', ') + ahead;
  };
  const line = (cells, tag = 'td') => {
    const tr = el('tr');
    tr.append(...cells.map(c => el(tag, c)));
    return tr;
  };

  $('comparison').replaceChildren(el('h2', `You and ${friend.username}`),
    ...[...tables].flatMap(([title, seasons]) => {
      const table = el('table');
      table.append(line(['Season', 'You', friend.username], 'th'),
        ...[...seasons].map(([season, p]) => line([season, show(p.me, p.them), show(p.them, p.me)])));
      return [el('h3', title), table];
    }));
  if (!tables.size) $('comparison').append(el('p', 'No ranks to compare yet.'));
}

// The panel starts open on wide screens for people with friends or requests.
const wide = window.matchMedia('(min-width:76rem)');

function show(open) {
  $('friends').hidden = !open;
  $('friendsTab').setAttribute('aria-expanded', open);
}

function toggle() {
  const open = $('friends').hidden;
  localStorage.setItem('friendsOpen', open ? '1' : '0');
  show(open);
  if (open) list();
}

$('friendsTab').onclick = toggle;
$('addFriend').onsubmit = async event => {
  event.preventDefault();
  const result = await rpc('send_friend_request', { name: $('friendName').value.trim() });
  if (result === null) return;
  say(result);
  $('addFriend').reset();
  list();
};

let loaded = false;
db.auth.onAuthStateChange((event, session) => {
  if (!session || loaded) return;
  loaded = true;
  // Run after Supabase has finished handling the sign-in.
  setTimeout(async () => {
    $('friendsTab').hidden = false;
    const friends = await list();
    const saved = localStorage.getItem('friendsOpen');
    show(saved ? saved === '1' : wide.matches && friends.length > 0);
  });
});
