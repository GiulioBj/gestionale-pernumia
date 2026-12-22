// Prove delle regole che non devono sbagliare. Si lanciano con: node --test
import test from "node:test";
import assert from "node:assert/strict";

const memoria = new Map();
globalThis.localStorage = { getItem: (k) => memoria.get(k) ?? null, setItem: (k, v) => memoria.set(k, v), removeItem: (k) => memoria.delete(k) };

const U = await import("../js/util.js");
const D = await import("../js/dati.js");
const T = await import("../js/lettera.js");
const I = await import("../js/idro.js");
const A = await import("../js/allerte.js");
const { calcolaPiene } = await import("../js/piena.js");

const nuova = () => { memoria.clear(); D.carica(); };
const lettera = (numero, anno) => ({ numero, anno, data: `${anno}-05-01`, oggetto: "x", destinatari: "y", testo: "z", firmatario: "a", ruoloFirma: "b" });

test("date: mesi corti, cambio ora e anno bisestile", () => {
  assert.equal(U.piuMesi("2027-01-31", 1), "2027-02-28");
  assert.equal(U.piuMesi("2028-02-29", 12), "2029-02-28");
  assert.equal(U.piuMesi("2026-12-15", 24), "2028-12-15");
  assert.equal(U.giorniA("2027-03-29", "2027-03-27"), 2);
});

test("scadenze: oggi è ancora in scadenza, ieri è scaduta", () => {
  nuova();
  assert.equal(D.statoDi(-1), "scaduta");
  assert.equal(D.statoDi(0), "vicina");
  assert.equal(D.statoDi(30), "vicina");
  assert.equal(D.statoDi(31), "regolare");
});

test("protocollo: numero successivo, doppioni rifiutati, annullati occupati, anno nuovo da 1", () => {
  nuova();
  const base = D.prossimoNumero(2026);
  assert.equal(base, 8);
  const p = D.confermaProtocollo(lettera(9, 2026));
  assert.equal(D.prossimoNumero(2026), 10);
  D.annullaProtocollo(p.id, "errore");
  assert.equal(D.prossimoNumero(2026), 10);
  assert.throws(() => D.confermaProtocollo(lettera(9, 2026)), /già usato/);
  assert.throws(() => D.confermaProtocollo(lettera(1.5, 2026)), /intero/);
  assert.equal(D.prossimoNumero(2040), 1);
  D.scriviImpostazioni({ primoNumero: 20, annoPrimo: 2026 });
  assert.equal(D.prossimoNumero(2026), 20);
  assert.equal(D.sigla({ numero: 8, anno: 2026 }), "08/2026");
  assert.equal(D.sigla({ numero: 113, anno: 2026 }), "113/2026");
});

test("lettere: elenchi, grassetti, destinatari vecchi e testo ostile", () => {
  const c = T.capoversi("Primo\n\n- **16 marzo**, forse\nfine");
  assert.deepEqual(c.map((x) => x.voce), [false, true, false]);
  assert.deepEqual(c[1].tratti, [{ t: "16 marzo", b: true }, { t: ", forse", b: false }]);
  assert.equal(T.testoHtml("a\n- <img src=x>\nb"), "<p>a</p><ul><li>&lt;img src=x&gt;</li></ul><p>b</p>");
  assert.deepEqual(T.destinatari({ destinatari: "Al Sindaco\nUfficio" }), [{ a: "", nome: "Al Sindaco" }, { a: "", nome: "Ufficio" }]);
  assert.equal(T.nomeDestinatario({ a: "All'", nome: "Ufficio" }), "All'Ufficio");
});

test("magazzino: non si va sotto zero", () => {
  nuova();
  const r = D.elenco("materiali")[0];
  assert.throws(() => D.movimento(r.id, -(r.giacenza + 1), ""), /ci sono solo/);
  D.movimento(r.id, -20, "prova");
  assert.equal(D.trova("materiali", r.id).giacenza, 400);
});

test("eliminare un membro libera i suoi D.P.I. e si può annullare", () => {
  nuova();
  const d = D.elenco("dpi").find((x) => x.membroId), m = d.membroId;
  const annulla = D.elimina("membri", m);
  assert.equal(d.membroId, "");
  annulla();
  assert.equal(d.membroId, m);
  assert.ok(D.trova("membri", m));
});

test("copia di sicurezza: andata e ritorno, file estranei rifiutati", () => {
  nuova();
  const copia = D.esporta();
  D.elimina("mezzi", D.elenco("mezzi")[0].id);
  D.importa(copia);
  assert.equal(D.elenco("mezzi").length, 4);
  assert.throws(() => D.importa("{}"), /non è una copia/);
  assert.throws(() => D.importa("ciao"), /leggibile/);
});

test("fiumi: soglie, dato vecchio e orari italiani", () => {
  const ora = Date.UTC(2026, 11, 22, 12);
  const s = (v, t = ora) => ({ soglie: { ordinaria: 1, moderata: 2, elevata: 3 }, serie: [[t, v]] });
  assert.deepEqual([0.9, 1, 2, 2.1, 3, 3.1].map((v) => I.livello(s(v), ora)), [0, 1, 1, 2, 2, 3]);
  assert.equal(I.livello(s(5, ora - 4 * 3600e3), ora), -1);
  assert.equal(I.msItalia("2026-12-22T13:00:00"), ora);
  assert.equal(I.msItalia("2026-07-01T14:00:00"), Date.UTC(2026, 6, 1, 12));
  assert.equal(I.variazione([[0, 1], [3600e3, 1.5]]), 0.5);
});

