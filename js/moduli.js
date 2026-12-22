// Moduli: campi, lettura dei valori e finestre per aggiungere o modificare.

import * as D from "./dati.js";
import { TIPI } from "./config.js";
import * as F from "./file.js";
import { leggiDestinatari, leggiTesto } from "./lettera.js";
import { dataBreve, esc, oggiIso, piuMesi, quantita } from "./util.js";

const unici = (v) => [...new Set(v.filter(Boolean))].sort((a, b) => a.localeCompare(b, "it"));
const tutteLeDotazioni = () => ["mezzi", "dpi", "attrezzature", "materiali"].flatMap((t) => D.elenco(t));
const SUGGERIMENTI = {
  luoghi: () => unici(tutteLeDotazioni().map((r) => r.luogo)),
  unita: () => unici(["pz", "litri", "kg", "metri", "rotoli", ...D.elenco("materiali").map((r) => r.unita)])
};

export function campo(c, valore) {
  const id = `c-${c.k}`;
  const v = valore ?? c.iniziale ?? "";
  const comuni = `id="${id}" name="${c.k}"${c.obbl ? " required" : ""}${c.aiuto ? ` aria-describedby="${id}-a"` : ""}`;
  let dentro;
  if (c.tipo === "textarea") {
    dentro = `<textarea ${comuni}${c.righe ? ` rows="${c.righe}"` : ""}>${esc(v)}</textarea>`;
  } else if (c.opzioni || c.tipo === "membro") {
    const voci = c.tipo === "membro"
      ? D.elenco("membri").map((m) => [m.id, TIPI.membri.titolo(m)]).sort((a, b) => a[1].localeCompare(b[1], "it"))
      : unici([...c.opzioni, v]).map((o) => [o, o]);
    dentro = `<select ${comuni}><option value="">${c.tipo === "membro" ? "Nessuno" : "Scegli"}</option>${voci.map(([k, l]) => `<option value="${esc(k)}"${k === v ? " selected" : ""}>${esc(l)}</option>`).join("")}</select>`;
  } else {
    const lista = c.lista || (c.suggerimenti && SUGGERIMENTI[c.suggerimenti]());
    dentro = `<input ${comuni} type="${c.tipo || "text"}" value="${esc(v)}" autocomplete="${c.auto || "off"}"${c.tipo === "number" ? ` inputmode="decimal" step="${c.passo || "any"}"` : ""}${c.min !== undefined ? ` min="${c.min}"` : ""}${c.max !== undefined ? ` max="${c.max}"` : ""}${c.maiuscolo ? " data-maiuscolo" : ""}${lista ? ` list="${id}-l"` : ""}>${
      lista ? `<datalist id="${id}-l">${lista.map((o) => `<option value="${esc(o)}"></option>`).join("")}</datalist>` : ""}`;
  }
  return `<div class="campo${c.tipo === "textarea" || c.intero ? " intero" : ""}"><label for="${id}">${esc(c.l)}${c.obbl ? "" : ' <span class="tenue">(facoltativo)</span>'}</label>${dentro}${c.aiuto ? `<small id="${id}-a">${esc(c.aiuto)}</small>` : ""}</div>`;
}

export function leggi(form) {
  const v = {};
  for (const e of form.elements) {
    if (!e.name) continue;
    let t = e.value.trim();
    if (e.required && !t) throw new Error("Completa i campi obbligatori: gli spazi da soli non bastano.");
    if (e.dataset.maiuscolo !== undefined) t = t.toUpperCase();
    v[e.name] = e.type === "number" && t !== "" ? Number(t) : t;
  }
  return v;
}

// Quando si cambia "fatto il" la nuova scadenza si ricalcola, finché non la si scrive a mano.
export function accendi(form) {
  const { fatto, data, mesi } = form.elements;
  if (!fatto) return;
  let aMano = false;
  data.addEventListener("input", () => (aMano = true));
  const ricalcola = () => { if (!aMano && fatto.value && Number(mesi.value) > 0) data.value = piuMesi(fatto.value, Math.round(Number(mesi.value))); };
  fatto.addEventListener("input", ricalcola);
  mesi.addEventListener("input", ricalcola);
}

export function moduloRecord(tipo, id) {
  const T = TIPI[tipo], r = id ? D.trova(tipo, id) : {};
  return {
    titolo: id ? `Modifica ${T.titolo(r)}` : T.nuovo, conferma: id ? "Salva" : "Aggiungi",
    corpo: T.campi.filter((c) => !(id && c.soloNuovo)).map((c) => campo(c, r[c.k])).join(""),
    salva: (v) => {
      if (tipo === "materiali") { v.minima ||= 0; v.unita ||= "pz"; if (!id) { v.giacenza ||= 0; v.movimenti = []; } }
      const s = D.scrivi(tipo, v, id);
      return { testo: id ? "Modifiche salvate." : `${T.titolo(s)}: aggiunto all'archivio.`, vai: tipo === "membri" ? `#/membri/${s.id}` : `#/dotazioni/${tipo}/${s.id}` };
    }
  };
}

const MESI = { k: "mesi", l: "Si ripete ogni (mesi)", tipo: "number", min: 1, max: 240, passo: 1 };

