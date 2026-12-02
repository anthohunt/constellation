# -*- coding: utf-8 -*-
"""Le bundle publié porte de quoi juger une livraison, pas seulement la lire.

Deux chiffres manquaient et ne se déduisent pas des fiches archivées :
  - combien de signaux ont été PRÉSENTÉS à l'évaluation, dont on n'a garde qu'une
    part — une semaine qui rend 19 fiches sur 47 examinées ne vaut pas la même
    chose qu'une qui en rend 19 sur 22 ;
  - la part des classements de l'agent que le lecteur a laissés tels quels, seule
    mesure de son jugement dont la page dispose.

Les deux vivent dans les constellations d'ÉVALUATION (`*-eval`), où chaque
finding porte le tier posé par l'agent. On les apparie à la livraison publiée par
identifiants de findings — les dates ne coïncident pas toujours à un jour près.
"""
import json, os, pathlib, glob

# dossier runs/ du site (CONSTELLATION_DATA/runs), où vivent les constellations d'évaluation
RACINE_EVAL = os.path.join(os.environ.get('CONSTELLATION_DATA', 'data'), 'runs')


def tiers_agent():
    """id de finding -> tier posé par l'agent, sur toutes les évaluations connues."""
    par_bundle = []
    for f in sorted(glob.glob(RACINE_EVAL + '/*-eval/constellation-data.json')):
        try:
            d = json.loads(pathlib.Path(f).read_text(encoding='utf-8'))
        except Exception:
            continue
        m = {}
        for n in d.get('nodes') or []:
            if n.get('tier_source') == 'agent' and n.get('id') and n.get('tier'):
                m[str(n['id'])] = n['tier']
        if m:
            par_bundle.append(m)
    return par_bundle


def _retrouve(fid, table):
    """L'archive garde `academique-10`, l'évaluation `academique-10-mathform-...`.

    On apparie donc sur le préfixe, en exigeant le tiret qui suit : sans lui,
    `academique-1` avalerait `academique-10`.
    """
    fid = str(fid)
    if fid in table:
        return table[fid]
    p = fid + '-'
    for k, v in table.items():
        if k.startswith(p):
            return v
    return None


TIERS = ['Excellent', 'Cool', 'Intéressant', 'Neutre', 'Bof', 'Inutile']


def perf_par_livraison(fiches, dates):
    """Pour chaque livraison : ce qui a été examiné, gardé, et ce que l'agent a vu juste.

    La ventilation par axe accompagne ces chiffres : elle seule dit ou le
    jugement de l'agent tient et où il lâche.

    Les mêmes chiffres que la vue d'ensemble de l'évaluation — similarité,
    classements exacts, et la matrice « ce que l'agent proposait -> ce qui a été
    décidé » — pour que la page publiée se lise avec les mêmes repères.
    """
    bundles = tiers_agent()
    out = {}
    for d in dates:
        gardes = [f for f in fiches if (f.get('run_date') or f.get('date_fait')) == d]
        # le bundle d'évaluation de cette livraison est celui qui reconnaît le
        # plus de ses fiches
        meilleur, couvre = None, 0
        for m in bundles:
            n = sum(1 for f in gardes if _retrouve(f.get('id'), m) is not None)
            if n > couvre:
                meilleur, couvre = m, n
        e = {'retenus': len(gardes)}
        if not (meilleur and couvre >= max(2, len(gardes) // 3)):
            out[d] = e
            continue
        e['examines'] = len(meilleur)
        e['apparies'] = couvre
        mat, exact, somme, axes = {}, 0, 0, {}
        for f in gardes:
            ta = _retrouve(f.get('id'), meilleur)
            tu = f.get('tier')
            if ta not in TIERS or tu not in TIERS:
                continue
            ai, ui = TIERS.index(ta), TIERS.index(tu)
            k = '%d>%d' % (ai, ui)
            mat[k] = mat.get(k, 0) + 1
            somme += abs(ui - ai)
            if ai == ui:
                exact += 1
            # une matrice par axe, pas trois nombres : elle porte l'effectif,
            # les écarts et les classements exacts, et le detail en plus
            a = f.get('axe') or 'Transverse'
            axes.setdefault(a, {})
            axes[a][k] = axes[a].get(k, 0) + 1
        e['matrice'] = mat
        e['matAxe'] = axes
        e['exact'] = exact
        # même formule que l'évaluation : un écart moyen de 3 crans vaut 0 %
        e['similarite'] = round((1 - (somme / float(couvre)) / 3.0) * 100) if couvre else None
        e['accord'] = round(100.0 * exact / couvre)
        out[d] = e
    return out
