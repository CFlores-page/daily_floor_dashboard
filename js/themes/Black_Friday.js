/* Black Friday / Cyber Monday theme: sale overlay, raffle presentation, screens, navigation. */
/* Presentation metadata only. CURRENT and RAFFLE_NUMBER come from Sheets;
   never select, reorder, complete, or advance a raffle in the browser. */
((root, factory) => {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.RaffleState = api;
})(typeof window !== "undefined" ? window : globalThis, () => {
  "use strict";
  const present = (meta, field) => meta.has(field) && String(meta.get(field)).trim() !== "";
  function integer(value, field) {
    const n = Number(value);
    if (!Number.isInteger(n) || n < 0) throw Error(`Invalid ${field}`);
    return n;
  }
  function boolean(value, field) {
    if (/^(true|verdadero|1)$/i.test(String(value).trim())) return true;
    if (/^(false|falso|0)$/i.test(String(value).trim())) return false;
    throw Error(`Invalid ${field}`);
  }
  function fromMeta(meta, current, raffleNumber) {
    const number = integer(raffleNumber,"RAFFLE_NUMBER");
    if (number < 1) throw Error("Invalid RAFFLE_NUMBER");
    const expectedSize = number <= 10 ? 5 : 4;
    const groupSize = present(meta,"RAFFLE_GROUP_SIZE")
      ? integer(meta.get("RAFFLE_GROUP_SIZE"),"RAFFLE_GROUP_SIZE") : expectedSize;
    if (groupSize !== expectedSize) throw Error("Raffle size conflicts with cash/snack rules");
    const count = current.length;
    if (count > groupSize || current.some(p => !String(p.name || "").trim() || !String(p.cert || "").trim()))
      throw Error("Invalid CURRENT participants");
    if (present(meta,"RAFFLE_PARTICIPANT_COUNT") && integer(meta.get("RAFFLE_PARTICIPANT_COUNT"),"RAFFLE_PARTICIPANT_COUNT") !== count)
      throw Error("Raffle count does not match CURRENT records");
    let prizeType = number <= 10 ? "CASH" : "SNACKS";
    if (present(meta,"RAFFLE_PRIZE_TYPE")) {
      const type = String(meta.get("RAFFLE_PRIZE_TYPE")).trim().toUpperCase();
      const normalized = type === "SNACK" ? "SNACKS" : type === "EFECTIVO" ? "CASH" : type;
      if (normalized !== prizeType) throw Error("Raffle prize conflicts with cash/snack rules");
    }
    // Legacy CURRENT is the first unchecked group, so completion defaults false.
    // An explicit completion flag/state is respected, never inferred from sales.
    let completed = present(meta,"RAFFLE_COMPLETED") && boolean(meta.get("RAFFLE_COMPLETED"),"RAFFLE_COMPLETED");
    if (present(meta,"RAFFLE_STATE")) {
      const state = String(meta.get("RAFFLE_STATE")).trim().toUpperCase().replace(/ /g,"_");
      if (!["IN_PROGRESS","READY","COMPLETED"].includes(state)) throw Error("Invalid RAFFLE_STATE");
      if (present(meta,"RAFFLE_COMPLETED") && completed !== (state === "COMPLETED")) throw Error("Conflicting completion metadata");
      completed = state === "COMPLETED";
      if (!completed && (state === "READY") !== (count === groupSize)) throw Error("Raffle state does not match CURRENT records");
    }
    const ready = !completed && count === groupSize;
    if (present(meta,"RAFFLE_READY") && boolean(meta.get("RAFFLE_READY"),"RAFFLE_READY") !== ready)
      throw Error("Raffle readiness does not match CURRENT/completion");
    const startSale = number <= 10 ? (number-1)*5+1 : 51+(number-11)*4;
    const endSale = startSale+groupSize-1;
    for (const [field, expected] of [["RAFFLE_START_SALE",startSale],["RAFFLE_END_SALE",endSale]]) {
      if (present(meta,field) && integer(meta.get(field),field) !== expected) throw Error(`Invalid ${field}`);
    }
    return {groupSize,prizeType,participantCount:count,ready,completed,
      state:completed?"COMPLETED":ready?"READY":"IN_PROGRESS",startSale,endSale,
      prizeLabel:prizeType === "CASH" ? "$500 MXN" : "Snacks"};
  }
  return Object.freeze({fromMeta});
});

