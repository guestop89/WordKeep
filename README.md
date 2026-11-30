<p align="center">
  <img src="assets/icon.png" width="112" alt="Logo WordKeep : un renard et un cadenas">
</p>

<h1 align="center">WordKeep</h1>
<p align="center"><strong>Votre vie numérique, bien gardée.</strong><br>Gestionnaire de mots de passe local pour ordinateur · ALPHA</p>

WordKeep rassemble vos identifiants, emails, mots de passe et notes dans un coffre chiffré sur votre appareil. Son interface en français sépare les comptes existants, les nouveaux comptes et les identités fictives destinées aux tests.

**Cette version Alpha n’a pas fait l’objet d’un audit de sécurité indépendant.** Elle peut contenir des défauts et ne garantit aucune protection absolue. Pour vos secrets critiques, privilégiez un gestionnaire reconnu et audité. Testez WordKeep avec des données fictives et conservez des sauvegardes chiffrées.

<p align="center">
  <img src="docs/images/accueil.jpg" alt="Écran d’accueil et création du coffre WordKeep" width="920">
</p>

## Fonctionnalités

- Coffre local : ajout, modification, recherche et suppression des accès.
- Trois espaces : **Mon coffre**, **Nouveaux comptes** et **Identités de test**.
- Générateur de mots de passe à longueur et alphabets personnalisables.
- Chiffrement AES-256-GCM ; clé dérivée de la phrase secrète maîtresse avec PBKDF2-SHA-256 et 600 000 itérations.
- Verrouillage manuel, après inactivité et lorsque la fenêtre perd sa visibilité.
- Export et restauration de sauvegardes chiffrées, changement de phrase secrète maîtresse.
- Bilan local des mots de passe courts ou réutilisés.
- Liens vers les pages des fournisseurs pour modifier un mot de passe ou créer un véritable alias email.

<p align="center">
  <img src="docs/images/coffre.jpg" alt="Le coffre WordKeep et ses espaces de rangement" width="920">
</p>

## Installer sous Linux

[Téléchargements ALPHA](https://github.com/guestop89/WordKeep/releases/tag/v0.1.0-alpha.1)

Le paquet Linux recommandé pour ce PC est l’installateur **Linux x64** `WordKeep-0.1.0-alpha.1-linux-x64-installer.run`. Rendez-le exécutable puis lancez-le :

```bash
chmod +x WordKeep-0.1.0-alpha.1-linux-x64-installer.run
./WordKeep-0.1.0-alpha.1-linux-x64-installer.run
```

Il ajoute WordKeep ALPHA au menu des applications, sans droits administrateur. Une AppImage Linux x64 est également construite. Elle nécessite FUSE 2 pour un lancement direct ; ce PC ne dispose pas de FUSE 2. Le format Windows est prévu par le workflow ; sa disponibilité dépend des pièces jointes effectivement publiées.

## Premiers pas

1. Créez une phrase secrète maîtresse longue et unique, d’au moins 16 caractères. Conservez-la dans un endroit sûr : WordKeep ne peut pas la récupérer.
2. Ajoutez un accès ou essayez le générateur avec des données fictives.
3. Exportez une sauvegarde depuis **Réglages & sauvegardes**, puis conservez-la dans un emplacement distinct.
4. Vérifiez que vous pouvez restaurer cette sauvegarde avant de dépendre du coffre.

Le dossier de données de l’application est normalement **`~/.config/WordKeep`** sous Linux. Un environnement utilisant un autre répertoire de configuration peut modifier cet emplacement. Ce dossier contient aussi les données techniques du moteur d’affichage : utilisez l’export du coffre pour vos sauvegardes portables. Supprimer le dossier de données peut supprimer le coffre.

## Ce que fait réellement WordKeep

Les secrets du coffre sont chiffrés ensemble avant leur enregistrement local. La phrase secrète maîtresse n’est pas enregistrée avec le coffre et aucune synchronisation entre appareils n’est proposée.

Enregistrer un accès ne crée pas de compte chez un fournisseur. Modifier sa copie dans WordKeep ne change pas le mot de passe du compte réel : effectuez d’abord le changement sur le site officiel, puis mettez à jour le coffre. Les liens vers ces sites nécessitent une connexion Internet.

Les adresses générées en **`@example.invalid`** sont fictives et ne reçoivent aucun message. Pour un alias utilisable, créez-le auprès d’un fournisseur d’alias, puis enregistrez-le dans WordKeep.

Le chiffrement ne protège pas un coffre ouvert contre un appareil compromis, une capture d’écran ou un logiciel espion. Les mots de passe copiés passent par le presse-papiers et peuvent rester dans son historique. Consultez [SECURITY.md](SECURITY.md) pour connaître les limites et le signalement des vulnérabilités.

## Développement

Prérequis : Node.js et npm compatibles avec les versions indiquées par le projet, ainsi que les dépendances système nécessaires à Electron sur votre distribution.

```bash
npm ci
npm start
npm test
npm run dist:linux
```

- `npm start` ouvre l’application en développement.
- `npm test` lance les tests disponibles ; leur réussite ne remplace pas un audit indépendant.
- `npm run dist:linux` prépare les paquets Linux selon la configuration du projet. Consultez le journal de compilation pour le résultat réel.

Voir les [notes de version Alpha](docs/release-notes.md). Le paquet Linux local a été construit ; les tests automatisés passent. La validation visuelle porte sur l’interface locale. La validation native complète et la compatibilité entre distributions restent à effectuer.

## Auteur

WordKeep est publié par **[@guestop89](https://github.com/guestop89)**. Cette attribution figure dans l’accueil, le coffre et la fenêtre À propos.

## Paquet Linux de cette ALPHA

Le paquet local `WordKeep-0.1.0-alpha.1-linux-x64-install.tar.gz` contient le moteur Electron officiel 43.8.9. Il cible Linux x64 ; sa compatibilité avec toutes les distributions n’est pas validée.

```bash
tar -xzf WordKeep-0.1.0-alpha.1-linux-x64-install.tar.gz
cd WordKeep-0.1.0-alpha.1
./install-local.sh
```

Le raccourci **WordKeep ALPHA** est ajouté au menu des applications, sans droits administrateur. Pour lancer sans installer : `./wordkeep`. Les paquets utilisent la distribution Electron officielle. Les paquets ne sont pas signés. Les captures montrent l’interface avec des données fictives.

La génération d’AppImage et d’installateur Windows est configurée dans `.github/workflows/alpha.yml`. L’AppImage Linux a été construite ; sur ce PC sans FUSE 2, utilisez l’installateur `.run`. Windows reste à valider. Le workflow publie une **préversion**, à partir d’un tag `v0.1.0-alpha.1` ou d’un déclenchement manuel.

![Générateur local de mots de passe — données fictives](docs/images/generateur.jpg)
