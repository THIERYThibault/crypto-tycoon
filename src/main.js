import './style.css';
import { ITEMS, BUILDINGS, POWER, BREAKER_UPGRADES, SELL_RATIO, BASE_COIN_PRICE, MAX_OFFLINE, DAY_LENGTH } from './data.js';
import * as sim from './sim.js';
import { load, save, reset } from './save.js';
import { createScene } from './render.js';

const $ = (id) => document.getElementById(id);
const { s, offline } = load();
let bi = 0;                // bâtiment courant
let tab = null;            // onglet ouvert
let placing = null;        // { type } ou { moveId }
let selectedId = null;

const DEV_MONEY = 1e12;
const fmt = (n) => n >= 1e6 ? (n / 1e6).toFixed(2) + ' M' : n >= 1e4 ? (n / 1e3).toFixed(1) + ' k' : n.toFixed(n < 100 ? 2 : 0);
const watts = (w) => w >= 1000 ? (w / 1000).toFixed(1) + ' kW' : Math.round(w) + ' W';

function toast(msg, type = '') {
  const el = document.createElement('div');
  el.className = 'toast ' + type; el.textContent = msg;
  $('toasts').append(el);
  setTimeout(() => el.remove(), 3500);
  if (type === 'bad') navigator.vibrate?.(150);
}
const result = (err) => { if (err) toast(err, 'bad'); return !err; };

const view = createScene($('c'), () => s, onTap);

// ---------- Interactions 3D ----------
function onTap(t) {
  if (t.kind === 'cell') {
    bi = t.bi; renderChips();
    if (placing?.moveId) {
      if (result(sim.moveItem(s, placing.moveId, t.bi, t.x, t.z))) { placing = null; refresh(); }
    } else if (placing?.type) {
      if (result(sim.placeItem(s, t.bi, placing.type, t.x, t.z))) view.rebuild();
      updatePlacingText();
    }
  } else if (t.kind === 'item') {
    if (placing) return;
    selectedId = t.id; openTab('item');
  } else if (t.kind === 'panel') {
    bi = t.bi; renderChips();
    if (s.buildings[t.bi].tripped) { sim.resetBreaker(s, t.bi); toast('Disjoncteur réarmé', 'good'); }
    else openTab('energy');
  } else if (t.kind === 'locked') {
    openTab('buildings');
  }
}

function setPlacing(p) {
  placing = p;
  $('placing').hidden = !p;
  view.setGhost(!!p, p?.type);
  updatePlacingText();
}
function updatePlacingText() {
  if (!placing) return;
  $('placing-text').textContent = placing.type
    ? `Poser : ${ITEMS[placing.type].name} (${ITEMS[placing.type].price} $)`
    : 'Touchez la nouvelle case';
}
$('placing-done').onclick = () => setPlacing(null);

// ---------- Onglets ----------
// Combinaison secrète : Boutique, Énergie, Lieux, Marché, Marché, Lieux, Énergie, Boutique (ou le code texte dans le Menu)
const COMBO = ['shop', 'energy', 'buildings', 'market', 'market', 'buildings', 'energy', 'shop'];
const DEV_CODE = 'CRYPTODEV';
const taps = [];
function toggleDev(on) {
  s.dev = on;
  if (on) { s.devUsed = true; s.money = DEV_MONEY; } else { s.devSpeed = 1; s.money = 1000; }
  toast(on ? '🛠 Mode développeur activé' : 'Mode développeur désactivé', on ? 'good' : '');
  renderSheet();
}
document.querySelectorAll('#tabs button').forEach((b) => (b.onclick = () => {
  taps.push(b.dataset.tab); if (taps.length > COMBO.length) taps.shift();
  if (!s.dev && taps.join() === COMBO.join()) { taps.length = 0; toggleDev(true); return; }
  openTab(tab === b.dataset.tab ? null : b.dataset.tab);
}));
$('sheet-close').onclick = () => openTab(null);
$('sell').onclick = () => { const g = sim.sellCoins(s); toast(`+${fmt(g)} $`, 'good'); };

function openTab(t) {
  tab = t;
  document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('active', b.dataset.tab === t));
  $('sheet').hidden = !t;
  if (t) renderSheet();
}

