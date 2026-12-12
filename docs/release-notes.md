# WordKeep 0.7.0-alpha.1

- Le repère et le fond de sélection glissent ensemble entre les onglets. Le contenu défile d’un seul mouvement, dans le sens de la navigation.
- Trois nouveaux styles rejoignent la galerie. **Aurore polaire** illumine les montagnes et le lac, **Kyoto vermeil** anime les lanternes et les feuilles d’érable, **Minuit néon** dessine une ville rétrofuturiste au coucher du soleil.
- Le style actuel reste sélectionné. Les réglages de réduction des mouvements restent prioritaires.

Version alpha sans audit indépendant.

# WordKeep 0.6.0-alpha.1

- À l’ouverture, deux lumières convergent autour du renard. Il rejoint le formulaire en suivant un arc. Un clic ou une touche permet de passer la séquence à tout moment.
- Sur la page de connexion, cliquez sur le renard ou utilisez Entrée ou Espace quand il a le focus. Il alterne entre trois réactions avec des cœurs, des étoiles et des empreintes.
- Chaque style a ses propres mouvements, des vagues du Bleu abyssal aux lucioles de la Forêt de jade.
- Après un ajout réussi, une étoile rejoint le compteur des favoris s’il est visible. Une copie réussie déclenche une petite onde lumineuse.
- La réduction des animations reste disponible dans les réglages. Le verrouillage reste immédiat.

Version alpha sans audit indépendant.

# WordKeep 0.5.0-alpha.1

## Six styles illustrés

Choisissez **Style** dès l’écran de connexion ou **Style de WordKeep** dans **Réglages & sauvegardes**. La sélection est immédiate et conservée sur cet appareil. Le coffre chiffré garde son format.

- **Dunes cuivrées** associe un soleil couchant et des dunes. C’est le style par défaut.
- **Rose sakura** place le renard entre deux cerisiers en fleurs.
- **Graphite** dessine des lignes Art déco sur un fond presque noir.
- **Bleu abyssal** mêle des vagues indigo et des reflets de lune.
- **Forêt de jade** déploie des crêtes enneigées et des sapins dans la brume.
- **Nébuleuse** présente des planètes à anneaux et des constellations.

## Animations

L’emblème réagit à la souris dans son cadre et salue au clic. Le choix de style s’étend à l’ouverture, que vous pouvez rejouer depuis la galerie. La navigation, les favoris, les copies et les filtres donnent de courts retours visuels. Les préférences de réduction des mouvements du système restent prioritaires.

Version alpha sans audit indépendant.

# WordKeep 0.4.0-alpha.1

## Interface

- À l’ouverture, le renard rejoint le formulaire en 1,36 seconde. Un clic ou une frappe interrompt immédiatement la transition. Les préférences de réduction des mouvements sont respectées.
- Des courbes colorées entourent le cadran lumineux du coffre. Chaque section possède un accent de couleur, un pictogramme et un repère de sélection.
- Les cartes et leurs icônes apparaissent progressivement au changement de catégorie.

## Confidentialité et intégrité

- Les secrets du générateur restent masqués par défaut. Les révélations expirent après 15 secondes.
- Le verrouillage nettoie les brouillons, aperçus et résultats. Le changement de phrase vérifie la session avant enregistrement.
- L’application refuse les permissions Web et désactive la correction orthographique. La copie native expire aussi lors du verrouillage système détecté.
- Les imports CSV exigent un fichier UTF-8 et acceptent jusqu’à 5 000 comptes selon la place disponible. Le format chiffré v1 reste inchangé.
- Les sauvegardes locales vérifient le contenu avant de sauter une copie identique. Un échec de remplacement du coffre déclenche une tentative de restauration de la copie de secours précédente.

Version alpha sans audit indépendant.

# WordKeep 0.3.1-alpha.1

L’interface adopte une ambiance graphite et ambre, avec des motifs de fond discrets et une mascotte animée à l’entrée du coffre.

## Apparence et mouvements

