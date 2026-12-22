// Testo e destinatari delle lettere. Il testo si salva semplice: ogni riga è un capoverso,
// «- » all'inizio fa un elenco, **così** è grassetto. Chi scrive usa i pulsanti e non vede i segni.

import { esc } from "./util.js";

export const PREPOSIZIONI = ["Al", "Alla", "Allo", "All'", "Ai", "Agli", "Alle", "A", ""];

// Le prime lettere salvate avevano i destinatari in un testo solo.
export const destinatari = (p) => Array.isArray(p?.destinatari) ? p.destinatari
  : String(p?.destinatari || "").split("\n").map((r) => r.trim()).filter(Boolean).map((nome) => ({ a: "", nome }));

export const nomeDestinatario = ({ a, nome }) => (a ? `${a}${a.endsWith("'") ? "" : " "}${nome}` : nome);

export const righe = (testo) => String(testo || "").split("\n").map((r) => r.trim()).filter(Boolean);

// [{ voce: è in un elenco, tratti: [{ t: testo, b: grassetto }] }]
export function capoversi(testo) {
  return righe(testo).map((riga) => {
    const voce = /^[-•]\s+/.test(riga);
    const tratti = riga.replace(/^[-•]\s+/, "").split("**").map((t, i) => ({ t, b: i % 2 === 1 })).filter((x) => x.t);
    return { voce, tratti };
  }).filter((c) => c.tratti.length);
}

export function testoHtml(testo) {
  let html = "", elenco = false;
  for (const { voce, tratti } of capoversi(testo)) {
    if (voce !== elenco) html += voce ? "<ul>" : "</ul>";
    elenco = voce;
    const dentro = tratti.map(({ t, b }) => (b ? `<b>${esc(t)}</b>` : esc(t))).join("");
    html += voce ? `<li>${dentro}</li>` : `<p>${dentro}</p>`;
  }
  return html + (elenco ? "</ul>" : "");
}

const BLOCCHI = /^(P|DIV|LI|UL|OL|H[1-6]|BLOCKQUOTE)$/;

// Dal riquadro in cui si scrive al testo da salvare. Ogni browser va a capo a modo suo.
export function daRiquadro(radice) {
  const fatte = [];
  let riga = [];
  const chiudi = (voce) => {
    let testo = "";
    for (const { t, b } of riga) {
      // gli spazi ai bordi restano fuori dal grassetto
      const [, prima, dentro, dopo] = t.match(/^(\s*)([\s\S]*?)(\s*)$/);
      testo += b && dentro ? `${prima}**${dentro}**${dopo}` : t;
    }
    testo = testo.replace(/\*\*(\s*)\*\*/g, "$1").replace(/\s+/g, " ").trim();
    if (testo) fatte.push((voce ? "- " : "") + testo);
    riga = [];
  };
  const visita = (nodo, grassetto, voce) => {
    for (const n of nodo.childNodes) {
      if (n.nodeType === 3) {
        const t = n.nodeValue.replace(/[\s\u00a0]+/g, " ").replace(/\*{2,}/g, "*");
        if (t) riga.push({ t, b: grassetto });
      } else if (n.nodeName === "BR") chiudi(voce);
      else if (n.nodeType === 1) {
        const peso = n.style?.fontWeight, b = /^(B|STRONG)$/.test(n.nodeName) || peso === "bold" || peso >= 600 || (grassetto && peso !== "normal" && !(peso < 600 && peso));
        const blocco = BLOCCHI.test(n.nodeName), inVoce = n.nodeName === "LI" || voce;
        if (blocco) chiudi(voce);
        visita(n, b, inVoce);
        if (blocco) chiudi(inVoce);
      }
    }
  };
  visita(radice, false, false);
  chiudi(false);
  return fatte.join("\n");
}

