// Dati INVENTATI per la prova. Nessuna persona, targa o matricola è reale.
// Le date si calcolano da oggi, così la prova mostra sempre qualcosa di utile.

import { piuGiorni } from "./util.js";

export function datiDemo(oggi) {
  let n = 0;
  const id = () => `d${++n}`;
  const g = (k) => piuGiorni(oggi, k);
  const s = (tipo, giorni, mesi) => ({ id: id(), tipo, data: g(giorni), mesi });
  const anno = Number(oggi.slice(0, 4));

  const membro = (cognome, nome, ruolo, squadra, telefono, scadenze) =>
    ({ id: id(), cognome, nome, ruolo, squadra, telefono, email: `${nome}.${cognome}@example.com`.toLowerCase().replace(/ /g, ""), note: "", scadenze });

  const membri = [
    membro("Rossi", "Mario", "Coordinatore", "Direttivo", "000 0000001", [s("Idoneità sanitaria", 212, 24), s("Primo soccorso e BLSD", 24, 24), s("Sicurezza dei volontari", 640, 60)]),
    membro("Bianchi", "Lucia", "Segreteria", "Direttivo", "000 0000002", [s("Idoneità sanitaria", 96, 24), s("Corso base di protezione civile", 1100, 60)]),
    membro("Verdi", "Paolo", "Autista", "Squadra A", "000 0000003", [s("Idoneità sanitaria", -12, 24), s("Uso della motosega", 71, 60)]),
    membro("Neri", "Anna", "Operatore radio", "Squadra A", "000 0000004", [s("Idoneità sanitaria", 330, 24), s("Radiocomunicazioni", 18, 36)]),
    membro("Gallo", "Stefano", "Addetto idrovore", "Squadra B", "000 0000005", [s("Idoneità sanitaria", 47, 24), s("Antincendio boschivo (AIB)", 402, 60)]),
    membro("Conti", "Elena", "Soccorritrice", "Squadra B", "000 0000006", [s("Primo soccorso e BLSD", 540, 24), s("Idoneità sanitaria", 188, 24)]),
    membro("Fabbri", "Davide", "Motoseghista", "Squadra B", "000 0000007", [s("Uso della motosega", 83, 60), s("Idoneità sanitaria", 265, 24)])
  ];

  const mezzo = (nome, targa, categoria, annoM, km, luogo, scadenze) =>
    ({ id: id(), nome, targa, categoria, anno: annoM, km, luogo, note: "", scadenze });

  const mezzi = [
    mezzo("Land Rover Defender 110", "ZZ001AA", "Fuoristrada", 2012, 84200, "Rimessa", [s("Revisione", 9, 24), s("Assicurazione", 122, 12), s("Tagliando", 61, 12)]),
    mezzo("Isuzu D-Max", "ZZ002AA", "Pick-up", 2019, 41750, "Rimessa", [s("Assicurazione", 122, 12), s("Revisione", 410, 24)]),
    mezzo("Fiat Ducato", "ZZ003AA", "Furgone", 2015, 97300, "Rimessa", [s("Tagliando", -5, 12), s("Assicurazione", 33, 12), s("Revisione", 208, 24)]),
    mezzo("Carrello con motopompa", "ZZ004AA", "Carrello o rimorchio", 2017, "", "Rimessa", [s("Collaudo", 77, 24)])
  ];

  const dpi = [
    ["Casco Petzl Strato", "Casco", "Unica", "DEMO-C01", "EN 397", 0, [s("Fine vita", 930, 120), s("Controllo periodico", 55, 12)]],
    ["Casco Petzl Strato", "Casco", "Unica", "DEMO-C02", "EN 397", 2, [s("Fine vita", 930, 120), s("Controllo periodico", 55, 12)]],
    ["Elmetto AIB", "Elmetto AIB", "Unica", "DEMO-A01", "EN 16473", 4, [s("Fine vita", 28, 120)]],
    ["Pantalone antitaglio", "Divisa o tuta", "L", "DEMO-P01", "EN ISO 11393", 6, [s("Controllo periodico", 140, 12)]],
    ["Stivali di sicurezza", "Stivali", "43", "DEMO-S01", "EN ISO 20345", 5, []],
    ["Imbracatura anticaduta", "Imbracatura", "M", "DEMO-I01", "EN 361", null, [s("Controllo periodico", -31, 12), s("Fine vita", 700, 120)]]
  ].map(([nome, categoria, taglia, matricola, norma, m, scadenze]) =>
    ({ id: id(), nome, categoria, taglia, matricola, norma, membroId: m === null ? "" : membri[m].id, luogo: m === null ? "Magazzino, armadio 2" : "", note: "", scadenze }));

  const attrezzature = [
    ["Motopompa autoadescante", "Motopompa o idrovora", "Varisco J80", "DEMO-1001", "Magazzino, corsia 1", [s("Manutenzione programmata", 14, 12)]],
    ["Gruppo elettrogeno 6 kW", "Gruppo elettrogeno", "Honda", "DEMO-1002", "Magazzino, corsia 1", [s("Manutenzione programmata", 88, 12)]],
    ["Torre faro", "Torre faro", "Generac", "DEMO-1003", "Rimessa", [s("Controllo periodico interno", 160, 12)]],
    ["Motosega", "Motosega o decespugliatore", "Stihl MS 261", "DEMO-1004", "Magazzino, armadio 1", [s("Controllo periodico interno", 41, 6)]],
    ["Estintore a polvere 6 kg", "Estintore o antincendio", "", "DEMO-1005", "Rimessa", [s("Controllo periodico interno", -2, 6)]],
    ["Radio portatili (10)", "Radio e ricetrasmittenti", "Motorola", "DEMO-1006", "Sede, sala radio", [s("Controllo periodico interno", 230, 12)]]
  ].map(([nome, categoria, marca, matricola, luogo, scadenze]) => ({ id: id(), nome, categoria, marca, matricola, luogo, note: "", scadenze }));

  const materiali = [
    ["Sacchi di sabbia vuoti", "Rischio idraulico", "pz", 420, 500, "Magazzino, corsia 2", []],
    ["Teli impermeabili 4x6 m", "Rischio idraulico", "pz", 14, 10, "Magazzino, corsia 2", []],
    ["Nastro segnaletico", "Viabilità", "rotoli", 9, 6, "Magazzino, armadio 3", []],
    ["Benzina per attrezzi", "Carburanti", "litri", 15, 20, "Rimessa, armadio chiuso", []],
    ["Kit di primo soccorso", "Sanitario", "pz", 4, 3, "Sede", [s("Scadenza", 66, 24)]]
  ].map(([nome, categoria, unita, giacenza, minima, luogo, scadenze]) =>
    ({ id: id(), nome, categoria, unita, giacenza, minima, luogo, note: "", scadenze, movimenti: [] }));

  const protocolli = [
    { numero: 1, data: `${anno}-01-01`, oggetto: "Disponibilità del gruppo per l'anno in corso", luogo: "Pernumia", destinatari: [{ a: "Al", nome: "Sindaco del Comune di Pernumia" }], sede: "", conoscenza: "", allegati: "", testo: "Con la presente si comunica la disponibilità del gruppo per le attività programmate nell'anno in corso.\n\nCordiali saluti.", firmatario: "Mario Rossi", ruoloFirma: "Il coordinatore" }
  ].map((p) => ({ id: id(), anno, stato: "confermato", ...p }));

  return {
    membri, mezzi, dpi, attrezzature, materiali, protocolli, bozza: null,
    impostazioni: { preavviso: 30, firmatario: "Mario Rossi", ruoloFirma: "Il coordinatore", primoNumero: 1, annoPrimo: anno }
  };
}