- Quadrillage fin à l’accueil et arcs gravés dans le fond du coffre.
- Renard vectoriel enrichi, métal du cadenas, gravures, halo et points sur les arcs.
- Flottement lent, mouvements d’oreilles espacés, réaction au survol et au focus, puis animation de l’anse à l’ouverture.
- Transitions brèves des dialogues, de la navigation et des boutons. Les mouvements s’arrêtent avec la réduction système, le réglage de WordKeep ou la perte de focus. Les effets ambiants se mettent en pause après déverrouillage.
- Surfaces, contrastes, boutons et champs harmonisés. Identifiants et actions restent accessibles dans une fenêtre étroite.

## Confort

- Vue concentrée mémorisée, pour masquer les statistiques et les raccourcis favoris et afficher davantage de comptes.
- Aide aux raccourcis accessible par le bouton « ? » et le clavier.
- Indicateur Verr. Maj sur la phrase maîtresse et boutons Voir/Masquer avec libellés accessibles.
- Retours de chargement pendant l’ouverture et l’enregistrement.
- Notifications refermables et erreurs visuellement distinctes.
- Le lien de récupération du coffre précédent apparaît lorsqu’une copie est disponible.

## Validation

27 tests automatisés, parcours Electron avec coffres fictifs, vérification visuelle de l’accueil et du coffre aux formats 1280 × 900 et 800 × 720, réduction dynamique des mouvements et contrôle du verrouillage immédiat.

---

# WordKeep 0.3.0-alpha.1

Cette version ajoute les vingt améliorations de sécurité, de gestion des comptes, de confort et d’animation.

## Sécurité

1. Une sauvegarde se vérifie avant le remplacement du coffre. Une copie chiffrée du coffre précédent permet de revenir en arrière depuis l’accueil.
2. Les copies expirent après 30 secondes si le presse-papiers contient toujours le texte copié par WordKeep.
3. Le coffre se verrouille à la veille et au verrouillage de session. Sous Linux, la surveillance utilise logind lorsque les outils de session sont disponibles.
4. La phrase maîtresse se remasque lorsque la fenêtre perd le focus et sa saisie est effacée au verrouillage système.
5. Le workflow de publication génère des attestations de provenance et refuse de remplacer une version publiée. Les attestations seront disponibles pour les paquets produits par ce workflow.

## Utilitaire

1. Import CSV local avec correspondance des colonnes, aperçu et doublons décochés par défaut. Les secrets ne figurent pas dans l’aperçu.
2. Préparation chiffrée d’un nouveau mot de passe, conservation de l’ancien et confirmation après changement chez le fournisseur.
3. Sauvegardes automatiques après modification et déverrouillage dans un dossier choisi. Les sept dernières versions chiffrées distinctes sont conservées.
4. Corbeille chiffrée récupérable pendant 30 jours. Les accès expirés sont retirés à la prochaine ouverture réussie. Une suppression définitive demande confirmation.
5. Boutons pour afficher la suite dans la recherche globale et le bilan de sécurité.

## Confort

1. Ctrl+K conserve la fiche en cours. Fermer une fiche modifiée demande confirmation.
2. Navigation dans les résultats avec les flèches et Entrée.
3. Retour du focus sur le bon compte après un favori et sur le filtre choisi.
4. Délai d’inactivité mémorisé et indication de la cause du verrouillage.
5. Identifiant conservé sur une deuxième ligne dans les fenêtres étroites.

## Esthétique et animations

1. Marqueur glissant entre catégories.
2. Mouvement bref du renard après déverrouillage.
3. Impulsion de l’étoile après enregistrement du favori.
4. Confirmation visuelle locale après copie, avec état d’erreur distinct.
5. Fondu bref lors des changements de page, sans rejouer le flou sur chaque modification.

La réduction des mouvements système et le réglage de WordKeep s’appliquent aux effets. Le verrouillage masque immédiatement les secrets.

## Installation et compatibilité

L’installateur Linux ajoute WordKeep ALPHA au menu des applications et conserve la version précédente de l’application. Les coffres 0.1 et 0.2 restent lisibles. La corbeille et les mots de passe en attente sont inclus dans le coffre chiffré.

Choisissez le dossier des sauvegardes automatiques dans « Réglages & sauvegardes ». L’historique d’un gestionnaire de presse-papiers tiers est géré par celui-ci.

WordKeep reste une ALPHA expérimentale sans audit indépendant. L’attestation de provenance décrit la construction d’un paquet et ne constitue pas un audit de sécurité ni une signature Authenticode.
