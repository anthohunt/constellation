#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Mémoire de domaine d'une veille — version minimale.

Un fichier JSON par owner et par veille : owners/<owner>/db/memory/<watch>.json.
Il garde ce que les runs précédentes ont appris du domaine (acteurs suivis, signaux
à surveiller, sujets déjà couverts) pour que la run suivante parte de là.

    memoire_domaine.py scaffold <owner> <watch>      crée le fichier vide s'il manque
    memoire_domaine.py show     <owner> <watch>      affiche le JSON
    memoire_domaine.py brief    <owner> <watch>      résumé lu par les chasseurs
    memoire_domaine.py note-run <owner> <watch> --run <run-id>
    memoire_domaine.py validate <owner> <watch>      VALID, ou la liste des écarts au schéma

Racine des silos : $VEILLE_OWNERS_DIR (par défaut ./veille-owners).
"""
import argparse, datetime, json, os, pathlib, sys

SCHEMA = {
    "watch": "str", "owner": "str", "runs": ["run-id"],
    "entities": [{"name": "str", "state": "str", "facts": ["str"], "last_run": "run-id", "status": "active|dormant"}],
    "watchlist": [{"signal": "str", "maturity": "seed|building", "times_seen": "int", "status": "open|promoted|dead"}],
    "covered": [{"title": "str", "run": "run-id", "tier": "str", "comment": "str"}],
}
STATUTS = {"entities": {"active", "dormant"}, "watchlist": {"open", "promoted", "dead"}}


def chemin(owner, watch):
    racine = pathlib.Path(os.environ.get("VEILLE_OWNERS_DIR", "veille-owners"))
    return racine / owner / "db" / "memory" / (watch + ".json")


def lire(owner, watch):
    p = chemin(owner, watch)
    if not p.exists():
        return None
    return json.loads(p.read_text(encoding="utf-8"))


def ecrire(owner, watch, m):
    p = chemin(owner, watch)
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(m, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def vide(owner, watch):
    return {"watch": watch, "owner": owner, "runs": [], "entities": [], "watchlist": [], "covered": []}


def ecarts(m):
    """Liste des écarts au schéma ; vide = mémoire valide."""
    out = []
    for cle in SCHEMA:
        if cle not in m:
            out.append("champ manquant : " + cle)
    for cle in ("runs", "entities", "watchlist", "covered"):
        if cle in m and not isinstance(m[cle], list):
            out.append(cle + " doit être une liste")
    for e in m.get("entities") or []:
        if not e.get("name"):
            out.append("entité sans nom")
        if e.get("status", "active") not in STATUTS["entities"]:
            out.append("entité %r : statut inconnu %r" % (e.get("name"), e.get("status")))
    for w in m.get("watchlist") or []:
        if not w.get("signal"):
            out.append("signal sans texte dans la watchlist")
        if w.get("status", "open") not in STATUTS["watchlist"]:
            out.append("signal %r : statut inconnu %r" % (w.get("signal"), w.get("status")))
    for c in m.get("covered") or []:
        if not c.get("title"):
            out.append("sujet couvert sans titre")
    return out


def brief(m):
    if not m or not (m["entities"] or m["watchlist"] or m["covered"]):
        return "# Mémoire du domaine\n\nAucune run passée : la chasse part sans connu.\n"
    l = ["# Mémoire du domaine — %s (%d run(s))" % (m["watch"], len(m["runs"])), ""]
    actifs = [e for e in m["entities"] if e.get("status", "active") == "active"]
    if actifs:
        l.append("## Acteurs suivis")
        l += ["- **%s** : %s" % (e["name"], e.get("state", "")) for e in actifs[:20]]
        l.append("")
    ouverts = [w for w in m["watchlist"] if w.get("status", "open") == "open"]
    if ouverts:
        l.append("## Signaux à surveiller")
        l += ["- %s (%s, vu %d fois)" % (w["signal"], w.get("maturity", "seed"), w.get("times_seen", 1)) for w in ouverts]
        l.append("")
    if m["covered"]:
        l.append("## Déjà couvert (ne pas relivrer sans fait nouveau)")
        l += ["- %s — %s" % (c["title"], c.get("run", "")) for c in m["covered"][-40:]]
    return "\n".join(l) + "\n"


def main(argv=None):
    ap = argparse.ArgumentParser(description="Mémoire de domaine d'une veille")
    ap.add_argument("action", choices=["scaffold", "show", "brief", "note-run", "validate"])
    ap.add_argument("owner")
    ap.add_argument("watch")
    ap.add_argument("--run", help="identifiant de la run (note-run)")
    a = ap.parse_args(argv)
    m = lire(a.owner, a.watch)
    if a.action == "scaffold":
        if m is None:
            ecrire(a.owner, a.watch, vide(a.owner, a.watch))
        return 0
    if m is None:
        m = vide(a.owner, a.watch)
    if a.action == "show":
        print(json.dumps(m, ensure_ascii=False, indent=2))
    elif a.action == "brief":
        sys.stdout.write(brief(m))
    elif a.action == "note-run":
        run = a.run or datetime.date.today().isoformat()
        if run not in m["runs"]:
            m["runs"].append(run)
        ecrire(a.owner, a.watch, m)
    elif a.action == "validate":
        e = ecarts(m)
        print("VALID" if not e else "INVALID\n" + "\n".join("- " + x for x in e))
        return 0 if not e else 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
