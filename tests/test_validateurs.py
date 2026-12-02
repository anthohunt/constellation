"""Les validateurs d'étape bloquent ce qui ne respecte pas le contrat."""
import shutil, subprocess, sys, unittest
from aide import RACINE, copie_exemple

VALIDER = str(RACINE / "pipeline" / "valider.py")


class Valider(unittest.TestCase):
    def test_etape_inconnue(self):
        r = subprocess.run([sys.executable, VALIDER, "42", "/tmp"], capture_output=True, text=True)
        self.assertEqual(r.returncode, 0)
        self.assertIn("aucun validateur", r.stderr)

    def test_workspace_absent(self):
        r = subprocess.run([sys.executable, VALIDER, "3", "/chemin/qui/n/existe/pas"], capture_output=True, text=True)
        self.assertEqual(r.returncode, 3)

    def test_exemple_brut_refuse_a_l_etape_3(self):
        # L'exemple n'a ni relecture profane ni mise en relief : l'étape 3 doit le refuser
        # en nommant les contrats cassés, pas laisser passer la run.
        tmp, ws = copie_exemple()
        try:
            subprocess.run([sys.executable, str(RACINE / "viewer" / "construire_constellation.py"), str(ws)], check=True, capture_output=True)
            r = subprocess.run([sys.executable, VALIDER, "3", str(ws)], capture_output=True, text=True)
            self.assertEqual(r.returncode, 2, r.stderr[-500:])
            self.assertIn("contrat(s) cassé(s)", r.stderr)
            self.assertIn("3·C17", r.stderr)
            self.assertIn("l'étape suivante ne démarrera pas", r.stderr)
        finally:
            shutil.rmtree(tmp)


if __name__ == "__main__":
    unittest.main()
