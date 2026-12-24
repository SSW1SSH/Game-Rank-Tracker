import { db } from './data.js';

const $ = id => document.getElementById(id);

export async function showProfile() {
  const { data: { user } } = await db.auth.getUser();
  const { data, error } = await db.from('profiles').select('username').eq('id', user.id).maybeSingle();
  if (error) throw error;
  $('profileName').textContent = data?.username ?? 'Set username';
  $('profileEmail').textContent = user.email;
  $('newName').value = data?.username ?? '';
  $('profile').hidden = false;
}

$('nameForm').onsubmit = async event => {
  event.preventDefault();
  const { data: { user } } = await db.auth.getUser();
  const { error } = await db.from('profiles').upsert({ id: user.id, username: $('newName').value });
  if (error) {
    $('message').textContent = error.code === '23505' ? 'That username is taken.' : error.message;
    return;
  }
  await showProfile();
  $('message').textContent = 'Username saved';
  $('profile').open = false;
};
