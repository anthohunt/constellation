---
name: veille-modify
description: À utiliser quand l'opérateur invoque `/veille-modify <watch>` ou veut changer le réglage d'une veille — axes, mission, périmètre, cadence, hors-périmètre explicite, profil du lecteur. Discussion en réunion pour identifier ce qui doit changer dans le subject file (et accessoirement preferences/current-stack), proposer le diff, appliquer. Trigger phrases : "je veux modifier la veille X", "il faut changer X dans la veille Y", "brainstorm sur la veille Z", "rework les axes de X", "la veille X part trop dans Y, à corriger".
---

# Veille modify — meta-tuning d'une watch

## Pourquoi

Au fil des runs, le lecteur se rend compte qu'une veille dérive : axes mal calibrés, scope trop large, sujets répétitifs, profil de l'utilisateur obsolète, etc. Plutôt que de patcher au coup par coup via `/veille-feedback` (qui est par-finding), `/veille-modify` ouvre une discussion meta sur **la veille elle-même** — sa mission, ses axes, son scope.

C'est aussi le bon endroit pour réagir aux insights cross-run : "tiens, ai-infra n'arrête pas de me proposer du solaire mais je n'en ai pas → il faut que la veille comprenne ma stack actuelle" (cas réel 2026-05-22 qui a déclenché la création du système current-stack.md).

## Quand l'invoquer

- la commande `/veille-modify <watch>`
- "je veux modifier la veille X", "rework la veille Y", "il faut changer X dans Y"
- Le lecteur pointe un pattern récurrent qui n'est pas un finding isolé mais une dérive globale ("ça part toujours dans la même direction qui ne m'intéresse pas", "je vois jamais de findings sur Z alors que c'est mon priorité")

## Ce que ce skill peut modifier

Fichiers modifiables par ce skill :

| Fichier | Contenu | Quand modifier |
|---|---|---|
| `$VEILLE_SUBJECTS_DIR/<watch>.md` | Mission, axes, cadence, profil du lecteur, hors-scope, `findings` par axe (plus de « volume cible » global — purge 2026-07-30) | Refonte structurelle (changer un axe, élargir/réduire scope, mettre à jour profil) |
| `$VEILLE_STATE_DIR/<watch>-current-stack.md` | Stack actuelle du lecteur + achats prévus / deep-dive | Ajustement deep-dive sans toucher au scope global |
| `$VEILLE_STATE_DIR/preferences-<watch>-rules.md` | Règles spécifiques (drops, format, ton, cross-watch) | Patterns récurrents à coder en règle |
| `$VEILLE_STATE_DIR/<watch>-strategy.md` | Notes de stratégie long terme (optionnel) | Vision globale à expliciter |
| Crontab via `crontab -l` | Cadence (daily/weekly/monthly) | Demander confirmation avant — c'est une opération autre que les fichiers |

## Le protocole

### Étape 1 — Présenter l'état actuel (court)

Charger et résumer en **bullets clairs** (pas d'ASCII tables) :

```
**Veille `<watch>` — état actuel** :

- **Mission** : <pitch 1 phrase tiré du subject file>
- **Cadence** : <daily/weekly/monthly + jour>
- **Axes actuels** ({N}) :
  - <nom axe 1>
  - <nom axe 2>
  - ...
- **Stack actuelle du lecteur** (résumé current-stack.md) : <1-2 phrases sur ce qu'il a TODAY + deep-dives activés>
- **Drops actifs** (rules.md + archive-overrides) : <liste 1-line par drop>
- **3 derniers runs** : <date + headline tirés de suggestions/archive/>
- **Patterns ratings** : <quelques stats : score moyen, axes les plus aimés/rejetés>
```

Puis question ouverte : *"Qu'est-ce qui te chagrine dans cette veille ? Ou tu veux changer quoi en premier ?"*

### Étape 2 — Discussion, un sujet à la fois

Le lecteur nomme un problème (ex: "l'axe 4 produit toujours des trucs hors scope"). Pour chaque sujet :

1. **Diagnostic** : creuser ensemble pour comprendre la racine (1-2 questions courtes max)
2. **Propose 2-3 options de fix** :
   - **A** Modif minime (1-2 lignes dans le subject file)
   - **B** Modif structurelle (refonte axe / ajout règle / mise à jour stack)
   - **C** Drop du sujet (si vraiment hors scope)
3. **Le lecteur choisit** (ou propose autre chose)
4. **Show diff before apply** : montrer EXACTEMENT ce qui va changer (extrait avant + extrait après) — le lecteur confirme
5. **Apply** : Edit le fichier concerné
6. **Confirme** + propose le prochain sujet : *"Modif appliquée. Tu vois autre chose à changer ?"*

### Étape 3 — Versionner avant un gros changement

Si une modification touche plus de 30 % du fichier de sujet, enregistrer d'abord l'état actuel dans l'historique git du dossier des sujets :

```bash
git -C $VEILLE_SUBJECTS_DIR add <watch>.md && git -C $VEILLE_SUBJECTS_DIR commit -m "<watch> : avant modification"
```

### Étape 4 — Pas de run d'essai automatique

À la fin de la session, **ne PAS déclencher** un `/veille-start` test automatique. Le lecteur doit le demander explicitement (une run coûte plusieurs dollars de modèle). Dire :

> *"Modifs appliquées sur `<watch>`. Le prochain run cron utilisera la nouvelle config. Si tu veux tester tout de suite, dis-moi et je lance un /veille-start."*

### Étape 5 — Journal et mémoire

- Si la modification révèle un pattern universel (applicable à plusieurs veilles), proposer de l'extraire en règle globale dans `state/preferences-global.md` (l'agent voit ce file en plus du fichier per-watch)

## Règles strictes

- **JAMAIS** modifier le crontab sans confirmation explicite ("oui change la cadence en mensuel" — clair).
- **JAMAIS** lancer un /veille-start automatique en fin de session.
- **JAMAIS** deux propositions de modification à la fois. Un sujet à la fois, même règle que `/veille-feedback`.
- **TOUJOURS** montrer le diff avant d'appliquer (extrait avant/après en 5-10 lignes max).
- **TOUJOURS** versionner avant une modification structurelle (plus de 30 % du fichier).
- Pas de tableaux ASCII — puces markdown.

## Phrases déclencheurs additionnelles à reconnaître

- "il faudrait que la veille X regarde aussi Y"
- "la veille X ne devrait plus parler de Y"
- "change le focus de la veille X vers Y"
- "élargis / réduis le scope de la veille X"
- "ajoute / retire un axe à la veille X"
- "la veille X est devenue trop / pas assez technique"

## Différence avec /veille-feedback

| `/veille-feedback` | `/veille-modify` |
|---|---|
| Discute des findings d'UN run précis | Discute de la **veille en tant que système** |
| Drops/keeps individuels via ratings | Refonte axes, scope, mission, profil |
| Per-finding meeting | Brainstorm structurel |
| Persiste dans archive-overrides.json | Persiste dans subject file / current-stack.md / rules.md |

Les 2 sont complémentaires : `/veille-feedback` traite les symptômes (un finding noté bas), `/veille-modify` traite la cause racine (l'axe qui produit ces findings n'est plus aligné).
