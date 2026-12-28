# CryptoFarm Tycoon

Jeu de gestion 3D de ferme de minage (Three.js), installable sur Android comme une app (PWA), jouable hors ligne.

## Jouer sur ton téléphone Android
1. Crée un dépôt GitHub, pousse ce dossier sur la branche `main`.
2. Dépôt → Settings → Pages → Source : **GitHub Actions**. Le workflow publie le jeu.
3. Ouvre `https://<ton-user>.github.io/<depot>/` dans Chrome Android → menu ⋮ → **Installer l'application**.

Test rapide en local (même Wi-Fi) : `npm run build && npx vite preview --host`, puis ouvre l'adresse affichée sur le téléphone.

## Développement
`npm install` · `npm run dev` · `npm test` · `npm run build`

## Mécaniques
Machines (hashrate/watts/chaleur), refroidissement, disjoncteurs, solaire/batteries/groupe/réseau (pannes, heures pleines),
marché fluctuant, difficulté croissante, 4 lieux à acheter, gains hors ligne (2 h max), sauvegarde locale.

Chaque lieu se visite séparément via son bouton : garage avec jardin, cave en coupe, quai logistique et campus informatique. Les machines des autres lieux continuent à tourner. La grille apparaît pendant le placement ; l’onglet Énergie conserve les totaux du parc partagé représenté près du garage.

**Menu → Succès** ouvre le carnet : six objectifs permanents avec suivi, recommandation du prochain objectif et accès à l’écran utile. La progression de production compte aussi hors ligne. Sur une ancienne partie, machines et lieux déjà possédés sont reconnus ; les records de production et le cumul des ventes démarrent avec la mise à jour. En boutique, la marge électrique annoncée tient compte des équipements allumés à pleine charge, avant réduction thermique.
