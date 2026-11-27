const matchesNode=document.querySelector("#matches");
const standingsNode=document.querySelector("#standings");
const stateNode=document.querySelector("#connection-state");
const notifyButton=document.querySelector("#notify-button");
function renderMatches(matches){
  if(!matches.length){
    matchesNode.innerHTML='<div class="empty-state"><span class="ball">⚽</span><h3>Nessuna partita oggi</h3><p>Non risultano partite di Serie A nel calendario di oggi.</p></div>';
    return;
  }
  matchesNode.replaceChildren(...matches.map(match=>{
    const card=document.createElement("article");card.className="match-card";
    const home=document.createElement("div");home.className="team";home.textContent=match.home||"Casa";
    const score=document.createElement("div");score.className="score";score.textContent=match.score||"–";
    const away=document.createElement("div");away.className="team";away.textContent=match.away||"Trasferta";
    const meta=document.createElement("div");meta.className="match-meta";
    const eventText=Array.isArray(match.events)?match.events.join(" · "):"";
    meta.textContent=[match.status,eventText].filter(Boolean).join(" · ");
    card.append(home,score,away,meta);return card;
  }));
}
function renderStandings(rows){
  if(!Array.isArray(rows)||!rows.length){
    standingsNode.textContent="Classifica non ancora disponibile.";
    return;
  }
  const table=document.createElement("table");table.className="standings-table";
  const thead=document.createElement("thead"),headRow=document.createElement("tr");
  ["#","Squadra","PG","V","N","P","GF","GS","DR","Pt"].forEach(label=>{
    const th=document.createElement("th");th.textContent=label;headRow.append(th);
  });
  thead.append(headRow);table.append(thead);
  const tbody=document.createElement("tbody");
  rows.forEach(row=>{
    const tr=document.createElement("tr");
    [row.position,row.team,row.played,row.wins,row.draws,row.losses,row.goalsFor,row.goalsAgainst,row.goalDifference,row.points].forEach((value,index)=>{
      const td=document.createElement("td");td.textContent=value??"–";
      if(index===0)td.className="rank";
      if(index===1)td.className="club-name";
      if(index===9)td.className="points";
      tr.append(td);
    });
    tbody.append(tr);
  });
  table.append(tbody);standingsNode.replaceChildren(table);
}
async function loadMatches(){
  try{
    const response=await fetch("./data.json?t="+Date.now(),{cache:"no-store"});
    if(!response.ok)throw new Error("Feed non ancora pubblicato");
    const payload=await response.json();
    if(!Array.isArray(payload.matches))throw new Error("Formato dati non valido");
    stateNode.textContent="Aggiornato "+(payload.updatedAt?new Date(payload.updatedAt).toLocaleTimeString("it-IT",{hour:"2-digit",minute:"2-digit"}):"");
    renderMatches(payload.matches);
    renderStandings(payload.standings);
  }catch(error){stateNode.textContent="In attesa del primo aggiornamento";}
}
notifyButton.addEventListener("click",async()=>{
  if(!("Notification"in window)){notifyButton.textContent="Non supportate";return;}
  const permission=await Notification.requestPermission();
  notifyButton.textContent=permission==="granted"?"Notifiche autorizzate":"Notifiche non attive";
  notifyButton.disabled=permission==="granted";
});
if("serviceWorker"in navigator){window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));}
loadMatches();setInterval(loadMatches,60000);
