// cards.js — the four wards and the Emberfall card pool.
// Every card belongs to one ward (element). The wheel is readable at a
// glance: Ember burns Thorn, Thorn drinks Tide, Tide douses Ember.
// Storm answers to no ward and breaks none: it always lands true.

export const WARDS = {
  ember: { id: 'ember', name: 'Ember', color: '#ff7a3c', deep: '#8f2d12', glow: 'rgba(255,122,60,.55)', beats: 'thorn' },
  thorn: { id: 'thorn', name: 'Thorn', color: '#7ee787', deep: '#14532d', glow: 'rgba(126,231,135,.5)', beats: 'tide' },
  tide:  { id: 'tide',  name: 'Tide',  color: '#4cc9f0', deep: '#0b3d5c', glow: 'rgba(76,201,240,.5)',  beats: 'ember' },
  storm: { id: 'storm', name: 'Storm', color: '#c792ff', deep: '#3b1d63', glow: 'rgba(199,146,255,.55)', beats: null },
};

export const WARD_ORDER = ['ember', 'thorn', 'tide', 'storm'];

// relation(attackWard, defenderWard) -> 'break' | 'resisted' | 'true'
// A breaking hit deals 150% and shatters shield first; a resisted hit
// deals half. Storm is always true, and nothing breaks a Storm ward.
export function relation(attackWard, defenderWard) {
  if (attackWard === 'storm' || defenderWard === 'storm') return 'true';
  if (WARDS[attackWard].beats === defenderWard) return 'break';
  if (WARDS[defenderWard].beats === attackWard) return 'resisted';
  return 'true';
}

export function relationMultiplier(rel) {
  return rel === 'break' ? 1.5 : rel === 'resisted' ? 0.5 : 1;
}

// Card kinds: strike (damage), guard (shield), mend (heal), draw,
// burn (damage over time), drain (damage + heal), surge (energy),
// nova (heavy damage that also burns).
// power is the headline number printed large on the card face.
export const CARD_POOL = [
  // Ember — aggression and burning
  { id: 'cinder-jab',    name: 'Cinder Jab',    ward: 'ember', kind: 'strike', cost: 1, power: 5,  rarity: 'common', text: 'Deal 5. Cheap, quick, honest.' },
  { id: 'flame-lance',   name: 'Flame Lance',   ward: 'ember', kind: 'strike', cost: 2, power: 8,  rarity: 'common', text: 'Deal 8.' },
  { id: 'pyre-brand',    name: 'Pyre Brand',    ward: 'ember', kind: 'burn',   cost: 2, power: 3,  rarity: 'rare',   text: 'Deal 3 and Burn 3.' },
  { id: 'ashen-ward',    name: 'Ashen Ward',    ward: 'ember', kind: 'guard',  cost: 1, power: 6,  rarity: 'common', text: 'Gain 6 Shield.' },
  { id: 'heart-of-coals',name: 'Heart of Coals',ward: 'ember', kind: 'nova',   cost: 4, power: 13, rarity: 'epic',   text: 'Deal 13 and Burn 2.' },
  // Thorn — growth, mending, thorns
  { id: 'briar-swipe',   name: 'Briar Swipe',   ward: 'thorn', kind: 'strike', cost: 1, power: 5,  rarity: 'common', text: 'Deal 5.' },
  { id: 'root-snare',    name: 'Root Snare',    ward: 'thorn', kind: 'drain',  cost: 2, power: 6,  rarity: 'rare',   text: 'Deal 6. Heal 3.' },
  { id: 'grove-mending', name: 'Grove Mending', ward: 'thorn', kind: 'mend',   cost: 2, power: 9,  rarity: 'common', text: 'Heal 9.' },
  { id: 'barkskin',      name: 'Barkskin',      ward: 'thorn', kind: 'guard',  cost: 2, power: 10, rarity: 'common', text: 'Gain 10 Shield.' },
  { id: 'elder-thorn',   name: 'Elder Thorn',   ward: 'thorn', kind: 'strike', cost: 3, power: 11, rarity: 'epic',   text: 'Deal 11.' },
  // Tide — flow, draw, control
  { id: 'riptide',       name: 'Riptide',       ward: 'tide',  kind: 'strike', cost: 2, power: 7,  rarity: 'common', text: 'Deal 7. Draw 1.' , draw: 1 },
  { id: 'cold-spring',   name: 'Cold Spring',   ward: 'tide',  kind: 'mend',   cost: 1, power: 6,  rarity: 'common', text: 'Heal 6.' },
  { id: 'undertow',      name: 'Undertow',      ward: 'tide',  kind: 'drain',  cost: 3, power: 9,  rarity: 'rare',   text: 'Deal 9. Heal 4.' },
  { id: 'mirror-pool',   name: 'Mirror Pool',   ward: 'tide',  kind: 'draw',   cost: 1, power: 2,  rarity: 'rare',   text: 'Draw 2 cards.' },
  { id: 'drowning-bell', name: 'Drowning Bell', ward: 'tide',  kind: 'nova',   cost: 4, power: 12, rarity: 'epic',   text: 'Deal 12. Draw 1.', draw: 1 },
  // Storm — wild, fast, chaining
  { id: 'spark-flick',   name: 'Spark Flick',   ward: 'storm', kind: 'strike', cost: 0, power: 3,  rarity: 'common', text: 'Deal 3. Always lands true.' },
  { id: 'arc-lash',      name: 'Arc Lash',      ward: 'storm', kind: 'strike', cost: 2, power: 8,  rarity: 'common', text: 'Deal 8. Always lands true.' },
  { id: 'static-veil',   name: 'Static Veil',   ward: 'storm', kind: 'guard',  cost: 1, power: 7,  rarity: 'common', text: 'Gain 7 Shield.' },
  { id: 'tempest-heart', name: 'Tempest Heart', ward: 'storm', kind: 'surge',  cost: 0, power: 2,  rarity: 'rare',   text: 'Gain 2 Energy. Draw 1.', draw: 1 },
  { id: 'skyfall',       name: 'Skyfall',       ward: 'storm', kind: 'nova',   cost: 5, power: 16, rarity: 'epic',   text: 'Deal 16. Always lands true.' },
];

export const CARD_BY_ID = Object.fromEntries(CARD_POOL.map((c) => [c.id, c]));

// A duelist's deck: two copies of the commons, one of the rest — 32 cards.
export function buildDeck(rng) {
  const deck = [];
  for (const card of CARD_POOL) {
    const copies = card.rarity === 'common' ? 2 : 1;
    for (let i = 0; i < copies; i++) deck.push(card.id);
  }
  return shuffle(deck, rng);
}

export function shuffle(list, rng) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Deterministic RNG so screenshots and replays are stable with ?seed=.
export function mulberry32(seed) {
  let t = seed >>> 0;
  return function next() {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}
