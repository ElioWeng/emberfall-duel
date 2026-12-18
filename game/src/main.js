// main.js — Emberfall Duel wiring: screens (title, table, victory,
// defeat), turn flow with Morvane's animated plays, keyboard and mouse,
// and the ?shot= poses used for the entry screenshots.

import { CARD_BY_ID, WARDS } from './cards.js';
import {
  DIFFICULTIES, chooseFoeCard, createDuel, endPlayerTurn,
  playCard, setPlayerWard, startPlayerRound,
} from './engine.js';
import {
  battleLog, cardElement, chainMeter, duelistPanel, energyOrbs, foeHand,
  handFan, intentBanner, wardIcon, wardPicker,
} from './render.js';
import { EmberField, SoundBank, floatText, shake } from './fx.js';

const app = document.getElementById('app');
const embers = new EmberField(document.getElementById('embers'));
const sound = new SoundBank();
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? Math.floor(Math.random() * 1e9));
const shot = params.get('shot');

let state = null;
let difficulty = 'duel';
let busy = false; // true while Morvane is acting

function h(tag, cls, html = '') {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  node.innerHTML = html;
  return node;
}

/* ---------------- title screen ---------------- */

function showTitle() {
  app.innerHTML = '';
  const screen = h('div', 'screen');
  const card = h('div', 'title-card');
  card.append(
    h('h1', 'game-title', 'EMBERFALL'),
    h('div', 'game-subtitle', 'Duel of the Four Wards'),
    h('p', 'title-flavour',
      'Morvane, Warden of Ash, has stolen the last lantern-flame. ' +
      'Out-read her in a duel of wards: <strong>Ember burns Thorn, Thorn drinks Tide, ' +
      'Tide douses Ember</strong> — and Storm answers to no one. Her intent is always ' +
      'shown a turn early. Break her ward, chain your colours, take the flame back.'),
  );
  const showcase = h('div', 'title-cards');
  for (const id of ['heart-of-coals', 'elder-thorn', 'drowning-bell', 'skyfall']) {
    showcase.appendChild(cardElement(id, { playable: false }));
  }
  card.appendChild(showcase);

  const how = h('div', 'how-to');
  how.innerHTML = `
    <div><b>1 · Read her intent</b>Morvane telegraphs her next ward. Set yours to resist it — free, once a round.</div>
    <div><b>2 · Break the ward</b>Strike with the ward that beats hers for ×1.5 damage and shattered shield. Wrong colour? Half damage.</div>
    <div><b>3 · Chain your colours</b>Same-ward cards in a row stack +2 damage each. Spend energy, burn, drain, mend — then end your turn.</div>`;
  card.appendChild(how);

  const diffs = h('div', 'difficulty-row');
  for (const diff of Object.values(DIFFICULTIES)) {
    const btn = h('button', `diff-btn ${diff.id === difficulty ? 'active' : ''}`,
      `${diff.label}<small>${diff.blurb}</small>`);
    btn.addEventListener('click', () => { difficulty = diff.id; sound.ensure(); sound.draw(); showTitle(); });
    diffs.appendChild(btn);
  }
  card.appendChild(diffs);

  const start = h('button', 'big-btn', '⚔ &nbsp;BEGIN THE DUEL');
  start.addEventListener('click', () => { sound.ensure(); startDuel(); });
  card.appendChild(start);
  card.appendChild(h('div', 'keys-hint',
    'Click a card or press <kbd>1</kbd>–<kbd>8</kbd> to play · <kbd>E</kbd> end turn · <kbd>M</kbd> mute'));
  screen.appendChild(card);
  app.appendChild(screen);
}

/* ---------------- the table ---------------- */

function startDuel(preset = null) {
  state = createDuel({ seed: preset?.seed ?? seed, difficulty });
  busy = false;
  if (preset) preset.apply(state);
  renderTable();
}

