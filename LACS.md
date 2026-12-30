# Ajouter un lac

1. Copier `lac-troislacs.js` en `lac-<nom>.js` et y mettre les données du lac : contour, ports, balises, dangers, centre et limites de la carte.
2. Déclarer le lac dans `lacs.js` (une ligne). Il reste invisible des membres.
3. Base Supabase : zone autorisée de `ouverts` (positions), fonction `meteo_lacs` (prévisions et alertes).
4. Bulletin vocal : absent tant que les phrases du lac ne sont pas enregistrées (`bulClips` dans `app.js`).
5. Tester avec un accès testeur (table `lac_testeurs`), puis ouvrir avec le réglage `lacs`.

Ni l'appli Android ni la fiche du Play Store ne sont à refaire pour un nouveau lac.
