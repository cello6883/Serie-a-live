const matchesNode=document.querySelector("#matches");
const standingsNode=document.querySelector("#standings");
const stateNode=document.querySelector("#connection-state");
const notifyButton=document.querySelector("#notify-button");
const liveNode=document.querySelector("#live-matches");
const liveStateNode=document.querySelector("#live-state");

const SPORT_URL="https://sportscore.com/api/widget/matches/?sport=football&limit=50&src=serie-a-live";
function renderMatches(matches){
  if(!matches.length){matchesNode.innerHTML='<div class="empty-state"><span class="ball">⚽</span><h3>Nessuna partita oggi</h3><p>Non risultano partite di Serie A nel calendario di oggi.</p></div>';return;}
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
  if(!Array.isArray(rows)||!rows.length){standingsNode.textContent="Classifica non ancora disponibile.";return;}
  const table=document.createElement("table");table.className="standings-table";
  const thead=document.createElement("thead"),headRow=document.createElement("tr");
  ["#","Squadra","PG","V","N","P","GF","GS","DR","Pt"].forEach(label=>{const th=document.createElement("th");th.textContent=label;headRow.append(th);});
  thead.append(headRow);table.append(thead);const tbody=document.createElement("tbody");
  rows.forEach(row=>{const tr=document.createElement("tr");[row.position,row.team,row.played,row.wins,row.draws,row.losses,row.goalsFor,row.goalsAgainst,row.goalDifference,row.points].forEach((value,index)=>{const td=document.createElement("td");td.textContent=value??"–";if(index===0)td.className="rank";if(index===1)td.className="club-name";if(index===9)td.className="points";tr.append(td);});tbody.append(tr);});
  table.append(tbody);standingsNode.replaceChildren(table);
}
function getPath(obj,paths){for(const path of paths){const value=path.split(".").reduce((v,k)=>v?.[k],obj);if(value!==undefined&&value!==null&&value!=="")return value;}return null;}
function teamName(v){return typeof v==="string"?v:(v?.name||v?.short_name||v?.title||"");}
function scoreText(m){const home=getPath(m,["home_score","scores.home","score.home","homeScore"]),away=getPath(m,["away_score","scores.away","score.away","awayScore"]);return home!==null&&away!==null?home+" - "+away:"vs";}
const SERIE_A_SLUG="4zp5rzghp5q82w1";
function norm(v){return String(v??"").normalize("NFD").replace(/[\\u0300-\\u036f]/g,"").trim().toLowerCase();}
function isSerieA(m){
 const slug=getPath(m,["competition.slug","league.slug","tournament.slug","competition_slug","league_slug","tournament_slug"])||"";
 const name=getPath(m,["competition.name","league.name","tournament.name","competition.title","league.title","competition_name","league_name","tournament_name"])||"";
 const country=getPath(m,["competition.country.name","league.country.name","tournament.country.name","country.name","competition.country.code","league.country.code","country.code","competition.country.iso_code","league.country.iso_code","country.iso_code","country_name","competition_country","league_country"])||"";
 const c=norm(country),n=norm(name);
 if(c && !["italy","italia","ita"].includes(c)) return false;
 if(String(slug)===SERIE_A_SLUG) return true;
 return n==="italian serie a" || (n==="serie a" && ["italy","italia","ita"].includes(c));
}
function extractFixtures(payload){
 const candidates=[payload?.matches,payload?.fixtures,payload?.data?.matches,payload?.data?.fixtures,payload?.data,payload?.results];
 return candidates.find(Array.isArray)||[];
}
function flattenEvents(value,out=[]){if(!value||typeof value!=="object")return out;if(Array.isArray(value)){for(const x of value)flattenEvents(x,out);return out;}for(const [k,v] of Object.entries(value)){if(["events","timeline","incidents","match_events"].includes(k.toLowerCase())&&Array.isArray(v))out.push(...v);else if(v&&typeof v==="object")flattenEvents(v,out);}return out;}
function eventId(e){return String(getPath(e,["id","event_id","uid"])||[e.type,e.minute,e.player?.name,e.player_name,e.time].filter(Boolean).join("-"));}
function eventText(e){return [e.minute?e.minute+"'":e.time||"",e.type||e.event_type||e.detail||"Evento",teamName(e.player)||e.player_name||e.scorer?.name||""].filter(Boolean).join(" · ");}
async function checkGoals(match){
  const slug=getPath(match,["slug","match_slug","url_slug"]);if(!slug)return;
  try{
    const r=await fetch("https://sportscore.com/api/widget/match/?sport=football&slug="+encodeURIComponent(slug),{cache:"no-store"});
    if(!r.ok)return;const detail=await r.json();const events=flattenEvents(detail);
    const key="serie-a-live-events-"+slug;let seen=[];try{seen=JSON.parse(localStorage.getItem(key)||"[]");}catch{}
    const current=events.map(eventId);const goals=events.filter(e=>/goal|penalty scored|own goal/i.test(String(e.type||e.event_type||e.detail||"")));
    if(seen.length){for(const goal of goals){const id=eventId(goal);if(!seen.includes(id)&&"Notification"in window&&Notification.permission==="granted"){new Notification("⚽ Gol in Serie A",{body:eventText(goal),icon:"./icons/icon.svg"});}}}
    localStorage.setItem(key,JSON.stringify(current.slice(-100)));
  }catch(e){console.warn("Dettagli live non disponibili",e);}
}
async function loadLive(){
  liveStateNode.textContent="Contatto SportScore…";
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),12000);
  try{
    const response=await fetch(SPORT_URL,{cache:"no-store",signal:controller.signal});
    if(!response.ok)throw new Error("Risposta HTTP "+response.status);
    const payload=await response.json();
    const all=Array.isArray(payload?.matches)?payload.matches:(Array.isArray(payload)?payload:[]);
    const serie=all.filter(isSerieA);
    liveNode.replaceChildren();
    if(!serie.length){
      liveNode.innerHTML='<div class="empty-state"><h3>Nessuna partita di Serie A in diretta</h3><p>Il servizio risponde, ma al momento non segnala partite di Serie A.</p></div>';
    }else serie.forEach(m=>{
      const card=document.createElement("article");card.className="match-card";
      const home=document.createElement("div");home.className="team";home.textContent=teamName(getPath(m,["home_team","home","homeTeam","teams.home"]))||"Casa";
      const score=document.createElement("div");score.className="score";score.textContent=scoreText(m);
      const away=document.createElement("div");away.className="team";away.textContent=teamName(getPath(m,["away_team","away","awayTeam","teams.away"]))||"Trasferta";
      const meta=document.createElement("div");meta.className="match-meta";meta.textContent=[m.status||"Diretta",m.time||""].filter(Boolean).join(" · ");
      card.append(home,score,away,meta);liveNode.append(card);
      if(/live|in.progress|1st half|2nd half|half.time/i.test(String(meta.textContent)))checkGoals(m);
    });
    liveStateNode.textContent="SportScore · aggiornato "+new Date().toLocaleTimeString("it-IT",{hour:"2-digit",minute:"2-digit"});
  }catch(error){
    liveStateNode.textContent=error.name==="AbortError"?"SportScore non risponde (timeout)":"Diretta non disponibile";
    liveNode.innerHTML='<div class="empty-state"><h3>Diretta non raggiungibile</h3><p>Riproveremo automaticamente tra un minuto.</p></div>';
    console.warn("SportScore:",error);
  }finally{clearTimeout(timeout);}
}

