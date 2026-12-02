"""Construction de la carte depuis une run : le chemin du démarrage rapide."""
import json, shutil, subprocess, sys, unittest
from aide import RACINE, copie_exemple


class ConstruireConstellation(unittest.TestCase):
    def setUp(self):
        self.tmp, self.ws = copie_exemple()

    def tearDown(self):
        shutil.rmtree(self.tmp)

    def test_exemple_donne_neuf_signaux_sur_trois_axes(self):
        r = subprocess.run([sys.executable, str(RACINE / "viewer" / "construire_constellation.py"), str(self.ws)],
                           capture_output=True, text=True)
        self.assertEqual(r.returncode, 0, r.stderr)
        d = json.loads((self.ws / "constellation" / "constellation-data.json").read_text(encoding="utf-8"))
        self.assertEqual(len(d["nodes"]), 9)
        self.assertEqual(len({n["axe"] for n in d["nodes"]}), 3)
        ids = [n["id"] for n in d["nodes"]]
        self.assertEqual(len(ids), len(set(ids)), "identifiants en double")
        for n in d["nodes"]:
            # chaque signal est lisible dans les deux langues de la carte
            self.assertTrue(n.get("headline_fr") and n.get("headline_en"), n["id"])
            self.assertTrue(n.get("lead_fr") and n.get("lead_en"), n["id"])

    def test_findings_illisible_arrete_le_deploiement(self):
        (self.ws / "findings.json").write_text("{pas du json", encoding="utf-8")
        r = subprocess.run(["bash", str(RACINE / "viewer" / "deployer-eval.sh"), str(self.ws)],
                           capture_output=True, text=True, env={"CONSTELLATION_DATA": str(self.tmp / "data"), "PATH": "/usr/bin:/bin"})
        self.assertEqual(r.returncode, 2)
        self.assertIn("illisible", r.stderr)

    def test_site_injoignable_sort_en_erreur(self):
        r = subprocess.run(["bash", str(RACINE / "viewer" / "deployer-eval.sh"), str(self.ws)], capture_output=True, text=True,
                           env={"CONSTELLATION_DATA": str(self.tmp / "data"), "CONSTELLATION_BASE_URL": "http://127.0.0.1:9",
                                "PATH": "/usr/local/bin:/usr/bin:/bin"})
        self.assertEqual(r.returncode, 1, r.stdout + r.stderr)
        self.assertIn("injoignable", r.stderr)
        self.assertTrue((self.tmp / "data" / "runs" / "demo-run-eval" / "constellation-data.json").exists())


if __name__ == "__main__":
    unittest.main()
