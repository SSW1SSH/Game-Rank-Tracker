import { db } from './data.js';

const $ = id => document.getElementById(id);

export async function showProfile() {
  const { data: { user } } = await db.auth.getUser();
  const { data, error } = await db.from('profiles').select('username, name_changed').eq('id', user.id).maybeSingle();
  if (error) throw error;
  $('profileName').textContent = data?.username ?? 'Set username';
  $('profileEmail').textContent = user.email;
  $('newName').value = data?.username ?? '';
  $('editName').textContent = data ? 'Change username (once only)' : 'Set username';
  $('editName').hidden = Boolean(data?.name_changed);
  $('nameForm').hidden = true;
  $('profile').hidden = false;
  const { data: admin } = await db.rpc('is_admin');
  $('adminLink').hidden = !admin;
}

$('adminBtn').onclick = () => {
  location.href = 'admin.html';
};

$('editName').onclick = () => {
  $('editName').hidden = true;
  $('nameForm').hidden = false;
  $('newName').focus();
};
$('cancelName').onclick = () => showProfile();

$('nameForm').onsubmit = async event => {
  event.preventDefault();
  const { data: { user } } = await db.auth.getUser();
  if ($('profileName').textContent !== 'Set username'
      && !window.confirm('You can only change your username once. Save it?')) return;
  const { error } = await db.from('profiles').upsert({ id: user.id, username: $('newName').value });
  if (error) {
    $('message').textContent = error.code === '23505' ? 'That username is taken.' : error.message;
    return;
  }
  await showProfile();
  $('message').textContent = 'Username saved';
};
