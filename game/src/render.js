// render.js — every visible thing: card faces with ward art, the two
// duelist panels, the fanned hand, Morvane's telegraphed intent, the
// ward picker and the battle log. Pure DOM, re-rendered from state.

import { CARD_BY_ID, WARDS, WARD_ORDER, relation } from './cards.js';
import { previewCard } from './engine.js';

export const WARD_ICONS = {
  ember: '<svg viewBox="0 0 24 24"><path d="M12 2c1 4-3 5.5-3 9a3.2 3.2 0 0 0 6.4 0c0-1.2-.5-2.2-1.2-3.2C16.6 9.6 18 12 18 14.6A6 6 0 0 1 6 14.6C6 9 11 6.5 12 2z"/></svg>',
  thorn: '<svg viewBox="0 0 24 24"><path d="M20 4C11 4 4.5 9 4 19.5 13.5 19 19.5 13 20 4zM6.5 17.5C8 12.5 12 8.5 17 6.5c-4 3-7.5 6.8-9 10.2z"/></svg>',
  tide: '<svg viewBox="0 0 24 24"><path d="M12 2.5C12 2.5 5.5 10 5.5 14.8a6.5 6.5 0 0 0 13 0C18.5 10 12 2.5 12 2.5zm-3.4 12a3.6 3.6 0 0 0 3 3.9c.4.1.7-.5.3-.7a2.7 2.7 0 0 1-1.9-2.6c0-.4-.6-.5-.8-.2-.3.4-.6.4-.6-.4z"/></svg>',
  storm: '<svg viewBox="0 0 24 24"><path d="M13.2 2 4.8 13.4h5L8.6 22l8.6-11.6h-5.2L13.2 2z"/></svg>',
};

export const KIND_LABEL = {
  strike: 'Strike', guard: 'Guard', mend: 'Mend', draw: 'Insight',
  burn: 'Burn', drain: 'Drain', surge: 'Surge', nova: 'Nova',
};

export function wardIcon(ward, cls = '') {
  return `<span class="ward-icon ${cls}" style="--ward:${WARDS[ward].color}">${WARD_ICONS[ward]}</span>`;
}

function el(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}

// One card face. `preview` (optional) paints the live damage and the
// ward relation so the player always knows what a click will do.
export function cardElement(cardId, { preview = null, playable = true, index = 0 } = {}) {
  const card = CARD_BY_ID[cardId];
  const ward = WARDS[card.ward];
  const rel = preview?.rel;
  const relBadge = rel === 'break' ? '<span class="rel-badge break">WARD BREAK ×1.5</span>'
    : rel === 'resisted' ? '<span class="rel-badge resisted">RESISTED ×0.5</span>' : '';
  const power = preview && preview.damage > 0 ? preview.damage : card.power;
  const powerLabel = ['strike', 'burn', 'drain', 'nova'].includes(card.kind) ? 'DMG'
    : card.kind === 'guard' ? 'SHIELD' : card.kind === 'mend' ? 'HEAL'
    : card.kind === 'draw' ? 'DRAW' : 'ENERGY';
  const node = el(`
    <article class="card rarity-${card.rarity} ${playable ? 'playable' : 'unplayable'}"
      style="--ward:${ward.color};--deep:${ward.deep};--glow:${ward.glow}"
      data-index="${index}" tabindex="0" role="button"
      aria-label="${card.name}, ${ward.name} ${KIND_LABEL[card.kind]}, cost ${card.cost}. ${card.text}">
      <div class="card-cost" title="Energy cost">${card.cost}</div>
      <div class="card-art">${WARD_ICONS[card.ward]}<span class="card-kind">${KIND_LABEL[card.kind]}</span></div>
      <h3 class="card-name">${card.name}</h3>
      <div class="card-power"><strong>${power}</strong><small>${powerLabel}</small></div>
      <p class="card-text">${card.text}</p>
      ${relBadge}
      <div class="card-ward">${wardIcon(card.ward)} ${ward.name}</div>
    </article>`);
  return node;
}

export function cardBackElement() {
  return el(`<article class="card card-back" aria-hidden="true">
    <div class="back-sigil">${WARD_ICONS.ember}</div>
    <div class="back-ring"></div>
  </article>`);
}

