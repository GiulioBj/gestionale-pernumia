"""Prepara dati/allerte.json: allerte per la zona di Pernumia e bollettini della Regione.

Lo lancia GitHub prima di ogni pubblicazione. Le due fonti sono indipendenti: se una
non risponde resta la sua ultima parte già pubblicata, con la data in vista.

- Allerte: dati aperti del Dipartimento della Protezione Civile (CC-BY 4.0), che ogni
  pomeriggio riportano le valutazioni delle Regioni. La zona è quella che contiene il Comune.
- Bollettino completo: il PDF nazionale dello stesso deposito, con le pagine anche in immagine
  perché si leggano dentro il gestionale su ogni telefono (dati/bollettino/).
- Bollettini: elenco pubblicato dal Centro Funzionale Decentrato, con i collegamenti ai PDF.
"""
import html
import io
import json
import re
import subprocess
import tempfile
import urllib.request
import zipfile
from datetime import date, timedelta
from pathlib import Path

FILE = Path(__file__).resolve().parent.parent / "dati" / "allerte.json"
PAGINE = FILE.parent / "bollettino"
ONLINE = "https://giuliobj.github.io/gestionale-pernumia/dati/"
NAZIONALE = "https://github.com/pcm-dpc/DPC-Bollettini-Criticita-Idrogeologica-Idraulica"
REGIONE = "https://www.regione.veneto.it"
COMUNE = "Pernumia"
RISCHI = {"idraulico": "Per rischio idraulico", "idrogeologico": "Per rischio idrogeologico", "temporali": "Per rischio temporali"}
COLORI = {"NESSUNA ALLERTA": 0, "ALLERTA GIALLA": 1, "ALLERTA ARANCIONE": 2, "ALLERTA ROSSA": 3}
TIPI = {"BAR": "allerta", "AAR": "allerta", "BVM": "meteo", "AVM": "meteo"}


def zona_del_comune(dati):
    """Nome della zona e colore di ogni rischio. Un testo non riconosciuto resta vuoto, mai verde."""
    voci = [g["properties"] for o in dati["objects"].values() for g in o["geometries"]]
    zone = [v for v in voci if COMUNE in v["Comuni"]]
    if len(zone) != 1:
        raise ValueError(f"{COMUNE} è in {len(zone)} zone")
    return zone[0]["Nome zona"], {k: COLORI.get(zone[0].get(nome, "").split("/")[-1].strip()) for k, nome in RISCHI.items()}


def prepara_bollettino(archivio, ultimo):
    """Dal file zip al PDF e alle immagini delle sue pagine."""
    with zipfile.ZipFile(io.BytesIO(archivio)) as z:
        pdf = z.read(next(n for n in z.namelist() if n.lower().endswith(".pdf")))
    if not pdf.startswith(b"%PDF"):
        raise ValueError("il bollettino non è un PDF")
    PAGINE.mkdir(exist_ok=True)
    for vecchio in PAGINE.iterdir():
        vecchio.unlink()
    (PAGINE / "bollettino.pdf").write_bytes(pdf)
    subprocess.run(["pdftoppm", "-r", "150", "-jpeg", "-jpegopt", "quality=82", "-l", "20", PAGINE / "bollettino.pdf", PAGINE / "p"],
                   check=True, capture_output=True, timeout=90)
    immagini = sorted(PAGINE.glob("p-*.jpg"))
    for n, immagine in enumerate(immagini, 1):
        immagine.rename(PAGINE / f"{n}.jpg")
    if not immagini:
        raise ValueError("bollettino senza pagine")
    return {"id": ultimo, "data": f"{ultimo[:4]}-{ultimo[4:6]}-{ultimo[6:8]}", "pagine": len(immagini)}


def riprendi_bollettino(dati):
    """Il bollettino nuovo manca: si ripubblica quello già online. Se non si riesce, non se ne mostra nessuno."""
    try:
        PAGINE.mkdir(exist_ok=True)
        for nome in ["bollettino.pdf", *(f"{n}.jpg" for n in range(1, dati["bollettino"]["pagine"] + 1))]:
            (PAGINE / nome).write_bytes(scarica(f"{ONLINE}bollettino/{nome}"))
    except (OSError, KeyError) as errore:
        print("::warning::Bollettino completo non disponibile:", errore)
        dati.pop("bollettino", None)


