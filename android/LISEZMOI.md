# Appli Android de Nauticonnect (Play Store)

La coquille Android est fabriquée par GitHub (onglet « Actions », « Appli Android (Play Store) »).

- Nouvelle version : changer `version.txt` (code de version, puis nom), par exemple `5 1.0.4`.
  Le changement lance la fabrication ; le fichier `.aab` signé arrive dans « Releases ».
- La clé de signature est dans les secrets du dépôt (`NC_KEYSTORE_B64`, `NC_KEY_PASSWORD`), jamais dans les fichiers.
- Ne plus refaire le paquet avec le site PWABuilder : il effacerait le réglage « Chrome d'abord ».
