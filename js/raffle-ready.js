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
