import {
  ITEMS, BUILDINGS, BREAKER_UPGRADES, POWER, GRID_TARIFF, REWARD, BASE_COIN_PRICE,
  K_WATTS_PER_DEGREE, SELL_RATIO, DAY_LENGTH,
} from './data.js';

export function newState() {
  return {
    version: 1,
    money: 300, coins: 0, price: 1, priceHistory: [1], marketTimer: 0,
    time: 80, nextId: 1, dev: false, devUsed: false, devSpeed: 1,
    buildings: BUILDINGS.map((b, i) => ({
      unlocked: i === 0, breakerLevel: 0, tripped: false, shutdown: false, temp: 20, items: [],
    })),
    power: { solar: 0, battery: 0, charge: 0, generator: false, genOn: false },
    grid: { down: 0 },
    stats: {}, events: [],
  };
}

export const sunAt = (t) => Math.max(0, Math.sin(2 * Math.PI * (((t % DAY_LENGTH) / DAY_LENGTH) - 0.25)));
export const isPeak = (t) => { const p = (t % DAY_LENGTH) / DAY_LENGTH; return p >= 0.33 && p < 0.83; };
export const difficulty = (s) => Math.min(3, 1 + s.time / 7200);
export const breakerWatts = (s, i) => BUILDINGS[i].breaker * (1 + s.buildings[i].breakerLevel);
export const batteryCapacity = (s) => s.power.battery * POWER.battery.capacity;

const event = (s, type, msg) => s.events.push({ type, msg });
const randn = (rng) => Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng());

export function step(s, dt, rng = Math.random) {
  s.time += dt;
  const sun = sunAt(s.time);
  const tariff = GRID_TARIFF * (isPeak(s.time) ? 1.6 : 0.8);

  // Marché : marche aléatoire avec retour vers 1
  s.marketTimer += dt;
  while (s.marketTimer >= 2) {
    s.marketTimer -= 2;
    s.price = Math.min(3, Math.max(0.3, s.price * Math.exp(randn(rng) * 0.05 + (1 - s.price) * 0.03)));
    s.priceHistory.push(s.price);
    if (s.priceHistory.length > 60) s.priceHistory.shift();
  }

  // Panne du réseau
  if (s.grid.down > 0) {
    s.grid.down -= dt;
    if (s.grid.down <= 0) { s.grid.down = 0; event(s, 'good', 'Le courant est revenu'); }
  } else if (rng() < dt * 0.003) {
    s.grid.down = 20 + rng() * 30;
    event(s, 'bad', 'Panne de courant EDF !');
  }

  // Demande par bâtiment
  let demand = 0;
  const info = s.buildings.map((b, i) => {
    const bi = { demand: 0, heat: 0, throttle: 1 };
    if (!b.unlocked) return bi;
    if (b.temp >= 90 && !b.shutdown) { b.shutdown = true; event(s, 'bad', `${BUILDINGS[i].name} : surchauffe, arrêt !`); }
    if (b.shutdown && b.temp <= 60) { b.shutdown = false; event(s, 'good', `${BUILDINGS[i].name} : température normale`); }
    bi.throttle = b.shutdown ? 0 : b.temp <= 70 ? 1 : Math.max(0, (90 - b.temp) / 20);
    if (!b.tripped) {
      for (const it of b.items) {
        const d = ITEMS[it.type];
        if (!it.on) continue;
        bi.demand += d.kind === 'miner' ? d.watts * bi.throttle : d.watts;
      }
      if (bi.demand > breakerWatts(s, i)) {
        b.tripped = true; bi.demand = 0;
        event(s, 'bad', `${BUILDINGS[i].name} : disjoncteur sauté !`);
      }
    }
    demand += bi.demand;
    return bi;
  });

  // Approvisionnement : solaire > batterie > groupe > réseau
  const p = s.power;
  const sunW = p.solar * POWER.solar.watts * sun;
  let rem = demand;
  const fromSun = Math.min(rem, sunW);
  rem -= fromSun;
  const cap = batteryCapacity(s);
  p.charge = Math.min(cap, p.charge + (sunW - fromSun) * dt);
  const fromBat = Math.min(rem, p.charge / dt);
  p.charge -= fromBat * dt;
  rem -= fromBat;
  let fromGen = 0;
  if (p.generator && p.genOn && s.money > 0) {
    fromGen = Math.min(rem, POWER.generator.watts);
    rem -= fromGen;
  }
  let fromGrid = 0;
  if (s.grid.down <= 0 && s.money > 0) { fromGrid = rem; rem = 0; }
  const unmet = rem;
  const ratio = demand > 0 ? (demand - unmet) / demand : 1;

  const cost = (fromGrid * tariff + fromGen * POWER.generator.fuel) * dt;
  s.money = Math.max(0, s.money - cost);

  // Minage et chaleur
  let hash = 0;
  s.buildings.forEach((b, i) => {
    if (!b.unlocked) return;
    const bi = info[i];
    let heat = 0, cooling = BUILDINGS[i].baseCooling;
    if (!b.tripped) {
      for (const it of b.items) {
        const d = ITEMS[it.type];
        if (!it.on) continue;
        if (d.kind === 'miner') { hash += d.hash * bi.throttle * ratio; heat += d.watts * bi.throttle * ratio; }
        else cooling += d.cooling * ratio;
      }
    }
    const target = 16 + 8 * sun + Math.max(0, heat - cooling) / K_WATTS_PER_DEGREE;
    b.temp += (target - b.temp) * Math.min(1, dt * 0.15);
    bi.heat = heat; bi.cooling = cooling;
  });
  const mined = hash * REWARD / difficulty(s) * dt;
  s.coins += mined;

  s.stats = {
    demand, sunW, fromSun, fromBat, fromGen, fromGrid, unmet, hash, tariff, sun,
    coinsPerSec: hash * REWARD / difficulty(s),
    revenuePerSec: hash * REWARD / difficulty(s) * BASE_COIN_PRICE * s.price,
    costPerSec: fromGrid * tariff + fromGen * POWER.generator.fuel,
    batteryCap: cap, info,
  };
}

