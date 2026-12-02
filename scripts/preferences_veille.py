#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Carnet de préférences d'une veille — version minimale.

Rassemble en une page ce que les chasseurs doivent savoir des goûts du lecteur, à
partir de ce que les runs précédentes ont laissé dans son silo :

  - preferences/regles-axes.json      règles validées par axe (formulaire, feedback) ;
  - preferences/selection-rules.md    règles apprises de sélection ;
  - db/findings/<watch>/*-retenus.json  findings gardés, avec leur tier.

    preferences_veille.py <watch> --owner <owner>

Écrit owners/<owner>/preferences/<watch>-preferences.md ; racine $VEILLE_OWNERS_DIR.
"""
import argparse, collections, json, os, pathlib, sys

ORDRE = ["Excellent", "Cool", "Intéressant", "Neutre", "Bof", "Inutile"]


def charger(p, defaut):
    try:
        return json.loads(p.read_text(encoding="utf-8"))
    except Exception:
        return defaut


def main(argv=None):
    ap = argparse.ArgumentParser(description="Carnet de préférences d'une veille")
    ap.add_argument("watch")
    ap.add_argument("--owner", required=True)
    a = ap.parse_args(argv)
    silo = pathlib.Path(os.environ.get("VEILLE_OWNERS_DIR", "veille-owners")) / a.owner
    l = ["# Préférences — %s (owner %s)" % (a.watch, a.owner), ""]
    regles = charger(silo / "preferences" / "regles-axes.json", {})
    axes = regles.get("axes", regles) if isinstance(regles, dict) else {}
    if axes:
        l.append("## Règles par axe")
        for axe, rs in axes.items():
            for r in (rs if isinstance(rs, list) else [rs]):
                l.append("- **%s** : %s" % (axe, r.get("regle", r) if isinstance(r, dict) else r))
        l.append("")
    sel = silo / "preferences" / "selection-rules.md"
    if sel.exists():
        l += ["## Règles de sélection apprises", "", sel.read_text(encoding="utf-8").strip(), ""]
    par_axe = collections.defaultdict(collections.Counter)
    for f in sorted((silo / "db" / "findings" / a.watch).glob("*-retenus.json")):
        d = charger(f, [])
        for x in (d if isinstance(d, list) else d.get("findings", [])):
            if x.get("tier") in ORDRE:
                par_axe[x.get("axe") or "Transverse"][x["tier"]] += 1
    if par_axe:
        l += ["## Notes passées par axe", "", "| Axe | " + " | ".join(ORDRE) + " |", "|---" * (len(ORDRE) + 1) + "|"]
        for axe, c in sorted(par_axe.items()):
            l.append("| %s | %s |" % (axe, " | ".join(str(c.get(t, 0)) for t in ORDRE)))
        l.append("")
    if len(l) == 2:
        l.append("Pas encore de préférences : première run de cette veille pour ce lecteur.")
    out = silo / "preferences" / ("%s-preferences.md" % a.watch)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text("\n".join(l) + "\n", encoding="utf-8")
    print("préférences écrites : %s (%d axe(s) notés)" % (out, len(par_axe)))
    return 0


if __name__ == "__main__":
    sys.exit(main())
