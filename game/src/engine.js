// engine.js — Emberfall duel rules: turns, energy, chains, burn, and the
// Warden AI whose intent is always shown before it acts, so every loss
// feels like a read you missed rather than a dice roll.

import { CARD_BY_ID, WARD_ORDER, buildDeck, mulberry32, relation, relationMultiplier, shuffle } from './cards.js';

export const DIFFICULTIES = {
  story:     { id: 'story',     label: 'Story',     foeHp: 28, foeDamage: 0.8, blurb: 'A gentler Warden. Learn the wheel.' },
  duel:      { id: 'duel',      label: 'Duel',      foeHp: 34, foeDamage: 1.0, blurb: 'The true duel. Read the intent, break the ward.' },
  nightmare: { id: 'nightmare', label: 'Nightmare', foeHp: 40, foeDamage: 1.25, blurb: 'Morvane unbound. Every chain must count.' },
};

export const PLAYER_MAX_HP = 34;
export const MAX_HAND = 8;
export const MAX_ENERGY = 6;

function makeDuelist(name, title, maxHp, rng) {
  return {
    name, title, maxHp, hp: maxHp, shield: 0, burn: 0,
    energy: 3, maxEnergy: 3, ward: 'ember',
    deck: buildDeck(rng), hand: [], discard: [],
    chainWard: null, chain: 0,
  };
}

export function createDuel({ seed = 1, difficulty = 'duel' } = {}) {
  const rng = mulberry32(seed);
  const diff = DIFFICULTIES[difficulty] ?? DIFFICULTIES.duel;
  const state = {
    rng, difficulty: diff, round: 1, turn: 'player', phase: 'playing',
    player: makeDuelist('You', 'The Lantern Bearer', PLAYER_MAX_HP, rng),
    foe: makeDuelist('Morvane', 'Warden of Ash', diff.foeHp, rng),
    log: [], stats: { dealt: 0, taken: 0, bestChain: 0, cardsPlayed: 0 },
    intent: null, winner: null,
  };
  state.foe.ward = pickWard(rng);
  drawCards(state, state.player, 5);
  drawCards(state, state.foe, 5);
  planIntent(state);
  pushLog(state, `Morvane raises the ${cap(state.foe.ward)} ward. Break it, or be resisted.`);
  return state;
}

function cap(s) { return s[0].toUpperCase() + s.slice(1); }
function pickWard(rng) { return WARD_ORDER[Math.floor(rng() * 3)]; } // ember/thorn/tide rotate; storm is wild

export function pushLog(state, text, kind = 'info') {
  state.log.unshift({ text, kind, round: state.round });
  if (state.log.length > 30) state.log.pop();
}

export function drawCards(state, who, n) {
  let drawn = 0;
  for (let i = 0; i < n && who.hand.length < MAX_HAND; i++) {
    if (who.deck.length === 0) {
      if (who.discard.length === 0) break;
      who.deck = shuffle(who.discard, state.rng);
      who.discard = [];
      pushLog(state, `${who.name} reshuffles the discard pile.`, 'info');
    }
    who.hand.push(who.deck.pop());
    drawn++;
  }
  return drawn;
}

// Damage preview for the UI: exactly what a card would do right now.
export function previewCard(state, attacker, defender, card) {
  const rel = relation(card.ward, defender.ward);
  const chainBonus = attacker.chainWard === card.ward ? attacker.chain * 2 : 0;
  let damage = 0;
  if (['strike', 'burn', 'drain', 'nova'].includes(card.kind)) {
    damage = Math.round((card.power + chainBonus) * relationMultiplier(rel));
  }
  return { rel, chainBonus, damage };
}

// Play hand[index] for `side` ('player' | 'foe'). Returns an event list
// the renderer turns into flights, flashes and floating numbers.
export function playCard(state, side, index) {
  const me = state[side];
  const foe = side === 'player' ? state.foe : state.player;
  const cardId = me.hand[index];
  if (!cardId) return null;
  const card = CARD_BY_ID[cardId];
  if (card.cost > me.energy || state.phase !== 'playing') return null;

  me.energy -= card.cost;
  me.hand.splice(index, 1);
  me.discard.push(cardId);

  // Chain: same ward as the previous card this turn stacks +2 damage.
  if (me.chainWard === card.ward) me.chain += 1;
  else { me.chainWard = card.ward; me.chain = 0; }
  if (side === 'player') {
    state.stats.bestChain = Math.max(state.stats.bestChain, me.chain + 1);
    state.stats.cardsPlayed += 1;
  }

  const events = [{ type: 'play', side, card }];
  const { rel, damage } = previewCard(state, me, foe, card);

  if (damage > 0) {
    const dealt = applyDamage(state, foe, damage, rel === 'break');
    events.push({ type: 'damage', side: side === 'player' ? 'foe' : 'player', amount: dealt, rel, card });
    if (side === 'player') state.stats.dealt += dealt; else state.stats.taken += dealt;
    pushLog(state, `${me.name} plays ${card.name} — ${dealt} damage${rel === 'break' ? ' (WARD BREAK!)' : rel === 'resisted' ? ' (resisted)' : ''}.`,
      rel === 'break' ? 'break' : 'hit');
  }
  if (card.kind === 'burn' || card.kind === 'nova') {
    const stacks = card.kind === 'burn' ? card.power : 2;
    if (card.kind === 'burn' || card.id === 'heart-of-coals') {
      foe.burn += stacks;
      events.push({ type: 'burn', side: side === 'player' ? 'foe' : 'player', amount: stacks });
      pushLog(state, `${foe.name} is Burning (${foe.burn}).`, 'burn');
    }
  }
  if (card.kind === 'guard') {
    me.shield += card.power;
    events.push({ type: 'shield', side, amount: card.power });
    pushLog(state, `${me.name} gains ${card.power} Shield.`, 'guard');
  }
  if (card.kind === 'mend' || card.kind === 'drain') {
    const heal = card.kind === 'mend' ? card.power : Math.ceil(card.power / 2);
    const healed = Math.min(heal, me.maxHp - me.hp);
    me.hp += healed;
    events.push({ type: 'heal', side, amount: healed });
    pushLog(state, `${me.name} mends ${healed}.`, 'heal');
  }
  if (card.kind === 'draw' || card.draw) {
    const n = card.kind === 'draw' ? card.power : card.draw;
    const got = drawCards(state, me, n);
    events.push({ type: 'draw', side, amount: got });
    pushLog(state, `${me.name} draws ${got}.`, 'info');
  }
  if (card.kind === 'surge') {
    me.energy = Math.min(MAX_ENERGY + 2, me.energy + card.power);
    events.push({ type: 'surge', side, amount: card.power });
    pushLog(state, `${me.name} surges with storm energy.`, 'guard');
  }
  checkEnd(state);
  return events;
}