export function moduloScadenza(tipo, id, sid) {
  const T = TIPI[tipo], r = D.trova(tipo, id), s = r.scadenze.find((x) => x.id === sid) || {};
  return {
    titolo: sid ? "Modifica scadenza" : `Nuova scadenza per ${T.titolo(r)}`, conferma: sid ? "Salva" : "Aggiungi",
    corpo: campo({ k: "tipo", l: "Che cosa scade", obbl: true, lista: T.scadenze, intero: true }, s.tipo) +
      campo({ k: "data", l: "Data di scadenza", tipo: "date", obbl: true, min: "2000-01-01", max: "2100-12-31" }, s.data) +
      campo({ ...MESI, aiuto: "Serve a proporre la data al prossimo rinnovo." }, s.mesi),
    salva: (v) => { D.scriviScadenza(tipo, id, v, sid); return { testo: "Scadenza salvata." }; }
  };
}

export function moduloRinnovo(tipo, id, sid) {
  const r = D.trova(tipo, id), s = r.scadenze.find((x) => x.id === sid);
  return {
    titolo: `Rinnova: ${s.tipo}`, conferma: "Segna come rinnovata",
    corpo: `<p class="intero">${esc(TIPI[tipo].titolo(r))}. La scadenza attuale è il ${dataBreve(s.data)}.</p>` +
      campo({ k: "fatto", l: "Fatto il", tipo: "date", obbl: true, max: "2100-12-31" }, oggiIso()) +
      campo(MESI, s.mesi) +
      campo({ k: "data", l: "Nuova scadenza", tipo: "date", obbl: true, max: "2100-12-31", intero: true }, s.mesi ? piuMesi(oggiIso(), s.mesi) : ""),
    salva: (v) => {
      if (v.data <= v.fatto) throw new Error("La nuova scadenza deve venire dopo la data in cui è stata fatta.");
      const prima = { data: s.data, mesi: s.mesi, fatto: s.fatto };
      D.scriviScadenza(tipo, id, v, sid);
      return { testo: `Rinnovata fino al ${dataBreve(v.data)}.`, annulla: () => D.scriviScadenza(tipo, id, prima, sid) };
    }
  };
}

export function moduloMovimento(id, segno) {
  const r = D.trova("materiali", id);
  return {
    titolo: `${segno > 0 ? "Carica" : "Preleva"}: ${r.nome}`, conferma: segno > 0 ? "Carica" : "Preleva",
    corpo: `<p class="intero">Ora in magazzino: <strong>${quantita(r.giacenza)} ${esc(r.unita)}</strong>.</p>` +
      campo({ k: "quantita", l: `Quantità (${r.unita})`, tipo: "number", min: 0.01, obbl: true }) +
      campo({ k: "motivo", l: "Motivo" }),
    salva: (v) => { D.movimento(id, segno * v.quantita, v.motivo); return { testo: `${r.nome}: ora ${quantita(r.giacenza)} ${r.unita}.` }; }
  };
}

export function moduloDocumento(tipo, id) {
  const T = TIPI[tipo], r = D.trova(tipo, id);
  return {
    titolo: `Nuovo documento per ${T.titolo(r)}`, conferma: "Carica",
    corpo: `<p class="avviso l1 intero"><span>Versione di prova: carica solo file finti. Il file resta su questo dispositivo e gli altri non lo vedono.</span></p>
      <div class="campo intero"><label for="c-file">File</label><input id="c-file" type="file" accept="${F.ACCETTATI}" required aria-describedby="c-file-a"><small id="c-file-a">PDF o foto JPG e PNG, fino a 15 MB. Dal telefono puoi anche fotografarlo.</small></div>` +
      campo({ k: "nome", l: "Che documento è", obbl: true, lista: T.documenti, intero: true }),
    salva: async ({ nome }, form) => {
      const scelto = form.querySelector("#c-file").files[0], letto = await F.controlla(scelto);
      const file = await F.metti(letto);
      try {
        D.aggiungiDocumento(tipo, id, { nome, file, formato: letto.tipo, misura: scelto.size });
      } catch (e) {
        await F.togli(file);
        throw e;
      }
      return { testo: `${nome}: documento caricato.` };
    }
  };
}

export function moduloAnnulla(id) {
  const p = D.protocollo(id);
  return {
    titolo: `Annullare il protocollo ${D.sigla(p)}?`, conferma: "Annulla il protocollo",
    corpo: `<p class="intero">Resta nel registro con il suo numero, segnato come annullato. Non si può tornare indietro.</p>` +
      campo({ k: "motivo", l: "Motivo", obbl: true, intero: true }),
    salva: (v) => { D.annullaProtocollo(id, v.motivo); return { testo: `Protocollo ${D.sigla(p)} annullato.` }; }
  };
}

export function leggiProtocollo(form) {
  const v = { ...leggi(form), destinatari: leggiDestinatari(form), testo: leggiTesto(form) };
  if (!v.destinatari.length) throw new Error("Scrivi almeno un destinatario.");
  if (!v.testo) throw new Error("Scrivi il testo della lettera.");
  const anno = Number(v.data.slice(0, 4));
  if (D.numeroOccupato(anno, v.numero)) throw new Error(`Il numero ${D.sigla({ numero: v.numero, anno })} è già usato. Il prossimo libero è ${D.prossimoNumero(anno)}.`);
  return { ...v, anno };
}
