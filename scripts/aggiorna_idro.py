"""Scarica da ARPAV i livelli dei fiumi e la pioggia e aggiorna dati/idro.json.

Lo lancia GitHub prima di ogni pubblicazione. Se una stazione non risponde resta
il suo ultimo dato già pubblicato sul sito, che dopo 3 ore compare come vecchio.
Qui ci sono solo le stazioni seguite in partenza, con tutto il loro fiume; le altre
le legge il browser quando qualcuno le sceglie.
"""
import json
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

CARTELLA = Path(__file__).resolve().parent.parent / "dati"
FILE = CARTELLA / "idro.json"
API = "https://api.arpa.veneto.it/REST/v1/meteo_meteogrammi_tabella?codseqst="
PUBBLICATO = "https://giuliobj.github.io/gestionale-pernumia/dati/idro.json"
ORA = 3600 * 1000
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


def pioggia_da_api(risposta):
    """Millimetri ora per ora nelle ultime 48 ore. ARPAV dà la pioggia caduta ogni 5 minuti."""
    punti = {}
    for x in risposta.get("data") or []:
        if not x or x.get("tipo") != "PREC" or x.get("valore") in (None, ""):
            continue
        try:
            punti[millisecondi(str(x["dataora"]))] = float(str(x["valore"]).replace(",", "."))
        except (KeyError, ValueError):
            continue
    if not punti:
        return None
    fine = max(punti)
    ore = [0.0] * 48
    for t, mm in punti.items():
        indietro = (fine - t) // ORA
        if indietro < 48:
            ore[47 - indietro] += mm
    return {"fine": fine, "ore": [round(v, 1) for v in ore]}


def leggi(url):
    richiesta = urllib.request.Request(url, headers={"Origin": "https://giuliobj.github.io"})
    with urllib.request.urlopen(richiesta, timeout=12) as r:
        return json.load(r), r.headers.get("Access-Control-Allow-Origin")


def fiume(stazione):
    serie = serie_da_api(leggi(API + stazione["id"])[0])
    limite = (time.time() - 72 * 3600) * 1000
    serie = [p for p in serie if p[0] >= limite]
    if not serie:
        raise ValueError("nessun livello nelle ultime 72 ore")
    return {"serie": serie}


def pioggia(stazione):
    dati = pioggia_da_api(leggi(API + stazione["id"])[0])
    if not dati:
        raise ValueError("nessun dato di pioggia")
    return dati


def due_volte(lavoro):
    funzione, stazione = lavoro
    for tentativo in (1, 2):
        try:
            return funzione(stazione), None
        except (OSError, ValueError) as e:
            errore = e
    return None, errore


def istante(stazione):
    return stazione["fine"] if "fine" in stazione else (stazione["serie"] or [[0]])[-1][0]


def riprendi(dati):
    """Parte dai dati già online quando sono più recenti di quelli del repository."""
    try:
        online = leggi(PUBBLICATO)[0]
        for gruppo in ("stazioni", "piogge"):
            prima = {s["id"]: s for s in online[gruppo]}
            for s in dati[gruppo]:
                if s["id"] in prima and istante(prima[s["id"]]) > istante(s):
                    for k in ("serie", "fine", "ore"):
                        if k in s:
                            s[k] = prima[s["id"]][k]
    except (OSError, ValueError, KeyError, IndexError) as errore:
        print("Nessun dato online da riprendere:", errore)


def main():
    dati = json.loads(FILE.read_text(encoding="utf-8"))
    riprendi(dati)
    catalogo = json.loads((CARTELLA / "catalogo.json").read_text(encoding="utf-8"))
    nomi = {s["id"]: s["nome"] for gruppo in catalogo.values() for s in gruppo}
    lavori = [(fiume, s) for s in dati["stazioni"]] + [(pioggia, s) for s in dati["piogge"]]
    riuscite = 0
    # se ARPAV non risponde alla prima stazione non si aspettano tutte le altre
    try:
        print("ARPAV risponde. Lettura dal browser permessa per:", leggi(API + lavori[0][1]["id"])[1])
    except OSError as errore:
        print(f"::warning::ARPAV non raggiungibile ({errore}): restano gli ultimi dati pubblicati.")
        lavori = []
    with ThreadPoolExecutor(4) as insieme:
        for (_, s), (nuovo, errore) in zip(lavori, insieme.map(due_volte, lavori)):
            if nuovo:
                s.update(nuovo)
                riuscite += 1
                print(f"{nomi[s['id']]}: {len(s['serie'])} misure, ultima {s['serie'][-1]}" if "serie" in nuovo else f"{nomi[s['id']]}: {sum(s['ore'][-24:]):.1f} mm in 24 ore")
            else:
                print(f"::warning::{nomi[s['id']]}: {errore}. Resta il dato precedente.")
    FILE.write_text(json.dumps(dati, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"Stazioni aggiornate: {riuscite} su {len(dati['stazioni']) + len(dati['piogge'])}")


if __name__ == "__main__":
    main()
