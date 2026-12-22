// Pezzi di pagina usati da tutte le schermate.

import { esc, icona } from "./util.js";

const h1 = (t) => `<h1 tabindex="-1">${esc(t)}</h1>`;
export const capo = (t, sotto = "", tasti = "") => `<div class="capo"><div>${h1(t)}${sotto ? `<p>${sotto}</p>` : ""}</div>${tasti ? `<div class="tasti">${tasti}</div>` : ""}</div>`;
export const indietro = (href, testo) => `<a class="indietro" href="${href}">${icona("caret-left")}${esc(testo)}</a>`;
export const vuoto = (testo, tasto = "") => `<div class="vuoto"><p>${testo}</p>${tasto}</div>`;
export const PDF = icona("file-pdf");

export const nonTrovata = () => ({
  titolo: "Pagina non trovata",
  html: `${capo("Pagina non trovata", "Forse la scheda è stata eliminata.")}<a class="btn" href="#/">Vai alla Home</a>`
});