function renderTable() {
  app.innerHTML = '';
  const table = h('main', 'table');

  const top = h('div', 'top-row');
  top.appendChild(duelistPanel(state, 'foe'));
  top.appendChild(foeHand(state));
  const badge = h('div', 'round-badge');
  badge.innerHTML = `<div class="round-label">ROUND</div><div class="round-num">${state.round}</div>
    <div class="turn-label">${state.phase === 'ended' ? 'The duel is decided'
      : state.turn === 'player' ? '✦ Your move' : '☾ Morvane acts…'}</div>`;
  top.appendChild(badge);
  table.appendChild(top);

  table.appendChild(intentBanner(state));

  const mid = h('div', 'mid-row');
  const stage = h('div', 'center-stage');
  const medallion = h('div', 'duel-medallion');
  medallion.innerHTML = `
    <span class="medal-side" style="--ward:${WARDS[state.foe.ward].color};--glow:${WARDS[state.foe.ward].glow}">
      ${wardIcon(state.foe.ward, 'big')}<small>Morvane · ${WARDS[state.foe.ward].name}</small></span>
    <span class="medal-vs">⚔</span>
    <span class="medal-side" style="--ward:${WARDS[state.player.ward].color};--glow:${WARDS[state.player.ward].glow}">
      ${wardIcon(state.player.ward, 'big')}<small>You · ${WARDS[state.player.ward].name}</small></span>`;
  stage.appendChild(medallion);
  const wheel = h('div', 'ward-wheel');
  wheel.innerHTML = ['ember', 'thorn', 'tide'].map((w) =>
    `<span class="wheel-ward" style="color:${WARDS[w].color}">${wardIcon(w)} ${WARDS[w].name}</span>`,
  ).join('<span class="beats">▸ beats ▸</span>') +
    `<span class="beats">▸</span><span class="wheel-ward" style="color:${WARDS.storm.color}">${wardIcon('storm')} Storm = wild</span>`;
  stage.append(wheel, chainMeter(state));
  mid.append(stage, battleLog(state));
  table.appendChild(mid);

  const bottom = h('div', 'bottom-row');
  const left = h('div', '');
  left.append(duelistPanel(state, 'player'));
  const pickerWrap = h('div', '');
  pickerWrap.style.marginTop = '8px';
  pickerWrap.appendChild(wardPicker(state));
  left.appendChild(pickerWrap);
  bottom.appendChild(left);

  bottom.appendChild(handFan(state, onPlayerCard));

  const controls = h('div', 'controls');
  controls.appendChild(energyOrbs(state));
  const endBtn = h('button', 'end-turn', 'END TURN ▸');
  endBtn.disabled = busy || state.turn !== 'player' || state.phase !== 'playing';
  endBtn.addEventListener('click', onEndTurn);
  controls.appendChild(endBtn);
  const row = h('div', '');
  row.style.display = 'flex'; row.style.gap = '8px';
  const muteBtn = h('button', 'icon-btn', sound.muted ? '🔇 Sound off' : '🔊 Sound on');
  muteBtn.addEventListener('click', () => { sound.muted = !sound.muted; renderTable(); });
  const quitBtn = h('button', 'icon-btn', '↩ Title');
  quitBtn.addEventListener('click', showTitle);
  row.append(muteBtn, quitBtn);
  controls.appendChild(row);
  bottom.appendChild(controls);
  table.appendChild(bottom);

  app.appendChild(table);
  table.querySelectorAll('.ward-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (setPlayerWard(state, btn.dataset.ward)) { sound.guard(); renderTable(); }
    });
  });
}

/* ---------------- playing cards ---------------- */

function flyCard(fromEl, cardId, toSide) {
  if (!fromEl) return;
  const rect = fromEl.getBoundingClientRect();
  const ghost = cardElement(cardId, { playable: false });
  ghost.classList.add('flying-card');
  ghost.style.left = `${rect.left}px`;
  ghost.style.top = `${rect.top}px`;
  ghost.style.width = `${rect.width}px`;
  ghost.style.height = `${rect.height}px`;
  document.body.appendChild(ghost);
  const target = document.getElementById(`panel-${toSide}`)?.getBoundingClientRect();
  requestAnimationFrame(() => {
    if (target) {
      ghost.style.left = `${target.left + target.width / 2 - rect.width / 2}px`;
      ghost.style.top = `${target.top + target.height / 2 - rect.height / 2}px`;
    }
    ghost.style.transform = 'scale(.72) rotate(-4deg)';
    ghost.style.opacity = '0.25';
  });
  setTimeout(() => ghost.remove(), 480);
}

