# Sécurité de WordKeep

WordKeep est un gestionnaire de mots de passe **Alpha, sans audit de sécurité indépendant**. Il ne doit pas être présenté comme inviolable ou comme un remplacement validé d’un gestionnaire audité. Les tests automatisés vérifient certains comportements ; ils ne prouvent pas l’absence de vulnérabilité.

## Modèle de protection

Le contenu du coffre — identifiants, emails, mots de passe, noms de services et notes — est chiffré avant son enregistrement local. Le chiffrement utilise AES-256-GCM avec une clé de 256 bits dérivée de la phrase secrète maîtresse par PBKDF2-SHA-256, avec 600 000 itérations et un sel aléatoire. Chaque enregistrement utilise un nouveau vecteur d’initialisation aléatoire.

La phrase secrète maîtresse n’est pas enregistrée avec le coffre. La clé de session reste dans le processus de l’application pendant le déverrouillage et est abandonnée au verrouillage. Le nettoyage de la mémoire est soumis aux limites du moteur JavaScript : il ne garantit pas l’effacement immédiat de toutes les copies en mémoire.

Les sauvegardes exportées contiennent le coffre chiffré. Leur sécurité dépend notamment de la robustesse de la phrase secrète ; une copie peut être attaquée hors ligne. Les anciennes sauvegardes conservent leur ancienne phrase secrète après un changement de celle du coffre courant.

## Limites connues

- Aucun audit indépendant ni certification de sécurité.
- Aucune protection absolue contre un système compromis, un logiciel espion, un accès administrateur, une capture d’écran ou une version malveillante de l’application.
- Les secrets sont accessibles à l’application pendant que le coffre est ouvert.
- Le presse-papiers et son historique sont gérés par le système d’exploitation. Copier un secret peut l’y exposer.
- Aucune récupération de la phrase secrète maîtresse, synchronisation distante ou sauvegarde automatique garantie.
- Les données locales peuvent être effacées, corrompues ou perdues avec l’appareil. Le chiffrement ne garantit pas leur disponibilité.
- Le bilan de sécurité porte sur la longueur et la réutilisation des mots de passe du coffre. Il ne vérifie pas les fuites de données et ne certifie pas les comptes.
- Les changements de mots de passe et les créations de comptes ou d’alias utilisables s’effectuent chez les fournisseurs concernés.

## Bonnes pratiques d’utilisation

Utilisez une phrase secrète longue, unique et difficile à deviner. Activez la double authentification chez vos fournisseurs. Maintenez votre système et l’application à jour, verrouillez le coffre lorsque vous avez terminé et réduisez l’usage du presse-papiers pour les secrets sensibles.

Exportez régulièrement une sauvegarde chiffrée dans un emplacement distinct. Vérifiez sa restauration avec précaution et conservez la phrase secrète séparément. Ne publiez jamais votre coffre, même chiffré, dans un dépôt ou dans un rapport de bug.

Le dossier de données Linux se trouve normalement dans `~/.config/WordKeep`, sous réserve de la configuration de votre environnement. Le supprimer peut effacer le coffre. Les exports chiffrés sont le moyen prévu pour transférer les données.

## Signaler une vulnérabilité

Utilisez de préférence **Security → Advisories → Report a vulnerability** sur le dépôt, si le signalement privé y est activé. Ne placez jamais de mots de passe, de clés, de phrase secrète ou de coffre personnel dans une issue publique.

Si cette option n’est pas disponible, ouvrez uniquement une issue demandant un canal de contact privé, sans détail exploitable ni donnée sensible. Le projet ne promet actuellement aucun délai de réponse ou de correction.

Un signalement utile indique la version, le système, les conditions nécessaires et des étapes de reproduction utilisant des données fictives. Les anciennes versions Alpha ne bénéficient d’aucun engagement de maintenance : utilisez la version disponible la plus récente après avoir consulté ses notes de publication.

## Confidentialité locale depuis la version 0.4

Le générateur et les fiches masquent les mots de passe par défaut. L’affichage volontaire expire après 15 secondes, comme celui de la phrase maîtresse. Le verrouillage nettoie les champs et ferme les fenêtres de restauration. Le correcteur orthographique est désactivé.

Les boutons de copie utilisent le presse-papiers natif. L’effacement conditionnel après 30 secondes est anticipé à la fermeture ou lors d’un verrouillage système détecté. Il ne couvre ni les copies manuelles, ni les historiques, ni un arrêt brutal de l’application.
