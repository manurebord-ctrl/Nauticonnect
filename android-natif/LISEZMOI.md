# Nauticonnect Essai (branche appli-native)

Appli Android à part, construite en parallèle. Elle ne remplace rien et ne touche pas au site.

- Identifiant : `ch.nauticonnect.essai` (l'appli du Play Store est `ch.nauticonnect.app`).
- Étape 1 : enregistreur GPS écran éteint (écran « Essai GPS »).
- Étape 2 : la page lance et arrête l'enregistreur (`nauticonnect://sortie/...`), qui lui rend le trajet dans l'adresse, après le `#`. Côté page : `?natif=essai`, fonctions `nt...` dans `app.js`.
- Ne pas fusionner cette branche dans `main` sans accord.
