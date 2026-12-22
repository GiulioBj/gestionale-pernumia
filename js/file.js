// I file allegati alle schede. In questa prova restano nel browser (IndexedDB), come il resto dei dati:
// quando ci sarà un server basta sostituire metti, prendi e togli.

import { nuovoId } from "./util.js";

const MASSIMO = 15 * 1024 * 1024;
const TIPI = [
  [[0x25, 0x50, 0x44, 0x46, 0x2d], "application/pdf"], [[0xff, 0xd8, 0xff], "image/jpeg"], [[0x89, 0x50, 0x4e, 0x47], "image/png"]
];
export const ACCETTATI = ".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png";

let aperto = null;

function archivio() {
  aperto ??= new Promise((ok, ko) => {
    const r = indexedDB.open("gestionale-pernumia-file", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("file");
    r.onsuccess = () => ok(r.result);
    r.onerror = () => { aperto = null; ko(new Error("Il browser non permette di salvare file: succede in navigazione privata.")); };
  });
  return aperto;
}

async function fai(modo, lavoro) {
  const db = await archivio();
  return new Promise((ok, ko) => {
    const t = db.transaction("file", modo), r = lavoro(t.objectStore("file"));
    t.oncomplete = () => ok(r.result);
    t.onabort = t.onerror = () => ko(new Error("Il file non si è salvato: forse lo spazio sul dispositivo è finito."));
  });
}

// Il tipo si riconosce dal contenuto, non dal nome: così non si apre come documento qualcosa che non lo è.
export async function controlla(file) {
  if (!file?.size) throw new Error("Scegli un file.");
  if (file.size > MASSIMO) throw new Error("Il file supera i 15 MB: prova con una foto più piccola o un PDF compresso.");
  const byte = new Uint8Array(await file.arrayBuffer());
  const tipo = TIPI.find(([segno]) => segno.every((b, i) => byte[i] === b))?.[1];
  if (!tipo) throw new Error("Si possono caricare solo PDF e foto JPG o PNG.");
  return { byte, tipo };
}

export async function metti({ byte, tipo }) {
  const id = nuovoId();
  await fai("readwrite", (a) => a.put({ byte, tipo, quando: Date.now() }, id));
  navigator.storage?.persist?.().catch(() => {}); // chiede al browser di non buttare i file quando fa spazio
  return id;
}

export const prendi = (id) => fai("readonly", (a) => a.get(id));
export const rimetti = (id, dati) => fai("readwrite", (a) => a.put(dati, id));
export const togli = (id) => fai("readwrite", (a) => a.delete(id));
export const svuota = () => fai("readwrite", (a) => a.clear());

// All'avvio si buttano i file di schede eliminate. Quelli di oggi restano: qualcuno potrebbe annullare.
export async function pulisci(usati) {
  const chiavi = await fai("readonly", (a) => a.getAllKeys());
  for (const id of chiavi) if (!usati.has(id) && Date.now() - (await prendi(id)).quando > 864e5) await togli(id);
}
