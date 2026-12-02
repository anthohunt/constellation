# Grille des juges — version minimale

Grille unique des vérificateurs de la chasse (`veille-launch-researcher`, brief `pipeline/templates/brief-verificateur.md`). Elle est injectée telle quelle aux vérificateurs, jamais aux chasseurs. Cette version donne des ancres courtes ; chaque installation peut la préciser pour son sujet.

Règle commune : **nommer, sinon zéro.** Une note au-dessus de 0 cite l'objet qui la justifie (un lien, une archive, un chiffre). Un critère = un appel séparé du juge.

## Éliminatoires (oui / non)

Un seul « non » et le finding tombe, quelles que soient ses notes.

| | Question |
|---|---|
| E1 | Le fait est-il vrai, tel qu'énoncé ? |
| E2 | La source existe-t-elle, et peut-on la vérifier (page ouverte, date lisible) ? |
| E3 | Les sources sont-elles indépendantes ? Trois articles qui reprennent le même communiqué comptent pour une. |
| E4 | Le plancher de conséquence est-il franchi : le fait change-t-il quelque chose pour quelqu'un ? |
| E5 | Le fait est-il nouveau pour ce lecteur, c'est-à-dire absent des trois dernières archives ? |

## Critères notés (0 à 3)

| Critère | 0 | 1 | 2 | 3 |
|---|---|---|---|---|
| **Poids** (constaté en ligne, hors barre) | personne n'en parle | une reprise | plusieurs reprises indépendantes | repris largement, y compris hors du milieu |
| **Disruptivité** | rien ne change | change une pratique locale | change la façon de faire d'un métier | change ce qu'un acteur du domaine peut faire |
| **Delta** (contre l'archive citée) | déjà livré | précision sur un fait livré | suite nette d'un fait livré | fait nouveau |
| **Matière** | une annonce sans contenu | un chiffre ou un détail vérifiable | un travail publié (données, code, méthode) | un travail indépendant qui le confirme |
| **Contradiction** | aucune | nuance un consensus | contredit une source reconnue | renverse un consensus, preuves à l'appui |

L'**affinité** (goûts appris du lecteur) s'étiquette comme le poids : elle sert à la distillation, pas au passage.

## La barre de passage

Un finding passe quand :

- tous les éliminatoires sont à « oui » ;
- **et** `delta ≥ 1` ;
- **et** `matière ≥ 1` ;
- **et** au moins une de : `disruptivité ≥ 1`, `matière ≥ 2`, `contradiction ≥ 1`.

Le poids ne conditionne pas le passage : sinon la chasse écarterait mécaniquement ce qui est peu relayé mais nouveau, ce qu'une veille doit justement apporter. Un finding refusé repart au chasseur avec le motif par critère et l'ancre manquée, pas avec une note globale.
