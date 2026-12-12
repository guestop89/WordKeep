<p align="center"><img src="assets/icon.png" width="100" alt="Renard et cadenas WordKeep"></p>
<h1 align="center">WordKeep · ALPHA</h1>
<p align="center">Votre vie numérique, bien gardée.<br>Par <a href="https://github.com/guestop89">@guestop89</a> · Version 0.7.0-alpha.1</p>

Un gestionnaire de mots de passe pour ordinateur, en français, avec neuf styles sombres, un coffre chiffré local et des accès rapides. **Version expérimentale sans audit indépendant.** Testez avec des données fictives avant tout usage réel et conservez des sauvegardes chiffrées.

**[Télécharger WordKeep pour Windows 64 bits (.exe)](https://github.com/guestop89/WordKeep/releases/download/v0.7.0-alpha.1/WordKeep-0.7.0-alpha.1-x64-Setup.exe)** · [Tous les téléchargements](https://github.com/guestop89/WordKeep/releases/tag/v0.7.0-alpha.1)

![Le nouveau coffre sombre WordKeep — données fictives](docs/images/coffre.jpg)

## Une mise à jour pensée pour le quotidien

- Neuf styles illustrés, accessibles dès la connexion via **Style**, ou dans **Réglages & sauvegardes**. Le choix reste sur cet appareil.
- Cliquez trois fois sur le renard pour découvrir ses trois réactions. Chaque paysage est animé, des pétales de sakura aux étoiles filantes. Choisissez **Revoir l’ouverture** dans la galerie de connexion pour rejouer l’animation. Un clic ou une touche permet de la passer.
- Vue concentrée, aide clavier, indicateur Verr. Maj et retours de chargement.


- Import CSV avec aperçu, corbeille chiffrée pendant 30 jours et changement de mot de passe en deux étapes.
- Sauvegardes automatiques dans un dossier choisi, avec sept versions distinctes et récupération du coffre avant restauration.
- Presse-papiers à expiration conditionnelle, verrouillage de session, recherche au clavier et animations brèves du renard et des catégories.

- **Comptes importants**, **Comptes secondaires**, **Comptes jetables** : vos catégories, dans cet ordre.
- Logos intégrés pour 18 services courants, avec initiale pour les autres sites. Aucune requête vers un fournisseur de favicons.
- Favoris et accès prioritaires, copie d’identifiant et de mot de passe, ouverture du site dans le navigateur système.
- Recherche instantanée dans une catégorie ou dans tout le coffre avec **Ctrl / ⌘ + K**.
- Liste compacte et option de réduction des animations.
- Bilan sécurité : secrets courts, réutilisations, 2FA à renseigner et adresses de sites manquantes, avec actions directes.
- Générateur cryptographique, sauvegardes chiffrées, restauration et changement de phrase secrète maîtresse.
- Filigrane **@guestop89** dans l’application, y compris les fenêtres de détail.

![Galerie des neuf styles illustrés](docs/images/styles.jpg)

## Installation

Téléchargez les fichiers depuis les [préversions GitHub](https://github.com/guestop89/WordKeep/releases).

### Linux x64

L’installateur `.run` inclut le moteur Electron et ajoute WordKeep ALPHA au menu des applications, sans droits administrateur :

```bash
chmod +x WordKeep-0.7.0-alpha.1-linux-x64-installer.run
./WordKeep-0.7.0-alpha.1-linux-x64-installer.run
```

Une AppImage est également proposée. Son lancement direct nécessite FUSE 2 ; privilégiez l’installateur `.run` lorsque FUSE 2 est absent.

### Windows x64

1. [Téléchargez l’installateur Windows x64](https://github.com/guestop89/WordKeep/releases/download/v0.7.0-alpha.1/WordKeep-0.7.0-alpha.1-x64-Setup.exe).
2. Ouvrez le fichier `WordKeep-0.7.0-alpha.1-x64-Setup.exe` et suivez les étapes de l’assistant.
3. Lancez WordKeep depuis le menu Démarrer.

Cette préversion ne dispose pas de signature Authenticode. Pour vérifier le téléchargement, comparez le résultat de `Get-FileHash .\WordKeep-0.7.0-alpha.1-x64-Setup.exe -Algorithm SHA256` dans PowerShell avec la ligne correspondante de [SHA256SUMS](https://github.com/guestop89/WordKeep/releases/download/v0.7.0-alpha.1/SHA256SUMS).

### Mise à jour depuis 0.1

**Le coffre, son format chiffré, son origine locale et l’emplacement de stockage restent identiques.** Les anciens espaces sont renommés : Mon coffre → Comptes importants ; Nouveaux comptes → Comptes secondaires ; Identités de test → Comptes jetables. Aucun compte n’est supprimé ni déplacé. Favoris et déclaration de 2FA démarrent désactivés pour les anciens enregistrements.

L’installateur Linux remplace les fichiers de l’application par une copie préparée dans un dossier séparé et conserve la version installée précédente pour un retour arrière. Il ne lit ni ne modifie le coffre. Si WordKeep est déjà ouvert, fermez puis rouvrez l’application pour voir la mise à jour. Exportez une sauvegarde chiffrée avant toute mise à jour importante.

## Vos données, sous votre contrôle

- Chiffrement local **AES-256-GCM**, clé non exportable, IV aléatoire renouvelé à chaque enregistrement.
- **PBKDF2-SHA-256, 600 000 itérations**, sel aléatoire de 32 octets.
- Noms, identifiants, mots de passe, sites, notes, favoris et déclaration de 2FA sont chiffrés ensemble.
- Aucun envoi de secrets au serveur, aucune télémétrie et aucune synchronisation cloud.
- Seuls les réglages d’affichage non sensibles sont enregistrés séparément du coffre.
- Le coffre se verrouille en quittant la fenêtre, après inactivité, ou avant l’ouverture d’un site.

L’adresse d’un site doit être en HTTPS, sans identifiants intégrés ni port personnalisé. Elle s’ouvre dans le navigateur système ; aucun contenu distant n’est chargé dans le coffre. Vérifiez toujours le domaine du fournisseur.

Le profil est normalement enregistré dans `~/.config/WordKeep` sous Linux, selon les variables de configuration du système. Supprimer ce dossier peut supprimer le coffre. Utilisez les exports chiffrés pour les sauvegardes portables. **La phrase secrète maîtresse ne peut pas être récupérée.**

La 2FA est une information déclarée par vous, sans vérification chez le fournisseur. Le bilan local ne recherche pas de fuites et ne certifie pas la sécurité d’un compte. Enregistrer ou modifier un mot de passe dans WordKeep ne change pas le compte réel. Les identités en `@example.invalid` sont fictives et ne reçoivent aucun message.

## Raccourcis

| Raccourci | Action |
| --- | --- |
| Ctrl / ⌘ + K | Rechercher dans tous les comptes |
| Ctrl / ⌘ + N | Ajouter un compte |
| Ctrl / ⌘ + Maj + L | Verrouiller |
| / | Rechercher dans la catégorie |

## Développement et vérifications

Node.js 24 ou plus récent, npm et les dépendances système Electron sont nécessaires.

```bash
npm ci
npm test
npm start
npm run dist:linux
npm run dist:win
```

`dist:linux` construit l’AppImage puis l’installateur Linux à partir de `release/linux-unpacked`. La publication automatique sur GitHub est marquée **Pre-release**. Le fichier `SHA256SUMS` correspond aux téléchargements réellement publiés.

Les tests automatisés couvrent le chiffrement, les anciens coffres, la normalisation, les domaines trompeurs, le bilan local, les routes de fichiers et les permissions du conteneur. Leur réussite ne remplace pas un audit indépendant. Consultez [SECURITY.md](SECURITY.md) et les [notes de version](docs/release-notes.md).

Les pictogrammes de certains services proviennent de Simple Icons, sous CC0, avec attribution dans [assets/SIMPLE-ICONS-LICENSE.md](assets/SIMPLE-ICONS-LICENSE.md). Les autres pictogrammes sont des représentations locales simplifiées. Les marques appartiennent à leurs titulaires.
