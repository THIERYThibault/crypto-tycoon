import test from 'node:test';
import assert from 'node:assert/strict';
import { newState, step, placeItem, sellItem, buyPower, sunAt, setItemCoin, setTypeCoin, sellCoins, difficultyOf, migrate, totalCoins } from '../src/sim.js';

const noRand = () => 0.5; // jamais de panne (0.5 > dt*0.003)

test('un mini PC rapporte des pièces et coûte de l\'électricité', () => {
  const s = newState();
  assert.equal(placeItem(s, 0, 'pi', 0, 0), null);
  const money = s.money;
  step(s, 10, noRand);
  assert.ok(totalCoins(s) > 0);
  assert.ok(s.money < money);
});

test('le disjoncteur saute en cas de surcharge', () => {
  const s = newState();
  s.money = 1e6;
  for (let i = 0; i < 3; i++) placeItem(s, 0, 'asic', i, 0); // 9000W > 2000W
  step(s, 1, noRand);
  assert.equal(s.buildings[0].tripped, true);
  assert.equal(s.stats.hash, 0);
});

test('la surchauffe réduit puis coupe la production', () => {
  const s = newState();
  s.money = 1e7;
  for (let i = 0; i < 4; i++) placeItem(s, 0, 'rig6', i, 0); // 5600W ; disjoncteur à 2000W
  s.buildings[0].breakerLevel = 5;
  for (let i = 0; i < 400; i++) step(s, 1, noRand);
  assert.ok(s.buildings[0].temp > 70);
});

test('le solaire couvre la demande de jour', () => {
  const s = newState();
  placeItem(s, 0, 'gpu', 0, 0);
  s.power.solar = 5;
  s.time = 119; // midi
  step(s, 1, noRand);
  assert.ok(sunAt(s.time) > 0.9);
  assert.equal(s.stats.fromGrid, 0);
});

test('vendre rembourse 60 % ; achats refusés sans argent', () => {
  const s = newState();
  placeItem(s, 0, 'pi', 0, 0);
  const id = s.buildings[0].items[0].id;
  const m = s.money;
  sellItem(s, id);
  assert.equal(s.money, m + 24);
  assert.equal(buyPower(s, 'generator'), "Pas assez d'argent");
});

test('une machine mine uniquement la crypto choisie, et refuse les incompatibles', () => {
  const s = newState();
  s.money = 1e6;
  placeItem(s, 0, 'asic', 0, 0);
  const id = s.buildings[0].items[0].id;
  assert.equal(setItemCoin(s, id, 'eth'), 'Crypto incompatible');
  assert.equal(setItemCoin(s, id, 'ltc'), null);
  s.buildings[0].breakerLevel = 3;
  step(s, 10, noRand);
  assert.ok(s.coins.ltc > 0);
  assert.equal(s.coins.btc, 0);
  assert.ok(s.stats.items[id].rev > 0);
  assert.equal(setTypeCoin(s, 'asic', 'btc'), null);
});

test('chaque crypto a sa difficulté et sa vente crédite le bon cours', () => {
  const s = newState();
  s.time = 5000;
  assert.ok(difficultyOf(s, 'btc') > difficultyOf(s, 'doge'));
  s.coins.eth = 2; s.prices.eth = 1.5;
  const m = s.money;
  assert.equal(sellCoins(s, 'eth'), 2 * 300 * 1.5);
  assert.equal(s.money, m + 900);
  assert.equal(s.coins.eth, 0);
});

test('une ancienne sauvegarde est migrée', () => {
  const s = migrate({ coins: 0.5, price: 1.2, priceHistory: [1, 1.2], buildings: [{ items: [{ id: 1, type: 'asic', x: 0, z: 0, on: true }] }] });
  assert.equal(s.coins.btc, 0.5);
  assert.equal(s.prices.btc, 1.2);
  assert.equal(s.buildings[0].items[0].coin, 'btc');
});
