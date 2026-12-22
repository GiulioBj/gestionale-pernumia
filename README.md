# Gestionale Protezione Civile Pernumia (versione di prova)

Sito statico: solo HTML, CSS e JavaScript, senza Node e senza server. Lo pubblica GitHub Pages.

**Solo dati inventati.** Il repository e il sito sono pubblici: qui non vanno mai nomi, telefoni, targhe o scadenze reali.

## Che cosa fa

- **Home**: cosa è scaduto, cosa scade, fiumi, scorte da riordinare
- **Scadenze**: elenco unico di membri, mezzi, D.P.I., attrezzature e materiali, con rinnovo
- **Dotazioni**: schede, ricerca, carico e scarico dei materiali
- **IdroMonitor** (dati ARPAV): livelli dei fiumi con soglie e grafico, pioggia ora per ora; scelta fra 120 stazioni e 202 pluviometri; stazioni in ordine da monte a valle con la stima dell'arrivo della piena; mappa delle stazioni su OpenStreetMap; sala operativa a schermo intero
- **Allerte**: livelli di oggi e domani per la zona di Pernumia (E1), collegamenti ai bollettini CFD della Regione e bollettino nazionale completo da leggere nel sito
- **Documenti**: report PDF e protocollo numerato, tutti con la stessa intestazione, anche su più pagine; archivio dei documenti allegati a membri e dotazioni (PDF e foto, in questa prova solo sul dispositivo)

## Limiti della prova

- Non ci sono accessi personali. I dati stanno nel browser di chi lo usa e non passano da un dispositivo all'altro.
- Per l'uso vero servono un server con accessi, permessi, backup e regole privacy. Le schermate leggono e scrivono solo tramite `js/dati.js`: è quello il file da collegare al server.
- Il protocollo è un registro interno e non sostituisce quello ufficiale del Comune.
- Per usare stemma del Comune ed emblema di Protezione Civile su un sito pubblico serve l'autorizzazione degli enti.

## Pubblicazione

`.github/workflows/pubblica.yml` pubblica a ogni modifica su `main` e a orario (GitHub può ritardare), dopo aver scaricato fiumi e pioggia da ARPAV, allerte e bollettino completo dal Dipartimento della Protezione Civile (dati aperti, CC-BY 4.0) ed elenco dei bollettini dalla Regione. Si attiva da **Settings > Pages > Source: GitHub Actions**. GitHub sospende gli aggiornamenti a orario se il repository resta fermo per 60 giorni: si riattivano dalla scheda **Actions**.

Il sito legge ARPAV anche direttamente dal browser quando il file ha più di 20 minuti o si preme **Aggiorna**. Se non riesce, resta l'ultimo dato, che dopo 3 ore compare come vecchio. `dati/idro.json` nel repository è vuoto: lo riempie la pubblicazione.

## Dove mettere le mani

| File | Contenuto |
|---|---|
| `js/config.js` | Dati del gruppo, campi delle schede, tipi di scadenza |
| `dati/catalogo.json` | Stazioni e pluviometri: fiume, ordine da monte a valle, soglie |
| `js/piena.js` | Stima dell'arrivo della piena, uguale al gestionale originale; in più, se manca una misura, un ordine di grandezza dalla distanza |
| `js/pdf.js` | Carta intestata e tutti i PDF |
| `js/demo.js` | Dati inventati di partenza |
| `css/app.css`, `DESIGN.md` | Aspetto |

Per provarlo sul PC: `python3 -m http.server` nella cartella, poi `http://localhost:8000`. I test sono facoltativi e usano Node solo per chi sviluppa: `node --test`.

Librerie incluse: jsPDF e jsPDF-AutoTable (MIT), Leaflet (BSD 2), icone Phosphor (MIT), carattere Titillium Web (SIL OFL).
