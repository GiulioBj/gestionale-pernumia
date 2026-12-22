"""Scarica i livelli dei fiumi da ARPAV e aggiorna dati/fiumi.json.

Lo lancia GitHub prima di ogni pubblicazione. Se una stazione non risponde
resta il suo ultimo dato, che il sito mostra come vecchio.
"""
import json
import time
import urllib.request
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

FILE = Path(__file__).resolve().parent.parent / "dati" / "fiumi.json"
API = "https://api.arpa.veneto.it/REST/v1/meteo_meteogrammi_tabella?codseqst="
ROMA = ZoneInfo("Europe/Rome")  # gli orari di ARPAV sono in ora italiana, senza fuso


def millisecondi(testo):
    d = datetime.fromisoformat(testo)
    return int((d if d.tzinfo else d.replace(tzinfo=ROMA)).timestamp() * 1000)


def serie_da_api(risposta):
    punti = []
    for x in risposta.get("data") or []:
        if not x or x.get("tipo") != "LIDRO" or x.get("valore") in (None, ""):
            continue
        try:
            punti.append([millisecondi(str(x["dataora"])), float(str(x["valore"]).replace(",", "."))])
        except (KeyError, ValueError):
            continue
    return sorted(punti)


def main():
    dati = json.loads(FILE.read_text(encoding="utf-8"))
    limite = (time.time() - 72 * 3600) * 1000
    riuscite = 0
    for s in dati["stazioni"]:
        try:
            with urllib.request.urlopen(API + s["id"], timeout=20) as r:
                risposta = json.load(r)
            serie = [p for p in serie_da_api(risposta) if p[0] >= limite]
            if not serie:
                raise ValueError("nessun livello nelle ultime 72 ore")
            s["serie"] = serie
            riuscite += 1
            istanti = len({p[0] for p in serie})
            print(f"{s['nome']}: {len(serie)} misure, {istanti} orari diversi, ultime {serie[-3:]}")
            if istanti < len(serie):
                sensori = {}
                for x in risposta["data"]:
                    if x.get("tipo") == "LIDRO":
                        sensori.setdefault((x.get("codice"), x.get("nome_sensore"), x.get("unitnm")), []).append((x["dataora"], x["valore"]))
                for nome, righe in sensori.items():
                    print("  orari doppi, sensore", nome, len(righe), "righe, prime", righe[:2], "ultime", righe[-2:])
        except (OSError, ValueError) as errore:
            print(f"::warning::{s['nome']}: {errore}")
    if riuscite:
        dati["generato"] = int(time.time() * 1000)
        FILE.write_text(json.dumps(dati, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"Stazioni aggiornate: {riuscite} su {len(dati['stazioni'])}")


if __name__ == "__main__":
    main()
