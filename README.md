# Gestionale Protezione Civile Pernumia (versione di prova)

Sito statico: solo HTML, CSS e JavaScript, senza Node e senza server. Lo pubblica GitHub Pages.

**Solo dati inventati.** Il repository e il sito sono pubblici: qui non vanno mai nomi, telefoni, targhe o scadenze reali.

## Che cosa fa

- **Home**: cosa è scaduto, cosa scade, fiumi, scorte da riordinare
- **Scadenze**: elenco unico di membri, mezzi, D.P.I., attrezzature e materiali, con rinnovo
- **Dotazioni**: schede, ricerca, carico e scarico dei materiali
- **IdroMonitor**: livelli dei fiumi con soglie e grafico, pioggia ora per ora (dati ARPAV)
- **Documenti**: report PDF e protocollo numerato, tutti con la stessa intestazione

## Limiti della prova

- Non ci sono accessi personali. I dati stanno nel browser di chi lo usa e non passano da un dispositivo all'altro.
- Per l'uso vero servono un server con accessi, permessi, backup e regole privacy. Le schermate leggono e scrivono solo tramite `js/dati.js`: è quello il file da collegare al server.
- Il protocollo è un registro interno e non sostituisce quello ufficiale del Comune.
- Per usare stemma del Comune ed emblema di Protezione Civile su un sito pubblico serve l'autorizzazione degli enti.

## Pubblicazione

`.github/workflows/pubblica.yml` pubblica a ogni modifica su `main` e a orario (GitHub può ritardare), dopo aver scaricato fiumi e pioggia da ARPAV. Si attiva da **Settings > Pages > Source: GitHub Actions**. GitHub sospende gli aggiornamenti a orario se il repository resta fermo per 60 giorni: si riattivano dalla scheda **Actions**.

Il sito legge ARPAV anche direttamente dal browser quando il file ha più di 20 minuti o si preme **Aggiorna**. Se non riesce, resta l'ultimo dato, che dopo 3 ore compare come vecchio. Quello incluso nel repository è del 20 ottobre 2026.

## Dove mettere le mani

| File | Contenuto |
|---|---|
| `js/config.js` | Dati del gruppo, campi delle schede, tipi di scadenza |
| `js/pdf.js` | Carta intestata e tutti i PDF |
| `js/demo.js` | Dati inventati di partenza |
| `css/app.css`, `DESIGN.md` | Aspetto |

Per provarlo sul PC: `python3 -m http.server` nella cartella, poi `http://localhost:8000`. I test sono facoltativi e usano Node solo per chi sviluppa: `node --test`.

Librerie incluse: jsPDF e jsPDF-AutoTable (MIT), icone Phosphor (MIT), carattere Titillium Web (SIL OFL).
