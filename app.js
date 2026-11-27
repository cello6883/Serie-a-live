const matchesNode=document.querySelector("#matches");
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
async function loadMatches(){
  try{
    const response=await fetch("./data.json? t="+Date.now(),{cache:"no-store"});
    if(!response.ok)throw new Error("Feed non ancora pubblicato");
    const payload=await response.json();
    if(!Array.isArray(payload.matches))throw new Error("Formato dati non valido");
    stateNode.textContent="Aggiornato "+(payload.updatedAt?new Date(payload.updatedAt).toLocaleTimeString("it-IT",{hour:"2-digit",minute:"2-digit"}):"");
    renderMatches(payload.matches);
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
