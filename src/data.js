export const DAY_LENGTH = 240; // secondes réelles pour un cycle jour/nuit

export const ITEMS = {
  pi:    { kind: 'miner', name: 'Mini PC',     price: 40,    hash: 60,     watts: 15,   color: 0x4caf50, h: 0.3, coins: ['xmr', 'doge'] },
  gpu:   { kind: 'miner', name: 'Rig GPU',     price: 800,   hash: 1000,   watts: 350,  color: 0x2196f3, h: 0.6, coins: ['eth', 'xmr', 'ltc', 'doge'] },
  rig6:  { kind: 'miner', name: 'Rig 6 GPU',   price: 3500,  hash: 5000,   watts: 1400, color: 0x9c27b0, h: 0.9, coins: ['eth', 'xmr', 'ltc', 'doge'] },
  asic:  { kind: 'miner', name: 'ASIC S9',     price: 16000, hash: 25000,  watts: 3000, color: 0xff9800, h: 1.0, coins: ['btc', 'ltc', 'doge'] },
  asic2: { kind: 'miner', name: 'ASIC Pro',    price: 70000, hash: 100000, watts: 3500, color: 0xf44336, h: 1.2, coins: ['btc', 'ltc'] },
  fan:   { kind: 'cooler', name: 'Ventilateur', price: 150,  cooling: 400,  watts: 20,  color: 0x90a4ae, h: 0.8 },
  ac:    { kind: 'cooler', name: 'Climatiseur', price: 900,  cooling: 1500, watts: 300, color: 0xeceff1, h: 1.0 },
  liq:   { kind: 'cooler', name: 'Watercooling', price: 4500, cooling: 5000, watts: 600, color: 0x00bcd4, h: 1.1 },
};

// rev = $ par H/s et par seconde au cours de base, avant difficulté.
// La difficulté monte avec le temps de jeu (growth) jusqu'à un plafond (cap).
export const CRYPTOS = {
  btc:  { name: 'Bitcoin',  sym: 'BTC',  icon: '₿', color: '#f7931a', price: 1000, rev: 0.0025, cap: 3,   growth: 1 / 7200, vol: 0.05, about: 'ASIC uniquement. Stable, difficulté qui monte vite.' },
  eth:  { name: 'Ethereum', sym: 'ETH',  icon: 'Ξ', color: '#8c9eff', price: 300,  rev: 0.0022, cap: 2.5, growth: 1 / 6000, vol: 0.07, about: 'Rigs GPU. Bon compromis.' },
  ltc:  { name: 'Litecoin', sym: 'LTC',  icon: 'Ł', color: '#b0bec5', price: 60,   rev: 0.0019, cap: 2.2, growth: 1 / 5000, vol: 0.08, about: 'GPU et ASIC. Volatilité moyenne.' },
  xmr:  { name: 'Monero',   sym: 'XMR',  icon: 'ɱ', color: '#ff6d00', price: 150,  rev: 0.0018, cap: 2,   growth: 1 / 4500, vol: 0.06, about: 'Mini PC et GPU. Difficulté douce.' },
  doge: { name: 'Dogecoin', sym: 'DOGE', icon: 'Ð', color: '#ffd54f', price: 0.2,  rev: 0.0014, cap: 1.4, growth: 1 / 9000, vol: 0.12, about: 'Tout le monde peut miner. Très volatile.' },
};

export const BUILDINGS = [
  { name: 'Garage',      size: 6,  price: 0,      breaker: 2000, baseCooling: 300 },
  { name: 'Sous-sol',    size: 8,  price: 5000,   breaker: 4000, baseCooling: 500 },
  { name: 'Entrepôt',    size: 12, price: 60000,  breaker: 8000, baseCooling: 1000 },
  { name: 'Datacenter',  size: 16, price: 250000, breaker: 16000, baseCooling: 2500 },
];

export const BREAKER_UPGRADES = [500, 2000, 8000, 30000, 100000]; // coût de chaque palier (+100%)

export const POWER = {
  solar:     { name: 'Panneau solaire', price: 1200, max: 20, watts: 400 },
  battery:   { name: 'Batterie',        price: 4000, max: 10, capacity: 150000 }, // W·s
  generator: { name: 'Groupe électrogène', price: 8000, watts: 4000, fuel: 0.003 },
};

export const GRID_TARIFF = 0.0007;   // $ par W et par seconde (heures creuses x0.8, pleines x1.6)
export const K_WATTS_PER_DEGREE = 25;
export const SELL_RATIO = 0.6;
export const MAX_OFFLINE = 2 * 3600;
