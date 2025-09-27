// Helpers
const $$ = (q, el=document)=> Array.from(el.querySelectorAll(q));
const $ = (id)=> document.getElementById(id);
function rnd(n){ return Math.floor(Math.random()*n); }
function capFmt(n){ return `${n} Caps`; }
function logLedger(line){
  const now = new Date().toLocaleTimeString();
  const data = JSON.parse(localStorage.getItem("velvet_ledger")||"[]");
  data.push(`${now} — ${line}`);
  localStorage.setItem("velvet_ledger", JSON.stringify(data));
  const out = $("ledgerOut"); if(out) out.textContent = data.join("\n") + "\n";
}
function getHouse(){
  const def = { cut:10, limits:{floor:1000, loft:3000, arena:2000, den:4000} };
  const raw = localStorage.getItem("velvet_house");
  return raw ? JSON.parse(raw) : def;
}
function skim(amount){
  const cut = Math.floor(amount * (getHouse().cut||0) / 100);
  return { payout: amount - cut, cut };
}

// Tables
function getTables(){ return JSON.parse(localStorage.getItem("velvet_tables")||"[]"); }
function setTables(t){ localStorage.setItem("velvet_tables", JSON.stringify(t)); }
function newId(){ return Math.random().toString(36).slice(2,8).toUpperCase(); }

function renderTables(){
  const list = getTables();
  const makeCard = (t)=>{
    const div = document.createElement("div");
    div.className = "tablecard";
    div.innerHTML = `<h4>${t.name} — ${t.game}</h4>
      <div class="meta">ID: <b>${t.id}</b> • Players: ${t.players.length}/${t.max}</div>
      <div class="meta">Stake: ${t.stake||"—"} • Host: ${t.host||"—"}</div>
      <div class="row">
        <button data-act="join" data-id="${t.id}">Join</button>
        <button data-act="spectate" data-id="${t.id}">Spectate</button>
        ${t.host===localStorage.getItem("velvet_me")?`<button data-act="close" data-id="${t.id}">Close</button>`:""}
      </div>`;
    return div;
  };
  const containers = [ $("tables"), $("observerList") ];
  containers.forEach(c=>{
    if(!c) return;
    c.innerHTML = "";
    list.forEach(t => c.appendChild(makeCard(t)));
    c.onclick = (ev)=>{
      const btn = ev.target.closest("button"); if(!btn) return;
      const id = btn.dataset.id, act = btn.dataset.act;
      const table = getTables().find(x=>x.id===id);
      if(!table) return;
      if(act==="join"){
        const name = prompt("Enter your Operator name:")||"Guest";
        localStorage.setItem("velvet_me", name);
        if(table.players.length >= table.max){ alert("Table full."); return; }
        table.players.push(name);
        setTables(getTables().map(x=>x.id===id?table:x));
        launchGame(table);
      } else if(act==="spectate"){
        launchGame(table, true);
      } else if(act==="close"){
        setTables(getTables().filter(x=>x.id!==id));
        renderTables();
      }
    };
  });
}

function launchGame(table, spectate=false){
  $$("button.navbtn").forEach(b=>b.classList.remove("active"));
  $$(".tab").forEach(t=>t.classList.remove("show"));
  document.querySelector('button.navbtn[data-tab="games"]').classList.add("active");
  $("games").classList.add("show");
  const mount = $("quickMount"); mount.innerHTML = "";
  const fn = GAME_RENDERERS[table.game];
  if(!fn){ mount.innerHTML = `<p>Game not implemented.</p>`; return; }
  fn(mount, table, spectate);
}

function mountQuick(gameName){
  const table = { id:newId(), game:gameName, name:`Local-${gameName}`, max:4, players:[], host:"Local", stake:null };
  launchGame(table, false);
}

