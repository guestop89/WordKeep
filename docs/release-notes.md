# WordKeep 0.2.0-alpha.1 — ALPHA

**Par [@guestop89](https://github.com/guestop89)**

Une refonte sombre pour retrouver ses comptes plus vite, avec des actions directes et un bilan sécurité plus utile.

![Coffre WordKeep sombre](https://raw.githubusercontent.com/guestop89/WordKeep/main/docs/images/coffre.jpg)

## Ce qui change

- Catégories : **Comptes importants**, **Comptes secondaire**, **Compte throw away**.
- Thème sombre, transitions douces avec flou bref, réduction des animations et affichage compact.
- Logos locaux, favoris et accès prioritaires ; boutons pour ouvrir un site, copier un identifiant ou copier un mot de passe.
- Recherche globale **Ctrl / ⌘ + K**, ajout **Ctrl / ⌘ + N**, verrouillage **Ctrl / ⌘ + Maj + L**.
- Bilan local repensé : secrets courts, réutilisations, 2FA à renseigner et sites manquants, avec filtres et accès aux comptes concernés.
- Ouverture HTTPS dans le navigateur système après verrouillage immédiat du coffre.
- Mot de passe affiché temporairement pendant 15 secondes dans une fiche.
- Moteur Electron mis à jour vers **43.8.13** et attribution **@guestop89** conservée.

## Installer ou mettre à jour

Sur Linux x64, téléchargez `WordKeep-0.2.0-alpha.1-linux-x64-installer.run`, puis :

```bash
chmod +x WordKeep-0.2.0-alpha.1-linux-x64-installer.run
./WordKeep-0.2.0-alpha.1-linux-x64-installer.run
```

L’installateur ajoute le raccourci au menu, sans droits administrateur, et conserve la version précédente de l’application. Il ne touche pas au profil du coffre. Fermez puis rouvrez WordKeep après la mise à jour si l’application était déjà ouverte. L’AppImage nécessite FUSE 2 pour un lancement direct ; l’installateur `.run` fonctionne sans FUSE.

Un installateur Windows x64 est également prévu dans les téléchargements après compilation réussie.

## Compatibilité et sécurité

Le coffre 0.1 et ses sauvegardes restent compatibles. Les anciennes catégories sont renommées en conservant les données et les identifiants internes. Les nouveaux indicateurs Favori et 2FA commencent à faux pour les enregistrements existants.

Chiffrement AES-256-GCM et PBKDF2-SHA-256 à 600 000 itérations inchangés. Aucun envoi de secrets, aucune requête de favicon et aucune synchronisation cloud. La 2FA est déclarée par vous ; le bilan ne vérifie ni les réglages des fournisseurs ni les fuites de données. Un mot de passe modifié ici doit aussi être changé chez le fournisseur.

**ALPHA expérimentale, non signée et sans audit indépendant.** Utilisez d’abord des données fictives, exportez une sauvegarde chiffrée et conservez votre phrase secrète : elle ne peut pas être récupérée.

![Bilan sécurité](https://raw.githubusercontent.com/guestop89/WordKeep/main/docs/images/securite.jpg)