;
if (typeof document !== "undefined") {
/* ===== new-sale.js ===== */

/* Black Friday: NEW SALE broadcast overlay */
(() => {
  "use strict";

  const DURATION = 6400;
  const units = ["ELITE", "PREMIER", "BALFER", "LOYALTY"];

  const currency = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD"
  });

  const overlay = document.createElement("div");
  overlay.id = "new-sale-overlay";
  overlay.hidden = true;
  overlay.setAttribute("role", "status");
  overlay.setAttribute("aria-live", "polite");

  overlay.innerHTML = `
    <div class="ns-band" aria-hidden="true"></div>

    <article class="ns-card">
      <div class="ns-portrait">
        <svg class="ns-silhouette" viewBox="0 0 180 220" aria-hidden="true">
          <circle cx="90" cy="68" r="35" fill="#8a96a5"/>
          <path d="M9 220 V190 Q11 124 90 124 Q169 124 171 190 V220Z" fill="#536173"/>
        </svg>
        <img class="ns-photo" alt="" hidden>
      </div>

      <div class="ns-details">
        <div class="ns-kicker">NETCENTER · BLACK FRIDAY</div>
        <div class="ns-title">NEW SALE</div>
        <div class="ns-rule"></div>
        <div class="ns-unit"></div>
        <div class="ns-name"></div>
        <div class="ns-cert"></div>
        <div class="ns-amount"></div>
      </div>
    </article>`;

  document.body.appendChild(overlay);

  const get = sel => overlay.querySelector(sel);
  const photo = get(".ns-photo");
  const silhouette = get(".ns-silhouette");

  let active = false;
  let token = 0;

  function photoUrl(value) {
    if (!value) return "";

    try {
      const url = new URL(String(value), location.href);
      return /^https?:$/.test(url.protocol) ? url.href : "";
    } catch (_) {
      return "";
    }
  }

  function play(sale) {
    if (active) return Promise.resolve(false);
    if (!sale) return Promise.resolve(false);

    const amount = Number(
      String(sale.amount == null ? "" : sale.amount)
        .replace(/[$,\s]/g, "")
    );

    const name = String(sale.name || "Unknown closer");
    const unit = String(sale.unit || "").toUpperCase();

    if (
      sale.amount == null ||
      String(sale.amount).trim() === "" ||
      !Number.isFinite(amount)
    ) {
      return Promise.reject(new Error("Invalid sale amount"));
    }

    active = true;
    const generation = ++token;

    overlay.dataset.unit = units.includes(unit)
      ? unit.toLowerCase()
      : "default";

    get(".ns-unit").textContent = unit;
    get(".ns-name").textContent = name;
    get(".ns-cert").textContent = String(sale.cert || "");
    get(".ns-amount").textContent = currency.format(amount);

    photo.onload = photo.onerror = null;
    photo.hidden = true;
    silhouette.removeAttribute("hidden");
    photo.removeAttribute("src");

    const src = photoUrl(sale.photo);

    if (src) {
      photo.alt = name;

      photo.onload = () => {
        if (active && generation === token) {
          photo.hidden = false;
          silhouette.setAttribute("hidden", "");
        }
      };

      photo.onerror = () => {
        if (!active || generation !== token) return;
        photo.hidden = true;
        silhouette.removeAttribute("hidden");
      };

      photo.src = src;
    }

    overlay.hidden = false;
    overlay.classList.remove("ns-playing");

    void overlay.offsetWidth;

    overlay.classList.add("ns-playing");

    return new Promise(resolve => {
      setTimeout(() => {
        overlay.classList.remove("ns-playing");
        overlay.hidden = true;
        active = false;
        resolve(true);
      }, DURATION + 40);
    });
  }

  window.NewSaleOverlay = Object.freeze({
    play,
    isActive: () => active,
    duration: DURATION
  });
})();

