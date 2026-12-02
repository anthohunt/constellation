#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Bilan des notations d'une veille : ce que le lecteur a pensé des classements de l'agent.

Pour chaque run d'évaluation notée (data/runs/<id>-eval/ avec notation-terminee.json),
compare le tier posé par l'agent et le tier final du lecteur, sur les findings que le
lecteur a ouverts ou reclassés. C'est le tableau « Results so far » du README.

    bilan_notations.py <dossier runs/ du site> [--veille ia-generaliste]
"""
import argparse, json, pathlib, sys

TIERS = ["Excellent", "Cool", "Intéressant", "Neutre", "Bof", "Inutile"]


def bilan_run(dossier):
    notes = json.loads((dossier / "notation-terminee.json").read_text(encoding="utf-8")).get("notes") or {}
    d = json.loads((dossier / "constellation-data.json").read_text(encoding="utf-8"))
    noeuds = {n["id"]: n for n in d.get("nodes", [])}
    vus = {k[4:] for k in notes if k.startswith("vu::")}
    lecteur = {k[6:]: v.get("tier") for k, v in notes.items() if k.startswith("tier::") and v.get("source") == "user"}
    agent = {i: n.get("tier") for i, n in noeuds.items() if n.get("tier_source") == "agent"}
    juges = [i for i in noeuds if i in vus or i in lecteur]
    final = {i: lecteur.get(i, agent.get(i)) for i in juges}
    ecarts = [abs(TIERS.index(final[i]) - TIERS.index(agent[i])) for i in juges if agent.get(i) in TIERS and final[i] in TIERS]
    n = len(juges)
    pct = lambda k: round(100 * k / n) if n else None
    return {"run": (d.get("runs") or [dossier.name])[-1], "watch": d.get("watch"), "presentes": len(noeuds), "notes": n,
            "aimes_pct": pct(sum(1 for t in final.values() if t in ("Excellent", "Cool"))),
            "rejetes_pct": pct(sum(1 for t in final.values() if t in ("Bof", "Inutile"))),
            "ecart_moyen": round(sum(ecarts) / len(ecarts), 1) if ecarts else None}


def main(argv=None):
    ap = argparse.ArgumentParser(description="Bilan des notations d'une veille")
    ap.add_argument("runs")
    ap.add_argument("--veille")
    a = ap.parse_args(argv)
    lignes = []
    for f in sorted(pathlib.Path(a.runs).glob("*-eval/notation-terminee.json")):
        try:
            b = bilan_run(f.parent)
        except (OSError, ValueError, KeyError):
            continue
        if b["notes"] and (not a.veille or b["watch"] == a.veille):
            lignes.append(b)
    lignes.sort(key=lambda b: b["run"])
    print("| Run | Présentés | Notés | Excellent ou Cool | Bof ou Inutile | Écart moyen |")
    print("|---|---|---|---|---|---|")
    for b in lignes:
        print("| %s | %d | %d | %s %% | %s %% | %s |" % (b["run"], b["presentes"], b["notes"], b["aimes_pct"], b["rejetes_pct"], b["ecart_moyen"]))
    return 0


if __name__ == "__main__":
    sys.exit(main())
