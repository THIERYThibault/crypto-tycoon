import './style.css';
import { ITEMS, CRYPTOS, BUILDINGS, POWER, BREAKER_UPGRADES, SELL_RATIO, MAX_OFFLINE, DAY_LENGTH } from './data.js';
import * as sim from './sim.js';
import { load, save, reset } from './save.js';
import { createScene } from './render.js';
import { milestones, progress } from './career.js';

const $ = (id) => document.getElementById(id);
const { s, offline } = load();
let lastAbsence = offline;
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
      if (result(sim.moveItem(s, placing.moveId, t.bi, t.x, t.z))) { setPlacing(null); refresh(); }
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
    ? `${ITEMS[placing.type].name} · ${ITEMS[placing.type].price} $${sim.ratedLoad(s, bi) + ITEMS[placing.type].watts > sim.breakerWatts(s, bi) ? ' · ⚠ Risque de surcharge' : ' · touche une case libre'}`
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
$('sell').onclick = () => { const g = sim.sellCoins(s); toast(`+${fmt(g)} $`, 'good'); if (tab === 'market') renderSheet(); };

function openTab(t) {
  tab = t;
  document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('active', b.dataset.tab === t));
  $('sheet').hidden = !t;
  if (t) renderSheet();
}

const openGroups = new Set();
let binds = [];
const bind = (node, fn) => { binds.push(() => fn(node)); fn(node); };
const el = (tag, cls = '', html = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; };
const price = (p) => (p < 1 ? p.toFixed(3) : p < 100 ? p.toFixed(2) : p.toFixed(0));
const signed = (v) => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(2);
const coinTag = (k) => (k ? `<span class="tag" style="--cc:${CRYPTOS[k].color}">${CRYPTOS[k].sym}</span>` : '');

function itemStatus(it, st) {
  const b = s.buildings[st?.bi ?? 0];
  if (!it.on) return ['off', 'Éteint'];
  if (b.tripped) return ['bad', 'Disjoncteur'];
  if (b.shutdown) return ['bad', 'Surchauffe'];
  if (b.temp > 70) return ['warn', 'Ralenti'];
  return ['ok', 'Actif'];
}