;
(() => {
  function initializeTheme() {
/* ===== black-friday-view.js ===== */
/* Black Friday / Screen 02: read-only live feed and explicit fixture mode. */
(() => {
  "use strict";
  const preview = window.ArenaPreview;
  const arena = document.querySelector(".arena");
  if (!arena) return;
  const isPreview = Boolean(preview && preview.enabled);
  const today = Array.from(arena.querySelectorAll(".scoreboard, .competition, .activity"));
  const footer = arena.querySelector(".footer");
  const view = document.createElement("section");
  view.id = "bf-view";
  view.className = "bf-view";
  view.hidden = true;
  view.setAttribute("aria-label", "Black Friday dashboard");
  view.innerHTML = `
    <div class="bf-recap">
      <article class="bf-panel bf-week-recap">
        <div class="bf-heading"><h2>Una gran semana de ventas</h2><span id="bf-friday-note">—</span></div>
        <div class="bf-week-metrics">
          <div><span>Volumen de la semana · USD</span><strong class="bf-gold" id="bf-week-volume">—</strong></div>
          <div><span>Ventas de la semana</span><strong id="bf-week-sales">—</strong></div>
        </div>
        <p id="bf-week-note"></p>
      </article>
      <article class="bf-panel bf-ranking">
        <div class="bf-heading"><h2>Top 5 bookers de la semana</h2><span>Ventas cerradas</span></div>
        <div id="bf-top-bookers" class="bf-top-bookers"></div>
      </article>
    </div>
    <article class="bf-panel bf-next-raffle">
      <div class="bf-heading"><h2>Próxima rifa</h2></div>
      <div class="bf-raffle-caption"><span id="bf-raffle-rule">—</span><b id="bf-batch-label">—</b></div>
      <p id="bf-next-ready" class="bf-next-ready" hidden>¡LA PRÓXIMA RIFA ESTÁ LISTA!</p>
      <div id="bf-next-lineup" class="bf-next-lineup"></div>
      <p id="bf-pending" class="bf-pending" role="status"></p>
    </article>`;
  arena.insertBefore(view, footer);
  const $ = id => document.getElementById(id);
  const cash = new Intl.NumberFormat("en-US", {style: "currency", currency: "USD"});
  const fmt = n => cash.format(n);
  const units = ["ELITE", "PREMIER", "BALFER", "LOYALTY"];
  const key = u => units.includes(u) ? u.toLowerCase() : "default";
  const text = (id, value) => { $(id).textContent = value; };
  const FEED_ID = "1YTc-LgBdoQYeR1tihnbApF8HDYcvNs1E-aeTn1-cx5k";
  const FEED_TAB = "BLACK_FRIDAY";
  const label = $("mode-label");
  const todayLabel = label.textContent;
  let snapshot = null, busy = false, stale = false, lastError = "";
  function num(value) {
    const s = String(value == null ? "" : value).trim().replace(/[$,\s]/g, "");
    if (!s || !Number.isFinite(Number(s))) throw Error("Invalid numeric field");
    return Number(s);
  }
  function parseFeed(rows) {
    if (!rows.some(r => r[0] === "BF_FEED_V1")) throw Error("Missing BF_FEED_V1 marker");
    const meta = new Map(rows.filter(r => r[0] === "META").map(r => [r[1],r[4]]));
    const read = k => { if (!meta.has(k)) throw Error("Missing " + k); return num(meta.get(k)); };
    const weeklySales = read("WEEKLY_SALES"), goal = read("WEEKLY_GOAL");
    const fridaySales = read("FRIDAY_SALES"), raffleNumber = read("RAFFLE_NUMBER");
    if (![weeklySales,goal,fridaySales,raffleNumber].every(Number.isInteger) || weeklySales < 0 || goal < 1 || fridaySales < 0 || raffleNumber < 1) throw Error("Invalid sales counts");
    const pick = type => rows.filter(r => r[0] === type && r[1]);
    const current = pick("CURRENT").map(r => ({name:r[1],unit:r[2],cert:r[3]}));
    const raffle = window.RaffleState.fromMeta(meta,current,raffleNumber);
    const ranks = pick("RANK").map(r => ({name:r[1],unit:r[2],sales:num(r[4]),amount:num(r[5])}));
    const winners = pick("WINNER").map(r => ({name:r[1],cert:r[3],prize:r[6]}));
    const tickets = pick("TICKET").map(r => ({name:r[1],sales:num(r[4]),tickets:num(r[6])}));
    return {weeklySales,goal,weeklyVolume:read("WEEKLY_VOLUME"),fridaySales,fridayVolume:read("FRIDAY_VOLUME"),raffleNumber,raffle,current,ranks,winners,tickets,totalTickets:tickets.reduce((n,r)=>n+r.tickets,0),fridayStart:meta.get("FRIDAY_START"),fridayEnd:meta.get("FRIDAY_END"),weeklyStart:meta.get("WEEKLY_START"),weeklyEnd:meta.get("WEEKLY_END")};
  }
  async function fetchRows(tab, range) {
    const url = `https://docs.google.com/spreadsheets/d/${FEED_ID}/gviz/tq?sheet=${encodeURIComponent(tab)}&range=${range}&headers=0&t=${Date.now()}`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(),15000);
    try {
      const res = await fetch(url,{cache:"no-store",signal:controller.signal});
      if (!res.ok) throw Error("BF feed HTTP " + res.status);
      const match = (await res.text()).match(/setResponse\(([\s\S]*)\);?\s*$/);
      if (!match) throw Error("Unexpected BF response");
      const data = JSON.parse(match[1]);
      if (data.status === "error" || !data.table) throw Error("BF feed unavailable");
      return (data.table.rows || []).map(row => (row.c || []).map(cell => cell && cell.v != null ? cell.v : ""));
    } finally { clearTimeout(timeout); }
  }
  const nameKey = value => String(value || "").normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "").trim().replace(/\s+/g, " ").toUpperCase();
  let shortNames = new Map();
  async function refreshNames() {
    try {
      const rows = await fetchRows("AGENT_INFORMATION", "C2:D1000");
      const next = new Map(), ambiguous = new Set();
      rows.forEach(row => {
        const full = nameKey(row[0]), short = String(row[1] || "").trim();
        if (!full || !short || ambiguous.has(full)) return;
        if (next.has(full) && next.get(full) !== short) {
          next.delete(full); ambiguous.add(full);
        } else next.set(full, short);
      });
      shortNames = next;
      if (!view.hidden) render();
    } catch (error) { console.warn("BF short names:", error.message); }
  }
  async function fetchFeed() {
    const [feedRows, weeklyRows] = await Promise.all([
      fetchRows(FEED_TAB, "A1:G1000"), fetchRows("BF 2026", "N5:S1000")
    ]);
    const data = parseFeed(feedRows), ranks = new Map();
    // N:S is the sheet's prepared whole-week sales table: date, unit, team,
    // certificate, closer, volume. Count its sales, not the Friday-only RANK feed.
    weeklyRows.forEach(row => {
      const name = String(row[4] || "").trim();
      if (!name || !String(row[3] || "").trim()) return;
      const key = nameKey(name);
      const item = ranks.get(key) || {name,unit:String(row[1] || "").trim().toUpperCase(),sales:0,amount:0};
      item.sales++;
      item.amount += num(row[5]);
      ranks.set(key,item);
    });
    data.ranks = Array.from(ranks.values()).sort((a,b) =>
      b.sales-a.sales || a.name.localeCompare(b.name,"es"));
    return data;
  }
  function previewData() {
    const rows = preview.snapshot().sales.slice().reverse().map(r => ({name:r[3],unit:r[1],cert:r[2],amount:num(r[4])}));
    const map = new Map();
    rows.forEach(r=>{const item=map.get(r.name)||{name:r.name,unit:r.unit,sales:0,amount:0};item.sales++;item.amount+=r.amount;map.set(r.name,item);});
    const ranks=Array.from(map.values()).sort((a,b)=>b.sales-a.sales || a.name.localeCompare(b.name));
    const tickets=ranks.filter(r=>r.sales>=2).map(r=>({name:r.name,sales:r.sales,tickets:Math.floor(r.sales/2)}));
    const volume=rows.reduce((n,r)=>n+r.amount,0);
    return {weeklySales:rows.length,goal:100,weeklyVolume:volume,fridaySales:rows.length,fridayVolume:volume,raffleNumber:1,raffle:window.RaffleState.fromMeta(new Map(),rows.slice(0,5),1),current:rows.slice(0,5),ranks,winners:[],tickets,totalTickets:tickets.reduce((n,r)=>n+r.tickets,0),fridayStart:"2026-11-27",fridayEnd:"2026-11-27",weeklyStart:"2026-11-23",weeklyEnd:"2026-11-29"};
  }
  function displayName(name) {
    return shortNames.get(nameKey(name)) || String(name || "");
  }
  function renderBookers(ranks) {
    const list = $("bf-top-bookers");
    list.querySelectorAll(".bf-booker-photo").forEach(box=>{if(window.PortraitFit)window.PortraitFit.clear(box);});
    list.textContent = "";
    ranks.slice(0,5).forEach((person,i) => {
      const row = document.createElement("article"); row.className = "bf-booker"; row.dataset.unit = key(person.unit);
      const rank = document.createElement("span"); rank.className="bf-booker-rank";rank.textContent=String(i+1).padStart(2,"0");
      const name = document.createElement("strong");name.textContent=displayName(person.name);name.title=person.name;
      const stats = document.createElement("div"); stats.className="bf-booker-stats";
      const count = document.createElement("b");count.textContent=`${person.sales} ${person.sales===1?"venta":"ventas"}`;
      const amount = document.createElement("small");amount.textContent=fmt(person.amount);
      const portrait=document.createElement("div");portrait.className="bf-booker-portrait";
      const photo=document.createElement("div");photo.className="bf-booker-photo";photo.dataset.portraitCrop="head";portrait.append(photo);
      stats.append(count,amount); row.append(rank,name,stats,portrait);list.append(row);
      if(window.RafflePortraits)window.RafflePortraits.mount(photo,person.name);
    });
    if (!ranks.length) list.textContent="Aún no hay ventas registradas esta semana.";
  }
  function render() {
    if (!snapshot) {
      text("bf-pending",lastError?"Datos no disponibles · " + lastError:"Conectando con Google Sheets…");
      return;
    }
    const d=snapshot, raffle=d.raffle;
    text("bf-week-volume",fmt(d.weeklyVolume));
    text("bf-week-sales",d.weeklySales);
    $("bf-week-note").classList.toggle("is-delayed",stale);
    text("bf-week-note",stale?"Datos demorados · Mostrando el último resumen disponible":"“Cada venta cuenta. ¡Gracias por una gran semana, equipo!”");
    text("bf-friday-note",d.weeklyStart===d.weeklyEnd?d.weeklyStart:`${d.weeklyStart} — ${d.weeklyEnd}`);
    renderBookers(d.ranks);
    text("bf-raffle-rule",`Cada ${raffle.groupSize} ventas · ${raffle.participantCount}/${raffle.groupSize}`);
    text("bf-batch-label",`Rifa #${d.raffleNumber}`);
    text("bf-pending",(stale?"Datos demorados · ":"")+(raffle.completed?"Completada · Esperando el siguiente grupo en Sheets":raffle.ready?"Participantes listos para el sorteo":`${raffle.groupSize-raffle.participantCount} venta(s) para la próxima rifa`));
    $("bf-pending").dataset.state=raffle.state;
    $("bf-next-ready").hidden=stale || !raffle.ready;
    text("bf-next-ready",raffle.prizeType === "SNACKS"?"¡LA RIFA DE SNACKS ESTÁ LISTA!":"¡LA PRÓXIMA RIFA ESTÁ LISTA!");
  }
  async function refresh() {
    if (busy || window.ArenaLiveCelebration) return;
    busy = true;
    try {
      const incoming = isPreview ? previewData() : await fetchFeed();
      if (window.ArenaLiveCelebration) return;
      snapshot = incoming;
      stale = false;
      lastError = "";
    }
    catch(e){stale=true;lastError=e.message||"Error de conexión";console.warn("Black Friday feed:",e);}
    
    finally {
      busy = false;
      if (!view.hidden) render();
      window.dispatchEvent(new Event("blackfriday:updated"));
    }

  }
  // Shared read-only state for the upcoming vacation-raffle screen.
  window.BlackFridayFeed=Object.freeze({getSnapshot:()=>snapshot?JSON.parse(JSON.stringify(snapshot)):null,isStale:()=>stale,refresh});
  // November 27, 2026 at midnight in Mexico City (UTC-6).
  function isUnlocked() {
    return Date.now() >= Date.parse("2026-11-27T00:00:00-06:00");
  }
  function show(on) {
    if (on && !isUnlocked()) return false;
    if (window.VacationRaffleView) window.VacationRaffleView.hide();
    arena.classList.toggle("bf-showing", on);
    today.forEach(el => { el.hidden = on; });
    view.hidden = !on;
    label.textContent = on
      ? (isPreview ? "BLACK FRIDAY · SIMULACIÓN · ESPACIO: MANUAL / SIGUIENTE" : "BLACK FRIDAY · LIVE SHEETS · ESPACIO: MANUAL / SIGUIENTE")
      : todayLabel;
    if (on) { render(); refresh(); }
    return true;
  }
  window.BlackFridayView = Object.freeze({show, isUnlocked});
  window.addEventListener("raffle:portraits",()=>{if(snapshot&&!view.hidden)renderBookers(snapshot.ranks);});
  refreshNames();
  setInterval(refreshNames, 5 * 60 * 1000);
  refresh();
  setInterval(refresh, 10000);
})();

/* ===== vacation-raffle.js ===== */
/* Black Friday / Screen 03: vacation raffle. Reuses BlackFridayFeed. */
(() => {
  "use strict";
  if (document.getElementById("vacation-view")) return;
  const feed = window.BlackFridayFeed;
  const cashView = window.BlackFridayView;
  const arena = document.querySelector(".arena");
  const footer = arena && arena.querySelector(".footer");
  if (!feed || !cashView || !footer) {
    console.error("Vacation raffle: load after the patched black-friday-view.js");
    return;
  }
  const today = Array.from(arena.querySelectorAll(".scoreboard, .competition, .activity"));
  const mode = document.getElementById("mode-label");
  const preview = Boolean(window.ArenaPreview && window.ArenaPreview.enabled);
  const view = document.createElement("section");
  view.id = "vacation-view";
  view.className = "vac-view";
  view.hidden = true;
  view.setAttribute("aria-label", "Rifa de vacaciones Black Friday");
  view.innerHTML = `
    <article class="bf-panel vac-progress">
      <div class="bf-heading"><h2>Gran rifa de vacaciones · Meta del piso</h2><span id="vac-period">23–29 NOV 2026</span></div>
      <div class="vac-track" id="vac-track" role="progressbar" aria-label="Avance hacia la meta" aria-valuemin="0" aria-valuemax="100">
        <div class="vac-track-fill" id="vac-fill"></div>
        <div class="vac-progress-bottom">
        <div class="vac-count-wrap"><strong id="vac-count" class="bf-gold">— / 100</strong><span id="vac-goal-status">VENTAS DEL PISO</span></div>
        </div>
      </div>
      <p id="vac-congratulations" class="vac-congratulations"></p>
    </article>
    <div class="vac-bottom">
      <article class="bf-panel vac-tickets">
        <div class="bf-heading"><h2>Boletos acumulados</h2><span id="vac-page-label">—</span></div>
        <div class="vac-ticket-summary"><span><strong id="vac-people">—</strong> CLOSERS CON BOLETOS</span><span><strong class="bf-gold" id="vac-ticket-total">—</strong> BOLETOS ACUMULADOS</span></div>
        <div id="vac-ticket-list" class="vac-ticket-list" aria-label="Closers y boletos acumulados"></div>
        <p class="vac-disclaimer">Boletos sujetos a validación. ¡Gracias por sumar al resultado del equipo!</p>
      </article>
    </div>`;
  arena.insertBefore(view, footer);
  const $ = id => document.getElementById(id);
  const text = (id, value) => { $(id).textContent = value; };
  let page = 0;
  let lastSignature = "";
  let shortNames = new Map();
  const nameKey = value => String(value || "").normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "").trim().replace(/\s+/g, " ").toUpperCase();
  async function refreshShortNames() {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const params = new URLSearchParams({sheet:"AGENT_INFORMATION", headers:"0",
        tq:"select C,D where C is not null", t:String(Date.now())});
      const response = await fetch(`https://docs.google.com/spreadsheets/d/1YTc-LgBdoQYeR1tihnbApF8HDYcvNs1E-aeTn1-cx5k/gviz/tq?${params}`,
        {cache:"no-store", signal:controller.signal});
      if (!response.ok) throw Error(`Roster HTTP ${response.status}`);
      const match = (await response.text()).match(/setResponse\(([\s\S]*)\);?\s*$/);
      if (!match) throw Error("Unexpected roster response");
      const data = JSON.parse(match[1]);
      if (data.status === "error" || !data.table) throw Error("Roster unavailable");
      const next = new Map(), ambiguous = new Set();
      (data.table.rows || []).forEach(row => {
        const cells = row.c || [];
        const full = nameKey(cells[0] && cells[0].v);
        const short = String(cells[1] && cells[1].v || "").trim();
        if (!full || !short || full === "FULL NAME" || ambiguous.has(full)) return;
        if (next.has(full) && next.get(full) !== short) {
          next.delete(full); ambiguous.add(full);
        } else next.set(full, short);
      });
      shortNames = next;
      lastSignature = "";
      render();
    } catch (error) {
      console.warn("Ticket short names unavailable; keeping last known names.", error.message);
    } finally { clearTimeout(timeout); }
  }

  // Add columns before paging, with a readable upper limit for TV displays.
  function ticketLayout(count) {
    const width = window.innerWidth;
    const maxColumns = width <= 700 ? 1 : width <= 1100 ? 3 : 4;
    const columns = Math.min(maxColumns, count <= 12 ? 2 : count <= 18 ? 3 : 4);
    const capacity = maxColumns * 6;
    const visible = Math.min(count, capacity);
    return {columns, size:capacity, rows:Math.max(width <= 700 ? 6 : 4, Math.ceil(visible / columns))};
  }
  const ticketRows = d => (Array.isArray(d.tickets) ? d.tickets : [])
    .filter(r => r && r.name && Number(r.sales) >= 2 && Number(r.tickets) > 0)
    .slice().sort((a,b) => b.tickets-a.tickets || b.sales-a.sales || String(a.name).localeCompare(String(b.name), "es"));
  function period(d) {
    const fmt = new Intl.DateTimeFormat("es-MX", {day:"numeric",month:"short",year:"numeric",timeZone:"UTC"});
    const a = new Date(String(d.weeklyStart) + "T00:00:00Z");
    const b = new Date(String(d.weeklyEnd) + "T00:00:00Z");
    return Number.isFinite(a.getTime()) && Number.isFinite(b.getTime()) ? `${fmt.format(a)} — ${fmt.format(b)}` : "23–29 NOV 2026";
  }
  function render() {
    if (view.hidden) return;
    const d = feed.getSnapshot();
    const stale = feed.isStale();
    const list = $("vac-ticket-list");
    if (!d) {
      text("vac-page-label", stale ? "Datos no disponibles" : "Conectando…");
      if (lastSignature !== "empty") { list.textContent = "Esperando datos de Google Sheets…"; lastSignature = "empty"; }
      return;
    }
    const goal = d.goal, sales = d.weeklySales, pct = 100*sales/goal;
    const rows = ticketRows(d), layout = ticketLayout(rows.length), size = layout.size;
    const pages = Math.max(1, Math.ceil(rows.length/size));
    list.style.gridTemplateColumns = `repeat(${layout.columns}, minmax(0, 1fr))`;
    list.style.gridTemplateRows = `repeat(${layout.rows}, minmax(0, 1fr))`;
    list.dataset.compact = String(layout.columns >= 3);
    page = Math.min(page, pages-1);
    text("vac-period", period(d));
    text("vac-count", `${sales} / ${goal}`);
    view.classList.toggle("goal-reached",sales>=goal);
    text("vac-goal-status",sales>=goal?"¡META ALCANZADA!":"VENTAS DEL PISO");
    text("vac-congratulations",sales>=goal
      ? "¡Felicidades, equipo! Superamos la meta. Un aplauso para todos los que ganaron boletos para la rifa de vacaciones."
      : `¡Vamos, equipo! Faltan ${goal-sales} ventas para alcanzar la meta.`);
    $("vac-fill").style.width = Math.max(0,Math.min(100,pct))+"%";
    $("vac-track").setAttribute("aria-valuenow", Math.max(0,Math.min(100,pct)).toFixed(1));
    $("vac-track").setAttribute("aria-valuetext", `${sales} de ${goal} ventas`);
    text("vac-people", rows.length);
    text("vac-ticket-total", d.totalTickets);
    text("vac-page-label", pages > 1 ? `Página ${page+1} / ${pages}` : "Acumulados de la semana");
    const signature = JSON.stringify([page,size,layout.columns,layout.rows,rows]);
    if (lastSignature === signature) return;
    lastSignature = signature;
    list.textContent = "";
    if (!rows.length) { const empty=document.createElement("p");empty.className="vac-empty";empty.textContent="Aún no hay closers con dos ventas.";list.appendChild(empty);return; }
    rows.slice(page*size,(page+1)*size).forEach(r => {
      const entry=document.createElement("div");entry.className="vac-ticket-row";
      const details=document.createElement("div");details.className="vac-ticket-details";
      const name=document.createElement("strong");name.textContent=shortNames.get(nameKey(r.name)) || r.name;name.title=r.name;
      const count=document.createElement("small");count.textContent=`${r.sales} ventas`;
      details.append(name,count);
      const ticket=document.createElement("div");ticket.className="vac-ticket-badge";
      const amount=document.createElement("strong");amount.textContent=r.tickets;
      const word=document.createElement("small");word.textContent=Number(r.tickets)===1?"BOLETO":"BOLETOS";
      ticket.append(amount,word);entry.append(details,ticket);list.appendChild(entry);
    });
  }
  function hide() { view.hidden = true; }
  function show() {
    cashView.show(false);
    today.forEach(el => {el.hidden=true;});
    arena.classList.add("bf-showing");
    view.hidden=false;
    mode.textContent=preview ? "RIFA VACACIONES · SIMULACIÓN · ESPACIO: MANUAL / SIGUIENTE" : "RIFA VACACIONES · LIVE SHEETS · ESPACIO: MANUAL / SIGUIENTE";
    render(); feed.refresh();
  }
  refreshShortNames();
  setInterval(refreshShortNames, 5 * 60 * 1000);
  window.VacationRaffleView=Object.freeze({show,hide,render});
  window.addEventListener("blackfriday:updated", render);
  window.addEventListener("resize", render);
  setInterval(() => {
    if (view.hidden) return;
    const d=feed.getSnapshot(); if (!d) return;
    const pages=Math.max(1,Math.ceil(ticketRows(d).length/ticketLayout(ticketRows(d).length).size));
    if (pages>1) {page=(page+1)%pages;render();}
  },6000);
})();

