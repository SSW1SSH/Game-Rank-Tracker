// Replaces the settings in config.js with the ones saved on the admin page.
import { GAMES, SUPABASE_URL, SUPABASE_KEY } from './config.js';

try {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/games?select=name,rank_config`,
    { headers: { apikey: SUPABASE_KEY } });
  const rows = response.ok ? await response.json() : [];
  if (rows.some(r => r.rank_config.tiers)) {
    for (const r of rows) if (r.rank_config.tiers) GAMES[r.name] = r.rank_config;
    for (const name of Object.keys(GAMES)) if (!rows.some(r => r.name === name)) delete GAMES[name];
  }
} catch { /* offline or blocked: keep config.js */ }
