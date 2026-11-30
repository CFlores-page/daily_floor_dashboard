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