const updatesNode=document.querySelector("#updates-matches");
const updatesStateNode=document.querySelector("#updates-state");
function isFinished(m){return /^(finished|full.?time|ft|ended|complete|completed)$/i.test(String(getPath(m,["status.name","status.type","status","state"])||""));}
async function getScorers(m){
 const slug=getPath(m,["slug","match_slug","url_slug"]);if(!slug)return [];
 try{
  const r=await fetch("https://sportscore.com/api/widget/match/?sport=football&slug="+encodeURIComponent(slug),{cache:"no-store"});
  if(!r.ok)return [];
  const events=flattenEvents(await r.json());
  return events.filter(e=>/goal|penalty scored|own goal/i.test(String(e.type||e.event_type||e.detail||""))).map(e=>eventText(e)).filter(Boolean);
 }catch{return [];}
}
async function loadUpdates(){
 if(!updatesNode)return;
 updatesStateNode.textContent="Aggiornamento risultati della giornata…";
 try{
  const today=new Date(),requests=[];
  // Recupera sia le gare concluse sia quelle ancora da giocare: servono a riconoscere la giornata attuale.
  for(let i=0;i<7;i++){
   const d=new Date(today);d.setDate(today.getDate()-i);
   const date=d.getUTCFullYear()+"-"+String(d.getUTCMonth()+1).padStart(2,"0")+"-"+String(d.getUTCDate()).padStart(2,"0");
   requests.push(fetch("https://sportscore.com/api/v1/fixtures/?sport=football&date="+date+"&status=finished&competition="+SERIE_A_SLUG+"&limit=50&src=serie-a-live",{cache:"no-store"}).then(r=>{if(!r.ok)throw new Error("HTTP "+r.status);return r.json();}));
  }
  for(let i=0;i<14;i++){
   const d=new Date(today);d.setDate(today.getDate()+i);
   const date=d.getUTCFullYear()+"-"+String(d.getUTCMonth()+1).padStart(2,"0")+"-"+String(d.getUTCDate()).padStart(2,"0");
   requests.push(fetch("https://sportscore.com/api/v1/fixtures/?sport=football&date="+date+"&status=upcoming&competition="+SERIE_A_SLUG+"&limit=50&src=serie-a-live",{cache:"no-store"}).then(r=>{if(!r.ok)throw new Error("HTTP "+r.status);return r.json();}));
  }
  const payloads=await Promise.all(requests);
  const finishedAll=payloads.slice(0,7).flatMap(extractFixtures).filter(m=>isFinished(m)&&isSerieA(m));
  const upcomingAll=payloads.slice(7).flatMap(extractFixtures).filter(m=>isSerieA(m));
  const dedupe=list=>[...new Map(list.map(m=>[String(getPath(m,["id","match_id","slug"])||JSON.stringify([teamName(m.home),teamName(m.away),matchDate(m)])),m])).values()];
  const finished=dedupe(finishedAll),upcoming=dedupe(upcomingAll).sort((a,b)=>(matchDate(a)?.getTime()||0)-(matchDate(b)?.getTime()||0));
  const currentRound=upcoming.map(roundKey).find(Boolean)||finished.slice().sort((a,b)=>(matchDate(b)?.getTime()||0)-(matchDate(a)?.getTime()||0)).map(roundKey).find(Boolean)||"";
  let currentMatches;
  if(currentRound){
   currentMatches=finished.filter(m=>roundKey(m)===currentRound);
  }else{
   // Se il provider non espone il turno, limita i risultati alla finestra della giornata attorno alle prossime gare.
   const anchor=matchDate(upcoming[0])||matchDate(finished.slice().sort((a,b)=>(matchDate(b)?.getTime()||0)-(matchDate(a)?.getTime()||0))[0]);
   currentMatches=anchor?finished.filter(m=>{const d=matchDate(m);return d&&Math.abs(d.getTime()-anchor.getTime())<=5*24*60*60*1000;}):[];
  }
  const unique=currentMatches.sort((a,b)=>(matchDate(b)?.getTime()||0)-(matchDate(a)?.getTime()||0));
  updatesNode.replaceChildren();
  if(!unique.length){
   updatesNode.innerHTML='<div class="empty-state"><h3>Nessun risultato concluso in questa giornata</h3><p>I risultati compariranno qui man mano che le partite della giornata termineranno.</p></div>';
  }else{
   const scorerLists=await Promise.all(unique.map(getScorers));
   unique.forEach((m,index)=>{
    const home=teamName(getPath(m,["home_team","home","homeTeam","teams.home"]))||"Casa";
    const away=teamName(getPath(m,["away_team","away","awayTeam","teams.away"]))||"Trasferta";
    const date=matchDate(m),card=document.createElement("article");card.className="match-card update-card";
    const top=document.createElement("div");top.className="upcoming-date";top.textContent=date?date.toLocaleDateString("it-IT",{weekday:"long",day:"2-digit",month:"long"}):"Partita conclusa";
    const homeNode=document.createElement("div");homeNode.className="team";homeNode.textContent=home;
    const score=document.createElement("div");score.className="score";score.textContent=scoreText(m)==="vs"?"Risultato n.d.":scoreText(m);
    const awayNode=document.createElement("div");awayNode.className="team";awayNode.textContent=away;
    const meta=document.createElement("div");meta.className="match-meta";
    const scorers=scorerLists[index];
    meta.textContent=scorers.length?"Marcatori · "+scorers.join(" | "):"Marcatori non disponibili dal servizio dati.";
    card.append(top,homeNode,score,awayNode,meta);updatesNode.append(card);
   });
  }
  updatesStateNode.textContent="Giornata in corso · "+unique.length+" risultati conclusi";
 }catch(error){
  updatesStateNode.textContent="Aggiornamenti non disponibili";
  updatesNode.innerHTML='<div class="empty-state"><h3>Risultati non raggiungibili</h3><p>Riproveremo automaticamente.</p></div>';
  console.warn("Aggiornamenti Serie A:",error);
 }
}

