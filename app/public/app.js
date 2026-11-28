import { downloadVerdictPdf } from "./pdf.js";
import { drawWall, animateWall } from "./scene.js";
import { t, lang, setLang, isStatic, REPO, localSeat, translatePage, overlay } from "./i18n.js";

// Every call to the server goes through here. On the public demo site there is no server:
// the same answers were saved as JSON files when the site was built.
const api = (p) => fetch(isStatic ? `/api/${p}.json` : `/api/${p}`).then((x) => x.json());

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const SAMPLES_FR = [
  ["Augmenter mes prix ?", "Je dirige une activité de coaching à 30 000 € par mois avec 15 clients actifs à 2 000 € chacun. Je veux passer à 3 500 €. Options : augmenter tout le monde maintenant, seulement les nouveaux clients, ou rester à 2 000 €. Mon taux de signature est d'environ 50 % en appel de vente. Je penche pour augmenter tout le monde parce que je suis sous-payé."],
  ["Premier commercial ?", "Je suis fondateur solo d'un SaaS B2B à 25 000 € de revenu mensuel récurrent, en croissance de 5 % par mois. Je fais tous les appels de vente moi-même (environ 20 heures par semaine) et je m'épuise. Dois-je recruter un commercial à temps plein à 120 000 € de fixe, prendre un closer à temps partiel payé à la commission, ou continuer à vendre moi-même pendant six mois ? J'ai 150 000 € en banque."],
  ["Deuxième produit ?", "Mon agence fait 80 000 € par mois en créant des automatisations IA pour des dentistes. Quelques clients demandent un produit de réceptionniste IA. Dois-je le construire comme un SaaS séparé, le proposer en option aux clients existants seulement, ou rester concentré sur l'agence ? Équipe de 6, environ 200 000 € de trésorerie."],
  ["Quitter mon emploi ?", "Je gagne 180 000 € par an dans une entreprise tech. Mon activité annexe (une newsletter payante) rapporte 6 000 € par mois et a grandi de 8 % par mois cette année. J'ai 9 mois de dépenses de côté. Dois-je démissionner maintenant, dans 6 mois, ou garder les deux et recruter un rédacteur ?"],
];
const SAMPLES_EN = [
  ["Raise my prices?", "I run a coaching business doing $30k a month with 15 active clients at $2,000 each. I want to raise the price to $3,500. Options: raise for everyone now, raise for new clients only, or keep $2,000. Close rate is about 50% on sales calls. I'm leaning toward raising for everyone because I'm underpaid."],
  ["First salesperson?", "I'm a solo founder of a B2B SaaS at $25k MRR growing 5% a month. I do every sales call myself (about 20 hours a week) and I'm burning out. Should I hire a full-time account executive at $120k base, hire a part-time commission-only closer, or keep selling myself for six more months? I have $150k in the bank."],
  ["Second product?", "My agency makes $80k a month building AI automations for dentists. A few clients asked for an AI receptionist product. Should I build the receptionist as a separate SaaS, offer it as an add-on to existing clients only, or stay focused on the agency? Team of 6, about $200k cash."],
  ["Quit my job?", "I make $180k a year at a tech company. My side business (a paid newsletter) makes $6k a month and grew 8% a month this year. I have 9 months of expenses saved. Should I quit now, quit in 6 months, or keep both and hire a writer?"],
];

const SAMPLES = lang === "fr" ? SAMPLES_FR : SAMPLES_EN;

const EXAMPLE = t("I run a coaching business at $30k a month with 15 clients at $2,000 each. Should I raise to $3,500 for everyone, raise for new clients only, or keep $2,000? Close rate is about 50% and I have $40k in the bank. Success is $45k a month by March. I'm leaning toward raising for everyone because I'm underpaid.");

// The how-to, shown in the side panel while the room is empty and in "How it works".
const li = (...keys) => keys.map((k) => `<li><span>${t(k)}</span></li>`).join("");
function guide() {
  const own = state.runner === "api"; // the room runs councils itself: no Claude Code involved
  const steps = own
    ? li("Write your decision in the box under the street and press Convene the council.", "The Chair picks the advisors that fit your question. Then watch the council argue it out here.", "When the verdict lands, download it as a PDF.")
    : (isStatic ? `<li><span>${t("Get Roast Room from GitHub.")} <a href="${REPO}" target="_blank" rel="noopener">${t("Download the project")}</a></span></li>` : "")
      + li(isStatic ? "Open Claude Code in the project folder." : "Open Claude Code in this folder.", "Type <code>/roast-room</code> and your decision.", "Pick your advisors (the Chair recommends a board) and answer its questions. Then watch the council argue it out here.", "When the verdict lands, download it as a PDF.");
  const intro = isStatic ? "This is a demo. To bring your own decision:" : state.private ? "Enter the password to bring a decision to the council." : state.demo ? "This is a demo: watch the example councils. With the password you can bring your own decision." : "";
  return `
  <div class="guide">
    <div class="guide-sec">
      <h4>${t("How to use the Roast Room")}</h4>
      ${intro ? `<p class="note" style="margin:0 0 8px">${t(intro)}</p>` : ""}
      ${state.demo && !isStatic ? "" : `<ol>${steps}</ol>`}
    </div>
    <div class="guide-sec">
      <h4>${t("What to put in your question")}</h4>
      <ul>
        ${li("<b>The decision</b> in one line.", "<b>Your options.</b> Two or three. \"Keep doing what I do now\" counts.", "<b>Your numbers.</b> Revenue, cash, and team size.", "<b>Your limits.</b> Deadline, hours, and budget.", "<b>What success looks like</b>, and by when.", "<b>Which way you're leaning</b>, and why. The council tests it.")}
      </ul>
      ${own ? "" : `<p class="note" style="margin-top:8px">${t("Left something out? The Chair asks before the council starts.")}</p>`}
    </div>
    <div class="guide-sec">
      <h4>${t("Example")}</h4>
      <div class="example">
        <p>${own ? "" : "<code>/roast-room</code> "}${EXAMPLE.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</p>
        <button class="ghost" type="button" data-copy-example>${t(own ? "Use this example" : "Copy this example")}</button>
      </div>
    </div>
    <div class="guide-sec">
      <h4>${t("Good to know")}</h4>
      <ul>
        ${own
          ? li("<b>Full council:</b> 5 to 7 advisors, 3 rounds. For big calls that are hard to undo.", "<b>Quick:</b> 4 advisors and 2 rounds. Faster and cheaper.", "<b>Every council is saved.</b> Open Past sessions to replay one or download its PDF.")
          : li("<b>Pick your council:</b> the Chair recommends the advisors that fit your question and asks you to confirm. Add or drop anyone.", "<b>Full council:</b> 5 to 7 advisors, 3 rounds. For big calls that are hard to undo.", "<b>Quick:</b> add <code>--quick</code> for 4 advisors and 2 rounds. Uses far less of your plan.", "<b>Every council is saved.</b> Open Past sessions to replay one or download its PDF.", "<b>Add an advisor:</b> type <code>/newroaster</code> and a name. Change your default board with <code>/roast-room board</code>.")}
      </ul>
    </div>
  </div>`;
}