function applyDamage(state, target, amount, shatter) {
  let left = amount;
  if (target.shield > 0) {
    const absorbed = Math.min(target.shield, left);
    target.shield -= absorbed;
    left -= absorbed;
    if (shatter && target.shield > 0) target.shield = Math.floor(target.shield / 2);
  }
  target.hp = Math.max(0, target.hp - left);
  return amount;
}

function checkEnd(state) {
  if (state.foe.hp <= 0) { state.phase = 'ended'; state.winner = 'player'; }
  else if (state.player.hp <= 0) { state.phase = 'ended'; state.winner = 'foe'; }
}

// The player may reset their own ward once per turn — the counterplay to
// Morvane's telegraphed intent.
export function setPlayerWard(state, ward) {
  if (state.turn !== 'player' || state.wardChosen) return false;
  state.player.ward = ward;
  state.wardChosen = true;
  pushLog(state, `You raise the ${cap(ward)} ward.`, 'guard');
  return true;
}

export function endPlayerTurn(state) {
  if (state.phase !== 'playing' || state.turn !== 'player') return [];
  state.turn = 'foe';
  return beginTurn(state, state.foe);
}

// Start-of-turn upkeep: burn ticks, energy grows and refills, draw 1,
// chains reset. Morvane also rotates ward each round.
export function beginTurn(state, who) {
  const events = [];
  if (who.burn > 0) {
    const tick = who.burn;
    who.hp = Math.max(0, who.hp - tick);
    who.burn = Math.max(0, who.burn - 1);
    events.push({ type: 'burnTick', side: who === state.foe ? 'foe' : 'player', amount: tick });
    pushLog(state, `${who.name} burns for ${tick}.`, 'burn');
  }
  who.maxEnergy = Math.min(MAX_ENERGY, 3 + Math.floor((state.round - 1) / 2));
  who.energy = who.maxEnergy;
  who.chain = 0; who.chainWard = null;
  drawCards(state, who, 1);
  checkEnd(state);
  return events;
}

export function startPlayerRound(state) {
  state.round += 1;
  state.turn = 'player';
  state.wardChosen = false;
  state.foe.ward = pickWard(state.rng);
  const events = beginTurn(state, state.player);
  planIntent(state);
  pushLog(state, `Round ${state.round}. Morvane raises the ${cap(state.foe.ward)} ward.`, 'info');
  return events;
}

// Morvane's intent: the ward she will strike with and how hard, shown to
// the player a full turn early. She prefers the ward that breaks yours.
export function planIntent(state) {
  const foe = state.foe;
  const breaker = WARD_ORDER.find((w) => relation(w, state.player.ward) === 'break');
  const ward = breaker && state.rng() < 0.75 ? breaker : pickWard(state.rng);
  const lowHp = foe.hp <= foe.maxHp * 0.35;
  state.intent = {
    ward,
    kind: lowHp && state.rng() < 0.6 ? 'mend' : 'strike',
    text: lowHp && state.rng() < 0.6
      ? 'Morvane gathers green light — she means to mend.'
      : `Morvane will strike with ${cap(ward)}. Ward against it.`,
  };
  return state.intent;
}

// One AI decision: score every affordable card in context and play the
// best. Returns the hand index, or -1 to pass.
export function chooseFoeCard(state) {
  const foe = state.foe;
  const player = state.player;
  let best = -1;
  let bestScore = 2.5; // pass rather than waste a card for nothing
  foe.hand.forEach((cardId, i) => {
    const card = CARD_BY_ID[cardId];
    if (card.cost > foe.energy) return;
    const { rel, damage } = previewCard(state, foe, player, card);
    let score = damage * state.difficulty.foeDamage;
    if (rel === 'break') score += 3;
    if (card.ward === state.intent?.ward) score += 2;
    if (card.kind === 'mend') score = foe.hp < foe.maxHp * 0.55 ? (foe.maxHp - foe.hp) * 0.8 : 1;
    if (card.kind === 'guard') score = player.chain >= 1 || foe.hp < foe.maxHp * 0.5 ? card.power * 0.75 : card.power * 0.35;
    if (card.kind === 'burn') score += 4;
    if (card.kind === 'draw' || card.kind === 'surge') score += 4.5;
    if (card.kind === 'drain') score += 3;
    if (damage >= player.hp + player.shield) score += 100; // lethal
    score -= card.cost * 0.4;
    if (score > bestScore) { bestScore = score; best = i; }
  });
  return best;
}