function coinChips(allowed, active, onPick, est) {
  const row = el('div', 'chips2');
  for (const k of allowed) {
    const c = CRYPTOS[k];
    const b = el('button', 'chip' + (active === k ? ' active' : ''), `<span style="color:${c.color}">${c.icon}</span> ${c.sym}${est ? `<small>${est(k)}</small>` : ''}`);
    b.onclick = () => onPick(k);
    row.append(b);
  }
  return row;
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
  binds = [];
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
        ? `${fmt(d.hash)} H/s · ${d.watts} W · ${(d.hash / d.watts).toFixed(1)} H/W · ${d.coins.map((k) => CRYPTOS[k].sym).join(' ')}`
        : `Refroidit ${d.cooling} W · consomme ${d.watts} W`;
      const projected = sim.ratedLoad(s, bi) + d.watts, limit = sim.breakerWatts(s, bi);
      const circuit = projected > limit ? `<span class="neg">⚠ ${watts(projected)} / ${watts(limit)} à pleine charge : surcharge</span>` : `${watts(limit - projected)} de marge après pose`;
      add(card(d.name, `${sub}<br>${circuit}`, `${fmt(d.price)} $`, () => { openTab(null); setPlacing({ type }); }, s.money < d.price, 'primary'));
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
        () => { if (b.unlocked) { bi = i; view.focusBuilding(i); renderChips(); openTab(null); } else if (result(sim.buyBuilding(s, i))) { toast(`${d.name} acheté !`, 'good'); refresh(); renderChips(); } },
        !b.unlocked && s.money < d.price, b.unlocked ? '' : 'primary'));
    });
  } else if (tab === 'fleet') {
    add(h('Parc de machines'));
    const groups = {};
    s.buildings.forEach((b, i) => b.items.forEach((it) => (groups[it.type] ??= []).push({ it, bi: i })));
    const types = Object.keys(ITEMS).filter((t) => groups[t]);
    const total = el('div', 'card');
    const totalInfo = el('div');
    total.append(totalInfo);
    bind(totalInfo, (n) => {
      const st = s.stats;
      n.innerHTML = `${types.reduce((a, t) => a + groups[t].length, 0)} machines · ${fmt(st.hash ?? 0)} H/s · ${watts(st.demand ?? 0)}<small>Net ${signed((st.revenuePerSec ?? 0) - (st.costPerSec ?? 0))} $/s (+${(st.revenuePerSec ?? 0).toFixed(2)} / −${(st.costPerSec ?? 0).toFixed(2)})</small>`;
    });
    add(total);
    if (!types.length) add(card('Aucune machine', 'Achetez-en dans la Boutique', null));
    for (const type of types) {
      const d = ITEMS[type], list = groups[type], open = openGroups.has(type);
      const grp = el('div', 'grp');
      const head = el('div', 'grp-head');
      const info = el('div', 'grp-info');
      head.append(info, el('span', 'caret', open ? '▾' : '▸'));
      head.onclick = () => { open ? openGroups.delete(type) : openGroups.add(type); renderSheet(); };
      bind(info, (n) => {
        const its = s.stats.items ?? {};
        let hs = 0, w = 0, net = 0, ok = 0;
        for (const { it } of list) { const x = its[it.id]; if (!x) continue; hs += x.hash; w += x.watts; net += x.rev - x.cost; if (x.hash > 0 || (d.kind === 'cooler' && x.watts > 0)) ok++; }
        n.innerHTML = `<b>${d.name}</b> ×${list.length}<small>${d.kind === 'miner' ? `${fmt(hs)} H/s · ${watts(w)} · <span class="${net >= 0 ? 'pos' : 'neg'}">${signed(net)} $/s</span>` : `${watts(w)} · ❄ ${watts(d.cooling * list.length)}`} · ${ok}/${list.length} actives</small>`;
      });
      grp.append(head);
      if (open) {
        const tools = el('div', 'grp-tools');
        if (d.kind === 'miner') {
          const cur = new Set(list.map(({ it }) => sim.coinFor(it)));
          tools.append(el('small', '', 'Tout miner :'), coinChips(d.coins, cur.size === 1 ? [...cur][0] : null, (k) => { sim.setTypeCoin(s, type, k); renderSheet(); }));
        }
        const allOn = list.every(({ it }) => it.on);
        const tg = el('button', '', allOn ? 'Tout éteindre' : 'Tout allumer');
        tg.onclick = () => { sim.setTypePower(s, type, !allOn); renderSheet(); };
        tools.append(tg);
        grp.append(tools);
        for (const { it, bi: b } of list) {
          const row = el('div', 'rowm');
          row.onclick = () => { selectedId = it.id; openTab('item'); };
          bind(row, (n) => {
            const x = s.stats.items?.[it.id];
            const [cls, label] = itemStatus(it, x);
            const net = x ? x.rev - x.cost : 0;
            n.innerHTML = `<i class="dot ${cls}"></i><span class="rname">${BUILDINGS[b].name} <small>${it.x + 1},${it.z + 1} · ${label}</small></span>${d.kind === 'miner' ? `${coinTag(sim.coinFor(it))}<span class="rh">${fmt(x?.hash ?? 0)} H/s</span><b class="${net >= 0 ? 'pos' : 'neg'}">${signed(net)}</b>` : `<span class="rh">❄ ${d.cooling} W</span>`}`;
          });
          grp.append(row);
        }
      }
      add(grp);
    }
  } else if (tab === 'market') {
    add(h('Marché'));
    const sum = el('div', 'card');
    const sumInfo = el('div');
    const sellAll = el('button', 'primary', 'Tout vendre');
    sellAll.onclick = () => { const g = sim.sellCoins(s); if (g > 0) toast(`+${fmt(g)} $`, 'good'); };
    sum.append(sumInfo, sellAll);
    bind(sumInfo, (n) => {
      const st = s.stats, v = sim.portfolioValue(s);
      n.innerHTML = `Portefeuille : ${fmt(v)} $<small>${fmt(st.hash ?? 0)} H/s · +${(st.revenuePerSec ?? 0).toFixed(2)} $/s · −${(st.costPerSec ?? 0).toFixed(2)} $/s</small>`;
      sellAll.disabled = v <= 0;
    });
    add(sum);
    for (const [k, c] of Object.entries(CRYPTOS)) {
      const box = el('div', 'coin');
      box.style.setProperty('--cc', c.color);
      box.innerHTML = `<div class="coin-top"><span class="coin-ico">${c.icon}</span><div class="coin-name">${c.name}<small>${c.about}</small></div><div class="coin-px"><b></b><small></small></div></div><canvas class="spark mini"></canvas><div class="coin-info"></div>`;
      const act = el('div', 'coin-act');
      const sellBtn = el('button', 'primary', 'Vendre');
      sellBtn.onclick = () => { const g = sim.sellCoins(s, k); if (g > 0) toast(`+${fmt(g)} $ (${c.sym})`, 'good'); };
      act.append(sellBtn);
      box.append(act);
      bind(box, (n) => {
        const h2 = s.priceHistory[k], p = sim.coinPrice(s, k), chg = (h2[h2.length - 1] / h2[0] - 1) * 100;
        const t = s.trends[k], bc = s.stats.byCoin?.[k];
        n.querySelector('.coin-px b').textContent = `${price(p)} $ ${t ? (t.drift > 0 ? '🚀' : '📉') : ''}`;
        const chgEl = n.querySelector('.coin-px small');
        chgEl.textContent = `${chg >= 0 ? '▲' : '▼'} ${Math.abs(chg).toFixed(1)} %`;
        chgEl.className = chg >= 0 ? 'pos' : 'neg';
        drawSpark(n.querySelector('canvas'), h2, chg >= 0 ? '#39ff88' : '#ff4d6d');
        n.querySelector('.coin-info').innerHTML = `Stock ${s.coins[k].toFixed(4)} ${c.sym} ≈ ${fmt(s.coins[k] * p)} $<br>⛏ ${fmt(bc?.hash ?? 0)} H/s · +${(bc?.revPerSec ?? 0).toFixed(2)} $/s · difficulté ×${sim.difficultyOf(s, k).toFixed(2)}`;
        sellBtn.disabled = s.coins[k] <= 0;
      });
      add(box);
    }
  } else if (tab === 'item') {
    const f = sim.findItem(s, selectedId);
    if (!f) return openTab(null);
    const d = ITEMS[f.it.type];
    add(h(d.name), live);
    if (d.kind === 'miner') {
      const pick = el('div', 'card col');
      pick.append(el('div', '', 'Crypto minée<small>Choisissez ce que cette machine produit</small>'));
      pick.append(coinChips(d.coins, sim.coinFor(f.it), (k) => { sim.setItemCoin(s, selectedId, k); renderSheet(); },
        (k) => `${signed((d.hash * CRYPTOS[k].rev * s.prices[k]) / sim.difficultyOf(s, k))} $/s`));
      add(pick);
    }
    add(card(f.it.on ? 'Allumé' : 'Éteint', `${d.watts} W`, f.it.on ? 'Éteindre' : 'Allumer', () => { sim.toggleItem(s, selectedId); renderSheet(); }));
    add(card('Déplacer', 'Choisir une autre case', 'Déplacer', () => { openTab(null); setPlacing({ moveId: selectedId }); }));
    add(card('Vendre', `Remboursement ${Math.round(SELL_RATIO * 100)} %`, `${fmt(Math.floor(d.price * SELL_RATIO))} $`, () => { sim.sellItem(s, selectedId); openTab(null); view.rebuild(); }, false, 'danger'));
  } else if (tab === 'career') {
    add(h('Carnet de ferme'));
    const overview = el('div', 'card');
    bind(overview, n => { n.textContent = `${Object.keys(s.career.unlocked).length} / ${milestones.length} succès acquis${s.devUsed ? ' · Partie avec mode développeur' : ''}`; });
    add(overview);
    if (lastAbsence) {
      const { secs, value, cost, badges } = lastAbsence;
      add(card('Dernière absence', `${Math.ceil(secs / 60)} min simulées · production estimée à ${fmt(value)} $ au cours du retour · énergie payée : ${fmt(cost)} $${badges ? ` · ${badges} succès acquis` : ''}`));
    }
    for (const m of milestones) {
      const entry = card(m.title, m.hint, m.action, () => openTab(m.tab));
      const status = document.createElement('small');
      const bar = document.createElement('progress');
      bar.max = m.target;
      bar.setAttribute('aria-label', m.title);
      entry.firstElementChild.append(bar, status);
      bind(status, n => {
        bar.value = progress(s.career, m);
        n.textContent = s.career.unlocked[m.key] ? '✓ Acquis' : `${Math.floor(bar.value)} / ${m.target} ${m.unit}`;
      });
      add(entry);
    }
  } else if (tab === 'menu') {
    add(h('Menu'));
    const journal = card('Carnet de ferme', '', 'Succès', () => openTab('career'), false, 'primary');
    bind(journal.querySelector('small'), n => {
      const next = milestones.find(m => !s.career.unlocked[m.key]);
      n.textContent = next ? `Prochain objectif : ${next.title}. ${next.hint}` : 'Collection complète !';
    });
    add(journal);
    add(card('Aide', 'Posez des machines, surveillez électricité et température. Glissez pour tourner, pincez pour zoomer.'));
    if (s.dev) {
      add(h('🛠 Mode développeur'));
      add(card('Argent illimité', 'Actif', 'Désactiver', () => toggleDev(false), false, 'danger'));
      add(card('Vitesse du jeu', `×${s.devSpeed || 1}`, 'Changer', () => { const v = [1, 5, 20, 100]; s.devSpeed = v[(v.indexOf(s.devSpeed || 1) + 1) % v.length]; renderSheet(); }));
      add(card('Pièces', '+1 000 de chaque crypto', '+1000', () => { for (const k in s.coins) s.coins[k] += 1000; }));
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
  for (const fn of binds) fn();
  const live = $('live');
  if (!live) return;
  const st = s.stats;
  if (tab === 'energy') {
    live.innerHTML = `<div class="card"><div>Demande ${watts(st.demand ?? 0)}<small>☀️ ${watts(st.fromSun ?? 0)} · 🔋 ${watts(st.fromBat ?? 0)} · ⛽ ${watts(st.fromGen ?? 0)} · 🔌 ${watts(st.fromGrid ?? 0)}${s.grid.down > 0 ? ' (PANNE)' : ''}</small>
      <div class="bar"><i style="width:${st.batteryCap ? (s.power.charge / st.batteryCap) * 100 : 0}%"></i></div>
      <small>Batterie ${st.batteryCap ? Math.round((s.power.charge / st.batteryCap) * 100) : 0} % · tarif ${(st.tariff * 1000).toFixed(2)} $/kW·s ${st.tariff > 0.0007 ? '(heures pleines)' : '(heures creuses)'}</small></div></div>`;
  } else if (tab === 'item') {
    const f = sim.findItem(s, selectedId);
    if (f) {
      const b = s.buildings[f.bi], x = st.items?.[f.it.id];
      const [, label] = itemStatus(f.it, x);
      const mine = x?.coin ? `<br>${coinTag(x.coin)} ${fmt(x.hash)} H/s · +${x.rev.toFixed(3)} $/s · −${x.cost.toFixed(3)} $/s · net ${signed(x.rev - x.cost)} $/s` : '';
      live.innerHTML = `<div class="card"><div>${label} · ${b.temp.toFixed(0)} °C dans ${BUILDINGS[f.bi].name}<small>${b.tripped ? 'Disjoncteur sauté' : b.shutdown ? 'Surchauffe : arrêt' : b.temp > 70 ? 'Ralenti par la chaleur' : 'Fonctionne normalement'}${mine}</small></div></div>`;
    }
  }
}

function drawSpark(c, h, color) {
  if (!c) return;
  c.width = c.clientWidth || 300; c.height = c.clientHeight || 80;
  const g = c.getContext('2d');
  const min = Math.min(...h), max = Math.max(...h, min + 0.01);
  g.strokeStyle = color; g.lineWidth = 2; g.beginPath();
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
  $('coins').textContent = `${fmt(sim.portfolioValue(s))} $`;
  $('power').textContent = `⚡ ${watts(st.demand ?? 0)}${s.grid.down > 0 ? ' · PANNE' : ''}`;
  $('power').classList.toggle('bad', s.grid.down > 0);
  const net = (st.revenuePerSec ?? 0) - (st.costPerSec ?? 0);
  $('net').textContent = `${net >= 0 ? '▲ +' : '▼ −'}${fmt(Math.abs(net))} $/s`;
  $('net').className = 'pill ' + (net >= 0 ? 'pos' : 'neg');
  $('temp').textContent = `🌡 ${b.temp.toFixed(0)}°C${b.tripped ? ' ⚠️' : ''}`;
  $('temp').classList.toggle('bad', b.temp > 70 || b.tripped);
  const hour = Math.floor(((s.time % DAY_LENGTH) / DAY_LENGTH) * 24);
  $('clock').textContent = `${hour >= 6 && hour < 19 ? '☀️' : '🌙'} ${String(hour).padStart(2, '0')}h`;
}

// ---------- Boucle ----------
renderChips();
if (offline) toast(`Hors ligne ${Math.round(offline.secs / 60)} min : +${fmt(offline.value)} $ minés`, 'good');
else if (s.time === 80) toast('Premier objectif : pose un Mini PC depuis la Boutique. Retrouve tes succès dans Menu.', 'good');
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
  if (hiddenAt && secs > 30) { lastAbsence = sim.absenceReport(s, secs); toast(`Retour : production estimée à ${fmt(lastAbsence.value)} $. Bilan dans le carnet.`, 'good'); if (tab === 'career') renderSheet(); }
  hiddenAt = 0; last = performance.now();
});
addEventListener('pagehide', () => save(s));
addEventListener('resize', () => view.resize());

if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register('./sw.js');