export function simulateOffline(s, seconds, rng = Math.random) {
  const before = s.coins;
  for (let t = 0; t < seconds; t += 5) step(s, Math.min(5, seconds - t), rng);
  s.events.length = 0;
  return s.coins - before;
}

// ---- Actions (retournent null si OK, sinon un message d'erreur) ----
export function placeItem(s, bi, type, x, z) {
  const b = s.buildings[bi], def = ITEMS[type], size = BUILDINGS[bi].size;
  if (!b?.unlocked || !def) return 'Indisponible';
  if (x < 0 || z < 0 || x >= size || z >= size) return 'Hors de la zone';
  if (b.items.some((it) => it.x === x && it.z === z)) return 'Case occupée';
  if (s.money < def.price) return "Pas assez d'argent";
  s.money -= def.price;
  b.items.push({ id: s.nextId++, type, x, z, on: true });
  return null;
}

export function findItem(s, id) {
  for (let bi = 0; bi < s.buildings.length; bi++) {
    const it = s.buildings[bi].items.find((i) => i.id === id);
    if (it) return { bi, it };
  }
  return null;
}

export function sellItem(s, id) {
  const f = findItem(s, id);
  if (!f) return 'Introuvable';
  s.buildings[f.bi].items = s.buildings[f.bi].items.filter((i) => i.id !== id);
  s.money += Math.floor(ITEMS[f.it.type].price * SELL_RATIO);
  return null;
}

export function moveItem(s, id, bi, x, z) {
  const f = findItem(s, id);
  const size = BUILDINGS[bi].size;
  if (!f || !s.buildings[bi].unlocked) return 'Indisponible';
  if (x < 0 || z < 0 || x >= size || z >= size) return 'Hors de la zone';
  if (s.buildings[bi].items.some((i) => i.id !== id && i.x === x && i.z === z)) return 'Case occupée';
  s.buildings[f.bi].items = s.buildings[f.bi].items.filter((i) => i.id !== id);
  Object.assign(f.it, { x, z });
  s.buildings[bi].items.push(f.it);
  return null;
}

export function toggleItem(s, id) {
  const f = findItem(s, id);
  if (f) f.it.on = !f.it.on;
}

export function sellCoins(s) {
  const gain = s.coins * BASE_COIN_PRICE * s.price;
  s.money += gain; s.coins = 0;
  return gain;
}

export function buyBuilding(s, bi) {
  const b = s.buildings[bi];
  if (b.unlocked) return 'Déjà acheté';
  if (s.money < BUILDINGS[bi].price) return "Pas assez d'argent";
  s.money -= BUILDINGS[bi].price; b.unlocked = true;
  return null;
}

export function upgradeBreaker(s, bi) {
  const b = s.buildings[bi];
  const cost = BREAKER_UPGRADES[b.breakerLevel];
  if (cost === undefined) return 'Niveau maximum';
  if (s.money < cost) return "Pas assez d'argent";
  s.money -= cost; b.breakerLevel++;
  return null;
}

export function resetBreaker(s, bi) { s.buildings[bi].tripped = false; }

export function buyPower(s, kind) {
  const d = POWER[kind];
  if (kind === 'generator') {
    if (s.power.generator) return 'Déjà acheté';
  } else if (s.power[kind] >= d.max) return 'Maximum atteint';
  if (s.money < d.price) return "Pas assez d'argent";
  s.money -= d.price;
  if (kind === 'generator') s.power.generator = true; else s.power[kind]++;
  return null;
}
