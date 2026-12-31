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

## Paquet du Play Store 1.1.0, code 6 (prêt, non publié)
Fabriqué par `.github/workflows/android.yml` sur cette branche : paquet Bubblewrap actuel + `android/chrome-first.py` + `android/natif.py`. Déposé dans la branche `paquet-play`.
Essai `android/essai-paquet.sh` réussi sur Android 12, 14 et 15 (mise à jour depuis 1.0.4, GPS écran éteint, coupure et reprise, raccourci SOS, corne). Android 10 : tout sauf la corne, non essayée (Chrome trop vieux sur le téléphone virtuel). Corne coupée dans les réglages : alerte ordinaire, vérifié sur 12 et 14.
Tout de suite après la mise à jour, une page restée ouverte garde l'ancien fonctionnement (GPS de la page) jusqu'à la prochaine ouverture complète.

Dans l'ordre, avec l'accord de Manu à chaque étape :
1. Mettre en ligne la partie page (`app.js`, `sw.js`) : inactive pour l'appli 1.0.4 et le site.
2. Déposer le .aab en test interne (Manu, Bastien) ; déclaration Google pour le GPS avec vidéo.
3. Déployer `notifier` (`corne: true` pour les proches et le loueur). Comparer d'abord avec la version en ligne.
4. Exercice envoyé au seul téléphone de Manu, puis sortie progressive.
Fusionner sur `main` lance la même fabrication et crée la Release.

État au 30 déc. 2026, 20h50 : étapes 1 à 3 faites (page en ligne, 1.1.0 en test interne, déclarations Google envoyées, notifier v28 en ligne). Exercice reçu par Manu avec la corne, appli fermée.
Reste : retour de Bastien, puis Production progressive. Un vrai SOS de bout en bout n'a pas été essayé (il préviendrait les membres).

## 1.1.1, code 7 (31 déc. 2026, prêt, non publié)
Défaut de la 1.1.0 : dès que l'appli déclare ACCESS_FINE_LOCATION, Chrome lui délègue toute la position de la page (commandes `checkAndroidLocationPermission`, `startLocation`, `stopLocation`). Sans réponse de l'appli : erreur 2, plus aucun GPS dans la page (SOS compris).
Réparation : `Position.java`, branché dans `onExtraCommand` du service. GPS du téléphone lu directement, sans limite de temps, y compris en mode avion. La question d'Android est posée par `nauticonnect://sortie/position`, ouverte par la page (bloc NT-POS de `app.js`), car Android 14 interdit de l'ouvrir depuis le service.
Essayé (`android/essai-position.sh`) sur Android 12, 14 et 15. Non vérifié : refus de l'autorisation, vrai téléphone.
Mettre la page en ligne AVANT de publier le paquet. La branche `paquet-110` garde la 1.1.0 pour l'essai de mise à jour.
