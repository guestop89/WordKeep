# WordKeep Alpha

Première version de bureau expérimentale de WordKeep, avec une interface en français et un coffre conservé sur l’appareil.

## Inclus

- Espaces pour les comptes existants, nouveaux comptes et identités de test.
- Ajout, modification, recherche et suppression des accès.
- Générateur cryptographique de mots de passe et d’identités fictives.
- Chiffrement local AES-256-GCM avec dérivation PBKDF2-SHA-256.
- Verrouillage manuel et automatique.
- Export, restauration et changement de phrase secrète maîtresse.
- Bilan local des mots de passe courts ou réutilisés.
- Accès aux pages des fournisseurs pour les opérations nécessitant un compte externe.

## Distribution

Les paquets réellement disponibles et leurs architectures figurent dans les pièces jointes de chaque release. Sous Linux, rendez l’AppImage exécutable avant de l’ouvrir :

```bash
chmod +x WordKeep-*.AppImage
./WordKeep-*.AppImage
```

Les instructions de compilation sont dans le [README](../README.md). Ces notes ne présument pas du succès d’une compilation ni de la publication d’un paquet donné.

## Limites de cette Alpha

Cette version n’a pas fait l’objet d’un audit indépendant. Pour vos secrets critiques, privilégiez un gestionnaire reconnu et audité. Testez d’abord avec des données fictives et exportez une sauvegarde chiffrée.

Le coffre ne se synchronise pas entre appareils. La phrase secrète maîtresse n’est pas récupérable. La perte ou la suppression des données locales sans sauvegarde entraîne une perte d’accès aux données.

Les adresses de test en `@example.invalid` ne reçoivent pas de messages. WordKeep ne crée pas de boîte email ni de compte distant et ne change pas automatiquement les mots de passe chez les fournisseurs. Les liens correspondants ouvrent leurs services officiels.

Consultez la [politique de sécurité](../SECURITY.md) avant toute utilisation avec des secrets réels.


## Attribution et état des paquets

**Par [@guestop89](https://github.com/guestop89)** — watermark dans l’interface et attribution dans À propos.

Le paquet local Linux x64 a été construit avec la distribution officielle Electron 43.8.9. Les 11 tests automatisés passent. Les captures utilisent des données fictives. Cette construction n’est pas signée et sa compatibilité hors de ce PC n’est pas validée. L’AppImage Linux a également été construite ; elle nécessite FUSE 2 pour un lancement direct. Sur ce PC, utilisez l’installateur `.run`. Les paquets Windows ne seront annoncés disponibles qu’après réussite de leur compilation.
