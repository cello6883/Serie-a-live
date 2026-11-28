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
function teamName(v){return typeof v==="string"?v:(v?.name||v?.short_name||v?.shortName||v?.officialName||v?.title||"");}
function scoreText(m){const home=getPath(m,["providerHomeScore","homeScorePush","home_score","scores.home","score.home","home.score","homeScore","home_team.score"]),away=getPath(m,["providerAwayScore","awayScorePush","away_score","scores.away","score.away","away.score","awayScore","away_team.score"]);return home!==null&&away!==null?home+" - "+away:"vs";}
const SERIE_A_SLUG="4zp5rzghp5q82w1";
function norm(v){return String(v??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim().toLowerCase();}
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
 const candidates=[payload?.matches,payload?.fixtures,payload?.data?.matches,payload?.data?.fixtures,payload?.data?.data?.matches,payload?.data?.data?.fixtures,payload?.data,payload?.results];
 return candidates.find(Array.isArray)||[];
}
function flattenEvents(value,out=[]){if(!value||typeof value!=="object")return out;if(Array.isArray(value)){for(const x of value)flattenEvents(x,out);return out;}for(const [k,v] of Object.entries(value)){if(["events","timeline","incidents","match_events"].includes(k.toLowerCase())&&Array.isArray(v))out.push(...v);else if(v&&typeof v==="object")flattenEvents(v,out);}return out;}
function eventId(e){return String(getPath(e,["id","event_id","uid"])||[e.type,e.minute,e.player?.name,e.player_name,e.time].filter(Boolean).join("-"));}
function eventText(e){return [e.minute?e.minute+"'":e.time||"",e.type||e.event_type||e.detail||"Evento",teamName(e.player)||e.player_name||e.scorer?.name||""].filter(Boolean).join(" · ");}
function eventCategory(e){
  const raw=String(e.type||e.event_type||e.detail||e.name||"").toLowerCase();
  if(/own.?goal|penalty|goal|scor/.test(raw))return "goal";
  if(/red.?card|second yellow|dismiss|sent.?off/.test(raw))return "red";
  if(/yellow.?card|caution|booked/.test(raw))return "yellow";
  if(/assist/.test(raw))return "assist";
  if(/substitut|substitution/.test(raw))return "substitution";
  return "other";
}
async function checkGoals(match){
  const slug=getPath(match,["slug","match_slug","url_slug"]);if(!slug)return [];
  try{
    const r=await fetch("https://sportscore.com/api/widget/match/?sport=football&slug="+encodeURIComponent(slug),{cache:"no-store"});
    if(!r.ok)return [];
    const detail=await r.json();const events=flattenEvents(detail);
    const key="serie-a-live-events-"+slug;let seen=[];
    try{seen=JSON.parse(localStorage.getItem(key)||"[]");}catch{}
    const current=events.map(eventId);
    if(seen.length&&"Notification"in window&&Notification.permission==="granted"){
      for(const event of events){
        const id=eventId(event),category=eventCategory(event);
        if(!seen.includes(id)&&["goal","yellow","red"].includes(category)){
          const title=category==="goal"?"⚽ Gol in Serie A":category==="yellow"?"🟨 Ammonizione":"🟥 Espulsione";
          new Notification(title,{body:eventText(event),icon:"./icons/icon.svg"});
        }
      }
    }
    localStorage.setItem(key,JSON.stringify(current.slice(-100)));
    return events;
  }catch(e){console.warn("Dettagli live non disponibili",e);return [];}
}
async function loadLive(){
  liveStateNode.textContent="Contatto SportScore…";
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),12000);
  try{
    const response=await fetch(SPORT_URL,{cache:"no-store",signal:controller.signal});
    if(!response.ok)throw new Error("Risposta HTTP "+response.status);
    const payload=await response.json();
    const all=extractFixtures(payload);
    const serie=all.filter(isSerieA);
    liveNode.replaceChildren();
    if(!serie.length){
      liveNode.innerHTML='<div class="empty-state"><h3>Nessuna partita di Serie A in diretta</h3><p>Il servizio risponde, ma al momento non segnala partite di Serie A.</p></div>';
    }else for (const m of serie){
      const card=document.createElement("article");card.className="match-card";
      const home=document.createElement("div");home.className="team";home.textContent=teamName(getPath(m,["home_team","home","homeTeam","teams.home"]))||"Casa";
      const score=document.createElement("div");score.className="score";score.textContent=scoreText(m);
      const away=document.createElement("div");away.className="team";away.textContent=teamName(getPath(m,["away_team","away","awayTeam","teams.away"]))||"Trasferta";
      const meta=document.createElement("div");meta.className="match-meta";const statusValue=getPath(m,["status.name","status.type","status.short_name","status"])||"Diretta";const statusText=typeof statusValue==="object"?(statusValue.name||statusValue.type||"Diretta"):statusValue;meta.textContent=[statusText,m.time||""].filter(Boolean).join(" · ");
      card.append(home,score,away,meta);liveNode.append(card);
      if(/live|in.progress|1st half|2nd half|half.time|in corso|1h|2h/i.test(String(statusText))){
        const events=await checkGoals(m);
        const visible=events.filter(e=>eventCategory(e)!=="other").slice(-4).map(eventText);
        if(visible.length)meta.textContent += " · "+visible.join(" · ");
      }
    }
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

const OFFICIAL_SEASON_ID="serie-a::Football_Season::ed7fdc2a3e7b408b942ec177b7b956b5";
const OFFICIAL_CALENDAR_URL="https://api-sdp.legaseriea.it/v1/serie-a/football/seasons/"+encodeURIComponent(OFFICIAL_SEASON_ID)+"/matches?locale=en-GB";
let officialCalendarCache=null,officialCalendarFetchedAt=0;
async function getOfficialRound(){
 if(!officialCalendarCache||Date.now()-officialCalendarFetchedAt>180000){
  const response=await fetch(OFFICIAL_CALENDAR_URL,{cache:"no-store"});
  if(!response.ok)throw new Error("Calendario Lega Serie A HTTP "+response.status);
  const payload=await response.json();
  const matches=Array.isArray(payload?.matches)?payload.matches:(Array.isArray(payload?.data?.matches)?payload.data.matches:[]);
  if(!matches.length)throw new Error("Calendario ufficiale senza partite");
  officialCalendarCache=matches;officialCalendarFetchedAt=Date.now();
 }
 const all=officialCalendarCache;
 const groups=new Map();
 all.forEach(m=>{
  const set=m.matchSet||{};
  const id=set.matchSetId||set.providerId||set.name||"";
  if(!id)return;
  if(!groups.has(id))groups.set(id,{id,set,matches:[]});
  groups.get(id).matches.push(m);
 });
 const now=Date.now(),rounds=[...groups.values()];
 let current=rounds.find(r=>{
  const from=Date.parse(r.set.startDateUtc||"");
  const to=Date.parse(r.set.endDateUtc||"");
  const status=String(r.set.matchdayStatus||"").toLowerCase();
  return Number.isFinite(from)&&Number.isFinite(to)&&now>=from-86400000&&now<=to+86400000&&(status==="playing"||status==="fixture"||status==="played");
 });
 if(!current){
  const future=all.filter(m=>["UPCOMING","SCHEDULED","FIXTURE"].includes(String(m.status||"").toUpperCase()))
   .sort((a,b)=>(matchDate(a)?.getTime()||0)-(matchDate(b)?.getTime()||0))[0];
  const id=future?.matchSet?.matchSetId||future?.matchSet?.providerId||future?.matchSet?.name;
  current=rounds.find(r=>r.id===id);
 }
 if(!current){
  current=rounds.filter(r=>r.matches.some(m=>String(m.status||"").toUpperCase()==="FINISHED"))
   .sort((a,b)=>(Date.parse(b.set.endDateUtc||"")||0)-(Date.parse(a.set.endDateUtc||"")||0))[0];
 }
 if(!current)throw new Error("Giornata corrente non individuata nel calendario ufficiale");
 return {name:current.set.name||current.set.shortName||"Giornata Serie A",matches:current.matches};
}
function officialTeam(m,side){
 return teamName(m?.[side])||m?.[side]?.officialName||m?.[side]?.mediaName||"Squadra";
}
function officialStatus(m){return String(getPath(m,["status.name","status.type","status.code","status.status","status"])||"").toUpperCase().replace(/[ -]/g,"_");}
function officialFinished(m){return ["FINISHED","FULL_TIME","FT","ENDED","COMPLETED"].includes(officialStatus(m));}
function officialUpcoming(m){return ["UPCOMING","SCHEDULED","FIXTURE","NOT_STARTED"].includes(officialStatus(m));}
async function loadUpdates(){
 if(!updatesNode)return;
 updatesStateNode.textContent="Calendario ufficiale Lega Serie A…";
 try{
  const round=await getOfficialRound();
  const finished=round.matches.filter(officialFinished).sort((a,b)=>(matchDate(b)?.getTime()||0)-(matchDate(a)?.getTime()||0));
  updatesNode.replaceChildren();
  if(!finished.length){
   updatesNode.innerHTML='<div class="empty-state"><h3>Nessuna partita conclusa in questa giornata</h3><p>I risultati appariranno qui al termine delle gare.</p></div>';
  }else{
   finished.forEach(m=>{
    const date=matchDate(m),card=document.createElement("article");card.className="match-card update-card";
    const top=document.createElement("div");top.className="upcoming-date";top.textContent=date?date.toLocaleDateString("it-IT",{weekday:"long",day:"2-digit",month:"long"}):"Partita conclusa";
    const home=document.createElement("div");home.className="team";home.textContent=officialTeam(m,"home");
    const score=document.createElement("div");score.className="score";score.textContent=scoreText(m)==="vs"?"Risultato n.d.":scoreText(m);
    const away=document.createElement("div");away.className="team";away.textContent=officialTeam(m,"away");
    const meta=document.createElement("div");meta.className="match-meta";meta.textContent="Risultato dal calendario ufficiale Lega Serie A";
    card.append(top,home,score,away,meta);updatesNode.append(card);
   });
  }
  updatesStateNode.textContent=round.name+" · "+finished.length+" concluse";
 }catch(error){
  updatesStateNode.textContent="Calendario ufficiale non disponibile";
  updatesNode.innerHTML='<div class="empty-state"><h3>Calendario ufficiale non raggiungibile</h3><p>Riproveremo automaticamente. Non mostriamo risultati di altre giornate.</p></div>';
  console.warn("Calendario ufficiale Serie A:",error);
 }
}


const upcomingNode=document.querySelector("#upcoming-matches");
const upcomingStateNode=document.querySelector("#upcoming-state");
function cleanTeamName(v){return teamName(v).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/\b(fc|ac|as|us|bc|cfc|calcio|milano|turin)\b/g,"").replace(/\b(19\d{2}|20\d{2})\b/g,"").replace(/[^a-z0-9]/g,"");}
function tvInfo(){return "Emittente da confermare";}
function matchDate(m){
 const raw=getPath(m,["matchDateUtc","matchDateLocal","matchDate","startDateUtc","start_time","kickoff","date","datetime","scheduled_at","start_at","fixture.date"]);
 if(!raw)return null;const d=new Date(raw);return Number.isNaN(d.getTime())?null:d;
}
function roundKey(m){
 const value=getPath(m,["round.name","round","round_name","matchday.name","matchday","stage.round","competition.round"]);
 if(value===null)return "";
 return String(typeof value==="object"?(value.name||value.number||value.id||""):value).trim().toLowerCase();
}