const SHAPES = ["base", "open", "mid", "blink"];
// A seat's fighter frames live in /portraits/<key>-<shape>.png, cut from a sprite sheet by
// tools/cut_sprites.py, plus <key>-face.png for the bars and the feed. A seat with no frames yet
// (one just added with /newroaster) stands in as a dark mystery fighter until its sheet is cut.
const portrait = (key, shape = "base") => {
  const have = state.byKey[key]?.portraits || {};
  return have[shape] || have.base || `/portraits/_unknown-${shape === "face" ? "face" : "base"}.png`;
};
const avatar = (key) => state.byKey[key]?.portraits?.face || "/portraits/_unknown-face.png";
const ROUND_NAME = ["", t("Opening"), t("Debate"), t("Vote")];

const state = {
  seats: [], byKey: {}, board: [], table: [], session: null, options: [], weights: {}, active: [], round: 0,
  cards: { 1: {}, 2: {}, 3: {} }, replaying: false, verdict: null, links: [], geo: {}, setup: null, wait: null,
};

// ------------------------------------------------------------- boot
async function boot() {
  translatePage();
  const lb = $("#langBtn"); lb.textContent = lang === "fr" ? "EN" : "FR"; lb.title = lang === "fr" ? "English" : "Français";
  lb.addEventListener("click", () => setLang(lang === "fr" ? "en" : "fr"));
  const first = await api("seats");
  const demo = isStatic || (first.locked && !first.unlocked);
  state.demo = demo;
  $("#demoUnlock").hidden = !(first.locked && !first.unlocked);
  state.private = Boolean(demo && first.private);
  if (demo && first.private) { // a private room: nothing to watch without the password
    $("#demo h2").textContent = t("This room is private");
    $("#demo p").textContent = t("Enter the password to bring a decision to the council.");
    $("#demo .pulse span").textContent = t("Locked");
    $("#demoPlay").hidden = true; $("#demoRepo").hidden = true; $("#historyBtn").hidden = true;
    $("#demo .row").appendChild($("#demoUnlock")); $("#demoUnlock").className = "convene";
  }
  if (demo) { $("#waiting").hidden = true; $("#waiting").id = "waitingLocal"; $("#demo").id = "waiting"; $("#historyDialog h3").textContent = t("Example councils"); $("#historyDialog .muted").textContent = t("Pick a council and watch it play."); $("#historyBtn").textContent = t("Example councils"); $("#demoRepo").href = REPO; }
  const r = await refreshSeats();
  state.runner = demo ? "viewer" : r.runner;
  if (r.runner === "api" && !r.hasKey) toast(t("No ANTHROPIC_API_KEY found in .env. Add it and restart the server."));
  renderSeats(state.board);
  renderSamples();
  bindUI();
  new ResizeObserver(() => { layoutStage(); drawLinks(); }).observe($("#stage"));
  startBlinking();
  animateWall();
  reset();
  typeIn($("#composer h2"));
  typeIn($("#waiting h2"));
  const ss = await api("sessions");
  if (demo) { const want = new URLSearchParams(location.search).get("play"); if (want && ss.sessions.some((x) => x.id === want)) replay(want); }
  else if (ss.running) attach(ss.running);
  else if (ss.live) attach(ss.live);
  if (!isStatic) { refreshUsage(); setInterval(watchForLive, 2500); }
  setInterval(tickWait, 1000);
}

// The roster (every seat, plus the default board) comes from the skill's roster.json.
async function refreshSeats() {
  const r = await api("seats");
  r.seats = r.seats.map(localSeat);
  state.seats = r.seats;
  state.byKey = Object.fromEntries(r.seats.map((s) => [s.key, s]));
  state.board = (r.board?.default || []).filter((k) => state.byKey[k]);
  if (!state.board.length) state.board = r.seats.slice(0, 7).map((s) => s.key);
  return r;
}

// a council started in Claude Code shows up here on its own
const seenLive = new Set();
async function watchForLive() {
  const ss = await api("sessions").catch(() => null);
  const id = ss?.live || ss?.running;
  if (!id || seenLive.has(id) || id === state.session) return;
  seenLive.add(id);
  attach(id);
}

// Arrival: a heading types in a character at a time, blur to sharp
function typeIn(el) {
  if (!el) return;
  const text = el.textContent;
  el.classList.add("typein");
  // characters sit inside a nowrap span per word, so lines only break between words
  let i = 0;
  el.innerHTML = text.split(" ").map((word) => `<span class="wd">${[...word].map((c) => `<span class="ch" style="animation-delay:${i++ * 22}ms">${esc(c)}</span>`).join("")}</span>`).join(" ");
  el.setAttribute("aria-label", text);
}

function renderSamples() {
  $("#samples").innerHTML = SAMPLES.map(([t], i) => `<button type="button" data-i="${i}">${esc(t)}</button>`).join("");
  $("#samples").addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    $("#prompt").value = SAMPLES[b.dataset.i][1];
    $("#prompt").focus();
  });
}

const MAX_TABLE = 9; // the most busts the table can seat and still read

/** Seat these keys at the table (roster order). Does nothing when they are already seated. */
function renderSeats(keys) {
  const order = state.seats.map((s) => s.key);
  const want = order.filter((k) => keys.includes(k)).slice(0, MAX_TABLE);
  if (want.join() === state.table.join() && $("#seats").children.length) return;
  state.table = want;
  const seats = want.map((k) => state.byKey[k]);
  $("#seats").innerHTML = seats.map((s, i) => `
    <div class="seat" id="seat-${s.key}" data-seat="${s.key}" style="--d:-${(i * 1.7) % 6}s" tabindex="0" role="button" aria-label="${esc(t("{0}, {1}. Open card.", s.name, s.pillar))}">
      <div class="think" aria-hidden="true"><i></i><i></i><i></i></div>
      <div class="bust" data-shape="base">${SHAPES.map((sh) => `<img class="${sh}" src="${portrait(s.key, sh)}" alt="" draggable="false">`).join("")}</div>
    </div>`).join("");
  $("#plates").innerHTML = seats.map((s) => `
    <div class="nameplate" id="plate-${s.key}" data-seat="${s.key}">
      <img class="hud-face" src="${avatar(s.key)}" alt="">
      <b>${esc(s.short)}</b>
      <small>${esc(s.pillar)}</small>
      <span class="life"><i></i></span>
      <div class="meta"><span class="pips" title="${esc(t("Weight on this decision"))}"></span><span class="chip" hidden></span><span class="score" hidden></span></div>
    </div>`).join("");
  layoutStage();
  startBlinking();
}

