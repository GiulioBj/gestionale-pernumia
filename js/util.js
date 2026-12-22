// Funzioni piccole usate da tutte le pagine.

const MAPPA = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

export const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => MAPPA[c]);

export const icona = (nome, classe = "") =>
  `<svg class="ico ${classe}" aria-hidden="true"><use href="img/icone.svg#${nome}"></use></svg>`;

export const nuovoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

const due = (n) => String(n).padStart(2, "0");

// Le date dei moduli sono testo "AAAA-MM-GG", senza orario: niente sorprese con i fusi.
export function oggiIso(d = new Date()) {
  return `${d.getFullYear()}-${due(d.getMonth() + 1)}-${due(d.getDate())}`;
}

const utc = (iso) => {
  const [a, m, g] = iso.split("-").map(Number);
  return Date.UTC(a, m - 1, g);
};

export const giorniA = (iso, oggi = oggiIso()) => Math.round((utc(iso) - utc(oggi)) / 86400000);

export function piuGiorni(iso, n) {
  return new Date(utc(iso) + n * 86400000).toISOString().slice(0, 10);
}

// 31 gennaio + 1 mese = ultimo giorno di febbraio
export function piuMesi(iso, n) {
  const [a, m, g] = iso.split("-").map(Number);
  const ultimo = new Date(Date.UTC(a, m - 1 + n + 1, 0)).getUTCDate();
  return new Date(Date.UTC(a, m - 1 + n, Math.min(g, ultimo))).toISOString().slice(0, 10);
}

export const dataBreve = (iso) => (iso ? iso.split("-").reverse().join("/") : "");

export const dataLunga = (iso) =>
  new Date(utc(iso)).toLocaleDateString("it-IT", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export const plurale = (n, uno, molti) => `${n} ${n === 1 ? uno : molti}`;

export function quando(giorni) {
  if (giorni === 0) return "scade oggi";
  if (giorni === 1) return "scade domani";
  if (giorni === -1) return "scaduta ieri";
  if (giorni < 0) return `scaduta da ${-giorni} giorni`;
  if (giorni < 60) return `tra ${giorni} giorni`;
  return `tra ${Math.round(giorni / 30.4)} mesi`;
}

export const semplice = (t) =>
  String(t ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

export const numero = (v, d = 2) =>
  v === null || v === undefined ? "–" : v.toLocaleString("it-IT", { minimumFractionDigits: d, maximumFractionDigits: d, signDisplay: "negative" });

export const oraMs = (t) =>
  new Date(t).toLocaleString("it-IT", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

export const iniziali = (m) => ((m.nome || "")[0] || "") + ((m.cognome || "")[0] || "");

export function scaricaFile(nome, contenuto, tipo) {
  const url = URL.createObjectURL(contenuto instanceof Blob ? contenuto : new Blob([contenuto], { type: tipo }));
  const a = document.createElement("a");
  a.href = url;
  a.download = nome;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

// quantità: virgola italiana e decimali solo se servono
export const quantita = (v) => Number(v).toLocaleString("it-IT", { maximumFractionDigits: 2 });
