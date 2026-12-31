import './games.js';
import { GAMES } from './config.js';
import { db, loadQueues, loadEntries, saveEntry, voidEntry } from './data.js';
import { renderRanks } from './ranks.js';
import { drawRankChart, drawWinChart } from './charts.js';
import { showProfile } from './profile.js';
import { renderHistory } from './history.js';
import { renderSummary } from './summary.js';

const $ = id => document.getElementById(id);
const say = text => $('message').textContent = text;
let queues = [];
let entries = [];

const queue = () => queues.find(q => q.id == $('queue').value);
const mine = () => entries.filter(r => r.queue_id === queue().id);

// A row holds either a rank or a set of match results.
const isRank = r => Boolean(r.rank_tier) || r.rating_value !== null;
const isMatch = r => !isRank(r) && r.wins + r.losses > 0;

// Runs an action with its button disabled, and shows any error.
async function busy(button, action) {
  if (button) button.disabled = true;
  try { await action(); }
  catch (error) { say(error.message); }
  finally { if (button) button.disabled = false; }
}

function fill(id, label, values) {
  $(id).replaceChildren(new Option(label, ''), ...values.map(v => new Option(v, v)));
  $(id).hidden = !values.length;
}

function fillDivisions() {
  const game = GAMES[queue().games.name];
  const tier = $('tier').value;
  fill('division', 'Choose division', tier && !game.noDivision.includes(tier) ? game.divisions : []);
}

function render() {
  const name = queue().games.name;
  drawRankChart(mine(), name);
  drawWinChart(mine(), name);
  renderHistory(queue());
  renderRanks($('latest'), queues, entries.filter(isRank), false);
  renderSummary($('summaryCards'), queues, entries);
  $('undo').hidden = !mine().some(isRank);
  $('undoMatches').hidden = !mine().some(isMatch);
}

function pickButton(q, pressed, content) {
  const button = document.createElement('button');
  button.type = 'button';
  button.setAttribute('aria-pressed', pressed);
  button.append(...content);
  button.onclick = () => {
    $('queue').value = q.id;
    say('');
    selectQueue();
  };
  return button;
}

// Draws the game icons, plus queue buttons when a game has more than one.
function renderPicker() {
  const current = queue();
  const games = [...new Set(queues.map(q => q.games.name))];
  $('games').replaceChildren(...games.map(name => {
    const same = name === current.games.name;
    const q = same ? current : queues.find(x => x.games.name === name);
    const icon = Object.assign(document.createElement('img'), { src: GAMES[name].icon, alt: '' });
    const label = Object.assign(document.createElement('span'), { textContent: name });
    return pickButton(q, same, [icon, label]);
  }));
  const modes = queues.filter(q => q.games.name === current.games.name);
  $('modes').replaceChildren(...modes.map(q => pickButton(q, q.id === current.id, [q.slug])));
  $('modes').hidden = modes.length < 2;
}

function selectQueue() {
  renderPicker();
  const name = queue().games.name;
  const game = GAMES[name];
  fill('tier', 'Choose rank', game.tiers);
  fillDivisions();
  for (const id of ['rating', 'wins', 'losses']) $(id).value = '';
  $('rating').hidden = Boolean(game.ladder);
  $('rating').placeholder = game.rating ?? '';
  document.documentElement.style.setProperty('--accent', game.accent);
  document.documentElement.style.setProperty('--button-text', game.text ?? '#ffffff');
  Object.assign($('icon'), { src: game.icon, alt: name, hidden: false });
  localStorage.setItem('queue', queue().id);
  render();
}

async function refresh() {
  entries = await loadEntries();
  render();
}

async function start() {
  queues = (await loadQueues()).filter(q => GAMES[q.games.name]);
  $('queue').replaceChildren(...queues.map(q => new Option(`${q.games.name}: ${q.slug}`, q.id)));
  const last = localStorage.getItem('queue');
  if (queues.some(q => q.id == last)) $('queue').value = last;
  entries = await loadEntries();
  $('login').hidden = true;
  $('app').hidden = false;
  say('');
  selectQueue();
  await showProfile();
}

// Switches the form between signing in and creating an account.
let signingUp = false;