function presentEvents(events, cardEl = null) {
  for (const ev of events ?? []) {
    const panel = document.getElementById(`panel-${ev.side}`);
    const rect = panel?.getBoundingClientRect();
    if (ev.type === 'damage') {
      floatText(panel, `-${ev.amount}`, ev.rel === 'break' ? 'break-hit' : '');
      shake(panel, ev.rel === 'break' ? 1.6 : 1);
      if (rect) embers.burst(rect.left + rect.width / 2, rect.top + rect.height / 2,
        ev.rel === 'break' ? '#ffd166' : '#ff7a3c', ev.rel === 'break' ? 44 : 24);
      if (ev.rel === 'break') sound.wardBreak(); else sound.hit(ev.amount >= 12);
    } else if (ev.type === 'heal' && ev.amount > 0) {
      floatText(panel, `+${ev.amount}`, 'heal'); sound.heal();
    } else if (ev.type === 'shield') {
      floatText(panel, `⛨ +${ev.amount}`, 'shield'); sound.guard();
    } else if (ev.type === 'burn' || ev.type === 'burnTick') {
      floatText(panel, `♨ -${ev.amount}`, 'burn');
    } else if (ev.type === 'draw') {
      sound.draw();
    }
  }
}

function onPlayerCard(index, node) {
  if (busy || !state || state.turn !== 'player' || state.phase !== 'playing') return;
  const cardId = state.player.hand[index];
  if (!cardId || CARD_BY_ID[cardId].cost > state.player.energy) {
    shake(node, 0.5);
    return;
  }
  sound.ensure(); sound.playCard();
  flyCard(node, cardId, 'foe');
  const events = playCard(state, 'player', index);
  renderTable();
  presentEvents(events);
  if (state.phase === 'ended') setTimeout(showEnd, 900);
}

async function onEndTurn() {
  if (busy || state.turn !== 'player' || state.phase !== 'playing') return;
  busy = true;
  const upkeep = endPlayerTurn(state);
  renderTable();
  presentEvents(upkeep);
  await sleep(650);

  // Morvane plays until she passes or runs dry — each card shown.
  for (let guard = 0; guard < 8 && state.phase === 'playing'; guard++) {
    const index = chooseFoeCard(state);
    if (index < 0) break;
    const cardId = state.foe.hand[index];
    const backs = document.querySelectorAll('.foe-hand .card');
    flyCard(backs[Math.min(index, backs.length - 1)], cardId, 'player');
    sound.playCard();
    await sleep(420);
    const events = playCard(state, 'foe', index);
    renderTable();
    presentEvents(events);
    await sleep(720);
  }

  busy = false;
  if (state.phase === 'ended') { setTimeout(showEnd, 700); return; }
  const events = startPlayerRound(state);
  renderTable();
  presentEvents(events);
  sound.draw();
}

function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

/* ---------------- end screens ---------------- */