// HP bar, shield, burn, ward medallion, deck counts for one duelist.
export function duelistPanel(state, side) {
  const d = state[side];
  const ward = WARDS[d.ward];
  const hpPct = Math.max(0, Math.round((d.hp / d.maxHp) * 100));
  const low = d.hp <= d.maxHp * 0.3;
  return el(`
    <section class="duelist ${side}" id="panel-${side}">
      <div class="portrait" style="--ward:${ward.color};--glow:${ward.glow}">
        ${side === 'foe' ? foePortrait() : heroPortrait()}
        <span class="portrait-ward">${wardIcon(d.ward)}</span>
      </div>
      <div class="duelist-info">
        <div class="duelist-name">${d.name} <span>${d.title}</span></div>
        <div class="hp-row">
          <div class="hp-bar ${low ? 'low' : ''}"><div class="hp-fill" style="width:${hpPct}%"></div>
            ${d.shield > 0 ? `<div class="shield-fill" style="width:${Math.min(100, d.shield * 3)}%"></div>` : ''}
          </div>
          <div class="hp-text">${d.hp}<small>/${d.maxHp} HP</small></div>
        </div>
        <div class="status-row">
          <span class="chip ward-chip" style="--ward:${ward.color}">${wardIcon(d.ward)} ${ward.name} Ward</span>
          ${d.shield > 0 ? `<span class="chip shield-chip">⛨ ${d.shield} Shield</span>` : ''}
          ${d.burn > 0 ? `<span class="chip burn-chip">♨ Burning ${d.burn}</span>` : ''}
          <span class="chip deck-chip">Deck ${d.deck.length} · Discard ${d.discard.length}</span>
        </div>
      </div>
    </section>`);
}

function foePortrait() {
  return `<svg viewBox="0 0 100 100" class="portrait-art foe-art" aria-hidden="true">
    <defs><radialGradient id="foeG" cx="50%" cy="38%"><stop offset="0%" stop-color="#5b2333"/><stop offset="100%" stop-color="#170a12"/></radialGradient></defs>
    <circle cx="50" cy="50" r="48" fill="url(#foeG)"/>
    <path d="M50 12 L62 34 L84 26 L70 46 L78 78 Q50 92 22 78 L30 46 L16 26 L38 34 Z" fill="#241019" stroke="#ff7a3c" stroke-width="1.6"/>
    <path d="M36 52 q5 -6 10 0 M54 52 q5 -6 10 0" stroke="#ffb03c" stroke-width="3" fill="none" stroke-linecap="round"/>
    <path d="M42 68 q8 5 16 0" stroke="#ff7a3c" stroke-width="2.4" fill="none" stroke-linecap="round"/>
    <circle cx="50" cy="30" r="4" fill="#ffb03c"/>
  </svg>`;
}

function heroPortrait() {
  return `<svg viewBox="0 0 100 100" class="portrait-art hero-art" aria-hidden="true">
    <defs><radialGradient id="heroG" cx="50%" cy="38%"><stop offset="0%" stop-color="#173a4d"/><stop offset="100%" stop-color="#08131d"/></radialGradient></defs>
    <circle cx="50" cy="50" r="48" fill="url(#heroG)"/>
    <path d="M28 82 Q30 46 50 40 Q70 46 72 82 Q50 90 28 82z" fill="#10222e" stroke="#4cc9f0" stroke-width="1.6"/>
    <circle cx="50" cy="34" r="13" fill="#0d1c28" stroke="#ffd166" stroke-width="1.8"/>
    <path d="M50 24 q4 6 0 10 q-4 -4 0 -10z" fill="#ffd166"/>
    <path d="M38 58 q12 8 24 0" stroke="#4cc9f0" stroke-width="2.4" fill="none" stroke-linecap="round"/>
  </svg>`;
}

