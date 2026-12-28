import { ITEMS } from './data.js';

// Les records ne redescendent pas après une vente, une panne ou un déménagement.
export const milestones = [
  { key: 'miners', target: 1, title: 'Premier atelier', hint: 'Pose un Mini PC sur une case libre.', unit: 'machine', tab: 'shop', action: 'Boutique' },
  { key: 'sales', target: 10, title: 'Première recette', hint: 'Vends pour 10 $ de crypto au total.', unit: '$ vendus', tab: 'market', action: 'Marché' },
  { key: 'variety', target: 3, title: 'Explorateur', hint: 'Produis trois cryptos différentes, pas forcément en même temps.', unit: 'cryptos', tab: 'fleet', action: 'Parc' },
  { key: 'hash', target: 1000, title: 'Cap du kilo', hint: 'Atteins 1 000 H/s de production réelle.', unit: 'H/s', tab: 'fleet', action: 'Parc' },
  { key: 'solar', target: 60, title: 'Au fil du soleil', hint: 'Alimente toute la ferme au solaire pendant 60 secondes cumulées de minage.', unit: 's', tab: 'energy', action: 'Énergie' },
  { key: 'sites', target: 4, title: 'Du garage au campus', hint: 'Possède les quatre lieux de production.', unit: 'lieux', tab: 'buildings', action: 'Lieux' },
];

export const newCareer = () => ({ miners: 0, sales: 0, mined: {}, hash: 0, solar: 0, sites: 1, unlocked: {} });
export const progress = (c, m) => Math.min(m.target, m.key === 'variety' ? Object.keys(c.mined).length : c[m.key]);

export function recordEstate(s) {
  const c = s.career;
  c.miners = Math.max(c.miners, s.buildings.reduce((n, b) => n + b.items.filter(it => ITEMS[it.type].kind === 'miner').length, 0));
  c.sites = s.buildings.filter(b => b.unlocked).length;
}

export function award(s, notify = true) {
  for (const m of milestones) {
    if (s.career.unlocked[m.key] || progress(s.career, m) < m.target) continue;
    s.career.unlocked[m.key] = true;
    if (notify) s.events.push({ type: 'good', msg: `Succès débloqué : ${m.title}` });
  }
}