function showEnd() {
  renderTable();
  const won = state.winner === 'player';
  const screen = h('div', 'screen');
  const card = h('div', 'end-card');
  card.append(
    h('h1', `end-title ${won ? 'victory' : 'defeat'}`, won ? '✦ VICTORY ✦' : 'THE FLAME FADES'),
    h('p', 'end-flavour', won
      ? 'Morvane kneels in the ash and returns the lantern-flame. The four wards settle, ' +
        'the table cools, and somewhere a thorn lets go of the tide.'
      : 'Morvane gathers the last of the light into her sleeve. The wards remember every ' +
        'read you missed — shuffle, and duel her again.'),
  );
  const stats = h('div', 'end-stats');
  stats.innerHTML = `
    <div><strong>${state.round}</strong><span>Rounds</span></div>
    <div><strong>${state.stats.dealt}</strong><span>Damage dealt</span></div>
    <div><strong>×${state.stats.bestChain}</strong><span>Best chain</span></div>
    <div><strong>${state.stats.cardsPlayed}</strong><span>Cards played</span></div>`;
  card.appendChild(stats);
  const again = h('button', 'big-btn', won ? '⚔ &nbsp;DUEL AGAIN' : '↻ &nbsp;TRY AGAIN');
  again.addEventListener('click', () => { sound.ensure(); startDuel(); });
  card.appendChild(again);
  const title = h('div', '');
  const titleBtn = h('button', 'icon-btn', '↩ Back to title');
  titleBtn.style.marginTop = '12px';
  titleBtn.addEventListener('click', showTitle);
  title.appendChild(titleBtn);
  card.appendChild(title);
  screen.appendChild(card);
  app.appendChild(screen);
  if (won) {
    sound.victory();
    for (let i = 0; i < 5; i++) {
      setTimeout(() => embers.burst(innerWidth * (0.2 + Math.random() * 0.6),
        innerHeight * (0.25 + Math.random() * 0.3),
        ['#ffd166', '#ff7a3c', '#7ee787', '#4cc9f0', '#c792ff'][i], 60, 340), i * 180);
    }
  } else sound.defeat();
}

/* ---------------- keyboard ---------------- */

addEventListener('keydown', (e) => {
  if (!state || state.phase !== 'playing') {
    if (e.key.toLowerCase() === 'r' && state?.phase === 'ended') startDuel();
    return;
  }
  if (e.key >= '1' && e.key <= '8') {
    const i = Number(e.key) - 1;
    const nodes = document.querySelectorAll('#player-hand .card');
    onPlayerCard(i, nodes[i]);
  } else if (e.key.toLowerCase() === 'e') onEndTurn();
  else if (e.key.toLowerCase() === 'm') { sound.muted = !sound.muted; renderTable(); }
});

/* ---------------- screenshot poses ----------------
   ?shot=title|battle|victory|defeat&seed=N renders a fixed, honest pose
   of the real game for the entry screenshots. */

function poseBattle(s) {
  s.round = 4;
  s.player.hp = 26; s.player.shield = 7; s.player.ward = 'tide';
  s.player.energy = 4; s.player.maxEnergy = 4;
  s.player.hand = ['flame-lance', 'pyre-brand', 'barkskin', 'riptide', 'skyfall', 'spark-flick'];
  s.player.chainWard = 'ember'; s.player.chain = 1;
  s.foe.hp = 21; s.foe.shield = 4; s.foe.burn = 3; s.foe.ward = 'thorn';
  s.foe.hand = ['arc-lash', 'grove-mending', 'cinder-jab', 'mirror-pool', 'static-veil'];
  s.intent = { ward: 'ember', kind: 'strike', text: 'Morvane will strike with Ember. Ward against it.' };
  s.log = [
    { text: 'You play Cinder Jab — 8 damage (WARD BREAK!).', kind: 'break', round: 4 },
    { text: 'Morvane is Burning (3).', kind: 'burn', round: 4 },
    { text: 'You gain 7 Shield.', kind: 'guard', round: 4 },
    { text: 'Morvane plays Arc Lash — 8 damage.', kind: 'hit', round: 3 },
    { text: 'Round 4. Morvane raises the Thorn ward.', kind: 'info', round: 4 },
  ];
  s.stats = { dealt: 31, taken: 18, bestChain: 3, cardsPlayed: 9 };
}

function poseEnd(s, won) {
  poseBattle(s);
  s.round = won ? 7 : 6;
  s.phase = 'ended';
  s.winner = won ? 'player' : 'foe';
  if (won) { s.foe.hp = 0; s.player.hp = 14; } else { s.player.hp = 0; s.foe.hp = 9; }
  s.stats = { dealt: won ? 58 : 41, taken: won ? 33 : 52, bestChain: 4, cardsPlayed: 17 };
}

if (shot === 'title') showTitle();
else if (shot === 'battle') startDuel({ seed, apply: poseBattle });
else if (shot === 'victory') { startDuel({ seed, apply: (s) => poseEnd(s, true) }); showEnd(); }
else if (shot === 'defeat') { startDuel({ seed, apply: (s) => poseEnd(s, false) }); showEnd(); }
else showTitle();
