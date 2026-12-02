# Outils communs aux tests : chemins du dépôt, copie de l'exemple dans un dossier jetable.
import pathlib, shutil, tempfile

RACINE = pathlib.Path(__file__).resolve().parent.parent
EXEMPLE = RACINE / "examples" / "demo-run"


def copie_exemple():
    """Copie examples/demo-run dans un dossier temporaire ; rend (dossier_temp, workspace)."""
    tmp = pathlib.Path(tempfile.mkdtemp(prefix="constellation-test-"))
    ws = tmp / "demo-run"
    shutil.copytree(EXEMPLE, ws, ignore=shutil.ignore_patterns("constellation", "constellation-bundle"))
    return tmp, ws