function refresh() { view.rebuild(); renderSheet(); }

function card(title, sub, btnLabel, onClick, disabled, cls = '') {
  const el = document.createElement('div');
  el.className = 'card';
  el.innerHTML = `<div>${title}<small>${sub}</small></div>`;
  if (btnLabel) {
    const b = document.createElement('button');
    b.textContent = btnLabel; b.disabled = !!disabled; b.className = cls;
    b.onclick = onClick;
    el.append(b);
  }
  return el;
}

function renderSheet() {
  if (!tab) return;
  const body = $('sheet-body');
  body.innerHTML = '';
  const add = (...els) => body.append(...els);
  const h = (t) => { const e = document.createElement('h3'); e.textContent = t; return e; };
  const live = document.createElement('div'); live.id = 'live';

  if (tab === 'shop') {
    add(h(`Boutique — ${BUILDINGS[bi].name}`));
    for (const [type, d] of Object.entries(ITEMS)) {
      const sub = d.kind === 'miner'
        ? `${fmt(d.hash)} H/s · ${d.watts} W · ${(d.hash / d.watts).toFixed(1)} H/W`
        : `Refroidit ${d.cooling} W · consomme ${d.watts} W`;
      add(card(d.name, sub, `${fmt(d.price)} $`, () => { openTab(null); setPlacing({ type }); }, s.money < d.price, 'primary'));
    }
  } else if (tab === 'energy') {
    add(h('Énergie'), live);
    const b = s.buildings[bi];
    const lvl = b.breakerLevel, next = BREAKER_UPGRADES[lvl];
    add(card(`Disjoncteur ${BUILDINGS[bi].name} : ${watts(sim.breakerWatts(s, bi))}`, b.tripped ? '⚠️ SAUTÉ — touchez le tableau ou réarmez' : 'OK',
      b.tripped ? 'Réarmer' : null, () => { sim.resetBreaker(s, bi); refresh(); }, false, 'danger'));
    if (next !== undefined) add(card('Améliorer le disjoncteur', `+${watts(BUILDINGS[bi].breaker)}`, `${fmt(next)} $`,
      () => { if (result(sim.upgradeBreaker(s, bi))) renderSheet(); }, s.money < next, 'primary'));
    for (const k of ['solar', 'battery']) {
      const d = POWER[k];
      add(card(`${d.name} (${s.power[k]}/${d.max})`, k === 'solar' ? `${d.watts} W en plein soleil` : `${fmt(d.capacity / 3600)} Wh`,
        `${fmt(d.price)} $`, () => { if (result(sim.buyPower(s, k))) refresh(); }, s.money < d.price || s.power[k] >= d.max, 'primary'));
    }
    if (!s.power.generator) {
      add(card(POWER.generator.name, `${POWER.generator.watts} W · carburant cher`, `${fmt(POWER.generator.price)} $`,
        () => { if (result(sim.buyPower(s, 'generator'))) refresh(); }, s.money < POWER.generator.price, 'primary'));
    } else {
      add(card('Groupe électrogène', s.power.genOn ? 'EN MARCHE' : 'Arrêté', s.power.genOn ? 'Arrêter' : 'Démarrer',
        () => { s.power.genOn = !s.power.genOn; renderSheet(); }));
    }
  } else if (tab === 'buildings') {
    add(h('Lieux'));
    BUILDINGS.forEach((d, i) => {
      const b = s.buildings[i];
      add(card(d.name, `${d.size}×${d.size} cases · disjoncteur ${watts(d.breaker)}`,
        b.unlocked ? 'Voir' : `${fmt(d.price)} $`,
        () => { if (b.unlocked) { bi = i; view.focusBuilding(i); renderChips(); openTab(null); } else if (result(sim.buyBuilding(s, i))) { toast(`${d.name} acheté !`, 'good'); refresh(); } },
        !b.unlocked && s.money < d.price, b.unlocked ? '' : 'primary'));
    });
  } else if (tab === 'market') {
    add(h('Marché'), live);
    const c = document.createElement('canvas'); c.className = 'spark'; c.id = 'spark'; add(c);
    add(card(`${s.coins.toFixed(5)} 🪙`, `Valeur : ${fmt(s.coins * BASE_COIN_PRICE * s.price)} $`, 'Tout vendre', () => { toast(`+${fmt(sim.sellCoins(s))} $`, 'good'); renderSheet(); }, s.coins <= 0, 'primary'));
  } else if (tab === 'item') {
    const f = sim.findItem(s, selectedId);
    if (!f) return openTab(null);
    const d = ITEMS[f.it.type];
    add(h(d.name), live);
    add(card(f.it.on ? 'Allumé' : 'Éteint', `${d.watts} W`, f.it.on ? 'Éteindre' : 'Allumer', () => { sim.toggleItem(s, selectedId); renderSheet(); }));
    add(card('Déplacer', 'Choisir une autre case', 'Déplacer', () => { openTab(null); setPlacing({ moveId: selectedId }); }));
    add(card('Vendre', `Remboursement ${Math.round(SELL_RATIO * 100)} %`, `${fmt(Math.floor(d.price * SELL_RATIO))} $`, () => { sim.sellItem(s, selectedId); openTab(null); view.rebuild(); }, false, 'danger'));
  } else if (tab === 'menu') {
    add(h('Menu'));
    add(card('Aide', 'Posez des machines, surveillez électricité et température. Glissez pour tourner, pincez pour zoomer.'));
    if (s.dev) {
      add(h('🛠 Mode développeur'));
      add(card('Argent illimité', 'Actif', 'Désactiver', () => toggleDev(false), false, 'danger'));
      add(card('Vitesse du jeu', `×${s.devSpeed || 1}`, 'Changer', () => { const v = [1, 5, 20, 100]; s.devSpeed = v[(v.indexOf(s.devSpeed || 1) + 1) % v.length]; renderSheet(); }));
      add(card('Pièces', '+1 000 pièces', '+1000', () => { s.coins += 1000; }));
      add(card('Panne / disjoncteur', 'Réarmer tout et refroidir', 'Réparer', () => { s.buildings.forEach((b) => { b.tripped = false; b.shutdown = false; b.temp = 20; }); s.grid.down = 0; }));
    } else {
      const wrap = document.createElement('div');
      wrap.className = 'card';
      wrap.innerHTML = '<div>Code secret<small>Saisis un code</small></div><input id="code" type="password" autocomplete="off" autocapitalize="characters" placeholder="••••">';
      const ok = document.createElement('button'); ok.textContent = 'OK';
      ok.onclick = () => { const v = $('code').value.trim().toUpperCase(); if (v === DEV_CODE) toggleDev(true); else toast('Code invalide', 'bad'); };
      wrap.append(ok); add(wrap);
    }
    add(card('Nouvelle partie', 'Efface la sauvegarde', 'Réinitialiser', () => { if (confirm('Tout effacer ?')) { reset(); location.reload(); } }, false, 'danger'));
  }
  updateLive();
}