// A beat-'em-up stage: the fighters stand on the pavement in two staggered rows (back row
// smaller and higher, front row bigger and lower), all turned toward the middle of the street.
// Their bars sit across the top, and the dialog box across the bottom.
const SPRITE = { w: 400, h: 440 }; // the canvas every frame shares (tools/cut_sprites.py)
function layoutStage() {
  const stage = $("#stage");
  const W = stage.clientWidth;
  const narrow = matchMedia("(max-width: 820px)").matches;
  const H = narrow ? Math.round(W * 0.66) : stage.clientHeight;
  drawWall($("#wall"), W, H, state.table.map((k) => state.byKey[k]?.color).filter(Boolean));
  const n = state.table.length;
  const xs = n === 1 ? [0.5] : state.table.map((_, i) => 0.085 + (0.83 * i) / (n - 1));
  const fit = Math.min(1, 7.5 / Math.max(1, n));
  const plates = $("#plates");
  plates.style.gridTemplateColumns = `repeat(${n > 8 || (narrow && n > 4) ? Math.ceil(n / 2) : Math.max(1, n)}, minmax(0, 1fr))`;
  const floor = narrow ? 0.96 : 0.66; // where the front row's feet land
  state.geo = {};
  state.table.forEach((k, i) => {
    const s = state.byKey[k];
    const x = W * xs[i];
    const front = i % 2 === 1;
    const size = H * (narrow ? (front ? 0.6 : 0.54) : (front ? 0.44 : 0.4)) * fit; // the frame's height
    const width = size * SPRITE.w / SPRITE.h;
    const bottom = H * (front ? floor : floor - (narrow ? 0.07 : 0.055));
    const el = $(`#seat-${s.key}`);
    Object.assign(el.style, { left: `${x - width / 2}px`, top: `${bottom - size}px`, width: `${width}px`, height: `${size}px`, zIndex: 10 + (front ? 6 : 0) });
    el.classList.toggle("flip", x > W / 2 + 1);
    Object.assign($(`#plate-${s.key}`).style, { left: "", top: "" });
    state.geo[s.key] = { x, head: bottom - size * 0.72, top: bottom - size * 0.86, size: size * 0.8 };
  });
  const c = $("#center");
  if (narrow) {
    stage.style.paddingTop = `${H}px`; // the scene sits on top; captions flow below it
  } else {
    stage.style.paddingTop = "";
    // while you write your question, the box comes up over the street like a menu
    const top = stage.classList.contains("composing") ? H * 0.4 : H * (floor + 0.035);
    Object.assign(c.style, { left: `${W * 0.13}px`, width: `${W * 0.74}px`, top: `${top}px`, height: `${H - top - H * 0.02}px` });
  }
  const sp = state.speaking ? state.geo[state.speaking] : null;
  if (sp) moveSpot(state.speaking);
}

function moveSpot(key) {
  const g = state.geo[key]; const spot = $("#spot");
  if (!g) { spot.classList.remove("on"); return; }
  spot.style.left = `${g.x}px`;
  spot.style.top = `${g.head}px`;
  spot.style.width = spot.style.height = `${g.size * 1.9}px`;
  spot.classList.add("on");
}

function bindUI() {
  $("#composer").addEventListener("submit", async (e) => {
    e.preventDefault();
    const prompt = $("#prompt").value.trim();
    if (prompt.length < 10) return toast(t("Give the council a real decision, at least a sentence."));
    const mode = $('input[name="mode"]:checked').value;
    $("#convene").disabled = true;
    const r = await fetch("/api/council", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ prompt, mode, lang }) });
    const j = await r.json();
    $("#convene").disabled = false;
    if (!r.ok) return toast(j.error || t("Could not start the council."));
    attach(j.id);
  });
  const openFrom = (e) => { const b = e.target.closest("[data-seat]"); if (b) openCard(b.dataset.seat); };
  $("#seats").addEventListener("click", openFrom);
  $("#plates").addEventListener("click", openFrom);
  $("#seats").addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openFrom(e); } });
  $("#feed").addEventListener("click", (e) => { const c = e.target.closest(".feed-card"); if (c) openCard(c.dataset.seat, Number(c.dataset.round)); });
  $("#waitHistory").addEventListener("click", openHistory);
  $("#waitGuide").addEventListener("click", openGuide);
  $("#demoPlay").addEventListener("click", openHistory);
  $("#demoUnlock").addEventListener("click", () => { $("#unlockError").textContent = ""; $("#unlockDialog").showModal(); $("#unlockPassword").focus(); });
  $("#unlockForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const r = await fetch("/api/unlock", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ password: $("#unlockPassword").value }) });
    if (r.ok) return location.reload();
    $("#unlockError").textContent = t(r.status === 429 ? "Too many tries. Wait fifteen minutes." : "Wrong password.");
  });
  $("#guideBtn").addEventListener("click", openGuide);
  document.addEventListener("click", async (e) => {
    if (e.target.closest("[data-copy-example]")) {
      if (state.runner === "api") { $("#prompt").value = EXAMPLE; $("#guideDialog").close?.(); $("#prompt").focus(); return; }
      try { await navigator.clipboard.writeText("/roast-room " + EXAMPLE); toast(t("Copied. Paste it into Claude Code.")); }
      catch { toast(t("Copy didn't work here. Select the text and copy it.")); }
    }
    if (e.target.closest("[data-pdf]")) savePdf(e.target.closest("[data-pdf]"));
  });
  $("#historyBtn").addEventListener("click", openHistory);
  $("#newBtn").addEventListener("click", reset);
  $("#verdictSheet").addEventListener("click", (e) => { if (e.target.id === "verdictSheet" || e.target.closest("[data-close]")) $("#verdictSheet").hidden = true; });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") $("#verdictSheet").hidden = true; });
  // Clicking the dimmed backdrop around a card, the guide, or past sessions closes it (Escape already does).
  // Both press and release must land outside the box, so a text selection dragged out of it never closes it.
  $$("dialog.card-dialog").forEach((d) => {
    const outside = (e) => {
      const r = d.getBoundingClientRect();
      return e.target === d && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom);
    };
    let pressedOutside = false;
    d.addEventListener("pointerdown", (e) => { pressedOutside = outside(e); });
    d.addEventListener("click", (e) => { if (pressedOutside && outside(e)) d.close(); pressedOutside = false; });
  });
  $$(".speed button").forEach((b) => b.addEventListener("click", () => {
    player.speed = Number(b.dataset.speed);
    $$(".speed button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
  }));
  $("#skipBtn").addEventListener("click", () => player.skip());
}

// ------------------------------------------------------------- the player
// Every event goes through one ordered queue. Seats speak one at a time, at a
// readable pace, even though the API answers them in parallel. Skip ahead drains
// whatever is queued instantly; new events after that animate again.
const player = {
  q: [], busy: false, epoch: 0, speed: 1, fast: false, timers: new Set(),
  push(ev) { this.q.push(ev); this.info(); this.pump(); },
  async pump() {
    if (this.busy) return;
    this.busy = true;
    const my = this.epoch;
    while (this.q.length && my === this.epoch) {
      const ev = this.q.shift();
      this.info();
      hideWait();
      try { await handle(ev); } catch (e) { console.error(e); }
    }
    if (my === this.epoch) { this.busy = false; this.fast = false; this.info(); }
  },
  sleep(ms) {
    if (this.fast || ms <= 0) return Promise.resolve();
    return new Promise((res) => { const t = setTimeout(() => { this.timers.delete(o); res(); }, ms / this.speed); const o = { t, res }; this.timers.add(o); });
  },
  flushTimers() { for (const o of this.timers) { clearTimeout(o.t); o.res(); } this.timers.clear(); },
  skip() { this.fast = true; this.flushTimers(); },
  reset() { this.epoch++; this.q.length = 0; this.fast = true; this.flushTimers(); this.busy = false; this.fast = false; this.info(); },
  info() {
    const waiting = this.q.filter((e) => e.type === "seat_done").length;
    $("#queueInfo").textContent = waiting ? t("{0} lines up next", waiting) : "";
  },
};

