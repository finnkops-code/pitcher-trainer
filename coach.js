// Dashboard voor coaches: team, sleutels, overzicht per pitcher en planning.
{
const LOC="nl-NL";
const $=s=>document.querySelector(s),esc=s=>String(s??"").replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";"),r1=x=>x==null?null:Math.round(x*10)/10;
const nm=x=>x==null||x===""?"–":String(r1(x)).replace(".",LOC=="nl-NL"||LOC=="es-ES"?",":".");
const fdt=d=>d?new Date(d.length==10?d+"T12:00":d).toLocaleDateString(LOC,{weekday:"short",day:"numeric",month:"short"}):"–";
const ago=t=>{if(!t)return"Nog nooit";const m=(Date.now()-new Date(t))/6e4;return m<60?Math.max(1,Math.round(m))+" min geleden":m<1440?Math.round(m/60)+" uur geleden":Math.round(m/1440)+" dagen geleden"};
const mergeD=(d,v)=>{const o={...d};for(const k in v)o[k]=v[k]&&typeof v[k]=="object"&&!Array.isArray(v[k])&&d&&d[k]&&typeof d[k]=="object"&&!Array.isArray(d[k])?mergeD(d[k],v[k]):v[k];return o};
let ME=null,team=null,R=[],data={},plans=[],view="team",sel=null,busy=0,draft=null;
const toast=t=>{const e=$("#toast");e.textContent=t;e.style.display="block";clearTimeout(toast.t);toast.t=setTimeout(()=>e.style.display="none",3500)};
const errT=e=>({invalid_credentials:"E-mail of wachtwoord klopt niet.",email_not_confirmed:"Bevestig eerst je e-mailadres via de mail die je kreeg.",offline:"Geen verbinding.",user_already_exists:"Er bestaat al een account met dit e-mailadres.",weak_password:"Kies een wachtwoord van minstens 8 tekens.",over_email_send_rate_limit:"Te veel mails verstuurd. Probeer het over een uur opnieuw.",not_allowed:"Dat mag je niet bij dit team.",seat_limit:"Zoveel plekken heb je (nog) niet. Zonder abonnement kun je een proefteam van maximaal 3 pitchers maken."})[e&&e.code]||"Dat lukte niet. Probeer het opnieuw.";
const players=()=>R.filter(r=>r.player_id),pname=r=>r.player_name||r.label||r.email||"Speler";

// Gegevens van een speler omzetten naar hetzelfde formaat als in de app, zodat de analyses van de app werken.
function cOf(rows){const c=JSON.parse(JSON.stringify(DEF));c.sessions={};c.pens={};
 for(const r of rows){const k=r.key;if(r.deleted)continue;if(k.startsWith("s/"))c.sessions[k.slice(2)]=r.data;else if(k.startsWith("t/"))c.pens[k.slice(2)]=r.data;else if(DEF[k])c[k]=mergeD(DEF[k],r.data)}
 try{reg(c)}catch{}return c}
function stats(c){const t=iso(new Date()),B=bpAll(c).filter(x=>x.own!==undefined||1),d30=add(t,-30),d7=add(t,-7),L=B.filter(x=>x.date>=d30),W=wLoad(c,t),S=Object.values(c.sessions).filter(s=>s&&s.items&&s.items.some(i=>doneSets(i).length));
 const avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null,vm=L.map(x=>x.vm).filter(Boolean),ac=L.map(x=>x.acc).filter(x=>x!=null),sp=L.map(x=>x.sp).filter(x=>x!=null);
 return{B,W,S,top:vm.length?Math.max(...vm):null,acc:avg(ac),sp:avg(sp),wk7:S.filter(s=>s.date>=d7).length,last:S.map(s=>s.date).sort().pop()||null,pens30:L.length}}

async function load(){busy=1;draw();
 try{ME=await Cloud.rpc("me");team=(ME.coach_of||[])[0]||null;
  if(team){R=await Cloud.rpc("team_roster",{p_team:team.id})||[];const ids=players().map(r=>r.player_id);data={};
   if(ids.length){const rows=await Cloud.api("docs?select=user_id,key,data,deleted&deleted=eq.false&user_id=in.("+ids.join(",")+")")||[];const by={};for(const r of rows)(by[r.user_id]=by[r.user_id]||[]).push(r);for(const id of ids)data[id]=cOf(by[id]||[])}
   plans=await Cloud.api("plans?select=*&team_id=eq."+team.id+"&day=gte."+add(iso(new Date()),-7)+"&order=day.asc")||[]}}
 catch(e){if(e.status==401){await Cloud.signOut();ME=null}else toast(errT(e))}
 busy=0;draw()}