function updateLive() {
  const live = $('live');
  if (!live) return;
  const st = s.stats;
  if (tab === 'energy') {
    live.innerHTML = `<div class="card"><div>Demande ${watts(st.demand ?? 0)}<small>☀️ ${watts(st.fromSun ?? 0)} · 🔋 ${watts(st.fromBat ?? 0)} · ⛽ ${watts(st.fromGen ?? 0)} · 🔌 ${watts(st.fromGrid ?? 0)}${s.grid.down > 0 ? ' (PANNE)' : ''}</small>
      <div class="bar"><i style="width:${st.batteryCap ? (s.power.charge / st.batteryCap) * 100 : 0}%"></i></div>
      <small>Batterie ${st.batteryCap ? Math.round((s.power.charge / st.batteryCap) * 100) : 0} % · tarif ${(st.tariff * 1000).toFixed(2)} $/kW·s ${st.tariff > 0.0015 ? '(heures pleines)' : '(heures creuses)'}</small></div></div>`;
  } else if (tab === 'market') {
    live.innerHTML = `<div class="card"><div>Cours : ${(BASE_COIN_PRICE * s.price).toFixed(0)} $<small>Difficulté ×${sim.difficulty(s).toFixed(2)} · ${fmt(st.hash ?? 0)} H/s</small></div></div>`;
    drawSpark();
  } else if (tab === 'item') {
    const f = sim.findItem(s, selectedId);
    if (f) { const b = s.buildings[f.bi]; live.innerHTML = `<div class="card"><div>Température du lieu : ${b.temp.toFixed(0)} °C<small>${b.tripped ? 'Disjoncteur sauté' : b.shutdown ? 'Surchauffe : arrêt' : b.temp > 70 ? 'Ralenti par la chaleur' : 'Fonctionne'}</small></div></div>`; }
  }
}

