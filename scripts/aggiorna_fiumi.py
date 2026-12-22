"""Scarica i livelli dei fiumi da ARPAV e aggiorna dati/fiumi.json.

Lo lancia GitHub prima di ogni pubblicazione. Se una stazione non risponde resta
il suo ultimo dato già pubblicato sul sito, che dopo 3 ore compare come vecchio.
"""
import json
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

FILE = Path(__file__).resolve().parent.parent / "dati" / "fiumi.json"
API = "https://api.arpa.veneto.it/REST/v1/meteo_meteogrammi_tabella?codseqst="
PUBBLICATO = "https://giuliobj.github.io/gestionale-pernumia/dati/fiumi.json"
ROMA = ZoneInfo("Europe/Rome")  # gli orari di ARPAV sono in ora italiana, senza fuso


def millisecondi(testo):
    d = datetime.fromisoformat(testo)
    return int((d if d.tzinfo else d.replace(tzinfo=ROMA)).timestamp() * 1000)


def serie_da_api(risposta):
    """Livelli in ordine di tempo, di un sensore solo.

    Alcune stazioni hanno due idrometri con zeri diversi: mescolarli darebbe salti
    di metri che non esistono. Si tiene il sensore con più misure.
    """
    sensori = {}
    for x in risposta.get("data") or []:
        if not x or x.get("tipo") != "LIDRO" or x.get("valore") in (None, ""):
            continue
        try:
            punto = [millisecondi(str(x["dataora"])), float(str(x["valore"]).replace(",", "."))]
        except (KeyError, ValueError):
            continue
        sensori.setdefault((x.get("codice"), x.get("nome_sensore")), []).append(punto)
    if len(sensori) > 1:
        print("  più sensori:", {str(k): [len(p), p[0], p[-1]] for k, p in sensori.items()})
    serie = sorted(max(sensori.values(), key=len, default=[]))
    if len({p[0] for p in serie}) < len(serie):
        raise ValueError("due livelli diversi per lo stesso orario")
    return serie


def leggi(url):
    with urllib.request.urlopen(url, timeout=20) as r:
        return json.load(r)


def scarica(stazione):
    errore = None
    for _ in range(2):
        try:
            serie = serie_da_api(leggi(API + stazione["id"]))
            limite = (time.time() - 72 * 3600) * 1000
            serie = [p for p in serie if p[0] >= limite]
            if serie:
                return serie, None
            errore = "nessun livello nelle ultime 72 ore"
        except (OSError, ValueError) as e:
            errore = e
    return None, errore


def main():
    dati = json.loads(FILE.read_text(encoding="utf-8"))
    try:
        vecchie = {s["id"]: s["serie"] for s in leggi(PUBBLICATO)["stazioni"]}
    except (OSError, ValueError, KeyError):
        vecchie = {}
    with ThreadPoolExecutor(4) as insieme:
        esiti = list(insieme.map(scarica, dati["stazioni"]))
    riuscite = 0
    for s, (serie, errore) in zip(dati["stazioni"], esiti):
        if serie:
            s["serie"] = serie
            riuscite += 1
            print(f"{s['nome']}: {len(serie)} misure, ultima {serie[-1]}")
        else:
            prima = vecchie.get(s["id"]) or []
            if prima and len({p[0] for p in prima}) == len(prima) and prima[-1][0] > s["serie"][-1][0]:
                s["serie"] = prima
            print(f"::warning::{s['nome']}: {errore}. Resta il dato precedente.")
    dati["generato"] = int(time.time() * 1000)
    FILE.write_text(json.dumps(dati, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"Stazioni aggiornate: {riuscite} su {len(dati['stazioni'])}")


if __name__ == "__main__":
    main()
