import test from 'node:test';
import assert from 'node:assert/strict';
import { newState, step, placeItem, sellItem, buyPower, sunAt } from '../src/sim.js';

const noRand = () => 0.5; // jamais de panne (0.5 > dt*0.003)

test('un mini PC rapporte des pièces et coûte de l\'électricité', () => {
  const s = newState();
  assert.equal(placeItem(s, 0, 'pi', 0, 0), null);
  const money = s.money;
  step(s, 10, noRand);
  assert.ok(s.coins > 0);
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