const upcomingNode=document.querySelector("#upcoming-matches");
const upcomingStateNode=document.querySelector("#upcoming-state");
function cleanTeamName(v){return teamName(v).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/\b(fc|ac|as|us|bc|cfc|calcio|milano|turin)\b/g,"").replace(/\b(19\d{2}|20\d{2})\b/g,"").replace(/[^a-z0-9]/g,"");}
function tvInfo(){return "Emittente da confermare";}
function matchDate(m){
 const raw=getPath(m,["start_time","kickoff","date","datetime","scheduled_at","start_at","fixture.date"]);
 if(!raw)return null;const d=new Date(raw);return Number.isNaN(d.getTime())?null:d;
}
function roundKey(m){
 const value=getPath(m,["round.name","round","round_name","matchday.name","matchday","stage.round","competition.round"]);
 if(value===null)return "";
 return String(typeof value==="object"?(value.name||value.number||value.id||""):value).trim().toLowerCase();
}
async function loadUpcoming(){
 if(!upcomingNode)return;
 upcomingStateNode.textContent="Aggiornamento calendario…";
 try{
  const today=new Date(),requests=[];
  for(let i=0;i<14;i++){
   const d=new Date(today);d.setDate(today.getDate()+i);
   const date=d.getUTCFullYear()+"-"+String(d.getUTCMonth()+1).padStart(2,"0")+"-"+String(d.getUTCDate()).padStart(2,"0");
   requests.push(fetch("https://sportscore.com/api/v1/fixtures/?sport=football&date="+date+"&status=upcoming&competition="+SERIE_A_SLUG+"&limit=50&src=serie-a-live",{cache:"no-store"}).then(r=>{if(!r.ok)throw new Error("HTTP "+r.status);return r.json();}));
  }
  const payloads=await Promise.all(requests);
  const all=payloads.flatMap(extractFixtures);
  const fixtures=all.filter(m=>isSerieA(m)).sort((a,b)=>(matchDate(a)?.getTime()||0)-(matchDate(b)?.getTime()||0));
  const deduped=[...new Map(fixtures.map(m=>[String(getPath(m,["id","match_id","slug"])||JSON.stringify([m.home,m.away,matchDate(m)])),m])).values()];
  const firstDate=deduped.map(matchDate).find(Boolean);
  const firstRound=deduped.map(roundKey).find(Boolean)||"";
  // Keep the remaining fixtures of the current matchday, not a rolling list of several rounds.
  const currentRound=firstRound
    ? deduped.filter(m=>roundKey(m)===firstRound)
    : deduped.filter(m=>{const d=matchDate(m);return d&&firstDate&&d.getTime()>=firstDate.getTime()&&d.getTime()<=firstDate.getTime()+5*24*60*60*1000;});
  const unique=currentRound;
  upcomingNode.replaceChildren();
  if(!unique.length){
   upcomingNode.innerHTML='<div class="empty-state"><h3>Calendario non ancora disponibile</h3><p>Non abbiamo ricevuto le prossime partite di Serie A dal servizio. Riproveremo automaticamente.</p></div>';
  }else unique.forEach(m=>{
   const home=teamName(getPath(m,["home_team","home","homeTeam","teams.home"]))||"Casa";
   const away=teamName(getPath(m,["away_team","away","awayTeam","teams.away"]))||"Trasferta";
   const date=matchDate(m),card=document.createElement("article");card.className="match-card upcoming-card";
   const top=document.createElement("div");top.className="upcoming-date";top.textContent=date?date.toLocaleDateString("it-IT",{weekday:"long",day:"2-digit",month:"long"})+" · "+date.toLocaleTimeString("it-IT",{hour:"2-digit",minute:"2-digit"}):"Orario da definire";
   const matchup=document.createElement("div");matchup.className="upcoming-teams";matchup.textContent=home+" – "+away;
   const tv=document.createElement("div");tv.className="upcoming-tv";tv.textContent="📺 "+tvInfo();
   const note=document.createElement("div");note.className="match-meta";note.textContent="La programmazione TV non è ancora verificata."
   card.append(top,matchup,tv,note);upcomingNode.append(card);
  });
  upcomingStateNode.textContent="Giornata in corso · "+unique.length+" da giocare";
 }catch(error){
  upcomingStateNode.textContent="Calendario non disponibile";
  upcomingNode.innerHTML='<div class="empty-state"><h3>Non riesco a caricare il calendario</h3><p>Riproveremo automaticamente.</p></div>';
  console.warn("Calendario Serie A:",error);
 }
}

async function loadMatches(){
  try{const response=await fetch("./data.json?t="+Date.now(),{cache:"no-store"});if(!response.ok)throw new Error("Feed non ancora pubblicato");const payload=await response.json();if(!Array.isArray(payload.matches))throw new Error("Formato dati non valido");stateNode.textContent="Classifica aggiornata "+(payload.updatedAt?new Date(payload.updatedAt).toLocaleTimeString("it-IT",{hour:"2-digit",minute:"2-digit"}):"");renderStandings(payload.standings);}catch(error){stateNode.textContent="In attesa del primo aggiornamento";}
}
notifyButton.addEventListener("click",async()=>{if(!("Notification"in window)){notifyButton.textContent="Non supportate";return;}const permission=await Notification.requestPermission();notifyButton.textContent=permission==="granted"?"Notifiche autorizzate":"Notifiche non attive";notifyButton.disabled=permission==="granted";});
if("serviceWorker"in navigator){window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));}
loadMatches();loadLive();loadUpcoming();loadUpdates();setInterval(loadMatches,60000);setInterval(loadLive,60000);setInterval(loadUpcoming,600000);setInterval(loadUpdates,600000);