function vAuth(){return`<main><div class="auth"><h1>Pitcher trainer voor coaches</h1><p class="mut">Volg je pitchers: gooisessies, workouts en armbelasting. Maak workouts voor je team en geef elke pitcher een eigen sleutel.</p>
 <label>E-mail<input id="ae" type="email" autocomplete="username"></label><label>Wachtwoord<input id="ap" type="password" autocomplete="current-password"></label>
 <p class="row"><button class="go" data-a="in">Inloggen</button><button class="b" data-a="up">Account maken</button></p><p><button class="lnk" data-a="rs">Wachtwoord vergeten</button></p><p class="mut" style="margin-top:30px"><a href="privacy.html">Privacyverklaring</a> · <a href="voorwaarden.html">Voorwaarden</a></p></div></main>`}
function vNew(){return`<main><h1>Team aanmaken</h1><p class="mut">Kies voor hoeveel pitchers je plekken wilt. Elke plek krijgt een unieke sleutel die één pitcher in de app invult. Betalen per pitcher volgt later.</p><p>Je kunt nu ${Math.max(0,ME.allowance??3)} ${ (ME.allowance??3)==1?"plek":"plekken"} aanmaken.</p>
 <div class="card"><label>Naam van het team<input id="tn" maxlength="80"></label><label>Aantal pitchers<input id="ts" type="number" min="1" max="200" value="${Math.max(1,Math.min(10,ME.allowance??3))}"></label><p><button class="go" data-a="mk">Team aanmaken</button></p></div>${foot()}</main>`}

function vTeam(){const P=players();if(!P.length)return`<h1>${esc(team.name)}</h1><div class="card"><p>Nog geen pitchers gekoppeld. Geef elke pitcher een sleutel uit <button class="lnk" data-a="go" data-v="keys">Spelers en sleutels</button>. In de app vullen ze die in bij Instellingen, onder Account en team.</p></div>`;
 return`<h1>${esc(team.name)}</h1><p class="mut">Laatste 30 dagen. Armbelasting is het aantal worpen in 7 dagen tegen het gemiddelde van de 4 weken ervoor.</p><div class="tw"><table><tr><th>Pitcher</th><th class="n">Worpen 7 dagen</th><th>Armbelasting</th><th class="n">Topvelo (mph)</th><th class="n">Accuratesse</th><th class="n">Strike%</th><th class="n">Workouts 7 dagen</th><th>Laatste workout</th><th>Laatst actief</th></tr>
 ${P.map(r=>{const c=data[r.player_id];if(!c)return"";const s=stats(c),w=s.W;return`<tr><td><button class="lnk" data-a="pl" data-v="${esc(r.player_id)}">${esc(pname(r))}</button></td><td class="n">${w.a}</td><td>${w.hi?`<span class="tag bad">Snelle stijging</span>`:w.r!=null?`<span class="tag ok">${nm(w.r)}×</span>`:`<span class="tag n">Te weinig data</span>`}</td><td class="n">${nm(s.top)}</td><td class="n">${nm(s.acc)}</td><td class="n">${s.sp==null?"–":Math.round(s.sp)+"%"}</td><td class="n">${s.wk7}</td><td>${fdt(s.last)}</td><td>${ago(r.last_sync)}</td></tr>`}).join("")}</table></div>`}

