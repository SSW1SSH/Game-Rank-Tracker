import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

export const db = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

// Every Supabase call goes through this, so errors are handled in one place.
async function run(request) {
  const { data, error } = await request;
  if (error) throw error;
  return data;
}

export const loadQueues = () => run(db.from('queues').select('id, slug, game_id, games(name)'));

export const loadEntries = () => run(db.from('rank_snapshots')
  .select('id, queue_id, rank_tier, division, rating_value, wins, losses, captured_at, seasons!inner(is_active)')
  .eq('seasons.is_active', true)
  .is('voided_at', null)
  .order('captured_at', { ascending: false })
  .order('id', { ascending: false }));

export async function saveEntry(queue, fields) {
  const [found, season] = await Promise.all([
    run(db.from('user_game_accounts').select('id').eq('game_id', queue.game_id).limit(1).maybeSingle()),
    run(db.from('seasons').select('id').eq('game_id', queue.game_id).eq('is_active', true).single())
  ]);
  const account = found ?? await run(db.from('user_game_accounts')
    .upsert({ game_id: queue.game_id, platform_handle: 'Player' },
            { onConflict: 'user_id,game_id,platform_handle' })
    .select('id').single());
  await run(db.from('rank_snapshots').insert({
    ...fields, account_id: account.id, game_id: queue.game_id,
    queue_id: queue.id, season_id: season.id
  }));
}

export const voidEntry = id => run(db.from('rank_snapshots')
  .update({ voided_at: new Date().toISOString() }).eq('id', id));
