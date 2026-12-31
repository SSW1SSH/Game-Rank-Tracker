export const SUPABASE_URL = 'https://ixatyuquxknatsnuhcrz.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_5PpzNQHYRwcoYc7O9WRyMA_zMFs0Yqc';

const basic = ['Bronze', 'Silver', 'Gold', 'Platinum', 'Diamond'];

const clashLeagues = ['Skeleton', 'Barbarian', 'Archer', 'Wizard', 'Valkyrie',
  'Witch', 'Golem', 'P.E.K.K.A', 'Titan', 'Dragon', 'Electro'];

// Makes "Skeleton 1", "Skeleton 2" ... up to "Electro 33"
const clashRanks = clashLeagues.flatMap((name, i) =>
  [1, 2, 3].map(n => `${name} ${i * 3 + n}`));

// One entry per game. "ladder: true" means the rank itself is graphed (no rating).
export const GAMES = {
  'Counter-Strike 2': { accent: '#e59a2f', text: '#14100a', icon: 'icons/cs2.png',
    rating: 'CS Rating', tiers: [] },
  'Rocket League': { accent: '#0b6fd3', icon: 'icons/rocket-league.png', rating: 'MMR',
    tiers: [...basic, 'Champion', 'Grand Champion']
      .flatMap(t => ['I', 'II', 'III'].map(n => `${t} ${n}`)).concat('Supersonic Legend'),
    divisions: [1, 2, 3, 4], noDivision: ['Supersonic Legend'] },
  'Apex Legends': { accent: '#c9342f', icon: 'icons/apex.png', rating: 'RP',
    tiers: ['Rookie', ...basic, 'Master', 'Apex Predator'],
    divisions: [4, 3, 2, 1], noDivision: ['Master', 'Apex Predator'] },
  'Yu-Gi-Oh! Master Duel': { accent: '#8b46c9', icon: 'icons/master-duel.png', ladder: true,
    tiers: ['Rookie', ...basic, 'Master'],
    divisions: [5, 4, 3, 2, 1], noDivision: ['Master'] },
  'MTG Arena': { accent: '#2f7d4a', icon: 'icons/mtg-arena.png', ladder: true,
    tiers: [...basic, 'Mythic'],
    divisions: [4, 3, 2, 1], noDivision: ['Mythic'] },
  'Clash of Clans': { accent: '#E3840E', icon: 'icons/clash-of-clans.png', ladder: true,
    tiers: ['Unranked', ...clashRanks, 'Legend III', 'Legend II', 'Legend I'],
    divisions: [], noDivision: [] },
    'Valorant': { accent: '#ff4655', icon: 'icons/valorant.png', ladder: true,
    tiers: ['Iron', 'Bronze', 'Silver', 'Gold', 'Platinum', 'Diamond', 'Ascendant', 'Immortal']
      .flatMap(t => [1, 2, 3].map(n => `${t} ${n}`)).concat('Radiant'),
    divisions: [], noDivision: [] },
  'League of Legends': { accent: '#c89b3c', text: '#14100a', icon: 'icons/league.png', ladder: true,
    tiers: ['Iron', 'Bronze', 'Silver', 'Gold', 'Platinum', 'Emerald', 'Diamond',
      'Master', 'Grandmaster', 'Challenger'],
    divisions: [4, 3, 2, 1], noDivision: ['Master', 'Grandmaster', 'Challenger'] },
  'Overwatch': { accent: '#f06414', text: '#14100a', icon: 'icons/overwatch.png', ladder: true,
    tiers: ['Bronze', 'Silver', 'Gold', 'Platinum', 'Emerald', 'Diamond',
      'Master', 'Grandmaster', 'Champion'],
    divisions: [5, 4, 3, 2, 1], noDivision: [] }
};