test("fiumi: due sensori nella stessa stazione non si mescolano", () => {
  const r = (sensore, ora, valore) => ({ tipo: "LIDRO", codice: 1, nome_sensore: sensore, dataora: `2026-12-22T${ora}:00`, valore });
  const data = [r("B", "10:00", "-15.47"), r("A", "09:50", "-2.10"), r("A", "10:00", "-2,13"), { tipo: "PORT", dataora: "2026-12-22T10:00:00", valore: "278" }];
  assert.deepEqual(I.serieDaApi({ data }).map((p) => p[1]), [-2.1, -2.13]);
  assert.deepEqual(I.serieDaApi({ data: [r("A", "10:00", "1"), r("A", "10:00", "9")] }), []);
});

test("pioggia: somme per ora, ultima misura compresa e classi", () => {
  const data = [["09:55", "9"], ["10:00", "1"], ["10:05", "0,4"], ["10:55", "2"], ["11:00", "0.6"]]
    .map(([o, valore]) => ({ tipo: "PREC", dataora: `2026-12-22T${o}:00`, valore }));
  const p = I.pioggiaDaApi({ data });
  assert.equal(I.caduta(p, 1), 3);
  assert.equal(I.caduta(p, 3), 13);
  assert.equal(I.intensita(p, p.fine), 1);
  assert.equal(I.intensita(p, p.fine + 4 * 3600e3), -1);
  assert.equal(I.pioggiaDaApi({ data: [] }), null);
});

test("fiumi: senza soglie non si dice mai nella norma", () => {
  const serie = [[Date.now(), 1]];
  assert.equal(I.statoFiume({ serie, soglie: { ordinaria: null, moderata: null, elevata: null } }).nome, "Senza soglie");
  assert.equal(I.statoFiume({ serie, soglie: { ordinaria: 2, moderata: null, elevata: null } }).nome, "Nella norma");
});

test("piena: l'onda a monte arriva a valle dopo le ore calcolate", () => {
  const ORA = 3600e3, adesso = 1.8e12, cima = adesso - 2 * ORA;
  const serie = (ritardo) => Array.from({ length: 433 }, (_, i) => adesso - (432 - i) * ORA / 6)
    .map((t) => [t, 1 + Math.exp(-(((t - cima - ritardo) / (5 * ORA)) ** 2))]);
  const s = (id, ordine, ritardo) => ({ id, nome: id, fiume: "F", ordine, lat: 45, lon: 11 + ordine / 10, soglie: { ordinaria: 1.5, moderata: 3, elevata: 4 }, serie: serie(ritardo) });
  const e = calcolaPiene([s("valle", 2, 5 * ORA), s("monte", 1, 0)], adesso).valle;
  assert.equal(e.monte.id, "monte");
  assert.equal(e.ritardo.fonte, "calcolato");
  assert.equal(e.ritardo.ore, 5);
  assert.equal(e.onda.stato, "in_arrivo");
  assert.ok(Math.abs(e.onda.tra_ore - 3) < 0.3);
  assert.ok(Math.abs(e.onda.livello_previsto - 2) < 0.1);
  assert.equal(e.onda.allerta_prevista, 1);
  const vecchia = calcolaPiene([{ ...s("valle", 2, 5 * ORA), vecchia: true }, s("monte", 1, 0)], adesso).valle;
  assert.equal(vecchia.onda, null);
});

test("stazioni seguite: scelta salvata, e chi ha già dati parte da quelle iniziali", () => {
  nuova();
  assert.equal(D.idro().fiumi.length, 8);
  D.segui("fiumi", ["1", "2"], true);
  D.segui("fiumi", ["1"], false);
  D.carica();
  assert.ok(D.idro().fiumi.includes("2") && !D.idro().fiumi.includes("1"));
  assert.equal(D.idro().piogge.length, 8);
});

test("allerte: un dato mancante non diventa mai verde", () => {
  const r = (idraulico, idrogeologico, temporali) => ({ data: "2026-12-22", rischi: { idraulico, idrogeologico, temporali } });
  assert.equal(A.massimo(r(0, 0, 0)), 0);
  assert.equal(A.massimo(r(0, 2, 1)), 2);
  assert.equal(A.massimo(r(0, null, 0)), null);
  assert.equal(A.massimo(r(null, 1, 0)), 1);
  assert.equal(A.massimo(null), null);
  const [oggi, domani] = A.giorni({ giorni: [{ ...r(0, 0, 0), data: "2026-12-21" }, r(1, 0, 0)] }, "2026-12-22");
  assert.equal(oggi.max, 1);
  assert.equal(domani.max, null);
});

test("documenti: si aggiungono alla scheda, si cercano tutti insieme e si può annullare", () => {
  const m = D.elenco("mezzi")[0];
  D.aggiungiDocumento("mezzi", m.id, { nome: "Assicurazione", file: "f1", formato: "application/pdf", misura: 10 });
  const [d] = D.tuttiIDocumenti();
  assert.equal(d.recordId, m.id);
  const annulla = D.togliDocumento("mezzi", m.id, d.id);
  assert.equal(D.tuttiIDocumenti().length, 0);
  annulla();
  assert.equal(D.tuttiIDocumenti().length, 1);
  D.togliDocumento("mezzi", m.id, d.id);
});