function vPlayer(){const r=R.find(x=>x.player_id==sel),c=data[sel];if(!r||!c)return`<p>Deze pitcher zit niet meer in je team.</p>`;const s=stats(c),w=s.W,st=replay(c);
 const prs=Object.keys(st).filter(id=>st[id].best&&st[id].best.w>0&&EX[id]&&EX[id].m=="w").sort((a,b)=>(st[b].best.date||"").localeCompare(st[a].best.date||"")).slice(0,10);
 const B=s.B.slice().sort((a,b)=>b.t-a.t).slice(0,30),S=s.S.slice().sort((a,b)=>b.date.localeCompare(a.date)).slice(0,20);
 return`<p><button class="lnk" data-a="go" data-v="team">← Terug naar het team</button></p><h1>${esc(pname(r))}</h1>
 <div class="kpis"><div class="kpi"><b>${w.a}</b><span>worpen in 7 dagen${w.wk?", gemiddeld "+w.wk+" per week":""}</span></div><div class="kpi"><b>${nm(s.top)}</b><span>topvelo (mph), 30 dagen</span></div><div class="kpi"><b>${nm(s.acc)}</b><span>accuratesse, 30 dagen</span></div><div class="kpi"><b>${s.sp==null?"–":Math.round(s.sp)+"%"}</b><span>strike%, 30 dagen</span></div></div>
 ${w.hi?`<div class="card"><span class="tag bad">Armbelasting</span> Deze pitcher gooit ${Math.round((w.r-1)*100)}% meer dan normaal. Een snelle stijging in gooivolume is een bekend risico voor arm en elleboog. Plan kortere sessies of een lagere intent.</div>`:""}
 <h2>Gooisessies</h2>${B.length?`<div class="tw"><table><tr><th>Datum</th><th>Soort</th><th class="n">Pitches</th><th class="n">Intent</th><th class="n">Gem. velo</th><th class="n">Max velo</th><th class="n">Accuratesse</th><th class="n">Strike%</th><th>Focus</th></tr>${B.map(x=>`<tr><td>${fdt(x.date)}</td><td>${esc(TK[x.kind]||x.kind)}</td><td class="n">${x.n}</td><td class="n">${x.int?x.int+"%":"–"}</td><td class="n">${nm(x.va)}</td><td class="n">${nm(x.vm)}</td><td class="n">${nm(x.acc)}</td><td class="n">${x.sp==null?"–":Math.round(x.sp)+"%"}</td><td>${esc(x.foc||"")}</td></tr>`).join("")}</table></div>`:`<p class="mut">Nog geen gooisessies.</p>`}
 <h2>Workouts</h2>${S.length?`<div class="tw"><table><tr><th>Datum</th><th>Workout</th><th>Gedaan</th></tr>${S.map(x=>`<tr><td>${fdt(x.date)}</td><td>${esc(sName(x))}${x.plan?` <span class="tag n">van coach</span>`:""}</td><td class="w">${x.items.filter(i=>doneSets(i).length&&EX[i.ex]).map(i=>{const D=doneSets(i);return esc(EX[i.ex].n)+" "+D.length+"×"+D.map(q=>q.r).join("/")+(D.some(q=>q.w)?" @ "+nm(Math.max(...D.map(q=>+q.w||0)))+" kg":"")}).join("; ")}</td></tr>`).join("")}</table></div>`:`<p class="mut">Nog geen workouts.</p>`}
 <h2>Wedstrijden</h2>${(()=>{const G=gLogs(c).sort((a,b)=>a.date<b.date?1:-1).slice(0,15);return G.length?`<div class="tw"><table><tr><th>Datum</th><th>Tegenstander</th><th class="n">Innings</th><th class="n">Pitches</th><th class="n">K</th><th class="n">BB</th><th class="n">H</th><th class="n">Strike%</th><th class="n">Topvelo</th><th class="n">Vermoeidheid</th></tr>${G.map(g=>{const l=g.log;return`<tr><td>${fdt(g.date)}</td><td>${esc(g.opp||"")}</td><td class="n">${outsTxt(l.o)}</td><td class="n">${l.p}</td><td class="n">${l.k}</td><td class="n">${l.bb}</td><td class="n">${l.h}</td><td class="n">${l.s?Math.round(l.s/l.p*100)+"%":"–"}</td><td class="n">${nm(l.v)}</td><td class="n">${l.f||"–"}</td></tr>`}).join("")}</table></div>`:`<p class="mut">Nog geen wedstrijden gelogd.</p>`})()}
 <h2>PR's</h2>${prs.length?`<div class="tw"><table><tr><th>Oefening</th><th class="n">Gewicht</th><th class="n">Herhalingen</th><th>Datum</th></tr>${prs.map(id=>`<tr><td>${esc(EX[id].n)}</td><td class="n">${nm(st[id].best.w)} kg</td><td class="n">${st[id].best.r}</td><td>${fdt(st[id].best.date)}</td></tr>`).join("")}</table></div>`:`<p class="mut">Nog geen PR's.</p>`}
 <p class="mut" style="margin-top:24px">Check-in, slaap en klachten deelt de app niet met de coach.</p>`}

function vKeys(){return`<h1>Spelers en sleutels</h1><p class="mut">${R.length} plekken. Geef elke pitcher één sleutel. Die vult hij in de app in bij Instellingen, onder Account en team. Een sleutel werkt voor één account. Een pitcher kan op één toestel tegelijk ingelogd zijn: een nieuw toestel neemt het over, maximaal 3 keer per maand. Daarna geef jij het nieuwe toestel vrij.</p>
 <div class="tw"><table><tr><th>Naam bij de plek</th><th>Sleutel</th><th>Pitcher</th><th>Laatst actief</th><th></th></tr>${R.map(r=>`<tr><td><input value="${esc(r.label||"")}" data-c="label" data-id="${esc(r.seat_id)}" placeholder="Bijvoorbeeld rugnummer" maxlength="60"></td><td><code>${esc(r.code)}</code> <button class="b" data-a="cp" data-v="${esc(r.code)}">Kopieer</button></td><td>${r.player_id?esc(pname(r))+(r.email?`<br><span class="mut">${esc(r.email)}</span>`:""):`<span class="mut">Nog niet gebruikt</span>`}</td><td>${r.player_id?ago(r.last_sync):""}</td><td>${r.player_id?`<button class="b" data-a="dev" data-v="${esc(r.player_id)}">Toestel vrijgeven</button> <button class="b del" data-a="free" data-v="${esc(r.seat_id)}">Plek vrijmaken</button>`:""}</td></tr>`).join("")}</table></div>`}

const THL=()=>THR.map((t,i)=>`<option value="${i}">${esc(t)}</option>`).join("");
const exOpts=v=>Object.keys(EX).filter(id=>!EX[id].own).sort((a,b)=>EX[a].n.localeCompare(EX[b].n)).map(id=>`<option value="${id}"${id==v?" selected":""}>${esc(EX[id].n)}</option>`).join("");
function vPlan(){const t=iso(new Date());draft=draft||{day:add(t,1),who:"",kind:"workout",title:"",note:"",l:3,items:[{ex:"frontsquat",n:3,r:5,w:""}]};const d=draft,P=players();
 const up=plans.filter(p=>p.day>=t);
 return`<h1>Planning</h1><p class="mut">Een workout van jou krijgt de pitcher op die dag in de app, met jouw sets, herhalingen en gewichten. Laat je het gewicht leeg, dan stelt de app het voor op basis van zijn PR's. De app past jouw workout niet aan, maar laat oefeningen weg die de arm belasten als de pitcher armklachten meldt. Een gooidag past het gooischema van de pitcher aan.</p>
 <div class="card"><div class="row"><div><label>Datum</label><input type="date" id="pd" value="${d.day}"></div><div><label>Voor</label><select id="pw"><option value="">Hele team</option>${P.map(r=>`<option value="${esc(r.player_id)}"${d.who==r.player_id?" selected":""}>${esc(pname(r))}</option>`).join("")}</select></div><div><label>Soort</label><select id="pk" data-c="kind"><option value="workout"${d.kind=="workout"?" selected":""}>Workout</option><option value="throw"${d.kind=="throw"?" selected":""}>Gooien</option></select></div></div>
 ${d.kind=="workout"?`<div class="row"><div style="flex:1;min-width:220px"><label>Titel</label><input id="ptt" value="${esc(d.title)}" placeholder="Bijvoorbeeld Onderlichaam zwaar" style="width:100%"></div></div>
 <div class="tw" style="margin-top:12px"><table><tr><th>Oefening</th><th class="n">Sets</th><th class="n">Herhalingen</th><th class="n">Kg (optioneel)</th><th></th></tr>${d.items.map((x,i)=>`<tr><td><select data-i="${i}" data-f="ex">${exOpts(x.ex)}</select></td><td class="n"><input type="number" min="1" max="12" value="${x.n}" data-i="${i}" data-f="n"></td><td class="n"><input type="number" min="1" max="100" value="${x.r}" data-i="${i}" data-f="r"></td><td class="n"><input type="number" min="0" step="0.5" value="${x.w}" data-i="${i}" data-f="w"></td><td><button class="b del" data-a="rm" data-v="${i}">Weg</button></td></tr>`).join("")}</table></div>
 <p><button class="b" data-a="addex">Oefening toevoegen</button></p>`:`<label>Gooien op die dag</label><select id="pl">${THL()}</select>`}
 <label>Notitie voor de pitcher</label><textarea id="pn" rows="2" style="width:100%" maxlength="200">${esc(d.note)}</textarea>
 <p><button class="go" data-a="save">Inplannen</button></p></div>
 <h2>Gepland</h2>${up.length?`<div class="tw"><table><tr><th>Datum</th><th>Voor</th><th>Soort</th><th>Inhoud</th><th></th></tr>${up.map(p=>`<tr><td>${fdt(p.day)}</td><td>${p.player_id?esc(pname(R.find(r=>r.player_id==p.player_id)||{})):"Hele team"}</td><td>${p.kind=="workout"?"Workout":"Gooien"}</td><td class="w">${p.kind=="workout"?esc(p.title||"")+": "+(p.data.items||[]).map(x=>esc((EX[x.ex]||{n:x.ex}).n)+" "+x.n+"×"+x.r+(x.w!==""&&x.w!=null?" @ "+nm(x.w)+" kg":"")).join(", "):esc(THR[p.data.l]||"")}${p.data.note?`<br><span class="mut">${esc(p.data.note)}</span>`:""}</td><td><button class="b del" data-a="pdel" data-v="${esc(p.id)}">Verwijderen</button></td></tr>`).join("")}</table></div>`:`<p class="mut">Nog niets gepland.</p>`}`}

function draw(){const a=$("#app");if(!Cloud.user()){a.innerHTML=vAuth();return}if(busy&&!ME){a.innerHTML=`<main><p>Laden…</p></main>`;return}if(!ME)return;
 if(!team){a.innerHTML=`<header><b>Pitcher trainer</b><span class="sp"></span><button data-a="out">Uitloggen</button></header>`+vNew();return}
 a.innerHTML=`<header><b>Pitcher trainer</b><span>${esc(team.name)}</span><span class="sp"></span><span>${esc(Cloud.user().email)}</span><button data-a="out">Uitloggen</button></header>
 <nav>${[["team","Overzicht"],["keys","Spelers en sleutels"],["plan","Planning"]].map(([k,n])=>`<button data-a="go" data-v="${k}" aria-pressed="${view==k||view=="player"&&k=="team"}">${n}</button>`).join("")}<span style="flex:1"></span><button data-a="reload">Vernieuwen</button></nav>
 <main>${busy?`<p class="mut">Bijwerken…</p>`:""}${view=="keys"?vKeys():view=="plan"?vPlan():view=="player"?vPlayer():vTeam()}${foot()}</main>`}
const foot=()=>`<p class="mut" style="margin-top:40px;border-top:1px solid var(--line);padding-top:14px"><a href="privacy.html">Privacyverklaring</a> · <a href="voorwaarden.html">Voorwaarden</a> · <button class="lnk" data-a="del" style="color:var(--bad)">Account verwijderen</button></p>`;

const keepDraft=()=>{if(!draft||view!="plan")return;const g=id=>{const e=$(id);return e?e.value:undefined};draft.day=g("#pd")||draft.day;draft.who=g("#pw")??draft.who;draft.title=g("#ptt")??draft.title;draft.note=g("#pn")??draft.note;if($("#pl"))draft.l=+g("#pl")};
const A={
 async in(){try{await Cloud.signIn($("#ae").value.trim(),$("#ap").value);load()}catch(e){toast(errT(e))}},
 async up(){const e=$("#ae").value.trim(),p=$("#ap").value;if(p.length<8){toast("Kies een wachtwoord van minstens 8 tekens.");return}try{const r=await Cloud.signUp(e,p);r=="in"?load():toast("Check je mail en bevestig je account. Log daarna hier in.")}catch(x){toast(errT(x))}},
 async rs(){const e=$("#ae").value.trim();if(!e){toast("Vul eerst je e-mail in.");return}try{await Cloud.reset(e);toast("Je krijgt een mail om je wachtwoord te herstellen.")}catch(x){toast(errT(x))}},
 async del(b){if(b.dataset.sure!="1"){b.dataset.sure="1";b.textContent="Je account, teams, sleutels en planning worden definitief verwijderd. Tik nog een keer om te bevestigen.";return}try{await Cloud.rpc("delete_account");await Cloud.signOut();ME=team=null;R=[];draw();toast("Je account is verwijderd.")}catch(e){toast(errT(e))}},
 async out(){await Cloud.signOut();ME=team=null;R=[];draw()},
 async mk(){const n=$("#tn").value.trim(),s=Math.round(+$("#ts").value);if(!n){toast("Geef je team een naam.");return}if(!(s>=1&&s<=200)){toast("Kies tussen 1 en 200 pitchers.");return}try{await Cloud.rpc("create_team",{p_name:n,p_seats:s});view="keys";await load();toast("Team aangemaakt.")}catch(e){toast(errT(e))}},
 go(b){keepDraft();view=b.dataset.v;sel=null;draw();scrollTo(0,0)},
 pl(b){sel=b.dataset.v;view="player";draw();scrollTo(0,0)},
 reload(){keepDraft();load()},
 async cp(b){try{await navigator.clipboard.writeText(b.dataset.v);toast("Sleutel gekopieerd.")}catch{toast(b.dataset.v)}},
 async dev(b){try{await Cloud.rpc("release_device",{p_player:b.dataset.v});toast("Toestel vrijgegeven. De pitcher kan nu inloggen op zijn nieuwe toestel.")}catch(e){toast(errT(e))}},
 async free(b){if(b.dataset.sure!="1"){b.dataset.sure="1";b.textContent="Zeker weten? Tik nog een keer";return}try{await Cloud.rpc("release_seat",{p_seat:b.dataset.v});await load();toast("Plek vrijgemaakt. Er is een nieuwe sleutel. De oude werkt niet meer.")}catch(e){toast(errT(e))}},
 addex(){keepDraft();draft.items.push({ex:"dbbench",n:3,r:8,w:""});draw()},
 rm(b){keepDraft();draft.items.splice(+b.dataset.v,1);draw()},
 async save(){keepDraft();const d=draft;if(!d.day){toast("Kies een datum.");return}
  const row={team_id:team.id,player_id:d.who||null,day:d.day,kind:d.kind,title:d.kind=="workout"?(d.title.trim()||"Workout van je coach"):null,data:d.kind=="workout"?{items:d.items.filter(x=>EX[x.ex]).map(x=>({ex:x.ex,n:Math.max(1,Math.min(12,Math.round(+x.n)||3)),r:Math.max(1,Math.min(100,Math.round(+x.r)||8)),w:x.w===""||x.w==null?"":Math.max(0,+x.w)})),note:d.note.trim()}:{l:d.l,note:d.note.trim()}};
  if(d.kind=="workout"&&!row.data.items.length){toast("Kies minstens één oefening.");return}
  try{await Cloud.api("plans",{method:"POST",body:row,prefer:"return=minimal"});plans=await Cloud.api("plans?select=*&team_id=eq."+team.id+"&day=gte."+add(iso(new Date()),-7)+"&order=day.asc")||[];d.title="";d.note="";draw();toast("Ingepland.")}catch(e){toast(errT(e))}},
 async pdel(b){try{await Cloud.api("plans?id=eq."+b.dataset.v,{method:"DELETE"});plans=plans.filter(p=>p.id!=b.dataset.v);draw()}catch(e){toast(errT(e))}}
};
document.addEventListener("click",e=>{const b=e.target.closest("[data-a]");if(b&&A[b.dataset.a]){e.preventDefault();A[b.dataset.a](b)}});
document.addEventListener("change",e=>{const t=e.target;
 if(t.dataset.c=="label")Cloud.rpc("label_seat",{p_seat:t.dataset.id,p_label:t.value}).then(()=>{const r=R.find(x=>x.seat_id==t.dataset.id);if(r)r.label=t.value;toast("Opgeslagen.")},x=>toast(errT(x)));
 if(t.dataset.c=="kind"){keepDraft();draft.kind=t.value;draw()}
 if(t.dataset.f){const x=draft.items[+t.dataset.i];x[t.dataset.f]=t.value}});
document.addEventListener("keydown",e=>{if(e.key=="Enter"&&e.target.id=="ap")A.in()});
Cloud.user()?load():draw();
}