def allerte():
    """Dal deposito si scaricano solo l'elenco dei file e i due che servono."""
    with tempfile.TemporaryDirectory() as cartella:
        def git(*comando):
            return subprocess.run(["git", *comando], check=True, capture_output=True, text=True, timeout=90).stdout
        git("clone", "-q", "--depth", "1", "--filter=blob:none", "--no-checkout", NAZIONALE, cartella)
        nomi = git("-C", cartella, "ls-tree", "--name-only", "HEAD", "files/").split()
        ultimo = max(m[1] for n in nomi if (m := re.fullmatch(r"files/(\d{8}_\d{4})\.json", n)))
        primo = date(int(ultimo[:4]), int(ultimo[4:6]), int(ultimo[6:8]))
        giorni = []
        for passo, nome in enumerate(("today", "tomorrow")):
            zona, rischi = zona_del_comune(json.loads(git("-C", cartella, "show", f"HEAD:files/topojson/{ultimo}_{nome}.json")))
            giorni.append({"data": (primo + timedelta(passo)).isoformat(), "rischi": rischi})
        nuovi = {"zona": zona, "emesso": f"{primo.isoformat()}T{ultimo[9:11]}:{ultimo[11:]}", "giorni": giorni}
        try:
            archivio = subprocess.run(["git", "-C", cartella, "show", f"HEAD:files/pdf/{ultimo}.zip"], check=True, capture_output=True, timeout=90).stdout
            nuovi["bollettino"] = prepara_bollettino(archivio, ultimo)
        except (OSError, ValueError, KeyError, StopIteration, zipfile.BadZipFile, subprocess.SubprocessError) as errore:
            print("::warning::Bollettino completo:", errore)
    return nuovi


def bollettini_da_pagina(testo):
    voci, visti = [], set()
    for percorso, sigla, giorno, titolo in re.findall(
            r'<a\s[^>]*href="(?:https://www\.regione\.veneto\.it)?(/documents/[^"]*?/(BVM|BAR|AVM|AAR)_(\d{6})[^"/]*\.pdf/[0-9a-f-]+)[^"]*"[^>]*>([^<]*)', testo, re.I):
        if percorso not in visti:
            visti.add(percorso)
            voci.append({"tipo": TIPI[sigla.upper()], "avviso": sigla.upper()[0] == "A",
                         "data": f"20{giorno[:2]}-{giorno[2:4]}-{giorno[4:]}",
                         "titolo": " ".join(html.unescape(titolo).split()), "url": REGIONE + html.unescape(percorso)})
    if not voci:
        raise ValueError("nessun bollettino nella pagina della Regione")
    return sorted(voci, key=lambda v: (v["data"], v["tipo"] == "allerta"), reverse=True)


def bollettini():
    return {"bollettini": bollettini_da_pagina(scarica(REGIONE + "/avvisiCFD").decode("utf-8", "replace"))}


def scarica(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (compatible; gestionale)"}), timeout=25) as r:
        return r.read()


def main():
    dati = json.loads(FILE.read_text(encoding="utf-8"))
    try:
        online = json.loads(scarica(ONLINE + "allerte.json"))
        if online["emesso"] >= dati["emesso"]:
            dati = online
    except (OSError, ValueError, KeyError) as errore:
        print("Nessun dato online da riprendere:", errore)
    nuovo = False
    for nome, funzione in (("Allerte", allerte), ("Bollettini", bollettini)):
        try:
            nuovi = funzione()
            dati.update(nuovi)
            nuovo = nuovo or "bollettino" in nuovi
            print(nome, "aggiornate:" if nome == "Allerte" else "aggiornati:", json.dumps(nuovi, ensure_ascii=False)[:700])
        except (OSError, ValueError, KeyError, subprocess.SubprocessError) as errore:
            print(f"::warning::{nome}: {errore}. Resta l'ultimo dato pubblicato.")
    if not nuovo:
        riprendi_bollettino(dati)
    FILE.write_text(json.dumps(dati, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


if __name__ == "__main__":
    main()