function drawSpark() {
  const c = $('spark');
  if (!c) return;
  c.width = c.clientWidth; c.height = c.clientHeight;
  const g = c.getContext('2d'), h = s.priceHistory;
  const min = Math.min(...h), max = Math.max(...h, min + 0.01);
  g.strokeStyle = '#4caf50'; g.lineWidth = 2; g.beginPath();
  h.forEach((v, i) => { const x = (i / Math.max(1, h.length - 1)) * c.width, y = c.height - ((v - min) / (max - min)) * (c.height - 10) - 5; i ? g.lineTo(x, y) : g.moveTo(x, y); });
  g.stroke();
}

function renderChips() {
  const el = $('chips');
  el.innerHTML = '';
  BUILDINGS.forEach((d, i) => {
    if (!s.buildings[i].unlocked) return;
    const b = document.createElement('button');
    b.textContent = d.name; b.className = i === bi ? 'active' : '';
    b.onclick = () => { bi = i; view.focusBuilding(i); renderChips(); };
    el.append(b);
  });
}

// ---------- HUD ----------
function updateHud() {
  const st = s.stats, b = s.buildings[bi];
  $('money').textContent = s.dev ? '∞ $' : fmt(s.money) + ' $';
  $('coins').textContent = s.coins.toFixed(4);
  $('power').textContent = `⚡ ${watts(st.demand ?? 0)}${s.grid.down > 0 ? ' · PANNE' : ''} · +${fmt(st.revenuePerSec ?? 0)} $/s · −${fmt(st.costPerSec ?? 0)} $/s`;
  $('temp').textContent = `🌡 ${b.temp.toFixed(0)}°C${b.tripped ? ' ⚠️' : ''}`;
  const hour = Math.floor(((s.time % DAY_LENGTH) / DAY_LENGTH) * 24);
  $('clock').textContent = `${hour}h`;
}

// ---------- Boucle ----------
renderChips();
if (offline) toast(`Hors ligne ${Math.round(offline.secs / 60)} min : +${offline.coins.toFixed(4)} 🪙`, 'good');
else if (s.time === 80) toast('Bienvenue ! Ouvrez la Boutique pour poser votre première machine.', 'good');
view.rebuild();

let last = performance.now(), liveT = 0, saveT = 0, hiddenAt = 0;
function frame(now) {
  const dt = Math.min(0.25, (now - last) / 1000);
  last = now;
  const speed = s.dev ? s.devSpeed || 1 : 1;
  for (let n = 0; n < Math.ceil(speed / 5); n++) sim.step(s, (dt * speed) / Math.ceil(speed / 5));
  if (s.dev) s.money = DEV_MONEY;
  while (s.events.length) { const e = s.events.shift(); toast(e.msg, e.type); if (e.type === 'bad') view.rebuild(); }
  liveT += dt; saveT += dt;
  if (liveT > 0.5) { liveT = 0; updateHud(); updateLive(); }
  if (saveT > 5) { saveT = 0; save(s); }
  view.update(dt, s);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hiddenAt = Date.now(); save(s); return; }
  const secs = Math.min(MAX_OFFLINE, (Date.now() - hiddenAt) / 1000);
  if (hiddenAt && secs > 30) { const c = sim.simulateOffline(s, secs); toast(`Absence ${Math.round(secs / 60)} min : +${c.toFixed(4)} 🪙`, 'good'); }
  hiddenAt = 0; last = performance.now();
});
addEventListener('pagehide', () => save(s));
addEventListener('resize', () => view.resize());

if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register('./sw.js');