// ------------------------------------------------------------- session wiring
function reset() {
  state.es?.close();
  player.reset();
  Object.assign(state, { session: null, options: [], weights: {}, active: [], round: 0, cards: { 1: {}, 2: {}, 3: {} }, replaying: false, translated: false, verdict: null, links: [], speaking: null, setup: null, wait: null });
  hideWait();
  $("#stage").classList.remove("live");
  $("#topic").hidden = true;
  $("#composer").hidden = state.runner !== "api";
  $("#waiting").hidden = state.runner === "api";
  $("#stage").classList.toggle("composing", state.runner === "api");
  $("#caption").hidden = true;
  $("#cruxes").hidden = true;
  $("#plate").hidden = true;
  $("#playbar").hidden = true;
  $("#newBtn").hidden = true;
  $("#verdictSheet").hidden = true;
  $("#panelHead").textContent = t("Getting started");
  $("#feed").innerHTML = guide();
  $$(".vote").forEach((b) => b.remove());
  renderSeats(state.board);
  $$(".seat").forEach((el) => { el.classList.remove("absent", "speaking", "thinking", "addressed"); $(".bust", el).dataset.shape = "base"; });
  $$(".nameplate").forEach((el) => { el.classList.remove("absent", "speaking"); $(".chip", el).hidden = true; $(".score", el).hidden = true; $(".pips", el).innerHTML = ""; $(".life i", el).style.width = ""; });
  $("#spot").classList.remove("on");
  $$(".stepper li").forEach((li) => li.classList.remove("active", "done"));
  drawLinks();
}

function begin(id) {
  reset();
  state.session = id;
  $("#composer").hidden = true;
  $("#waiting").hidden = true;
  $("#stage").classList.remove("composing");
  layoutStage();
  $("#newBtn").hidden = false;
  $("#playbar").hidden = false;
  $("#panelHead").textContent = t("Key points");
  $("#feed").innerHTML = `<div class="empty">${t("One line per seat as the council talks. Click a seat to read its full card.")}</div>`;
  $("#stage").classList.add("live");
  chairSays(t("The council is taking their seats"), { dots: true });
}

function attach(id) {
  begin(id);
  const es = new EventSource(`/api/stream/${id}`);
  state.es = es;
  es.onmessage = (m) => {
    const ev = JSON.parse(m.data);
    if (ev.type === "end") { es.close(); refreshUsage(); return; }
    if (ev.type === "delta") return; // seats speak from their finished cards
    if (ev.type === "usage") return refreshUsage();
    if (ev.type === "seat_error") return toast(t("{0} hit an error: {1}", state.byKey[ev.seat].short, ev.error));
    player.push(ev);
  };
  es.onerror = () => { /* the browser retries; the server replays from the start */ };
}

// ------------------------------------------------------------- event handling
const STEP_OF = { setup: "setup", round1: "round1", cruxes: "cruxes", round2: "round2", draft: "round3", round3: "round3", skip3: "round3", verdict: "verdict" };
const ORDER = ["setup", "round1", "cruxes", "round2", "round3", "verdict"];

function setStep(step) {
  const idx = ORDER.indexOf(step);
  $$(".stepper li").forEach((li) => {
    const i = ORDER.indexOf(li.dataset.step);
    li.classList.toggle("done", i < idx);
    li.classList.toggle("active", i === idx);
  });
}

async function handle(ev) {
  switch (ev.type) {
    case "phase": {
      state.wait = { phase: ev.phase, at: ev.at || Date.now() };
      setStep(STEP_OF[ev.phase] || "setup");
      feedPhase(ev.label);
      const thinking = ["setup", "cruxes", "draft", "verdict"].includes(ev.phase);
      if (thinking || ev.phase === "skip3") {
        chairSays(lang === "fr" ? t(ev.label) : ev.label.replace(/^The Chair is /, "").replace(/^./, (c) => c.toUpperCase()), { dots: thinking });
        await player.sleep(1400);
      }
      break;
    }
    case "setup": state.setup = ev; await onSetup(ev); await player.sleep(1800); break;
    case "round_start": onRoundStart(ev.round); break;
    case "seat_start": $(`#seat-${ev.seat}`)?.classList.add("thinking"); break;
    case "seat_done": await onSeatDone(ev); break;
    case "round_done": state.wait = null; updateOptions(ev.scores); break;
    case "cruxes": await onCruxes(ev); break;
    case "draft": await onDraft(ev.draft); break;
    case "verdict": state.wait = null; onVerdict(ev); break;
    case "error": state.wait = null; toast(t("The council stopped: {0}", ev.error)); chairSays(t("The council stopped: {0}", ev.error)); break;
  }
}

async function onSetup(ev) {
  if (ev.seats.some((k) => !state.byKey[k])) await refreshSeats(); // a seat added since the page loaded
  // seat the default board plus anyone this council called in; past the table's limit, only this council
  const both = [...new Set([...state.board, ...ev.seats])];
  renderSeats(both.length <= MAX_TABLE ? both : ev.seats);
  state.options = ev.options;
  state.weights = ev.weights;
  state.active = ev.seats;
  $("#topic").hidden = false;
  $("#topicTitle").textContent = ev.title;
  typeIn($("#topicTitle"));
  $("#options").innerHTML = ev.options.map((o) => `
    <div class="opt" data-opt="${o.id}"><span class="id">${o.id}</span><span class="label">${esc(o.label)}</span><span class="val">-</span><span class="bar"><i></i></span></div>`).join("");
  for (const s of state.table.map((k) => state.byKey[k])) {
    const absent = !ev.seats.includes(s.key);
    $(`#seat-${s.key}`).classList.toggle("absent", absent);
    const pl = $(`#plate-${s.key}`);
    pl.classList.toggle("absent", absent);
    const w = ev.weights[s.key]?.weight || 1;
    pl.title = t("Weight {0} of 3: {1}", w, ev.weights[s.key]?.reason || "");
  }
  chairSays(ev.title, { tag: t(ev.mode === "quick" ? "Quick council" : "Full council") });
}

function updateOptions(scores) {
  const best = Object.entries(scores).sort((a, b) => (b[1].score ?? 0) - (a[1].score ?? 0))[0]?.[0];
  for (const [id, v] of Object.entries(scores)) {
    const el = $(`.opt[data-opt="${id}"]`); if (!el) continue;
    $(".val", el).textContent = v.score ?? "-";
    $(".bar i", el).style.width = `${(v.score || 0) * 10}%`;
    el.classList.toggle("lead", id === best);
    el.title = v.math;
  }
}

function onRoundStart(round) {
  state.round = round;
  state.links = [];
  drawLinks();
  $("#cruxes").hidden = true;
  chairSays(t(["", "Round 1: opening positions", "Round 2: the debate", "Round 3: the vote"][round]), { dots: true, tag: t("The floor is open") });
}

// ------------------------------------------------------------- talking
const clean = (t) => String(t || "").replace(/\s*\((?:S\d+|source[^)]*)[^)]*\)/gi, "").replace(/\*\*/g, "").replace(/\s+/g, " ").trim();