async function loadUpcoming(){
 if(!upcomingNode)return;
 upcomingStateNode.textContent="Calendario ufficiale Lega Serie A…";
 try{
  const round=await getOfficialRound();
  const fixtures=round.matches.filter(officialUpcoming).sort((a,b)=>(matchDate(a)?.getTime()||0)-(matchDate(b)?.getTime()||0));
  upcomingNode.replaceChildren();
  if(!fixtures.length){
   upcomingNode.innerHTML='<div class="empty-state"><h3>Nessuna prossima partita in questa giornata</h3><p>Tutte le gare della giornata sono già iniziate o concluse.</p></div>';
  }else fixtures.forEach(m=>{
   const date=matchDate(m),card=document.createElement("article");card.className="match-card upcoming-card";
   const top=document.createElement("div");top.className="upcoming-date";top.textContent=date?date.toLocaleDateString("it-IT",{weekday:"long",day:"2-digit",month:"long"})+" · "+date.toLocaleTimeString("it-IT",{hour:"2-digit",minute:"2-digit"}):"Orario da definire";
   const matchup=document.createElement("div");matchup.className="upcoming-teams";matchup.textContent=officialTeam(m,"home")+" – "+officialTeam(m,"away");
   const tv=document.createElement("div");tv.className="upcoming-tv";tv.textContent="📺 Palinsesto TV da verificare";
   const note=document.createElement("div");note.className="match-meta";note.textContent="Calendario ufficiale Lega Serie A.";
   card.append(top,matchup,tv,note);upcomingNode.append(card);
  });
  upcomingStateNode.textContent=round.name+" · "+fixtures.length+" da giocare";
 }catch(error){
  upcomingStateNode.textContent="Calendario non disponibile";
  upcomingNode.innerHTML='<div class="empty-state"><h3>Calendario ufficiale non raggiungibile</h3><p>Riproveremo automaticamente. Non mostriamo partite di altri campionati.</p></div>';
  console.warn("Calendario Serie A:",error);
 }
}


async function loadMatches(){
  try{const response=await fetch("./data.json?t="+Date.now(),{cache:"no-store"});if(!response.ok)throw new Error("Feed non ancora pubblicato");const payload=await response.json();if(!Array.isArray(payload.matches))throw new Error("Formato dati non valido");stateNode.textContent="Classifica aggiornata "+(payload.updatedAt?new Date(payload.updatedAt).toLocaleTimeString("it-IT",{hour:"2-digit",minute:"2-digit"}):"");renderStandings(payload.standings);}catch(error){stateNode.textContent="In attesa del primo aggiornamento";}
}
notifyButton.addEventListener("click",async()=>{if(!("Notification"in window)){notifyButton.textContent="Non supportate";return;}const permission=await Notification.requestPermission();notifyButton.textContent=permission==="granted"?"Avvisi attivi (app aperta)":"Avvisi non attivi";notifyButton.disabled=permission==="granted";});
if("serviceWorker"in navigator){window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));}
loadMatches();loadLive();loadUpcoming();loadUpdates();setInterval(loadMatches,60000);setInterval(loadLive,60000);setInterval(loadUpcoming,600000);setInterval(loadUpdates,600000);
