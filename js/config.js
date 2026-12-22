// Dati del gruppo e scelte valide per tutto il sito.

export const ENTE = {
  nome: "Protezione Civile Pernumia",
  riga1: "Comune di Pernumia",
  riga2: "Gruppo Comunale Volontari Protezione Civile",
  provincia: "Provincia di Padova",
  iscrizione: "Iscr. Reg. Veneto PCVOL-05-B-1048-PD-02",
  loghi: ["img/stemma-comune-pernumia.png", "img/emblema-protezione-civile.png"],
  colore: "#306412",
  piede: [
    ["Comune di Pernumia, Servizio di Protezione Civile", "Piazza Ruzante, 1 - 35020 Pernumia (Padova)", "Tel. 0429779040 - 0429779240, fax 0429778138"],
    ["Gruppo Comunale Volontari, Sede Operativa", "Viale Rimembranza, 30 - 35020 Pernumia (Padova)", "Tel./fax 0429779555, email pc.pernumia@libero.it"]
  ],
  sigla: "PCPERN",
  citta: "Pernumia"
};

const LUOGO = { k: "luogo", l: "Dove si trova", suggerimenti: "luoghi" };
const NOTE = { k: "note", l: "Note", tipo: "textarea" };

// Le lettere fino alla 07/2026 sono state scritte fuori dal gestionale.
export const PRIMO_PROTOCOLLO = { anno: 2026, numero: 8 };

// Un solo elenco descrive campi, etichette e tipi di scadenza di ogni archivio:
// moduli, schede, ricerca e PDF si costruiscono da qui.
export const TIPI = {
  membri: {
    plurale: "Membri", singolare: "Membro", nuovo: "Nuovo membro", icona: "users",
    titolo: (r) => `${r.cognome} ${r.nome}`, sotto: (r) => [r.ruolo, r.squadra].filter(Boolean).join(", "),
    campi: [
      { k: "cognome", l: "Cognome", obbl: true, auto: "off" }, { k: "nome", l: "Nome", obbl: true, auto: "off" },
      { k: "ruolo", l: "Ruolo o specializzazione" }, { k: "squadra", l: "Squadra" },
      { k: "telefono", l: "Telefono", tipo: "tel" }, { k: "email", l: "Email", tipo: "email" }, NOTE
    ],
    scadenze: ["Idoneità sanitaria", "Corso base di protezione civile", "Antincendio boschivo (AIB)", "Primo soccorso e BLSD", "Sicurezza dei volontari", "Uso della motosega", "Radiocomunicazioni"],
    documenti: ["Idoneità sanitaria", "Certificato di vaccinazione", "Attestato di corso", "Patente", "Documento d'identità"]
  },
  mezzi: {
    plurale: "Mezzi", singolare: "Mezzo", nuovo: "Nuovo mezzo", icona: "truck",
    titolo: (r) => r.nome, sotto: (r) => [r.targa, r.categoria].filter(Boolean).join(", "),
    campi: [
      { k: "nome", l: "Marca e modello", obbl: true }, { k: "targa", l: "Targa", maiuscolo: true },
      { k: "categoria", l: "Tipo", opzioni: ["Fuoristrada", "Pick-up", "Furgone", "Mezzo antincendio boschivo (AIB)", "Mezzo di soccorso", "Carrello o rimorchio", "Altro"] },
      { k: "anno", l: "Anno", tipo: "number", min: 1950, max: 2100 }, { k: "km", l: "Chilometri", tipo: "number", min: 0 }, LUOGO, NOTE
    ],
    scadenze: ["Assicurazione", "Bollo", "Revisione", "Tagliando", "Collaudo", "Verifica attrezzature a bordo"],
    documenti: ["Libretto di circolazione", "Assicurazione", "Revisione", "Bollo", "Manutenzione", "Manuale d'uso"]
  },
  dpi: {
    plurale: "D.P.I.", singolare: "D.P.I.", nuovo: "Nuovo D.P.I.", icona: "hard-hat",
    titolo: (r) => r.nome, sotto: (r) => [r.categoria, r.taglia && `taglia ${r.taglia}`].filter(Boolean).join(", "),
    campi: [
      { k: "nome", l: "Nome", obbl: true },
      { k: "categoria", l: "Tipologia", opzioni: ["Casco", "Elmetto AIB", "Guanti", "Scarpe antinfortunistiche", "Stivali", "Occhiali protettivi", "Otoprotettori", "Mascherina o respiratore", "Giubbotto ad alta visibilità", "Divisa o tuta", "Imbracatura"] },
      { k: "taglia", l: "Taglia" }, { k: "matricola", l: "Numero di serie o lotto" }, { k: "norma", l: "Norma (es. EN 397)" },
      { k: "membroId", l: "Assegnato a", tipo: "membro" }, LUOGO, NOTE
    ],
    scadenze: ["Fine vita", "Controllo periodico"],
    documenti: ["Dichiarazione di conformità", "Scheda tecnica", "Verbale di consegna", "Controllo periodico"]
  },
  attrezzature: {
    plurale: "Attrezzature", singolare: "Attrezzatura", nuovo: "Nuova attrezzatura", icona: "wrench",
    titolo: (r) => r.nome, sotto: (r) => [r.categoria, r.matricola && `matr. ${r.matricola}`].filter(Boolean).join(", "),
    campi: [
      { k: "nome", l: "Nome", obbl: true },
      { k: "categoria", l: "Categoria", opzioni: ["Gruppo elettrogeno", "Motopompa o idrovora", "Torre faro", "Motosega o decespugliatore", "Radio e ricetrasmittenti", "Tenda o modulo di accoglienza", "Attrezzatura di soccorso", "Estintore o antincendio", "Altro"] },
      { k: "marca", l: "Marca e modello" }, { k: "matricola", l: "Matricola" }, LUOGO, NOTE
    ],
    scadenze: ["Controllo periodico interno", "Manutenzione programmata", "Collaudo", "Verifica periodica (INAIL o ASL)", "Taratura"],
    documenti: ["Manuale d'uso", "Dichiarazione di conformità", "Verifica periodica", "Manutenzione", "Garanzia"]
  },
  materiali: {
    plurale: "Materiali", singolare: "Materiale", nuovo: "Nuovo materiale", icona: "package",
    titolo: (r) => r.nome, sotto: (r) => r.categoria || "",
    campi: [
      { k: "nome", l: "Nome", obbl: true }, { k: "categoria", l: "Categoria" },
      { k: "unita", l: "Unità di misura", iniziale: "pz", suggerimenti: "unita" },
      { k: "giacenza", l: "Quantità in magazzino", tipo: "number", min: 0, iniziale: 0, soloNuovo: true },
      { k: "minima", l: "Scorta minima", tipo: "number", min: 0, iniziale: 0 }, LUOGO, NOTE
    ],
    scadenze: ["Scadenza"],
    documenti: ["Scheda di sicurezza", "Scheda tecnica", "Bolla o fattura"]
  }
};

export const DOTAZIONI = ["mezzi", "dpi", "attrezzature", "materiali"];

// Zona di allerta del Comune secondo la Regione del Veneto (DGR 300/2026).
export const ZONA = "E1";

// Stazioni ARPAV seguite finché non se ne scelgono altre in IdroMonitor > Scegli stazioni.
export const IDRO_INIZIALE = {
  fiumi: ["300001723", "300001726", "300001788", "300004280", "300002100", "300006980", "300001727", "300001782"],
  piogge: ["300001540", "300000006", "300000095", "300005820", "300003280", "300000202", "300000127", "300000115"]
};