/* ===== raffle-ready.js ===== */
/* Inline next-raffle portraits. Completion/readiness stays in the Sheets feed. */
(() => {
  "use strict";
  const feed = window.BlackFridayFeed;
  if (!feed) return;
  const lineup = document.getElementById("bf-next-lineup");
  if (!lineup) return;
  const key = value => String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().replace(/\s+/g, " ").toUpperCase();
  const people = new Map();
  let loaded = false, loading = false, retryAt = 0, currentId = "";
  function imageUrl(value) {
    const raw = String(value || "").trim();
    if (!raw) return "";
    try {
      const url = new URL(raw);
      if (!/^https?:$/.test(url.protocol)) return "";
      const id = /^(drive\.google\.com|lh3\.googleusercontent\.com)$/.test(url.hostname)
        ? url.searchParams.get("id") || (url.pathname.match(/\/d\/([^/]+)/) || [])[1] : null;
      return id ? `https://drive.google.com/thumbnail?id=${encodeURIComponent(id)}&sz=w1000` : url.href;
    } catch (_) { return ""; }
  }
  async function loadPeople() {
    if (loading || Date.now() < retryAt) return;
    loading = true;
    const controller = new AbortController(), timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const params = new URLSearchParams({sheet:"AGENT_INFORMATION",headers:"0",tq:"select C,D,N where C is not null",t:String(Date.now())});
      const response = await fetch(`https://docs.google.com/spreadsheets/d/1YTc-LgBdoQYeR1tihnbApF8HDYcvNs1E-aeTn1-cx5k/gviz/tq?${params}`, {cache:"no-store",signal:controller.signal});
      if (!response.ok) throw Error(`Roster HTTP ${response.status}`);
      const match = (await response.text()).match(/setResponse\(([\s\S]*)\);?\s*$/);
      const data = match && JSON.parse(match[1]);
      if (!data || data.status === "error" || !data.table) throw Error("Roster unavailable");
      const next = new Map(), ambiguous = new Set();
      (data.table.rows || []).forEach(row => {
        const c = row.c || [], full = key(c[0] && c[0].v);
        if (!full || full === "FULL NAME" || ambiguous.has(full)) return;
        const person = {name:String(c[1] && c[1].v || "").trim(),photo:imageUrl(c[2] && c[2].v)};
        if (next.has(full) && JSON.stringify(next.get(full)) !== JSON.stringify(person)) {
          next.delete(full); ambiguous.add(full);
        } else next.set(full,person);
      });
      people.clear(); next.forEach((person,name) => people.set(name,person));
      retryAt = Date.now() + 300000;
    } catch (error) { retryAt = Date.now() + 60000; console.warn("Raffle portraits:",error.message); }
    finally { loaded = true; loading = false; clearTimeout(timeout); window.dispatchEvent(new Event("raffle:portraits")); }
  }
  function silhouette(container) {
    container.textContent = "";
    container.innerHTML = '<svg class="rr-silhouette" viewBox="0 0 180 220" role="img" aria-label="Foto no disponible"><circle cx="90" cy="68" r="35" fill="#8a96a5"/><path d="M9 220 V190 Q11 124 90 124 Q169 124 171 190 V220Z" fill="#536173"/></svg>';
  }
  function check() {
    const data = feed.getSnapshot();
    if (!loaded || !data || !data.raffle) return;
    const id = JSON.stringify([data.raffleNumber,data.raffle,data.current,Array.from(people.entries())]);
    if (currentId === id) return;
    currentId = id;
    lineup.querySelectorAll(".rr-photo").forEach(box => { if (window.PortraitFit) window.PortraitFit.clear(box); });
    lineup.textContent = "";
    lineup.dataset.groupSize=data.raffle.groupSize;
    for(let i=0;i<data.raffle.groupSize;i++) {
      const person=data.current[i];
      const profile=person ? people.get(key(person.name)) || {} : {};
      const card=document.createElement("article");card.className="rr-person";
      card.classList.toggle("is-pending",!person);
      const unit=String(person && person.unit || "").toLowerCase();
      card.dataset.unit=["elite","premier","balfer","loyalty"].includes(unit)?unit:"default";
      const photo=document.createElement("div");photo.className="rr-photo";
      const name=document.createElement("h3");name.textContent=person?profile.name || person.name:"Próximo participante";
      const cert=document.createElement("p");cert.textContent=person?person.cert:"Esperando venta";
      card.append(photo,name,cert);lineup.append(card);
      if (profile.photo && window.PortraitFit) window.PortraitFit.mount(photo,profile.photo,name.textContent,silhouette);
      else silhouette(photo);
    }
  }
  window.RafflePortraits=Object.freeze({mount:(container,name)=>{
    const person=people.get(key(name));
    if(person && person.photo && window.PortraitFit) window.PortraitFit.mount(container,person.photo,name,silhouette);
    else silhouette(container);
  }});
  loadPeople().then(check);
  setInterval(()=>loadPeople().then(check),60000);
  window.addEventListener("blackfriday:updated",check);
  window.addEventListener("dashboard:slidechange",check);
})();

