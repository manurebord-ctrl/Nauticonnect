# Nauticonnect Essai (branche appli-native)

Appli Android à part, construite en parallèle. Elle ne remplace rien et ne touche pas au site.

- Identifiant : `ch.nauticonnect.essai` (l'appli du Play Store est `ch.nauticonnect.app`).
- Étape 1 : enregistreur GPS écran éteint (écran « Essai GPS »).
- Étape 2 : la page lance et arrête l'enregistreur (`nauticonnect://sortie/...`), qui lui rend le trajet dans l'adresse, après le `#`. Côté page : `?natif=essai`, fonctions `nt...` dans `app.js`.
- Ne pas fusionner cette branche dans `main` sans accord.

## Corne de brume (30 déc. 2026)
- Validée par Manu sur son Samsung : écran éteint, puis appli fermée (0.5, bouton de test local).
- Validé sur téléphone virtuel : une notification du site marquée `corne:sos-…` sonne la corne ; SOS lointain et météo gardent le son ordinaire.
- Qui l'entend (décision de Manu) : les membres sur l'eau à moins de 5 km et le loueur du bateau. Les autres reçoivent la notification normale.

À faire le jour du remplacement au Play Store :
1. Allumer `AlerteService` (dans le paquet Play, le lien avec le site existe déjà ; `SiteAlias` ne sert qu'à l'essai).
2. Mettre en ligne `sw.js` de cette branche (il ajoute `corne:` si le serveur envoie `corne: true`).
3. Dans `notifier`, ajouter `corne: true` aux envois « SOS de votre locataire » et « À X km de vous », et aux exercices. Rien d'autre.
4. Retirer `USE_EXACT_ALARM`, `SCHEDULE_EXACT_ALARM`, `CorneRecepteur` et le bouton de test.
5. Essayer avec un exercice envoyé au seul téléphone de Manu.