function setMode(signUp) {
  signingUp = signUp;
  for (const id of ['username', 'confirm']) {
    $(id).hidden = !signUp;
    $(id).required = signUp;
    $(id).value = '';
  }
  $('signIn').hidden = signUp;
  $('back').hidden = !signUp;
  $('email').value = '';
  $('email').type = signUp ? 'email' : 'text';
  $('email').placeholder = signUp ? 'Email' : 'Email or username';
  $('email').setAttribute('aria-label', $('email').placeholder);
  $('password').value = '';
  $('password').autocomplete = signUp ? 'new-password' : 'current-password';
  $('showPassword').checked = false;
  showPassword();
  say('');
}

function showPassword() {
  const type = $('showPassword').checked ? 'text' : 'password';
  $('password').type = $('confirm').type = type;
}

async function signIn() {
  const login = $('email').value.trim();
  const password = $('password').value;
  if (login.includes('@')) {
    const { error } = await db.auth.signInWithPassword({ email: login, password });
    if (error) throw error;
  } else {
    const { data, error } = await db.functions.invoke('username-login', { body: { username: login, password } });
    if (error) throw error;
    if (data.error) return say(data.error);
    const session = await db.auth.setSession(data);
    if (session.error) throw session.error;
  }
  await start();
}

async function createAccount() {
  if ($('password').value !== $('confirm').value) return say('The passwords do not match.');
  const username = $('username').value;
  const free = await db.rpc('username_available', { name: username });
  if (free.error) throw free.error;
  if (!free.data) return say('That username is taken.');
  const { data, error } = await db.auth.signUp({
    email: $('email').value,
    password: $('password').value,
    options: { data: { username }, emailRedirectTo: location.origin + location.pathname }
  });
  if (error?.message.includes('already registered')) return say('An account with this email already exists. Go back and sign in.');
  if (error) throw error;
  // Supabase returns no identities when the email is already registered.
  if (data.user?.identities?.length === 0) return say('An account with this email already exists. Go back and sign in.');
  if (data.session) return start();
  setMode(false);
  say('Check your email to confirm your account.');
}

$('loginForm').onsubmit = event => {
  event.preventDefault();
  busy($(signingUp ? 'signUp' : 'signIn'), signingUp ? createAccount : signIn);
};

// The first click opens the sign-up form; the next one submits it.
$('signUp').onclick = () => {
  if (signingUp) return $('loginForm').requestSubmit();
  setMode(true);
  $('username').focus();
};
$('back').onclick = () => setMode(false);
$('showPassword').onchange = showPassword;

$('logForm').onsubmit = event => {
  event.preventDefault();
  const tier = $('tier').value;
  const rating = $('rating').value;
  if (!tier && !rating) return say('Choose a rank or enter a rating first.');
  if (tier && !$('division').hidden && !$('division').value) return say('Choose a division.');
  busy($('save'), async () => {
    await saveEntry(queue(), {
      rank_tier: tier || null,
      division: $('division').value || null,
      rating_value: rating || null
    });
    selectQueue();
    await refresh();
    say('Rank saved');
  });
};

$('matchForm').onsubmit = event => {
  event.preventDefault();
  const wins = Number($('wins').value);
  const losses = Number($('losses').value);
  if (!(wins + losses > 0)) return say('Enter your wins or losses first.');
  busy($('saveMatches'), async () => {
    await saveEntry(queue(), { wins, losses });
    $('matchForm').reset();
    await refresh();
    say('Matches saved');
  });
};

// Hides the newest entry of one kind (it stays in the database, marked as voided).
function undoNewest(button, matches, question) {
  const newest = mine().find(matches);
  if (!newest || !window.confirm(question)) return;
  busy(button, async () => {
    await voidEntry(newest.id);
    await refresh();
    say('Entry removed');
  });
}
$('undo').onclick = () => undoNewest($('undo'), isRank, 'Remove your newest rank for this queue?');
$('undoMatches').onclick = () => undoNewest($('undoMatches'), isMatch, 'Remove your newest match result for this queue?');

$('queue').onchange = () => { say(''); selectQueue(); };
$('tier').onchange = fillDivisions;
$('menu').onclick = () => {
  const open = $('profile').classList.toggle('open');
  $('menu').setAttribute('aria-expanded', open);
};
$('signOut').onclick = async () => { await db.auth.signOut(); location.reload(); };

// Sign-in screen carousel: two identical rows make the loop seamless.
const row = Object.entries(GAMES)
  .map(([name, g]) => `<img src="${g.icon}" alt="${name}">`).join('');
document.querySelector('.carousel').innerHTML =
  `<div class="set">${row}</div><div class="set" aria-hidden="true">${row}</div>`;

busy(null, async () => {
  const { data } = await db.auth.getSession();
  if (data.session) await start();
});