const rigaDestinatario = ({ a, nome }) => `<li><select aria-label="Al, alla, ai">${PREPOSIZIONI.map((x) => `<option value="${esc(x)}"${x === a ? " selected" : ""}>${x ? esc(x) : "–"}</option>`).join("")}</select><input aria-label="Nome del destinatario" autocomplete="off" value="${esc(nome)}"><button type="button" class="btn quieto pericolo" data-togli aria-label="Togli questo destinatario"><svg class="ico" aria-hidden="true"><use href="img/icone.svg#trash"></use></svg></button></li>`;

export const campoDestinatari = (lista) => `<fieldset class="campo intero"><legend>Destinatari</legend><ol class="destinatari">${(lista.length ? lista : [{ a: "Al", nome: "" }]).map(rigaDestinatario).join("")}</ol>
  <button type="button" class="btn piccolo" data-aggiungi><svg class="ico" aria-hidden="true"><use href="img/icone.svg#plus"></use></svg>Aggiungi destinatario</button></fieldset>`;

export const campoTesto = (testo) => `<div class="campo intero"><label id="l-testo">Testo</label>
  <div class="tasti"><button type="button" class="btn piccolo" data-formato="bold" aria-pressed="false"><b>Grassetto</b></button><button type="button" class="btn piccolo" data-formato="insertUnorderedList" aria-pressed="false"><svg class="ico" aria-hidden="true"><use href="img/icone.svg#list-checks"></use></svg>Elenco</button></div>
  <div class="riquadro" contenteditable="true" role="textbox" aria-multiline="true" aria-labelledby="l-testo">${testoHtml(testo) || "<p><br></p>"}</div></div>`;

export const leggiDestinatari = (form) => [...form.querySelectorAll(".destinatari li")]
  .map((li) => ({ a: li.querySelector("select").value, nome: li.querySelector("input").value.trim() })).filter((d) => d.nome);

export const leggiTesto = (form) => daRiquadro(form.querySelector(".riquadro"));

// Pulsanti del modulo. cambia: si chiama quando una modifica non passa da un campo normale.
export function accendiLettera(form, cambia) {
  const lista = form.querySelector(".destinatari"), riquadro = form.querySelector(".riquadro");
  const tasti = [...form.querySelectorAll("[data-formato]")];
  form.querySelector("[data-aggiungi]").addEventListener("click", () => {
    lista.insertAdjacentHTML("beforeend", rigaDestinatario({ a: "Al", nome: "" }));
    lista.lastElementChild.querySelector("input").focus();
  });
  lista.addEventListener("click", (e) => {
    const tasto = e.target.closest("[data-togli]");
    if (!tasto) return;
    tasto.closest("li").remove();
    if (!lista.children.length) lista.innerHTML = rigaDestinatario({ a: "Al", nome: "" });
    lista.querySelector("input").focus();
    cambia();
  });
  // Invio in un destinatario ne aggiunge un altro invece di inviare il modulo
  lista.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && e.target.matches("input")) { e.preventDefault(); form.querySelector("[data-aggiungi]").click(); }
  });
  const stato = () => tasti.forEach((t) => {
    const dentro = riquadro.contains(document.getSelection()?.anchorNode);
    t.setAttribute("aria-pressed", dentro && document.queryCommandState(t.dataset.formato));
  });
  document.execCommand("defaultParagraphSeparator", false, "p");
  tasti.forEach((t) => {
    t.addEventListener("pointerdown", (e) => e.preventDefault()); // la selezione nel testo non si deve perdere
    t.addEventListener("click", () => {
      if (!riquadro.contains(document.getSelection()?.anchorNode)) riquadro.focus();
      document.execCommand(t.dataset.formato);
      stato();
      cambia();
    });
  });
  // da Word o da una pagina web si incolla solo il testo
  riquadro.addEventListener("paste", (e) => {
    e.preventDefault();
    const incollato = e.clipboardData.getData("text/plain");
    document.execCommand("insertHTML", false, testoHtml(incollato.replace(/\*{2,}/g, "*")).replace(/^<p>(.*)<\/p>$/, (tutto, dentro) => (dentro.includes("<p>") ? tutto : dentro)));
  });
  ["keyup", "pointerup", "focus"].forEach((ev) => riquadro.addEventListener(ev, stato));
}
