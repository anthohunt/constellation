"""Le correcteur d'accents corrige la prose et laisse intacts le code, les liens et les citations."""
import sys, unittest
from aide import RACINE
sys.path.insert(0, str(RACINE / "pipeline"))
import accents_fr  # noqa: E402

LEX = {"table": {"etape": "étape", "modele": "modèle", "deja": "déjà", "theme": "thème"}}


class Corriger(unittest.TestCase):
    def c(self, texte):
        return accents_fr.corriger(texte, LEX)[0]

    def test_corrige_la_prose(self):
        self.assertEqual(self.c("Cette etape est deja faite."), "Cette étape est déjà faite.")

    def test_garde_la_casse_en_tete_de_phrase(self):
        self.assertEqual(self.c("Etape suivante. Modele neuf."), "Étape suivante. Modèle neuf.")

    def test_ne_touche_pas_au_code_ni_aux_liens(self):
        t = "Lancer `etape --modele` puis lire https://exemple.org/etape/modele ici."
        self.assertEqual(self.c(t), t)

    def test_ne_touche_pas_aux_citations(self):
        t = "Le titre « Un modele simple » reste tel quel."
        self.assertEqual(self.c(t), t)

    def test_nom_propre_au_fil_de_la_phrase(self):
        self.assertEqual(self.c("le projet Theme sort demain"), "le projet Theme sort demain")

    def test_sigles_et_marques(self):
        self.assertEqual(self.c("ETAPE Meta Claude"), "ETAPE Meta Claude")

    def test_suspects_liste_les_mots_a_corriger(self):
        self.assertEqual(accents_fr.suspects("une etape et un modele", LEX), ["etape", "modele"])


if __name__ == "__main__":
    unittest.main()
