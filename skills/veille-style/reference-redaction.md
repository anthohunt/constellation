# Le texte de référence du style de veille

**Ce que c'est** — un texte d'explication pure, écrit pour ce dépôt et publié sous la même licence que les autres textes (CC BY 4.0). Il donne le grain d'écriture : les gestes de `SKILL.md` en sont tirés, et le juge de style compare chaque essentiel à ce texte. Son profil chiffré est dans `profil-mesure.md`. Pour le remplacer par le vôtre : 1 000 à 1 500 mots d'explication, dans la langue de la veille, puis recalculer le profil avec `python3 outils/profil_style.py reference-redaction.md --corps-apres-tirets`.

---

Une batterie domestique ne stocke pas du soleil. Elle stocke des électrons déplacés, et toute la question est de savoir quand les déplacer.

Prenons une maison équipée de panneaux sur le toit. À midi, les panneaux produisent plus que ce que la maison consomme : le réfrigérateur tourne, une box internet clignote, et c'est à peu près tout. Le surplus a trois destinations possibles. Il peut partir sur le réseau, où il sera payé quelques centimes le kilowattheure. Il peut chauffer un ballon d'eau chaude. Ou il peut entrer dans la batterie, pour ressortir le soir.

Mais le soir, la situation s'inverse. Les panneaux ne produisent plus rien, et la maison consomme le plus : on cuisine, on allume, on lance une machine. Sans batterie, tout ce courant vient du réseau, au prix fort. Avec une batterie, une partie vient de ce qui a été mis de côté à midi.

Sur le papier, le calcul paraît simple. Il ne l'est pas, pour une raison qui tient à la physique de la batterie elle-même.

## Ce qui se passe à l'intérieur

Une batterie au lithium est faite de deux électrodes séparées par un électrolyte. À la charge, des ions lithium quittent une électrode et vont se loger dans l'autre. À la décharge, ils font le chemin inverse. Chaque aller-retour est un cycle.

Or ce trajet n'est pas gratuit. Une partie de l'énergie se perd en chaleur, à l'aller comme au retour : sur une batterie domestique récente, on récupère en général entre 85 et 92 % de ce qu'on a mis. Le reste chauffe le boîtier. Autrement dit, chaque kilowattheure qui passe par la batterie en ressort un peu plus petit.

Il faut aussi compter l'usure. Les électrodes se dégradent un peu à chaque cycle, et plus vite quand la batterie reste longtemps pleine ou quand elle est vidée jusqu'au fond. Les fabricants l'expriment en nombre de cycles garantis : 6 000 cycles, par exemple, avant que la capacité tombe à 70 % de sa valeur de départ. Un cycle complet par jour, cela fait un peu plus de seize ans.

Ces deux chiffres changent la question de départ. Il ne s'agit plus de savoir si la batterie peut stocker le surplus de midi. Il s'agit de savoir si ce stockage rapporte plus qu'il ne coûte.

## Le prix d'un kilowattheure stocké

Le coût d'un cycle se calcule assez facilement. On divise le prix de la batterie par le nombre de kilowattheures qu'elle restituera sur toute sa vie. Une batterie de 10 kWh achetée 6 000 euros, garantie 6 000 cycles, restitue en théorie 60 000 kWh : chaque kilowattheure stocké coûte donc 10 centimes en usure, avant même de compter les pertes.

Ce chiffre se compare ensuite à l'écart entre deux prix. D'un côté, ce qu'on aurait touché en revendant le surplus à midi. De l'autre, ce qu'on aurait payé en achetant le même courant le soir. Si on revend à 6 centimes et qu'on achète à 25, l'écart est de 19 centimes. Les pertes en mangent environ un dixième, l'usure en mange 10 : il reste 7 centimes par kilowattheure stocké.

C'est positif, mais fragile. Que le prix de revente monte, ou que le tarif du soir baisse, et la marge disparaît. Résultat : deux voisins équipés de la même batterie peuvent en tirer des bénéfices très différents : leurs contrats ne sont pas les mêmes.

## Ce que décide le logiciel

Concrètement, toute cette arithmétique est confiée à un petit programme, le gestionnaire d'énergie. Il tourne dans l'onduleur ou dans un boîtier à côté, et il décide toutes les quelques secondes où va chaque watt.

La règle la plus simple consiste à charger dès qu'il y a du surplus et à décharger dès qu'il en manque. Elle suffit dans beaucoup de maisons. Mais elle a un défaut : par une belle journée de juin, la batterie est pleine dès dix heures, et tout le surplus de l'après-midi part sur le réseau au prix le plus bas.

Les gestionnaires plus fins regardent la météo. Si la journée s'annonce ensoleillée, ils retardent la charge pour remplir la batterie avec le pic de l'après-midi. Si elle s'annonce grise, ils chargent tout ce qui passe. Certains vont plus loin et chargent sur le réseau la nuit, quand le courant est moins cher, pour décharger au moment de la pointe.

Chacune de ces stratégies repose sur une prévision. Or une prévision se trompe : un nuage imprévu, un four allumé plus tôt que d'habitude, une voiture électrique branchée sans prévenir. Il faut donc garder une marge. En pratique, la plupart évitent de remplir la batterie au-delà de 90 % et de la vider sous 10 %, ce qui ménage aussi les électrodes.

## La taille qui convient

Reste la question que tout le monde pose en premier : quelle capacité choisir.

Donc tout part de la consommation du soir. Une batterie n'a d'intérêt que pour l'énergie qu'elle déplace vraiment, chaque jour. Si la maison consomme 6 kWh entre le coucher du soleil et le lendemain matin, une batterie de 15 kWh ne sera jamais vidée : un tiers de sa capacité dormira, et son coût par kilowattheure utile montera d'autant.

À l'inverse, une batterie trop petite se remplit en une heure et laisse partir le reste du surplus. Le bon dimensionnement se situe entre les deux, au plus près de ce que la maison consomme quand les panneaux ne produisent plus. Le relevé d'un compteur communicant sur quelques semaines suffit en général à le connaître.

Il faut enfin compter l'hiver. En décembre, les panneaux produisent souvent trois à cinq fois moins qu'en juin. La batterie, dimensionnée sur l'été, restera à moitié vide pendant des semaines. Ça n'a rien d'un défaut : c'est le prix d'un équipement qui travaille selon les saisons.

## Ce qu'il faut retenir

Une batterie domestique ne crée pas d'énergie, elle en perd un peu à chaque passage. Elle rapporte quand l'écart entre le prix du soir et le prix de revente dépasse ce qu'elle coûte en usure et en pertes. Et ce calcul dépend du contrat bien plus que du matériel.

Le reste est affaire de réglage : un gestionnaire qui tient compte de la météo, une plage de charge qui ménage les électrodes, une capacité taillée sur la consommation du soir. Bien réglée, la même batterie peut valoir le double de ce qu'elle vaut mal réglée.