/* ===== dashboard-rotation.js ===== */
/* Black Friday: single 10-second screen rotation controller. */
(() => {
  "use strict";
  if (window.DashboardRotation) return;
  const cash = window.BlackFridayView;
  const vacation = window.VacationRaffleView;
  if (!cash || !vacation) {
    console.error("Dashboard rotation: load after both promotion views");
    return;
  }
  const HOLD_MS = 10000;
  let current = "today";
  let deadline = performance.now() + HOLD_MS;
  let wasBusy = false;
  let automatic = true;
  const allowed = () => cash.isUnlocked()
    ? ["today", "black-friday", "vacation"]
    : ["today", "vacation"];
  const visible = id => {
    const el = document.getElementById(id);
    return !!el && !el.hidden;
  };
  const blocked = () => Boolean(
    window.ArenaLiveCelebration ||
    (window.NewSaleOverlay && window.NewSaleOverlay.isActive()) ||
    visible("sale-event") || visible("maintenance")
  );
  function show(requested, animate = true) {
    const target = allowed().includes(requested) ? requested : "today";
    if (target === "vacation") vacation.show();
    else cash.show(target === "black-friday");
    current = target;
    deadline = performance.now() + HOLD_MS;
    window.dispatchEvent(new Event("dashboard:slidechange"));
    if (animate && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const selector = target === "today" ? ".scoreboard, .competition, .activity"
        : target === "vacation" ? "#vacation-view" : "#bf-view";
      document.querySelectorAll(selector).forEach(el => {
        if (typeof el.animate === "function") el.animate([
          { opacity: 0.15, transform: "translateX(18px)" },
          { opacity: 1, transform: "translateX(0)" }
        ], { duration: 280, easing: "ease-out" });
      });
    }
  }
  const mobileNav = document.createElement("nav");
  mobileNav.className = "mobile-slide-nav";
  mobileNav.setAttribute("aria-label", "Cambiar pantalla");
  mobileNav.innerHTML = '<button type="button" aria-label="Pantalla anterior">‹ Anterior</button><span aria-live="polite"></span><button type="button" aria-label="Pantalla siguiente">Siguiente ›</button>';
  document.body.appendChild(mobileNav);
  const navButtons = mobileNav.querySelectorAll("button");
  function updateNav() {
    const names = {today:"Ventas", "black-friday":"Black Friday", vacation:"Vacaciones"};
    mobileNav.querySelector("span").textContent = `${names[current]} · ${automatic ? "Auto" : "Manual"}`;
    navButtons.forEach(button => { button.disabled = blocked(); });
  }
  function manualStep(direction) {
    if (blocked()) return;
    automatic = false;
    const order = allowed();
    show(order[(order.indexOf(current) + direction + order.length) % order.length]);
    updateNav();
  }
  navButtons[0].addEventListener("click", () => manualStep(-1));
  navButtons[1].addEventListener("click", () => manualStep(1));
  window.addEventListener("dashboard:slidechange",updateNav);
  function next() {
    if (blocked()) return;
    const order = allowed();
    show(order[(order.indexOf(current) + 1) % order.length]);
  }
  document.addEventListener("keydown", e => {
    if (e.code !== "Space" || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
    if (e.target && (e.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(e.target.tagName))) return;
    e.preventDefault();
    manualStep(1);
  });
  const requested = new URLSearchParams(location.search).get("slide") || "today";
  show(requested, false);
  setInterval(() => {
    updateNav();
    if (!automatic) return;
    if (blocked()) { wasBusy = true; return; }
    if (wasBusy) {
      wasBusy = false;
      deadline = performance.now() + HOLD_MS;
      return;
    }
    if (!allowed().includes(current)) { show("today"); return; }
    if (performance.now() >= deadline) next();
  }, 200);
  window.DashboardRotation = Object.freeze({
    current: () => current,
    isAutomatic: () => automatic,
    allowed: () => allowed().slice()
  });
})();

  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initializeTheme, {once:true});
  else initializeTheme();
})();
}
