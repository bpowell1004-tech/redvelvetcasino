// Tab routing
$$("button.navbtn").forEach(b=>{
  b.addEventListener("click", ()=>{
    $$("button.navbtn").forEach(x=>x.classList.remove("active"));
    $$(".tab").forEach(t=>t.classList.remove("show"));
    b.classList.add("active");
    $(b.dataset.tab).classList.add("show");
    if(b.dataset.tab==="admin"){ renderLedger(); renderHouse(); }
    if(b.dataset.tab==="lobby"||b.dataset.tab==="observer"){ renderTables(); }
  });
});

// Lobby create/join
$("createTable").onclick = ()=>{
  const game = $("createGame").value;
  const name = ($("createName").value||`Velvet-${game}`);
  const max = Math.max(1, Math.min(10, Number($("createMax").value)||4));
  const id = Math.random().toString(36).slice(2,8).toUpperCase();
  const host = localStorage.getItem("velvet_me") || "Host";
  const table = { id, game, name, max, players:[host], host, stake:null };
  const list = getTables(); list.push(table); setTables(list);
  renderTables();
  launchGame(table);
};

$("joinTable").onclick = ()=>{
  const name = ($("joinPlayer").value||"Guest").trim();
  const id = ($("joinId").value||"").trim().toUpperCase();
  if(!id){ alert("Enter a table ID."); return; }
  const list = getTables();
  const table = list.find(t=>t.id===id);
  if(!table){ alert("No table found."); return; }
  if(table.players.length>=table.max){ alert("Table full."); return; }
  localStorage.setItem("velvet_me", name);
  table.players.push(name);
  setTables(list.map(t=>t.id===id?table:t));
  renderTables();
  launchGame(table);
};

// Live refresh
window.addEventListener("storage", (e)=>{
  if(e.key==="velvet_tables"){ renderTables(); }
  if(e.key==="velvet_ledger"){ renderLedger(); }
});

// Admin
function getHouse(){
  const def = { cut:10, limits:{floor:1000, loft:3000, arena:2000, den:4000} };
  const raw = localStorage.getItem("velvet_house");
  return raw ? JSON.parse(raw) : def;
}
function setHouse(h){ localStorage.setItem("velvet_house", JSON.stringify(h)); }
function renderHouse(){
  const h = getHouse();
  $("houseCut").value = h.cut;
  $("limitFloor").value = h.limits.floor;
  $("limitLoft").value = h.limits.loft;
  $("limitArena").value = h.limits.arena;
  $("limitDen").value = h.limits.den;
}
$("saveHouse").onclick = ()=>{
  const h = getHouse();
  h.cut = Math.max(0, Math.min(25, Number($("houseCut").value)||0));
  h.limits.floor = Math.max(1, Number($("limitFloor").value)||1000);
  h.limits.loft = Math.max(1, Number($("limitLoft").value)||3000);
  h.limits.arena = Math.max(1, Number($("limitArena").value)||2000);
  h.limits.den = Math.max(1, Number($("limitDen").value)||4000);
  setHouse(h);
  alert("House settings saved.");
};

function renderLedger(){
  const data = JSON.parse(localStorage.getItem("velvet_ledger")||"[]");
  $("ledgerOut").textContent = data.join("\n") + (data.length? "\n": "");
}
$("exportLedger").onclick = ()=>{
  const blob = new Blob([$("ledgerOut").textContent||""], {type:"text/plain"});
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "velvet_ledger.txt";
  a.click();
};
$("clearLedger").onclick = ()=>{
  if(!confirm("Clear ledger?")) return;
  localStorage.setItem("velvet_ledger", "[]");
  renderLedger();
};
$("appendLedger").onclick = ()=>{
  const t = $("ledgerEdit").value.trim();
  if(!t) return;
  const now = new Date().toLocaleTimeString();
  const data = JSON.parse(localStorage.getItem("velvet_ledger")||"[]");
  data.push(`${now} — [ADMIN] ${t}`);
  localStorage.setItem("velvet_ledger", JSON.stringify(data));
  $("ledgerEdit").value = "";
  renderLedger();
};

// Games hub
$$(".tile").forEach(tile=> tile.addEventListener("click", ()=> mountQuick(tile.dataset.game)) );