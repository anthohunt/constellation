#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Carnet de sources d'une veille — version minimale.

Apprend quelles sources donnent des findings que le lecteur aime. Une source = un
nom de domaine. Le carnet vit dans owners/<owner>/sources/<watch>-sources.json et
les chasseurs lisent en priorité les sources `trusted`.

    carnet_sources.py <watch> --owner <owner> --run-id <run-id>
                      [--findings /tmp/veille-fs-<watch>.json] [--run-dir <dossier>]

--findings : la liste des findings notés de la run (le findings.json après notation,
ou un objet {"findings": [...]}) ; chaque finding porte `tier` et `sources` (ou `url`).
--run-dir  : où écrire le récapitulatif carnet-sources.md (facultatif).

Règles : un finding Excellent ou Cool fait monter ses sources, Bof ou Inutile les fait
descendre ; une source passe `trusted` à partir de 3 findings aimés ; une source muette
depuis 6 runs perd un point.
"""
import argparse, json, os, pathlib, sys
from urllib.parse import urlparse

AIMES, REJETES = {"Excellent", "Cool"}, {"Bof", "Inutile"}
SEUIL_TRUSTED, RUNS_SILENCE = 3, 6


def domaine(url):
    h = urlparse(str(url)).hostname or ""
    return h[4:] if h.startswith("www.") else h


def sources_du_finding(f):
    out = []
    for s in f.get("sources") or []:
        out.append(s.get("url") if isinstance(s, dict) else s)
    if not out and f.get("url"):
        out.append(f["url"])
    return {d for d in (domaine(u) for u in out if u) if d}


def mettre_a_jour(carnet, findings, run_id):
    monte, descend = set(), set()
    for f in findings:
        tier = f.get("tier")
        for d in sources_du_finding(f):
            s = carnet.setdefault(d, {"yield": 0, "liked": 0, "disliked": 0, "status": "seen", "last_run": run_id, "runs": 0})
            s["last_run"] = run_id
            s["runs"] = s.get("runs", 0) + 1
            if tier in AIMES:
                s["liked"] += 1; s["yield"] += 1; monte.add(d)
            elif tier in REJETES:
                s["disliked"] += 1; s["yield"] -= 1; descend.add(d)
    touches = monte | descend
    for d, s in carnet.items():
        if d not in touches and s.get("silence", 0) + 1 >= RUNS_SILENCE:
            s["yield"] -= 1; s["silence"] = 0
        elif d not in touches:
            s["silence"] = s.get("silence", 0) + 1
        else:
            s["silence"] = 0
        s["status"] = "trusted" if s["yield"] >= SEUIL_TRUSTED else ("avoid" if s["yield"] <= -2 else "seen")
    return monte - descend, descend - monte


def main(argv=None):
    ap = argparse.ArgumentParser(description="Carnet de sources d'une veille")
    ap.add_argument("watch")
    ap.add_argument("--owner", required=True)
    ap.add_argument("--run-id", required=True)
    ap.add_argument("--findings")
    ap.add_argument("--run-dir")
    a = ap.parse_args(argv)
    src = pathlib.Path(a.findings or "/tmp/veille-fs-%s.json" % a.watch)
    brut = json.loads(src.read_text(encoding="utf-8"))
    findings = brut if isinstance(brut, list) else brut.get("findings", [])
    racine = pathlib.Path(os.environ.get("VEILLE_OWNERS_DIR", "veille-owners"))
    fichier = racine / a.owner / "sources" / ("%s-sources.json" % a.watch)
    carnet = json.loads(fichier.read_text(encoding="utf-8")) if fichier.exists() else {}
    monte, descend = mettre_a_jour(carnet, findings, a.run_id)
    fichier.parent.mkdir(parents=True, exist_ok=True)
    fichier.write_text(json.dumps(carnet, ensure_ascii=False, indent=2, sort_keys=True) + "\n", encoding="utf-8")
    trusted = sorted(d for d, s in carnet.items() if s["status"] == "trusted")
    ligne = "Carnet sources %s : +%d promues, -%d rétrogradées, %d trusted." % (a.watch, len(monte), len(descend), len(trusted))
    print(ligne)
    if a.run_dir:
        d = pathlib.Path(a.run_dir); d.mkdir(parents=True, exist_ok=True)
        (d / "carnet-sources.md").write_text("# Carnet de sources — %s, run %s\n\n%s\n\n## Sources trusted\n\n%s\n" % (
            a.watch, a.run_id, ligne, "\n".join("- " + t for t in trusted) or "(aucune pour l'instant)"), encoding="utf-8")
    return 0


if __name__ == "__main__":
    sys.exit(main())
