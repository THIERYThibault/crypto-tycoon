export const DAY_LENGTH = 240; // secondes réelles pour un cycle jour/nuit

export const ITEMS = {
  pi:    { kind: 'miner', name: 'Mini PC',     price: 40,    hash: 60,     watts: 15,   color: 0x4caf50, h: 0.3 },
  gpu:   { kind: 'miner', name: 'Rig GPU',     price: 800,   hash: 1000,   watts: 350,  color: 0x2196f3, h: 0.6 },
  rig6:  { kind: 'miner', name: 'Rig 6 GPU',   price: 3500,  hash: 5000,   watts: 1400, color: 0x9c27b0, h: 0.9 },
  asic:  { kind: 'miner', name: 'ASIC S9',     price: 16000, hash: 25000,  watts: 3000, color: 0xff9800, h: 1.0 },
  asic2: { kind: 'miner', name: 'ASIC Pro',    price: 70000, hash: 100000, watts: 3500, color: 0xf44336, h: 1.2 },
  fan:   { kind: 'cooler', name: 'Ventilateur', price: 150,  cooling: 400,  watts: 20,  color: 0x90a4ae, h: 0.8 },
  ac:    { kind: 'cooler', name: 'Climatiseur', price: 900,  cooling: 1500, watts: 300, color: 0xeceff1, h: 1.0 },
  liq:   { kind: 'cooler', name: 'Watercooling', price: 4500, cooling: 5000, watts: 600, color: 0x00bcd4, h: 1.1 },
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
export const REWARD = 2e-6;          // pièces par hash et par seconde (avant difficulté)
export const BASE_COIN_PRICE = 1000;
export const K_WATTS_PER_DEGREE = 25;
export const SELL_RATIO = 0.6;
export const MAX_OFFLINE = 2 * 3600;
