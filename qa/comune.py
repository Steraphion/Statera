"""Impostazioni comuni dei collaudi. Si cambiano con le variabili d'ambiente QA_BASE, QA_CHROME e QA_OUT."""
import datetime, os, tempfile

BASE = os.environ.get("QA_BASE", "http://localhost:4173")
CHROME = os.environ.get("QA_CHROME", "/usr/bin/google-chrome")
# Foto e file scaricati dai collaudi
OUT = os.environ.get("QA_OUT", os.path.join(tempfile.gettempdir(), "statera-qa"))
os.makedirs(OUT, exist_ok=True)
# «Oggi» per i collaudi che dipendono dalla data: gli stessi risultati in qualunque giorno si lancino
NOW = datetime.datetime(2026, 11, 14, 10, 0)