// Morvane's telegraphed next move — the heart of the counterplay.
export function intentBanner(state) {
  const intent = state.intent;
  if (!intent) return el('<div class="intent empty"></div>');
  const ward = WARDS[intent.ward];
  const rel = relation(intent.ward, state.player.ward);
  const verdict = intent.kind === 'mend' ? 'She will mend — press the attack.'
    : rel === 'break' ? 'That BREAKS your ward! Change it below.'
    : rel === 'resisted' ? 'Your ward resists it. Well read.'
    : 'It will land true.';
  return el(`
    <div class="intent" style="--ward:${ward.color};--glow:${ward.glow}">
      <span class="intent-label">⚠ MORVANE'S INTENT</span>
      ${wardIcon(intent.ward, 'big')}
      <span class="intent-text">${intent.text} <strong>${verdict}</strong></span>
    </div>`);
}

export function wardPicker(state) {
  const wrap = el('<div class="ward-picker" aria-label="Choose your ward"></div>');
  for (const wardId of WARD_ORDER) {
    const ward = WARDS[wardId];
    const btn = el(`<button class="ward-btn ${state.player.ward === wardId ? 'active' : ''}"
      style="--ward:${ward.color};--glow:${ward.glow}" data-ward="${wardId}"
      ${state.wardChosen || state.turn !== 'player' ? 'disabled' : ''}
      title="${ward.beats ? `${ward.name} breaks ${WARDS[ward.beats].name}` : 'Storm is never broken, and breaks nothing'}">
      ${wardIcon(wardId)} ${ward.name}</button>`);
    wrap.appendChild(btn);
  }
  if (state.wardChosen) wrap.appendChild(el('<span class="picker-note">ward set for this round</span>'));
  return wrap;
}

export function energyOrbs(state) {
  const d = state.player;
  let orbs = '';
  for (let i = 0; i < Math.max(d.maxEnergy, d.energy); i++) {
    orbs += `<span class="orb ${i < d.energy ? 'full' : 'spent'}"></span>`;
  }
  return el(`<div class="energy" title="Energy"><span class="energy-label">ENERGY ${d.energy}/${d.maxEnergy}</span><span class="orbs">${orbs}</span></div>`);
}

export function chainMeter(state) {
  const d = state.player;
  if (!d.chainWard) return el('<div class="chain idle">Play same-ward cards in a row to build a CHAIN (+2 dmg each)</div>');
  const ward = WARDS[d.chainWard];
  return el(`<div class="chain active" style="--ward:${ward.color};--glow:${ward.glow}">
    ${wardIcon(d.chainWard)} CHAIN ×${d.chain + 1} — next ${ward.name} card +${(d.chain + 1) * 2} damage</div>`);
}

export function battleLog(state) {
  const wrap = el('<ol class="log" aria-label="Battle log"></ol>');
  for (const entry of state.log.slice(0, 7)) {
    wrap.appendChild(el(`<li class="log-${entry.kind}">${entry.text}</li>`));
  }
  return wrap;
}

export function handFan(state, onPlay) {
  const fan = el('<div class="hand" id="player-hand"></div>');
  const n = state.player.hand.length;
  state.player.hand.forEach((cardId, i) => {
    const card = CARD_BY_ID[cardId];
    const preview = previewCard(state, state.player, state.foe, card);
    const playable = state.turn === 'player' && state.phase === 'playing' && card.cost <= state.player.energy;
    const node = cardElement(cardId, { preview, playable, index: i });
    const tilt = (i - (n - 1) / 2) * 3.2;
    const lift = Math.abs(i - (n - 1) / 2) * 4;
    node.style.setProperty('--tilt', `${tilt}deg`);
    node.style.setProperty('--lift', `${lift}px`);
    node.style.zIndex = String(i + 1);
    node.addEventListener('click', () => onPlay(i, node));
    node.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPlay(i, node); } });
    fan.appendChild(node);
  });
  return fan;
}

export function foeHand(state) {
  const fan = el('<div class="hand foe-hand" aria-label="Morvane hand"></div>');
  const n = state.foe.hand.length;
  for (let i = 0; i < n; i++) {
    const node = cardBackElement();
    const tilt = (i - (n - 1) / 2) * -2.6;
    node.style.setProperty('--tilt', `${tilt}deg`);
    node.style.setProperty('--lift', `${Math.abs(i - (n - 1) / 2) * 5}px`);
    fan.appendChild(node);
  }
  return fan;
}
