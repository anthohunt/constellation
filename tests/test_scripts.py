"""Scripts de mémoire de domaine, carnet de sources, préférences et chiffres de livraison."""
import json, os, pathlib, shutil, subprocess, sys, tempfile, unittest
from aide import RACINE, EXEMPLE

S = RACINE / "scripts"


def lancer(*args, env=None):
    return subprocess.run([sys.executable, *map(str, args)], capture_output=True, text=True, env=env)


class Silos(unittest.TestCase):
    def setUp(self):
        self.tmp = pathlib.Path(tempfile.mkdtemp(prefix="constellation-silo-"))
        self.env = dict(os.environ, VEILLE_OWNERS_DIR=str(self.tmp))

    def tearDown(self):
        shutil.rmtree(self.tmp)

    def test_memoire_cree_note_et_valide(self):
        m = S / "memoire_domaine.py"
        self.assertEqual(lancer(m, "scaffold", "demo", "solaire", env=self.env).returncode, 0)
        self.assertIn("Aucune run passée", lancer(m, "brief", "demo", "solaire", env=self.env).stdout)
        lancer(m, "note-run", "demo", "solaire", "--run", "2026-11-30", env=self.env)
        f = self.tmp / "demo" / "db" / "memory" / "solaire.json"
        d = json.loads(f.read_text(encoding="utf-8"))
        self.assertEqual(d["runs"], ["2026-11-30"])
        d["entities"].append({"name": "Fabricant A", "state": "batterie 10 kWh annoncée", "status": "active"})
        d["watchlist"].append({"signal": "tarifs de revente", "status": "open"})
        f.write_text(json.dumps(d), encoding="utf-8")
        r = lancer(m, "validate", "demo", "solaire", env=self.env)
        self.assertEqual((r.returncode, r.stdout.strip()), (0, "VALID"))
        self.assertIn("Fabricant A", lancer(m, "brief", "demo", "solaire", env=self.env).stdout)

    def test_memoire_refuse_un_statut_inconnu(self):
        m = S / "memoire_domaine.py"
        f = self.tmp / "demo" / "db" / "memory" / "solaire.json"
        f.parent.mkdir(parents=True)
        f.write_text(json.dumps({"watch": "solaire", "owner": "demo", "runs": [], "entities": [{"name": "X", "status": "peut-être"}],
                                 "watchlist": [], "covered": []}), encoding="utf-8")
        r = lancer(m, "validate", "demo", "solaire", env=self.env)
        self.assertEqual(r.returncode, 1)
        self.assertIn("statut inconnu", r.stdout)

    def test_carnet_de_sources_apprend_des_notes(self):
        fs = self.tmp / "findings.json"
        fs.write_text(json.dumps([
            {"id": "a", "tier": "Excellent", "sources": [{"url": "https://www.bon.example/1"}]},
            {"id": "b", "tier": "Cool", "url": "https://bon.example/2"},
            {"id": "c", "tier": "Excellent", "sources": ["https://bon.example/3"]},
            {"id": "d", "tier": "Inutile", "sources": [{"url": "https://moyen.example/x"}]},
        ]), encoding="utf-8")
        r = lancer(S / "carnet_sources.py", "solaire", "--owner", "demo", "--run-id", "r1", "--findings", fs, "--run-dir", self.tmp / "pub", env=self.env)
        self.assertEqual(r.returncode, 0, r.stderr)
        c = json.loads((self.tmp / "demo" / "sources" / "solaire-sources.json").read_text(encoding="utf-8"))
        self.assertEqual(c["bon.example"]["status"], "trusted")
        self.assertEqual(c["moyen.example"]["disliked"], 1)
        self.assertIn("1 trusted", (self.tmp / "pub" / "carnet-sources.md").read_text(encoding="utf-8"))

    def test_preferences_premiere_run(self):
        r = lancer(S / "preferences_veille.py", "solaire", "--owner", "demo", env=self.env)
        self.assertEqual(r.returncode, 0, r.stderr)
        t = (self.tmp / "demo" / "preferences" / "solaire-preferences.md").read_text(encoding="utf-8")
        self.assertIn("première run", t)


class PerfLivraison(unittest.TestCase):
    def test_accord_et_similarite(self):
        tmp = pathlib.Path(tempfile.mkdtemp(prefix="constellation-perf-"))
        try:
            ev = tmp / "runs" / "x-eval"
            ev.mkdir(parents=True)
            nodes = [{"id": "f%d-x" % i, "tier": t, "tier_source": "agent"} for i, t in enumerate(["Cool", "Cool", "Neutre", "Bof"])]
            (ev / "constellation-data.json").write_text(json.dumps({"nodes": nodes}), encoding="utf-8")
            code = ("import sys; sys.path.insert(0, %r); import perf_livraison as p; import json;"
                    "f=[{'id':'f0','tier':'Cool','run_date':'d'},{'id':'f1','tier':'Excellent','run_date':'d'},"
                    "{'id':'f2','tier':'Neutre','run_date':'d'},{'id':'f3','tier':'Bof','run_date':'d'}];"
                    "print(json.dumps(p.perf_par_livraison(f, ['d'])))") % str(RACINE / "viewer")
            r = subprocess.run([sys.executable, "-c", code], capture_output=True, text=True, env=dict(os.environ, CONSTELLATION_DATA=str(tmp)))
            e = json.loads(r.stdout)["d"]
            self.assertEqual((e["examines"], e["apparies"], e["exact"], e["accord"]), (4, 4, 3, 75))
            self.assertEqual(e["similarite"], round((1 - (1 / 4) / 3) * 100))
        finally:
            shutil.rmtree(tmp)


if __name__ == "__main__":
    unittest.main()