function firstSentences(t, max) {
  const parts = t.match(/[^.!?]+[.!?]+["”)]?\s*|[^.!?]+$/g) || [t];
  let out = "";
  for (const p of parts) { if (out && (out + p).length > max) break; out += p; }
  return shorten(out.trim(), max + 40);
}

/** The line a seat says out loud: the headline of its card, not the whole card. */
function lineFor(round, p, max = 170) {
  if (round === 1) return firstSentences(clean(p.call || p.stance), max);
  if (round === 2) {
    let t = clean(p.disagreeLine || p.stance);
    // "Graham. His argument..." reads as talking to him: "Graham, his argument..."
    t = t.replace(/^([A-Za-z][\w.' ]{0,24})[.:,]\s+(\S+)/, (m, name, next) => !seatKey(name) ? m : `${state.byKey[seatKey(name)].short}, ${/^I('|$)/.test(next) ? next : next[0].toLowerCase() + next.slice(1)}`);
    return firstSentences(t, max);
  }
  return firstSentences(clean(p.oneLine || p.amendment), max);
}

function shapesFor(word) {
  const out = [];
  for (const ch of word.toLowerCase()) {
    const s = "aei".includes(ch) ? "open" : "ouwy".includes(ch) ? "mid" : "mbpf".includes(ch) ? "base" : null;
    if (s && s !== out[out.length - 1]) out.push(s);
  }
  return out.length ? out : ["mid"];
}

function setShape(key, shape) { const b = $(`#seat-${key} .bust`); if (b) b.dataset.shape = shape; }

function setSpeaker(key, target) {
  state.speaking = key;
  $$(".seat").forEach((el) => { el.classList.toggle("speaking", el.dataset.seat === key); el.classList.toggle("addressed", el.dataset.seat === target); });
  $$(".nameplate").forEach((el) => el.classList.toggle("speaking", el.dataset.seat === key));
  const el = key && $(`#seat-${key}`);
  if (el) {
    el.classList.remove("thinking");
    // lean toward whoever they're answering
    const g = state.geo[key], tg = target && state.geo[target];
    el.style.transform = tg ? `translateX(${Math.sign(tg.x - g.x) * g.size * 0.04}px) rotate(${Math.sign(tg.x - g.x) * 2.5}deg) scale(1.05)` : "scale(1.05)";
    moveSpot(key);
  } else $("#spot").classList.remove("on");
  $$(".seat").forEach((s) => { if (s.dataset.seat !== key) s.style.transform = ""; });
}

function captionFor(who) {
  $("#cruxes").hidden = true;
  $("#plate").hidden = true;
  const c = $("#caption");
  c.hidden = false;
  c.style.animation = "none"; void c.offsetWidth; c.style.animation = "";
  const s = state.byKey[who];
  $("#capAv").className = `cap-av${s ? "" : " chair"}`;
  $("#capAv").innerHTML = `<img src="${s ? avatar(who) : "/brand/flame-128.png"}" alt="">`;
  $("#capWho").textContent = s ? s.name : t("The Chair");
}

function chairSays(text, { dots = false, tag = "" } = {}) {
  setSpeaker(null);
  captionFor(null);
  $("#capTag").textContent = tag;
  const p = $("#capText");
  p.className = "cap-text chair";
  p.innerHTML = esc(text) + (dots ? '<span class="dots"><i></i><i></i><i></i></span>' : "");
  $("#capSub").textContent = "";
}

async function speak(key, text, { tag = "", target = null, sub = "" } = {}) {
  setSpeaker(key, target);
  captionFor(key);
  $("#capTag").textContent = tag;
  $("#capSub").textContent = "";
  const p = $("#capText");
  p.className = "cap-text";
  const words = text.split(" ").filter(Boolean);
  p.innerHTML = words.map((w) => `<span class="w">${esc(w)}</span> `).join("");
  const spans = $$(".w", p);
  for (let i = 0; i < words.length; i++) {
    if (player.fast) break;
    const w = words[i];
    spans[i].classList.add("on");
    const shapes = shapesFor(w.replace(/[^a-z]/gi, ""));
    const dur = Math.max(170, w.length * 52);
    const per = dur / (shapes.length + 1);
    for (const sh of shapes) { setShape(key, sh); await player.sleep(per); }
    setShape(key, "base");
    await player.sleep(per + (/[.!?]["”)]?$/.test(w) ? 340 : /[,;:]$/.test(w) ? 170 : 25));
  }
  spans.forEach((s) => s.classList.add("on"));
  setShape(key, "base");
  $("#capSub").innerHTML = sub;
  await player.sleep(1300);
}

// idle blinking for everyone, so the room feels alive between lines
const blinking = new Set();
function startBlinking() {
  const blink = (key) => {
    const b = $(`#seat-${key} .bust`);
    if (b && b.dataset.shape === "base") {
      b.dataset.shape = "blink";
      setTimeout(() => { if (b.dataset.shape === "blink") b.dataset.shape = "base"; }, 130);
    }
    setTimeout(() => blink(key), 2400 + Math.random() * 4200);
  };
  state.table.filter((k) => !blinking.has(k)).forEach((k, i) => { blinking.add(k); setTimeout(() => blink(k), 600 + i * 530); });
}

async function onSeatDone(ev) {
  const { round, seat, text, parsed, quotes } = ev;
  state.cards[round][seat] = { text, parsed, quotes };
  const s = state.byKey[seat];
  const top = topOption(parsed.optionScores);
  const line = lineFor(round, parsed);
  let tag = ROUND_NAME[round], sub = "", target = null;
  if (round === 1) {
    tag = top ? t("{0} · backs {1} ({2}/10)", stanceWord(parsed.stance), top.id, top.v) : stanceWord(parsed.stance);
  } else if (round === 2) {
    const tgt = parsed.disagreeWith ? state.byKey[parsed.disagreeWith] : null;
    if (tgt) {
      target = tgt.key;
      tag = t("Pushes back on {0}", tgt.short);
      state.links = state.links.filter((l) => l.from !== seat);
      state.links.push({ from: seat, to: tgt.key });
      drawLinks();
    }
    sub = /^yes/i.test(parsed.moved) ? t("Changed position") : "";
  } else {
    const v = parsed.vote || "endorse";
    tag = t("Votes {0}", t(v));

  }
  feedCard(round, seat, parsed);
  await speak(seat, line || t("I'll put it in my card."), { tag, target, sub });

  const pl = $(`#plate-${seat}`);
  const chip = $(".chip", pl);
  chip.hidden = round === 3; // the vote stamp says it
  chip.className = "chip";
  if (round === 3) {
    const v = parsed.vote || "endorse";
    chip.textContent = t(v);
    chip.classList.add(v);
    $(`#seat-${seat} .vote`)?.remove();
    const stamp = document.createElement("div");
    stamp.className = `vote ${v}`;
    stamp.textContent = t(v).toUpperCase();
    $(`#seat-${seat}`).appendChild(stamp);
  } else chip.textContent = stanceWord(parsed.stance);
  if (top) { const sc = $(".score", pl); sc.hidden = false; sc.textContent = `${top.id} ${top.v}`; sc.title = t("Highest score: option {0}", top.id); $(".life i", pl).style.width = `${Math.max(8, Math.min(100, top.v * 10))}%`; }
  setSpeaker(null);
  void s;
}

function stanceWord(stance = "") {
  const m = stance.match(/strong yes|conditional yes|strong no|yes|no/i);
  if (!m) return t("Spoke");
  const w = m[0].toLowerCase();
  return t(w === "conditional yes" ? "Yes, if" : w[0].toUpperCase() + w.slice(1));
}

function topOption(scores = {}) {
  const e = Object.entries(scores).sort((a, b) => b[1] - a[1])[0];
  return e ? { id: e[0], v: e[1] } : null;
}
const shorten = (t, n) => (t.length > n ? t.slice(0, n - 1).replace(/\s+\S*$/, "") + "…" : t);
const face = (k) => `<img src="${avatar(k)}" alt="${esc(state.byKey[k]?.short || k)}" title="${esc(state.byKey[k]?.short || k)}">`;

async function onCruxes(ev) {
  setSpeaker(null);
  $("#caption").hidden = true;
  const c = $("#cruxes");
  c.hidden = false;
  c.innerHTML = `<div class="head">${t(ev.unanimous ? "Too much agreement. The Chair pushes back." : "What they're fighting about")}</div>` +
    ev.cruxes.map((x, i) => `<div class="crux" style="animation-delay:${i * 0.18}s"><b>${esc(x.question)}</b><div class="sides">${x.sides.map((sd) => `<span class="side"><span class="faces">${sd.seats.filter((k) => state.byKey[k]).map(face).join("")}</span>${esc(shorten(sd.position, 48))}</span>`).join("")}</div></div>`).join("");
  const f = document.createElement("div");
  f.className = "feed-note";
  f.innerHTML = `<b>${t("The fight:")}</b> ${ev.cruxes.map((x) => esc(x.question)).join(" ")}`;
  feedAppend(f);
  await player.sleep(3500 + 1800 * ev.cruxes.length);
}

async function onDraft(d) {
  chairSays(t("Proposal: {0} on option {1}. {2}", t(d.label), d.option, firstSentences(clean(d.recommendation), 140)), { tag: t("Up for a vote") });
  const f = document.createElement("div");
  f.className = "feed-note";
  f.innerHTML = `<b>${t("Up for a vote:")}</b> ${esc(t("{0} on option {1}.", t(d.label), d.option))}`;
  feedAppend(f);
  await player.sleep(4200);
}

// ------------------------------------------------------------- rebuttal arcs
function drawLinks() {
  const svg = $("#links");
  const stage = $("#stage");
  const w = stage.clientWidth, h = stage.clientHeight;
  svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
  const links = state.links || [];
  const col = "#ffe14a";
  svg.innerHTML = `<defs><marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="${col}"/></marker></defs>` +
    links.map(({ from, to }, i) => {
      const a = state.geo[from], b = state.geo[to];
      if (!a || !b) return "";
      const y1 = a.top - 6, y2 = b.top - 6;
      const mx = (a.x + b.x) / 2, my = Math.min(y1, y2) - Math.min(90, Math.abs(a.x - b.x) * 0.22) - 10;
      return `<path class="${i < links.length - 1 ? "old" : ""}" d="M${a.x},${y1} Q${mx},${my} ${b.x},${y2}" stroke="${col}" marker-end="url(#arrow)"/>`;
    }).join("");
}

// ------------------------------------------------------------- feed + cards
function feedAppend(node) {
  const feed = $("#feed");
  $(".empty", feed)?.remove();
  feed.appendChild(node);
  feed.scrollTop = feed.scrollHeight;
}
function feedPhase(label) {
  const d = document.createElement("div");
  d.className = "feed-phase";
  d.textContent = lang === "fr" ? t(label).replace(/^Le Président /, t("Chair: ")) : label.replace(/^The Chair is /, "Chair: ");
  feedAppend(d);
}
function feedCard(round, seat, parsed) {
  const s = state.byKey[seat];
  const d = document.createElement("div");
  d.className = "feed-card";
  d.dataset.seat = seat;
  d.dataset.round = round;
  const top = topOption(parsed.optionScores);
  const tgt = parsed.disagreeWith ? state.byKey[parsed.disagreeWith]?.short : "";
  const what = round === 1 ? (top ? t("{0}, backs {1}", stanceWord(parsed.stance), top.id) : stanceWord(parsed.stance)) : round === 2 ? (tgt ? `vs ${tgt}` : t("Debate")) : t("Votes {0}", t(parsed.vote || "endorse"));
  d.innerHTML = `<img class="av" src="${avatar(seat)}" alt=""><div><div class="h">${esc(s.short)}<span class="r">${esc(what)}</span></div><p>${esc(lineFor(round, parsed, 105))}</p></div>`;
  feedAppend(d);
}

function openCard(seat, round) {
  const s = state.byKey[seat];
  const rounds = [3, 2, 1].filter((r) => state.cards[r][seat]);
  const r = round || rounds[0];
  const c = state.cards[r]?.[seat];
  $("#cardBody").innerHTML = `
    <div class="card-head"><img src="${avatar(seat)}" alt=""><div><div class="label">${esc(s.pillar)}</div><h3>${esc(s.name)}</h3><p class="muted" style="margin:0">${esc(t("Owns the question: {0}", s.question))}</p></div></div>
    ${rounds.length > 1 ? `<p style="margin:0 0 6px">${rounds.slice().reverse().map((x) => `<button class="ghost" data-r="${x}" style="margin-right:6px">${ROUND_NAME[x]}</button>`).join("")}</p>` : ""}
    ${c ? `${state.translated ? `<p class="muted" style="font-size:12px;margin:0 0 6px">${t("The full card is shown as the advisor wrote it, in English.")}</p>` : ""}<pre>${esc(c.text)}</pre>${c.quotes.length ? `<ul class="qcheck">${c.quotes.map((q) => `<li class="${q.verified ? "" : "bad"}">"${esc(shorten(q.quote, 110))}" (${q.source}) ${t(q.verified ? "verified in the brain" : "not found in the brain")}</li>`).join("")}</ul>` : ""}` : `<p class="muted">${t("This seat has not spoken yet.")}</p>`}
    <p class="muted" style="font-size:12px">${esc(t("A simulated advisor built from {0}'s public work. Not the person.", s.name))}</p>`;
  $$("#cardBody [data-r]").forEach((b) => b.addEventListener("click", () => openCard(seat, Number(b.dataset.r))));
  const dlg = $("#cardDialog");
  if (!dlg.open) dlg.showModal();
}

// ------------------------------------------------------------- verdict
// the Chair should write display names; map any raw seat key just in case
const seatKey = (x) => { const k = String(x).toLowerCase().replace(/\s+/g, ""); return state.byKey[k] ? k : state.seats.find((s) => s.short.toLowerCase() === String(x).toLowerCase() || s.name.toLowerCase() === String(x).toLowerCase())?.key; };
const seatName = (x) => state.byKey[seatKey(x)]?.short || x;

function labelClass(l) { return /DON'T/.test(l) ? "dont" : /RESHAPE/.test(l) ? "reshape" : /WAIT/.test(l) ? "wait" : "go"; }

function onVerdict(ev) {
  const v = ev.verdict;
  state.verdict = ev;
  setStep("verdict");
  setSpeaker(null);
  $("#caption").hidden = true;
  $("#cruxes").hidden = true;
  state.links = [];
  drawLinks();
  $("#stage").classList.remove("live");
  updateOptions(v.scores);
  const opt = (id) => state.options.find((o) => o.id === id)?.label || id;
  const seats = ev.seats;
  const mk = seatKey(v.minority.seat);
  const short = (t, n) => esc(shorten(clean(t || ""), n));
  const html = `
    <div class="v-top">
      <div><div class="label">${t("The council's verdict")}</div><span class="v-label ${labelClass(v.label)}">${esc(t(v.label))}</span></div>
      <div class="actions"><button class="pill" type="button" data-pdf>${t("Download PDF")}</button><button class="ghost" data-close>${t("Back to the table")}</button></div>
    </div>
    <p class="v-call">${esc(v.call)}</p>
    <div class="v-grid">
      <div class="v-sec"><h3>${t("Scores")}</h3><div class="v-opts">${state.options.map((o) => `
        <div class="opt ${o.id === v.recommended ? "lead" : ""}"><span class="id">${o.id}</span><span class="label">${esc(o.label)}</span><span class="val">${v.scores[o.id]?.score ?? "-"}</span><span class="bar"><i style="width:${(v.scores[o.id]?.score || 0) * 10}%"></i></span></div>`).join("")}</div>
        <p class="v-meta">${t("Confidence {0}/10", v.confidence ?? "-")}${v.votes ? ` · ${t("{0} endorse, {1} amend, {2} dissent", v.votes.endorse || 0, v.votes.amend || 0, v.votes.dissent || 0)}` : ""}</p>
      </div>
      <div class="v-sec"><h3>${t("Why")}</h3><ul class="v-why">${v.why.slice(0, 3).map((w) => { const k = seatKey(w.seat); return `<li>${k ? `<img class="av" src="${avatar(k)}" alt="">` : ""}<span>${short(w.point, 150)}</span></li>`; }).join("")}</ul></div>
      <div class="v-sec"><h3>${t("Watch out")}</h3><div class="minority"><div class="who">${mk ? `<img class="av" src="${avatar(mk)}" alt="">` : ""}${esc(seatName(v.minority.seat))}</div><q>${short(v.minority.quote, 170)}</q></div></div>
      <div class="v-sec"><h3>${t("Next steps")}</h3><ul class="v-steps">${v.next_steps.slice(0, 3).map((n) => `<li><b>${esc(n.when)}</b> ${short(n.action, 120)}</li>`).join("")}</ul>
        <p class="v-meta"><b>${t("Kill it if:")}</b> ${short(v.kill_criteria, 140)}</p></div>
    </div>
    <details class="v-more"><summary>${t("Full detail")}</summary>
      <div class="v-grid">
        <div class="v-sec"><h3>${t("Where they fought")}</h3><ul>${v.fights.map((f) => `<li><b>${esc(f.crux)}</b> ${esc(f.story)}</li>`).join("")}</ul></div>
        <div class="v-sec"><h3>${t("Conditions")}</h3><ol>${v.conditions.map((c) => `<li>${esc(c)}</li>`).join("")}</ol></div>
        <div class="v-sec v-wide"><h3>${t("Scorecard")}</h3>
          <table class="scorecard"><thead><tr><th>${t("Seat")}</th><th>${t("Weight")}</th>${state.options.map((o) => `<th>${o.id}</th>`).join("")}<th>${t("Their line")}</th></tr></thead><tbody>
          ${seats.map((x) => { const s = state.byKey[x.key]; return `<tr><td><span class="who"><img class="av" src="${avatar(x.key)}" alt="">${esc(s.short)}</span></td><td class="n">${x.weight}</td>${state.options.map((o) => `<td class="n">${x.optionScores?.[o.id] ?? "-"}</td>`).join("")}<td class="line">${short(x.oneLine, 150)}</td></tr>`; }).join("")}
          </tbody></table>
          <p class="muted" style="font-size:11.5px;margin-top:8px">${t("Weighted by how much each pillar matters here.")} ${state.options.map((o) => `${o.id}: ${esc(v.scores[o.id]?.math || "")}`).join(" · ")}</p></div>
        <div class="v-sec"><h3>${t("Cheapest test")}</h3><p>${esc(v.cheapest_test)}</p><h3>${t("Revisit")}</h3><p>${esc(v.revisit)}</p></div>
        <div class="v-sec"><h3>${t("The strongest objection in full")}</h3><p>${esc(v.minority.quote)}</p><p class="muted">${esc(t("For this to be right: {0}", v.minority.would_have_to_be_true))}</p></div>
        ${v.amendments?.length ? `<div class="v-sec v-wide"><h3>${t("Amendments")}</h3><ul>${v.amendments.map((a) => `<li><b>${esc(seatName(a.seat))}:</b> ${esc(a.amendment)} <span class="tag">${t(a.adopted ? "Adopted" : "Not adopted")}: ${esc(a.reason)}</span></li>`).join("")}</ul></div>` : ""}
      </div>
    </details>
    <div class="v-foot"><span class="muted">${esc(t(v.disclaimer))}</span><button class="ghost" data-close>${t("Back to the table")}</button></div>`;
  $("#verdictBody").innerHTML = html;
  const plate = $("#plate");
  plate.hidden = false;
  plate.innerHTML = `<div class="label">${t("The council's verdict")}</div><span class="v-label ${labelClass(v.label)}">${esc(t(v.label))}</span><p>${esc(firstSentences(clean(v.call), 150))}</p><div class="row"><button type="button" id="plateOpen">${t("Read the verdict")}</button><button type="button" data-pdf>${t("Download PDF")}</button><button type="button" class="alt" id="plateReplay">${t("Replay this council")}</button></div>`;
  $("#plateOpen").addEventListener("click", () => ($("#verdictSheet").hidden = false));
  $("#plateReplay").addEventListener("click", () => replay(state.session));
  $("#playbar").hidden = true;
  const f = document.createElement("div");
  f.className = "feed-note";
  f.innerHTML = `<b>${esc(t("Verdict: {0}.", t(v.label)))}</b> ${esc(firstSentences(clean(v.call), 160))}`;
  feedAppend(f);
  setTimeout(() => { if (state.verdict === ev) $("#verdictSheet").hidden = false; }, 1600);
}

// ------------------------------------------------------------- history + replay
// A saved council can carry a French version: /i18n/sessions/<id>.fr.json lays the translated
// lines over its events, and /i18n/sessions/index.fr.json lists the translated titles.
const frTitles = lang === "fr" ? fetch("/i18n/sessions/index.fr.json").then((x) => (x.ok ? x.json() : {})).catch(() => ({})) : Promise.resolve({});
async function loadSession(id) {
  const j = await api(`sessions/${encodeURIComponent(id)}`);
  const patch = lang === "fr" ? await fetch(`/i18n/sessions/${encodeURIComponent(id)}.fr.json`).then((x) => (x.ok ? x.json() : null)).catch(() => null) : null;
  return { ...j, events: overlay(j.events, patch), translated: Boolean(patch) };
}

async function openHistory() {
  const { sessions } = await api("sessions");
  const titles = await frTitles;
  $("#historyList").innerHTML = sessions.length
    ? sessions.map((s) => `<li><button data-id="${esc(s.id)}"><b>${esc(titles[s.id] || s.title)}</b><small>${esc(s.id.slice(0, 10))} · ${esc(t(s.mode))} · ${esc(t(s.status))}${lang === "fr" && !titles[s.id] ? ` · ${t("(in English)")}` : ""}</small></button>${s.status === "done" ? `<button class="pdf" type="button" data-pdf="${esc(s.id)}" title="${esc(t("Download the verdict as a PDF"))}">PDF</button>` : ""}</li>`).join("")
    : `<li class="muted">${t("No sessions yet. Convene the council once and it shows up here.")}</li>`;
  $$("#historyList button[data-id]").forEach((b) => b.addEventListener("click", () => { $("#historyDialog").close(); replay(b.dataset.id); }));
  $("#historyDialog").showModal();
}

async function replay(id) {
  const j = await loadSession(id);
  begin(id);
  state.replaying = true;
  state.translated = j.translated;
  for (const ev of j.events) {
    if (["delta", "usage", "seat_error", "end"].includes(ev.type)) continue;
    player.push(ev);
  }
}

// ------------------------------------------------------------- waiting on Claude Code
// A live council goes quiet for minutes while the seats write in parallel. Instead of a
// frozen table, say what is happening, how long it has been, and what each seat is weighing.
const SAME_TIME = t("The advisors all write at the same time in Claude Code. Their lines play here as soon as the round is in.");
function waitCopy(phase) {
  const n = state.setup?.mode === "quick" ? 2 : 3;
  const copy = {
    setup: ["Setting the table", "The Chair is seating the council.", ""],
    round1: [1, "The advisors are writing their opening positions.", SAME_TIME],
    round2: [2, "The advisors are reading each other's openings and firing back.", SAME_TIME],
    round3: [3, "The advisors are voting on the Chair's proposal.", SAME_TIME],
    cruxes: ["Between rounds", "The Chair is reading the openings and finding where they disagree.", "The fight shows up here next, then the debate starts."],
    draft: ["Between rounds", "The Chair is turning the debate into a proposal for the vote.", "Next, every advisor votes on it."],
    skip3: ["Last step", "The Chair is scoring the room and writing the verdict.", "When it lands, you can download it as a PDF."],
    verdict: ["Last step", "The Chair is scoring the room and writing the verdict.", "When it lands, you can download it as a PDF."],
  }[phase] || ["Working", "The council is working.", ""];
  return [typeof copy[0] === "number" ? t("Round {0} of {1}", copy[0], n) : t(copy[0]), t(copy[1]), t(copy[2])];
}
const clock = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };

function hideWait() {
  const w = $("#waitcard");
  if (w.hidden) return;
  w.hidden = true;
  $$(".seat.musing").forEach((e) => e.classList.remove("musing"));
  if (state.capWasShown) $("#caption").hidden = false;
  if (state.playbarWasShown) $("#playbar").hidden = false;
}

function tickWait() {
  const w = state.wait;
  const idle = !player.busy && !player.q.length;
  if (!w || !idle || state.replaying || !state.session || state.verdict) return hideWait();
  const card = $("#waitcard");
  if (card.hidden) {
    state.capWasShown = !$("#caption").hidden;
    $("#caption").hidden = true;
    $("#cruxes").hidden = true;
    // speed controls do nothing while the room waits, and they would cover the card
    state.playbarWasShown = !$("#playbar").hidden;
    $("#playbar").hidden = true;
    card.hidden = false;
    state.museAt = 0;
  }
  const [step, head, sub] = waitCopy(w.phase);
  const elapsed = Date.now() - w.at;
  $("#wcStep").textContent = step;
  $("#wcTime").textContent = clock(elapsed);
  $("#wcHead").textContent = head;
  $("#wcSub").textContent = sub;
  $("#wcNudge").hidden = elapsed < 4 * 60 * 1000;
  const round = Number((w.phase.match(/^round(\d)$/) || [])[1]) || 0;
  const bar = $("#wcBar").parentElement;
  const muse = $("#wcMuse");
  if (round) {
    const seats = state.active.length ? state.active : state.table;
    const done = seats.filter((k) => state.cards[round][k]).length;
    bar.classList.toggle("indeterminate", done === 0);
    $("#wcBar").style.width = done ? Math.round((done / seats.length) * 100) + "%" : "";
    // every few seconds, show what one of the still-thinking seats is weighing
    const pending = seats.filter((k) => !state.cards[round][k]);
    if (pending.length && Date.now() - (state.museAt || 0) > 5200) {
      state.museAt = Date.now();
      state.museIdx = ((state.museIdx ?? -1) + 1) % pending.length;
      const s = state.byKey[pending[state.museIdx]];
      muse.classList.add("fade");
      setTimeout(() => {
        muse.innerHTML = t("<b>{0}</b> is weighing: {1}", esc(s.short), esc(s.question.replace(/^./, (c) => c.toLowerCase()))) + (done ? t(" · {0} of {1} in", done, seats.length) : "");
        muse.classList.remove("fade");
        $$(".seat").forEach((el) => el.classList.toggle("musing", el.dataset.seat === s.key));
      }, 300);
    }
  } else {
    bar.classList.add("indeterminate");
    $("#wcBar").style.width = "";
    muse.textContent = "";
    $$(".seat.musing").forEach((e) => e.classList.remove("musing"));
  }
}

function openGuide() {
  $("#guideBody").innerHTML = guide();
  const d = $("#guideDialog");
  if (!d.open) d.showModal();
}

// ------------------------------------------------------------- PDF
async function savePdf(btn) {
  const id = btn.dataset.pdf;
  btn.disabled = true;
  const old = btn.textContent;
  btn.textContent = t("Making PDF...");
  try {
    let setup = state.setup, verdict = state.verdict;
    if (id) { // a past session from the history list
      const j = await loadSession(id);
      setup = j.events.find((e) => e.type === "setup");
      verdict = [...j.events].reverse().find((e) => e.type === "verdict");
    }
    if (!setup || !verdict) throw new Error(t("This council has no verdict yet."));
    await downloadVerdictPdf({ setup, verdict, byKey: state.byKey, id: id || state.session });
  } catch (e) {
    console.error(e);
    toast(t("Couldn't make the PDF: {0}", e.message || e));
  } finally {
    btn.disabled = false;
    btn.textContent = old;
  }
}

// ------------------------------------------------------------- misc
let toastTimer;
function toast(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.hidden = true), 6000);
}
async function refreshUsage() {
  const u = isStatic ? null : await fetch("/api/usage").then((x) => x.json()).catch(() => null);
  if (!u || !u.calls) { $("#usage").textContent = ""; return; }
  const k = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : `${Math.round(n / 1000)}k`);
  $("#usage").textContent = `${u.calls} calls · ${k(u.input + u.cacheRead + u.cacheWrite)} in · ${k(u.output)} out`;
}

boot();