// --------- GAME RENDERERS ---------
const GAME_RENDERERS = {
  "Roulette": (el, table)=>{
    el.innerHTML = `<div class="gamebox">
      <h3>Roulette — ${table.name}</h3>
      <div class="row">
        <label>Bet (0–36 / red / black / even / odd) <input id="rChoice"></label>
        <label>Wager (≤ ${getHouse().limits.floor}) <input id="rBet" type="number" value="100"></label>
        <button id="rSpin">Spin</button>
      </div>
      <div class="out" id="rOut"></div>
    </div>`;
    $("rSpin").onclick = ()=>{
      const choice = ($("rChoice").value||"").trim().toLowerCase();
      const bet = Number($("rBet").value)||0;
      if(bet<=0 || bet>getHouse().limits.floor){ alert("Invalid wager."); return; }
      const n = Math.floor(Math.random()*37);
      const redSet = [1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36];
      const color = (n===0) ? "green" : (redSet.includes(n) ? "red" : "black");
      let win = 0;
      if(!isNaN(Number(choice))){ if(Number(choice)===n) win = bet*35; }
      else if(["red","black"].includes(choice)){ if(choice===color && n!==0) win = bet*2; }
      else if(["even","odd"].includes(choice)){ if(n!==0 && ((choice==="even"&&n%2===0)||(choice==="odd"&&n%2===1))) win = bet*2; }
      let msg = `Spin: ${n} (${color}). `;
      if(win>0){ const {payout,cut} = skim(win); msg += `Win ${capFmt(win)} → Paid ${capFmt(payout)} (house ${capFmt(cut)}).`; logLedger(`Roulette | win ${win} paid ${payout} cut ${cut}`); }
      else { msg += `Lose ${capFmt(bet)}.`; logLedger(`Roulette | lose ${bet}`); }
      $("rOut").textContent = msg;
    };
  },

  "Blackjack": (el, table)=>{
    el.innerHTML = `<div class="gamebox">
      <h3>Blackjack — ${table.name}</h3>
      <div class="row">
        <label>Wager (≤ ${getHouse().limits.loft}) <input id="bjBet" type="number" value="200"></label>
        <button id="bjDeal">Deal</button>
        <button id="bjHit" disabled>Hit</button>
        <button id="bjStand" disabled>Stand</button>
        <button id="bjDouble" disabled>Double</button>
      </div>
      <div class="row">
        <div><h4>Dealer</h4><div id="bjDealer" class="cards"></div><div id="bjDTotal"></div></div>
        <div><h4>Player</h4><div id="bjPlayer" class="cards"></div><div id="bjPTotal"></div></div>
      </div>
      <div class="out" id="bjOut"></div>
    </div>`;
    const deck = ()=>{
      const ranks=["A","2","3","4","5","6","7","8","9","10","J","Q","K"];
      const suits=["♠","♥","♦","♣"]; const d=[];
      for(let i=0;i<6;i++) for(const r of ranks) for(const s of suits) d.push({r,s});
      for(let i=d.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [d[i],d[j]]=[d[j],d[i]]; }
      return d;
    };
    let shoe = deck(); const draw=()=> shoe.pop();
    const val = (r)=> r==="A"?11:(["K","Q","J"].includes(r)?10:Number(r));
    const total = (h)=>{ let t=h.reduce((a,c)=>a+val(c.r),0), ac=h.filter(c=>c.r==="A").length; while(t>21&&ac>0){t-=10;ac--} return t; };
    const pretty = (c)=>{ const d=document.createElement("div"); d.className="card "+(("♥♦".includes(c.s))?"red":"black"); d.textContent = c.r+c.s; return d; };
    let handP=[], handD=[], bet=0, done=false, doubled=false;
    function revealDealer(){ $("bjDealer").innerHTML=""; handD.forEach(c=>$("bjDealer").appendChild(pretty(c))); $("bjDTotal").textContent = "Total: "+total(handD); }
    function deal(){
      handP=[]; handD=[]; done=false; doubled=false; $("bjPlayer").innerHTML=""; $("bjDealer").innerHTML="";
      bet = Number($("bjBet").value)||0;
      if(bet<=0 || bet>getHouse().limits.loft){ alert("Invalid wager."); return; }
      handP.push(draw(), draw()); handD.push(draw(), draw());
      handP.forEach(c=>$("bjPlayer").appendChild(pretty(c)));
      $("bjPTotal").textContent = "Total: "+total(handP);
      $("bjDealer").appendChild(pretty(handD[0])); $("bjDealer").appendChild((()=>{const d=document.createElement("div"); d.className="card"; d.textContent="🂠"; return d;})());
      $("bjDTotal").textContent = "Upcard: ?";
      $("bjHit").disabled=$("bjStand").disabled=false; $("bjDouble").disabled=false;
      $("bjOut").textContent = "Your move.";
      const pT=total(handP), dT=total(handD);
      if(pT===21 || dT===21){ revealDealer(); resolve(true); }
    }
    function resolve(natural=false){
      $("bjHit").disabled=$("bjStand").disabled=$("bjDouble").disabled=true; done=true;
      const pT=total(handP), dT=total(handD);
      let wager = bet; if(doubled) wager *= 2;
      const pBJ = (handP.length===2 && pT===21);
      const dBJ = (handD.length===2 && dT===21);
      let msg="";
      if(pBJ && !dBJ){ const win=Math.floor(wager*2.5); const {payout,cut}=skim(win); msg=`Blackjack! Paid ${capFmt(payout)} (cut ${capFmt(cut)}).`; logLedger(`BJ | win ${win} paid ${payout} cut ${cut}`); }
      else if(dBJ && !pBJ){ msg=`Dealer BJ. Lose ${capFmt(bet)}.`; logLedger(`BJ | lose ${bet}`); }
      else if(pT>21){ msg=`Bust. Lose ${capFmt(bet)}.`; logLedger(`BJ | bust lose ${bet}`); }
      else if(dT>21 || pT>dT){ const win=wager*2; const {payout,cut}=skim(win); msg=`Win. Paid ${capFmt(payout)} (cut ${capFmt(cut)}).`; logLedger(`BJ | win ${win} paid ${payout} cut ${cut}`); }
      else if(pT<dT){ msg=`Dealer wins. Lose ${capFmt(bet)}.`; logLedger(`BJ | dealer win, lose ${bet}`); }
      else { msg=`Push. Wager returned.`; logLedger(`BJ | push ${bet}`); }
      $("bjOut").textContent = msg;
    }
    $("bjDeal").onclick = deal;
    $("bjHit").onclick = ()=>{ if(done) return; handP.push(draw()); $("bjPlayer").appendChild(pretty(handP.at(-1))); $("bjPTotal").textContent="Total: "+total(handP); $("bjDouble").disabled=true; if(total(handP)>21){ revealDealer(); resolve(); } };
    $("bjStand").onclick = ()=>{ if(done) return; revealDealer(); while(total(handD)<17){ handD.push(draw()); $("bjDealer").appendChild(pretty(handD.at(-1))); } resolve(); };
    $("bjDouble").onclick = ()=>{ if(done) return; doubled=true; handP.push(draw()); $("bjPlayer").appendChild(pretty(handP.at(-1))); $("bjPTotal").textContent="Total: "+total(handP); revealDealer(); while(total(handD)<17){ handD.push(draw()); $("bjDealer").appendChild(pretty(handD.at(-1))); } resolve(); };
  },

  "Baccarat": (el, table)=>{
    el.innerHTML = `<div class="gamebox">
      <h3>Baccarat — ${table.name}</h3>
      <div class="row">
        <label>Bet On <select id="bacSide"><option>Player</option><option>Banker</option><option>Tie</option></select></label>
        <label>Wager (≤ ${getHouse().limits.loft}) <input id="bacBet" type="number" value="200"></label>
        <button id="bacDeal">Deal</button>
      </div>
      <div class="out" id="bacOut"></div>
    </div>`;
    function draw(){ const r=[1,2,3,4,5,6,7,8,9,0][rnd(10)]; return r; }
    function total(h){ return h.reduce((a,b)=>a+b,0)%10; }
    $("bacDeal").onclick = ()=>{
      const bet = Number($("bacBet").value)||0; if(bet<=0||bet>getHouse().limits.loft){ alert("Invalid wager."); return; }
      let P=[draw(),draw()], B=[draw(),draw()];
      let pt=total(P), bt=total(B);
      if(pt<=5) P.push(draw()); pt=total(P);
      if(bt<=5) B.push(draw()); bt=total(B);
      let side = $("bacSide").value, msg=`Player ${pt} vs Banker ${bt}. `;
      if(pt>bt && side==="Player"){ const win=bet*2; const {payout,cut}=skim(win); msg+=`Player wins. Paid ${capFmt(payout)} (cut ${capFmt(cut)}).`; logLedger(`Baccarat | Player win ${win} paid ${payout} cut ${cut}`); }
      else if(bt>pt && side==="Banker"){ const win=Math.floor(bet*1.95); const {payout,cut}=skim(win); msg+=`Banker wins. Paid ${capFmt(payout)} (cut ${capFmt(cut)}).`; logLedger(`Baccarat | Banker win ${win} paid ${payout} cut ${cut}`); }
      else if(pt===bt && side==="Tie"){ const win=bet*9; const {payout,cut}=skim(win); msg+=`Tie win. Paid ${capFmt(payout)} (cut ${capFmt(cut)}).`; logLedger(`Baccarat | Tie win ${win} paid ${payout} cut ${cut}`); }
      else { msg+=`Lose ${capFmt(bet)}.`; logLedger(`Baccarat | lose ${bet}`); }
      $("bacOut").textContent = msg;
    };
  },

  "Dice Duel": (el, table)=>{
    el.innerHTML = `<div class="gamebox">
      <h3>Dice Duel — ${table.name}</h3>
      <label>Wager (≤ ${getHouse().limits.floor}) <input id="ddBet" type="number" value="100"></label>
      <button id="ddRoll">Roll</button>
      <div class="out" id="ddOut"></div>
    </div>`;
    $("ddRoll").onclick = ()=>{
      const bet=Number($("ddBet").value)||0; if(bet<=0||bet>getHouse().limits.floor){ alert("Invalid wager."); return; }
      const p = 1+rnd(6), h = 1+rnd(6);
      let msg=`You ${p} vs House ${h}. `;
      if(p>h){ const {payout,cut}=skim(bet*2); msg+=`Win. Paid ${capFmt(payout)} (cut ${capFmt(cut)}).`; logLedger(`Dice | win ${bet*2} paid ${payout} cut ${cut}`); }
      else if(p<h){ msg+=`Lose ${capFmt(bet)}.`; logLedger(`Dice | lose ${bet}`); }
      else { msg+=`Push.`; logLedger(`Dice | push ${bet}`); }
      $("ddOut").textContent=msg;
    };
  },

  "High–Low": (el, table)=>{
    el.innerHTML = `<div class="gamebox">
      <h3>High–Low — ${table.name}</h3>
      <label>Wager (≤ ${getHouse().limits.floor}) <input id="hlBet" type="number" value="100"></label>
      <button id="hlDraw">Draw</button>
      <button id="hlHigher" disabled>Higher</button>
      <button id="hlLower" disabled>Lower</button>
      <div class="out" id="hlOut"></div>
    </div>`;
    let cur=null;
    $("hlDraw").onclick = ()=>{
      const bet=Number($("hlBet").value)||0; if(bet<=0||bet>getHouse().limits.floor){ alert("Invalid wager."); return; }
      cur={ bet, card:1+rnd(13) }; $("hlOut").textContent=`Card: ${cur.card}. Guess.`;
      $("hlHigher").disabled=$("hlLower").disabled=false;
    };
    function resolve(guessHigher){
      if(!cur) return;
      const next=1+rnd(13);
      let msg=`Next: ${next}. `;
      if((guessHigher && next>cur.card) || (!guessHigher && next<cur.card)){
        const {payout,cut}=skim(cur.bet*2); msg+=`Win. Paid ${capFmt(payout)} (cut ${capFmt(cut)}).`; logLedger(`HighLow | win ${cur.bet*2} paid ${payout} cut ${cut}`);
      } else if(next===cur.card){
        msg+=`Push.`; logLedger(`HighLow | push ${cur.bet}`);
      } else {
        msg+=`Lose ${capFmt(cur.bet)}.`; logLedger(`HighLow | lose ${cur.bet}`);
      }
      $("hlOut").textContent=msg; cur=null;
      $("hlHigher").disabled=$("hlLower").disabled=true;
    }
    $("hlHigher").onclick = ()=>resolve(true);
    $("hlLower").onclick = ()=>resolve(false);
  },

  "Slots": (el, table)=>{
    el.innerHTML = `<div class="gamebox">
      <h3>Slots — ${table.name}</h3>
      <label>Wager (≤ ${getHouse().limits.floor}) <input id="sBet" type="number" value="100"></label>
      <button id="sSpin">Spin</button>
      <div class="out" id="sOut"></div>
    </div>`;
    $("sSpin").onclick = ()=>{
      const bet=Number($("sBet").value)||0; if(bet<=0||bet>getHouse().limits.floor){ alert("Invalid wager."); return; }
      const sy=["💀","🍒","⭐","7️⃣","💎"]; const r=[0,0,0].map(()=>sy[rnd(sy.length)]);
      let msg=`${r.join(" | ")} — `, win=0;
      if(r[0]===r[1] && r[1]===r[2]) win=bet*10; else if(new Set(r).size<=2) win=bet*2;
      if(win>0){ const {payout,cut}=skim(win); msg+=`Win ${capFmt(win)} → Paid ${capFmt(payout)} (cut ${capFmt(cut)}).`; logLedger(`Slots | win ${win} paid ${payout} cut ${cut}`); }
      else { msg+=`Lose ${capFmt(bet)}.`; logLedger(`Slots | lose ${bet}`); }
      $("sOut").textContent=msg;
    };
  },

  "Video Poker": (el, table)=>{
    el.innerHTML = `<div class="gamebox">
      <h3>Video Poker — ${table.name}</h3>
      <label>Wager (≤ ${getHouse().limits.loft}) <input id="vpBet" type="number" value="200"></label>
      <button id="vpDeal">Deal</button>
      <button id="vpDraw" disabled>Draw</button>
      <div class="cards" id="vpCards"></div>
      <div class="out" id="vpOut"></div>
    </div>`;
    const ranks=["A","K","Q","J","10","9","8","7","6","5","4","3","2"];
    const suits=["♠","♥","♦","♣"];
    const deck=()=>{ const d=[]; for(const r of ranks) for(const s of suits) d.push({r,s}); for(let i=d.length-1;i>0;i--){const j=rnd(i+1); [d[i],d[j]]=[d[j],d[i]];} return d; };
    let d=null, hand=[], held=[false,false,false,false,false], bet=0;
    function evalHand(h){
      const ord={"2":2,"3":3,"4":4,"5":5,"6":6,"7":7,"8":8,"9":9,"10":10,"J":11,"Q":12,"K":13,"A":14};
      const counts={}, suitsC={}; h.forEach(c=>{counts[c.r]=(counts[c.r]||0)+1; suitsC[c.s]=(suitsC[c.s]||0)+1;});
      const nums = h.map(c=>ord[c.r]).sort((a,b)=>a-b);
      let isStraight=true; for(let i=1;i<nums.length;i++){ if(nums[i]-nums[i-1]!==1){ isStraight=false; break; } }
      const flush = Object.values(suitsC).some(v=>v===5);
      const freq = Object.values(counts).sort((a,b)=>b-a).join("-");
      if(isStraight && flush) return {mult:50,name:"Straight Flush"};
      if(freq==="4-1") return {mult:25,name:"Four of a Kind"};
      if(freq==="3-2") return {mult:9,name:"Full House"};
      if(flush) return {mult:6,name:"Flush"};
      if(isStraight) return {mult:4,name:"Straight"};
      if(freq==="3-1-1") return {mult:3,name:"Three of a Kind"};
      if(freq==="2-2-1") return {mult:2,name:"Two Pair"};
      if(freq==="2-1-1-1"){
        const pairRank = Object.entries(counts).find(([r,c])=>c===2)[0];
        if(["J","Q","K","A"].includes(pairRank)) return {mult:1,name:"Jacks or Better"};
      }
      return {mult:0,name:"No Win"};
    }
    function render(){
      const box=$("vpCards"); box.innerHTML="";
      hand.forEach((c,i)=>{
        const el=document.createElement("div");
        el.className="card "+(("♥♦".includes(c.s))?"red":"black");
        el.textContent = c.r+c.s;
        el.style.outline = held[i] ? "2px solid #52ffa1" : "none";
        el.style.cursor="pointer";
        el.onclick = ()=>{ held[i]=!held[i]; render(); };
        box.appendChild(el);
      });
    }
    $("vpDeal").onclick = ()=>{
      bet = Number($("vpBet").value)||0; if(bet<=0||bet>getHouse().limits.loft){ alert("Invalid wager."); return; }
      d=deck(); hand=[d.pop(),d.pop(),d.pop(),d.pop(),d.pop()]; held=[false,false,false,false,false];
      render(); $("vpOut").textContent="Select cards to hold, then Draw."; $("vpDraw").disabled=false;
    };
    $("vpDraw").onclick = ()=>{
      for(let i=0;i<5;i++){ if(!held[i]) hand[i]=d.pop(); }
      render(); $("vpDraw").disabled=true;
      const res = evalHand(hand);
      if(res.mult>0){ const win = bet*(res.mult); const {payout,cut}=skim(win); $("vpOut").textContent = `${res.name}! Paid ${capFmt(payout)} (cut ${capFmt(cut)}).`; logLedger(`VideoPoker | ${res.name} win ${win} paid ${payout} cut ${cut}`); }
      else { $("vpOut").textContent = `No Win. Lose ${capFmt(bet)}.`; logLedger(`VideoPoker | lose ${bet}`); }
    };
  },

  "Keno": (el, table)=>{
    el.innerHTML = `<div class="gamebox">
      <h3>Keno — ${table.name}</h3>
      <label>Pick up to 10 numbers (1–40) separated by commas <input id="kNums" placeholder="e.g., 3,7,12"></label>
      <label>Wager (≤ ${getHouse().limits.floor}) <input id="kBet" type="number" value="50"></label>
      <button id="kDraw">Draw</button>
      <div class="out" id="kOut"></div>
    </div>`;
    $("kDraw").onclick = ()=>{
      const picks = ($("kNums").value||"").split(",").map(s=>Number(s.trim())).filter(n=>n>=1&&n<=40);
      const bet = Number($("kBet").value)||0; if(bet<=0||bet>getHouse().limits.floor){ alert("Invalid wager."); return; }
      if(picks.length===0 || picks.length>10){ alert("Pick 1–10 numbers."); return; }
      const draw = new Set(); while(draw.size<10){ draw.add(1+rnd(40)); }
      const hits = picks.filter(n=>draw.has(n)).length;
      let mult = hits; if(picks.length>=6 && hits>=6) mult += 4;
      const win = bet*mult;
      let msg = `Draw: ${Array.from(draw).join(", ")}. Hits: ${hits}. `;
      if(win>0){ const {payout,cut}=skim(win); msg+=`Win ${capFmt(win)} → Paid ${capFmt(payout)} (cut ${capFmt(cut)}).`; logLedger(`Keno | win ${win} paid ${payout} cut ${cut}`); }
      else { msg+=`Lose ${capFmt(bet)}.`; logLedger(`Keno | lose ${bet}`); }
      $("kOut").textContent = msg;
    };
  },

  "War": (el, table)=>{
    el.innerHTML = `<div class="gamebox">
      <h3>War — ${table.name}</h3>
      <label>Wager (≤ ${getHouse().limits.floor}) <input id="wBet" type="number" value="100"></label>
      <button id="wDraw">Draw</button>
      <div class="out" id="wOut"></div>
    </div>`;
    $("wDraw").onclick = ()=>{
      const bet=Number($("wBet").value)||0; if(bet<=0||bet>getHouse().limits.floor){ alert("Invalid wager."); return; }
      const p=2+rnd(13), h=2+rnd(13);
      let msg=`You ${p} vs House ${h}. `;
      if(p>h){ const {payout,cut}=skim(bet*2); msg+=`Win. Paid ${capFmt(payout)} (cut ${capFmt(cut)}).`; logLedger(`War | win ${bet*2} paid ${payout} cut ${cut}`); }
      else if(p<h){ msg+=`Lose ${capFmt(bet)}.`; logLedger(`War | lose ${bet}`); }
      else { msg+=`Push.`; logLedger(`War | push ${bet}`); }
      $("wOut").textContent=msg;
    };
  },

  "Wheel of Fate": (el, table)=>{
    el.innerHTML = `<div class="gamebox">
      <h3>Wheel of Fate — ${table.name}</h3>
      <label>Pick (2x,3x,5x,10x) <select id="wfPick"><option>2x</option><option>3x</option><option>5x</option><option>10x</option></select></label>
      <label>Wager (≤ ${getHouse().limits.floor}) <input id="wfBet" type="number" value="100"></label>
      <button id="wfSpin">Spin</button>
      <div class="out" id="wfOut"></div>
    </div>`;
    $("wfSpin").onclick = ()=>{
      const bet=Number($("wfBet").value)||0; if(bet<=0||bet>getHouse().limits.floor){ alert("Invalid wager."); return; }
      const sectors=["2x","2x","2x","3x","3x","5x","10x"];
      const res = sectors[rnd(sectors.length)];
      let msg = `Wheel: ${res}. `;
      const mult = Number(res.replace("x",""));
      if(res===$("wfPick").value){ const {payout,cut}=skim(bet*mult*2); msg+=`Win. Paid ${capFmt(payout)} (cut ${capFmt(cut)}).`; logLedger(`Wheel | ${res} win ${bet*mult*2} paid ${payout} cut ${cut}`); }
      else { msg+=`Lose ${capFmt(bet)}.`; logLedger(`Wheel | lose ${bet}`); }
      $("wfOut").textContent=msg;
    };
  },

  "Fight Bets": (el, table)=>{
    el.innerHTML = `<div class="gamebox">
      <h3>Fight Bets — ${table.name}</h3>
      <label>Fighter A <input id="fa" placeholder="Name"></label>
      <label>Fighter B <input id="fb" placeholder="Name"></label>
      <label>Wager (≤ ${getHouse().limits.arena}) <input id="fBet" type="number" value="200"></label>
      <button id="fStart">Start</button>
      <div class="out" id="fOut"></div>
    </div>`;
    $("fStart").onclick = ()=>{
      const bet=Number($("fBet").value)||0; if(bet<=0||bet>getHouse().limits.arena){ alert("Invalid wager."); return; }
      const a=($("fa").value||"A"), b=($("fb").value||"B");
      const win = Math.random()<0.5 ? a : b;
      const {payout,cut} = skim(bet*2);
      $("fOut").textContent = `Winner: ${win}. Paid ${capFmt(payout)} (cut ${capFmt(cut)}).`;
      logLedger(`Fight | ${win} paid ${payout} cut ${cut}`);
    };
  }
};

