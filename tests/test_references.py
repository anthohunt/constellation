"""Chaque script que le graphe, les consignes ou le README citent existe bien dans le dépôt."""
import json, re, unittest
from aide import RACINE

RACINES = {"$CONSTELLATION_HOME": RACINE, "$FLUX_SKILLS_DIR": RACINE / "skills", "$VEILLE_SCRIPTS": RACINE / "scripts"}
MOTIF = re.compile(r"(\$CONSTELLATION_HOME|\$FLUX_SKILLS_DIR|\$VEILLE_SCRIPTS)/([A-Za-z0-9_./-]+\.(?:py|sh|md|json|html))")
CHEMIN = re.compile(r"(?<![\w/$-])((?:pipeline|viewer|scripts|server|skills|docs|examples)/[A-Za-z0-9_./-]+\.(?:json|js|py|sh|md|html))(?![A-Za-z])")


def textes():
    for p in [RACINE / "README.md", RACINE / "pipeline" / "workflows" / "veille.json", *RACINE.glob("skills/*/SKILL.md")]:
        yield p, p.read_text(encoding="utf-8")


class References(unittest.TestCase):
    def test_graphe_lisible(self):
        g = json.loads((RACINE / "pipeline" / "workflows" / "veille.json").read_text(encoding="utf-8"))
        self.assertTrue(g)

    def test_scripts_cites_par_variable(self):
        manquants = [(p.name, v + "/" + c) for p, t in textes() for v, c in MOTIF.findall(t) if not (RACINES[v] / c).exists()]
        self.assertEqual(manquants, [])

    def test_chemins_du_depot_cites(self):
        manquants = []
        for p, t in textes():
            for c in CHEMIN.findall(t):
                if "<" in c or "*" in c:
                    continue
                if not (RACINE / c).exists():
                    manquants.append((p.name, c))
        self.assertEqual(manquants, [])

    def test_chaque_skill_porte_son_nom(self):
        for d in (RACINE / "skills").iterdir():
            f = d / "SKILL.md"
            if f.exists():
                self.assertIn("name: " + d.name + "\n", f.read_text(encoding="utf-8"), d.name)


if __name__ == "__main__":
    unittest.main()
