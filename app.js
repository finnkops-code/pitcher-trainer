{
const $=s=>document.querySelector(s),esc=s=>String(s??"").replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";"),clone=o=>JSON.parse(JSON.stringify(o)),nl=n=>String(Math.round(n*10)/10).replace(".",","),num=v=>{const n=parseFloat(String(v).replace(",","."));return isFinite(n)?n:0};
const DN=["zondag","maandag","dinsdag","woensdag","donderdag","vrijdag","zaterdag"],today=()=>iso(new Date()),fd=(d,y)=>{const x=dt(d);return DN[x.getDay()].slice(0,2)+" "+x.getDate()+" "+MN[x.getMonth()]+(y?" "+x.getFullYear():"")},fdl=d=>{const x=dt(d);return DN[x.getDay()]+" "+x.getDate()+" "+MN[x.getMonth()]};
const DOCS=["profile","lifts","games","throws","logs"];
let C={...clone(DEF),sessions:{}},tab="dag",chk={},open=null,typ=null,dlgFn=null,found=[],lastDay=today(),shut=null;

/* ---------- opslag ---------- */
let db=null,uid=null,mode="wait",dirty={},busy=false,fl;
const LS={g(k){try{return JSON.parse(localStorage.getItem("pt:"+k))}catch{return null}},s(k,v){try{localStorage.setItem("pt:"+k,JSON.stringify(v))}catch{}}};
const merge=(d,v)=>{const o={...d};for(const k in v)o[k]=v[k]&&typeof v[k]=="object"&&!Array.isArray(v[k])&&d&&d[k]&&typeof d[k]=="object"&&!Array.isArray(d[k])?{...d[k],...v[k]}:v[k];return o};
const say=t=>{$("#sync").textContent=t||""};
const APP=!!window.PWA,IDB={open:()=>new Promise((a,b)=>{const r=indexedDB.open("pitcher-trainer",1);r.onupgradeneeded=()=>r.result.createObjectStore("kv");r.onsuccess=()=>a(r.result);r.onerror=()=>b(r.error)}),
 async get(){const d=await this.open();return new Promise((a,b)=>{const r=d.transaction("kv").objectStore("kv").get("cache");r.onsuccess=()=>{a(r.result);d.close()};r.onerror=()=>b(r.error)})},
 async set(v){const d=await this.open();return new Promise((a,b)=>{const t=d.transaction("kv","readwrite");t.objectStore("kv").put(v,"cache");t.oncomplete=()=>{a();d.close()};t.onerror=t.onabort=()=>b(t.error)})}};
let iq=Promise.resolve();
function persist(){const v={C,dirty:APP?{}:dirty,t:Date.now()};LS.s("cache",v);
 if(APP){const c=clone(v);iq=iq.then(()=>IDB.set(c)).then(()=>say(""),()=>{const l=LS.g("cache");say(l&&l.t==c.t?"":"Opslaan op je telefoon is mislukt. Maak bij Instellingen nu een back-up en controleer je vrije ruimte.")})}}
function save(k){dirty[k]=(dirty[k]||0)+1;persist();clearTimeout(fl);fl=setTimeout(flush,500)}
const saveS=s=>{C.sessions[s.id]=s;save("s/"+s.id)};
const ref=k=>k.startsWith("s/")?db.collection("data/users/"+uid+"/lists/sessions").doc(k.slice(2)):db.doc("data/users/"+uid+"/"+k);
async function flush(){if(busy||mode!="live")return;busy=true;
 try{for(const k of Object.keys(dirty)){const n=dirty[k],v=k.startsWith("s/")?C.sessions[k.slice(2)]:C[k];
   if(v)await ref(k).set(clone(v));else await ref(k).delete();if(dirty[k]==n)delete dirty[k]}persist();say("")}
 catch(e){say(e&&e.code=="quota_exceeded"?"De opslag is vol. Nieuwe trainingen staan alleen op dit apparaat.":"Nog niet online opgeslagen. Je invoer staat veilig op dit apparaat en wordt straks opnieuw verstuurd.");clearTimeout(fl);fl=setTimeout(flush,15000)}
 busy=false;if(Object.keys(dirty).length&&$("#sync").textContent==""){clearTimeout(fl);fl=setTimeout(flush,400)}}
addEventListener("online",flush);
const typing=()=>/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName||"");
async function start(){
 let cached=LS.g("cache");
 if(APP){try{const i=await IDB.get();if(i&&(!cached||(i.t||0)>=(cached.t||0)))cached=i}catch{}mode="local";navigator.storage?.persist?.().catch(()=>{})}
 if(cached&&cached.C){C={...clone(DEF),...cached.C};for(const k of DOCS)C[k]=merge(DEF[k],C[k]||{});dirty=cached.dirty||{};if(!APP)mode="cache";render()}
 if(APP){render();return}
 const late=setTimeout(()=>{if(mode=="wait")$("#app").innerHTML=`<p id="load">Je gegevens zijn nog niet bereikbaar. Controleer je verbinding, de app probeert het vanzelf opnieuw.<br><br><button data-a="local">Alleen op dit apparaat gebruiken</button></p>`;else if(mode=="cache")say("Geen verbinding. Je werkt met de laatst opgeslagen gegevens, je invoer wordt later verstuurd.")},10000);
 try{const u=await window.claude?.use("user");db=await window.claude?.use("db");uid=u&&await u.id()}catch{db=null}
 if(!db||!uid){clearTimeout(late);if(mode!="local"){mode="local";render();say("Online opslaan lukt hier niet. Je gegevens staan alleen op dit apparaat. Open de app via je Claude-account.")}return}
 const got=new Set(),need=DOCS.length+1;
 const seen=(k,snapOk,ch)=>{if(snapOk)got.add(k);if(got.size==need&&mode!="live"&&mode!="local"){clearTimeout(late);mode="live";say("");render();flush()}else if(ch&&mode=="live"&&!typing()&&!open&&!$("#dlg").open)render()};
 const err=()=>{say("De online opslag reageert niet. Herlaad de app om het opnieuw te proberen.");if(mode=="wait"){mode="local";render()}};
 for(const k of DOCS)db.doc("data/users/"+uid+"/"+k).onSnapshot(s=>{const o=JSON.stringify(C[k]);if(s.exists&&!dirty[k])C[k]=merge(DEF[k],clone(s.data()));persistSoon();seen(k,!s.metadata.fromCache,o!=JSON.stringify(C[k]))},err);
 db.collection("data/users/"+uid+"/lists/sessions").onSnapshot(q=>{const n={};for(const d of q.docs)n[d.id]=clone(d.data());for(const k in dirty)if(k.startsWith("s/")){const i=k.slice(2);if(C.sessions[i])n[i]=C.sessions[i];else delete n[i]}
  const o=JSON.stringify(C.sessions);if(!q.metadata.fromCache||q.size)C.sessions=n;if(open&&!C.sessions[open])open=null;persistSoon();seen("sessions",!q.metadata.fromCache,o!=JSON.stringify(C.sessions))},err)}
let ps;const persistSoon=()=>{clearTimeout(ps);ps=setTimeout(persist,300)};

/* ---------- hulpstukken ---------- */
let tz;const toast=t=>{const e=$("#toast");e.textContent=t;e.hidden=false;clearTimeout(tz);tz=setTimeout(()=>e.hidden=true,4500)};
const unit=id=>{const k=EX[id];return k.m=="sec"||k.reps?"seconden":k.m=="min"?"minuten":"herhalingen"},ush=id=>({seconden:" s",minuten:" min",herhalingen:""})[unit(id)];
const hasW=id=>["w","mb"].includes(EX[id].m);
const rx=it=>{const s=it.sets.filter(x=>!x.top),l=s[s.length-1];return s.length+" × "+l.tr+ush(it.ex)+(hasW(it.ex)?`<br>${nl(l.tw)} kg`:"")};
const sum=it=>doneSets(it).map(s=>hasW(it.ex)?nl(s.w)+" × "+s.r:s.r+ush(it.ex)).join(", ");
const hold=k=>k.load=="bar"?w=>w<=20?"Alleen de stang":"Per kant "+nl((w-20)/2)+" kg op de stang":k.hand?()=>"Gewicht per hand":k.load=="plate"?()=>"Schijven op de stang":()=>"";
function anim(){const h=$("#hfig");if(!h)return;const id=h.dataset.x,still=matchMedia("(prefers-reduced-motion:reduce)").matches;if(still){h.innerHTML=figure(id,1);return}
 const t0=performance.now(),me=h;let last=0;const f=t=>{if(!me.isConnected)return;if(t-last>33){last=t;const p=((t-t0)%3200)/3200,x=p<.35?p/.35:p<.5?1:p<.85?1-(p-.5)/.35:0;me.innerHTML=figure(id,x*x*(3-2*x))}requestAnimationFrame(f)};requestAnimationFrame(f)}
const line=(pts,o={})=>{if(pts.length<1)return"";const W=340,H=170,ys=pts.map(p=>p.y).concat(o.goal||[]),a=Math.min(...ys),b=Math.max(...ys),pad_=(b-a||2)*.15,lo=a-pad_,hi=b+pad_,x0=+dt(pts[0].d),x1=+dt(pts[pts.length-1].d),X=d=>x1==x0?40:40+(+dt(d)-x0)/(x1-x0)*280,Y=v=>H-26-(v-lo)/(hi-lo)*(H-46);
 return`<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${o.l||"Verloop"}">${o.goal?`<path d="M36 ${Y(o.goal)}H330" stroke="var(--mut)" stroke-dasharray="4 5" fill="none"/><text x="330" y="${Y(o.goal)-6}" text-anchor="end">Doel ${nl(o.goal)}</text>`:""}<path d="M${pts.map(p=>X(p.d).toFixed(1)+" "+Y(p.y).toFixed(1)).join("L")}" fill="none" stroke="var(--acc)" stroke-width="3" stroke-linejoin="round"/>${pts.length<25?pts.map(p=>`<circle cx="${X(p.d).toFixed(1)}" cy="${Y(p.y).toFixed(1)}" r="4" fill="var(--acc)"/>`).join(""):""}<text x="4" y="${Y(Math.max(...pts.map(p=>p.y)))+4}">${nl(Math.max(...pts.map(p=>p.y)))}</text>${pts.length>1&&b-a>.3&&Math.abs(Y(a)-Y(Math.max(...pts.map(p=>p.y))))>16?`<text x="4" y="${Y(Math.min(...pts.map(p=>p.y)))+4}">${nl(Math.min(...pts.map(p=>p.y)))}</text>`:""}<text x="40" y="${H-4}">${fd(pts[0].d)}</text>${pts.length>1?`<text x="330" y="${H-4}" text-anchor="end">${fd(pts[pts.length-1].d)}</text>`:""}</svg>`};
const seg=(lab,k,l)=>`<div class="seg"><span>${lab}</span><div>${l.map(([v,t])=>`<button data-a="chk" data-k="${k}" data-v="${v}" aria-pressed="${chk[k]==v}">${t}</button>`).join("")}</div></div>`;

/* ---------- vandaag ---------- */
let skipI=false;const ios=/iPhone|iPad|iPod/.test(navigator.userAgent),alone=()=>navigator.standalone===true||matchMedia("(display-mode:standalone)").matches;
function vInstall(){return`<div class="hero"><h1>Zet de app op je beginscherm</h1><p class="why">Daarna opent hij als gewone app en werkt hij ook zonder internet. Doe dit eerst: de app op je beginscherm heeft zijn eigen opslag.</p><div id="hfig" data-x="shotput"></div></div>
 <ol style="font-size:18px;padding-left:24px;line-height:1.7">${ios?"<li>Open deze pagina in Safari.</li><li>Tik op Deel, het vierkantje met de pijl omhoog. Zie je dat niet, tik dan eerst op de drie puntjes.</li><li>Kies Zet op beginscherm. Laat Open als webapp aan staan.</li><li>Open Pitcher trainer vanaf je beginscherm.</li>":"<li>Open deze pagina op je iPhone in Safari.</li><li>Tik op Deel en kies Zet op beginscherm.</li><li>Open Pitcher trainer vanaf je beginscherm.</li>"}</ol><button class="lnk" data-a="inst">Toch in de browser gebruiken</button>`}
function vSetup(){if(APP&&!skipI&&!alone())return vInstall();const L=["squat","deadlift","bench","dbbench","rdl","pulldown"];return`<div class="hero"><h1>Eerst even kennismaken</h1><p class="why">Met je gewicht en je beste lifts kloppen de kilo's vanaf de eerste training. Weet je een PR niet, laat hem dan leeg. De app begint dan voorzichtig en stelt bij.</p><div id="hfig" data-x="shotput"></div></div>
<h2>Over jou</h2><div class="g2"><label>Lichaamsgewicht (kg)<input id="s-bw" inputmode="decimal" value="${C.profile.bw||""}"></label><label>Tijd per training (min)<input id="s-min" inputmode="numeric" value="${C.profile.min}"></label><label>Fastball nu (mph)<input id="s-velo" inputmode="decimal" value="${C.profile.velo}"></label><label>Doel (mph)<input id="s-goal" inputmode="decimal" value="${C.profile.goal}"></label></div>
<h2>Je beste lifts</h2><p class="mut">Gewicht en hoe vaak je dat deed. Bij dumbbells per hand.</p>${L.map(i=>`<div class="row" style="margin:10px 0"><span>${EX[i].n}</span><label class="fix" style="width:92px">Kg<input id="s-w-${i}" inputmode="decimal"></label><label class="fix" style="width:92px">Reps<input id="s-r-${i}" inputmode="numeric" placeholder="1"></label></div>`).join("")}
<h2>Wanneer gooi je?</h2>${weekSel()}
<h2>Eerste wedstrijd</h2><label>Datum, als je die al weet<input type="date" id="s-game"></label><p class="mut">Hiermee bepaalt de app je off-season. Je hele schema voeg je later toe bij Agenda.</p>
<h2>Wat heb je staan?</h2>${eqSel()}<p><button class="go" data-a="setup">Maak mijn schema</button></p><button class="lnk" data-a="brest">Ik heb al gegevens, zet ze terug</button>`}
const weekSel=()=>`<div class="wk">${[1,2,3,4,5,6,0].map(d=>`<label>${DN[d][0].toUpperCase()+DN[d].slice(1)}<select id="wk-${d}" data-c="wk" data-d="${d}">${THR.map((t,i)=>`<option value="${i}"${(C.throws.week[d]||0)==i?" selected":""}>${t}</option>`).join("")}</select></label>`).join("")}</div>`;
const eqIn=()=>{const p=C.profile,f=(id,l,v,path,m)=>`<label>${l}<input id="${id}" data-c="set" data-p="${path}" inputmode="${m||"decimal"}" value="${esc(typeof v=="number"?nl(v):v)}"></label>`;
 return`<div class="chips">${Object.keys(EQ).map(k=>`<button class="chip" data-a="eq" data-k="${k}" aria-pressed="${!!p.eq[k]}">${EQ[k]}</button>`).join("")}</div><div class="g2" style="margin-top:14px">${[["bar","Barbell"],["db","Dumbbells"],["cable","Kabels en pulldown"]].filter(([k])=>p.eq[k]||k=="cable"&&p.eq.lat).map(([k,n])=>f("e-"+k,n+" tot (kg"+(k=="db"?" per hand":"")+")",p.max[k],"max."+k)+f("f-"+k,"Kleinste stap (kg)",p.step[k],"step."+k)).join("")}</div>${p.eq.mb?`<div style="margin-top:12px">${f("e-mb","Welke medicine balls (kg, met komma ertussen)",p.mb,"mb","text")}</div>`:""}`};
const eqSel=()=>`<p class="mut">Oranje of zwart betekent: heb ik. Tik om aan of uit te zetten.</p><div id="eqb">${eqIn()}</div>`.replace("Oranje of zwart betekent: heb ik. ","Donker betekent dat je het hebt. ");
function vDay(){
 if(!C.profile.setup)return vSetup();
 const d=today(),s=C.sessions[d];if(s&&s.status=="active"&&open==null&&shut!=d)open=d;if(open)return vSession(C.sessions[open]);
 const st=replay(C);if(s)return vDone(s,st);
 const b=build(C,st,d,chk,typ),T=TPL[b.type],P=PH[b.ph],main=(b.items.find(i=>i.role=="m")||b.items.find(i=>i.role=="p")||{ex:"bike"}).ex,g=b.P.T;
 return`<div class="hero"><p class="meta"><span>${fdl(d)}</span><span>${P.n}${b.deload?", lichtere week":""}</span></p><h1>${T.n}</h1><p class="why">${b.why.map(esc).join(" ")}</p><div id="hfig" data-x="${main}"></div><div class="foot"><p class="meta">${b.items.length?`<span>Ongeveer ${mins(b.items)} minuten</span><span>${b.items.length} oefeningen</span>`:"<span>Slaap, eet goed en laat je lichaam het werk doen</span>"}${g.l?`<span>Gooien: ${(g.game?"wedstrijd":THR[g.l].toLowerCase())}</span>`:""}</p>${b.items.length?`<button class="go" data-a="begin">Start training</button>`:`<button class="go" data-a="type" data-v="RC">Toch licht bewegen</button>`}</div></div>
 ${b.type=="RE"?"":`<h2>Hoe sta je ervoor?</h2>${seg("Slaap","sleep",[[1,"Slecht"],[2,"Oké"],[3,"Goed"]])}${seg("Spieren","mus",[[1,"Zwaar"],[2,"Stijf"],[3,"Fris"]])}${seg("Werparm","arm",[[1,"Pijn"],[2,"Gevoelig"],[3,"Goed"]])}${seg("Tijd","min",[[45,"45 min"],[60,"60 min"],[90,"90 min"]])}`}
 ${chk.arm==1?`<div class="note"><b>Pijn aan je arm is geen spierpijn.</b> Alles wat je arm belast is uit deze training gehaald. Gooi vandaag niet, en laat een (sport)fysiotherapeut of arts kijken als het blijft, terugkomt of je krachtverlies of tintelingen merkt.</div>`:""}
 ${b.items.length?`<h2>Je training</h2>${b.items.map((i,n)=>`<button class="li" data-a="info" data-x="${i.ex}">${figure(i.ex,1)}<span><b>${EX[i.ex].n}</b><small>${{p:"Explosief",m:"Hoofdoefening",s:"Kracht",a:"Opbouw",c:"Armcare",k:"Romp",o:"Mobiliteit"}[i.role]}${i.sets[0].top?", met PR-poging":i.est&&EX[i.ex].m=="w"?", startgewicht geschat":""}</small></span><span class="rx num">${rx(i)}</span></button>`).join("")}`:""}
 <h2>Liever iets anders?</h2><div class="chips">${Object.keys(TPL).filter(t=>t!="RE"&&t!=b.type).map(t=>`<button class="chip" data-a="type" data-v="${t}">${TPL[t].n}</button>`).join("")}${typ?`<button class="chip" data-a="type" data-v="">Terug naar advies</button>`:""}</div>
 <h2>Hoe hersteld ben je?</h2>${Object.keys(GRP).filter(k=>k!="core").map(k=>`<div class="bar"><span>${GRP[k]}</span><i style="--w:${b.P.rec[k]}%"></i><span class="num">${b.P.rec[k]}%</span></div>`).join("")}<p class="mut">Geschat uit je getrainde sets, hoe zwaar ze waren en wat je gooide.</p>`}
const prsOn=(s,st)=>s.items.flatMap(i=>(st[i.ex].prs||[]).filter(p=>p.date==s.date).slice(-1).map(p=>({id:i.ex,...p})));
function vDone(s,st){const n=s.items.reduce((a,i)=>a+doneSets(i).length,0),kg=s.items.reduce((a,i)=>a+(EX[i.ex].m=="w"&&!EX[i.ex].reps?doneSets(i).reduce((q,x)=>q+x.w*x.r*(EX[i.ex].hand?2:1)*(EX[i.ex].side?2:1),0):0),0),p=prsOn(s,st),m=build(C,st,add(s.date,1),{}),main=(s.items.find(i=>i.role=="m")||s.items[0]||{ex:"cmj"}).ex;
 return`<div class="hero"><p class="meta"><span>${fdl(s.date)}</span><span>${s.status=="done"?"Opgeslagen":"Nog bezig"}</span></p><h1>${TPL[s.type].n}${s.status=="done"?" zit erop":""}</h1><p class="why">${n} ${n==1?"set":"sets"}${kg?`, samen ${Math.round(kg).toLocaleString("nl-NL")} kilo verplaatst`:""}.</p><div id="hfig" data-x="${main}"></div><div class="foot"><p>Morgen: <b>${TPL[m.type].n}</b>. ${esc(m.why[0]||"")}</p><button class="go" data-a="edit" data-d="${s.date}">${s.status=="done"?"Training aanpassen":"Ga verder"}</button></div></div>
 ${p.length?`<h2>${p.length==1?"Nieuw PR":p.length+" nieuwe PR's"}</h2>${p.map(x=>`<div class="note row"><b>${EX[x.id].n}</b><span class="num fix">${nl(x.old)} → <b>${nl(x.w)} kg</b></span></div>`).join("")}`:""}
 ${APP&&s.status=="done"&&diff(today(),C.profile.backup||Object.keys(C.sessions).sort()[0])>=14?`<div class="note"><b>Tijd voor een back-up.</b> Dan ben je niets kwijt als je van telefoon wisselt.<p><button data-a="bfile" style="background:var(--bg)">Back-up maken</button></p></div>`:""}<h2>Wat je deed</h2>${log(s)}`}
const log=s=>s.items.filter(i=>doneSets(i).length).map(i=>`<button class="li" data-a="info" data-x="${i.ex}">${figure(i.ex,1)}<span><b>${EX[i.ex].n}</b><small class="num">${sum(i)}</small></span><span></span></button>`).join("")||"<p>Geen sets afgevinkt.</p>";

/* ---------- training ---------- */
function vSession(s){const n=s.items.reduce((a,i)=>a+i.sets.filter(x=>x.d).length,0),t=s.items.reduce((a,i)=>a+i.sets.length,0);
 return`<div class="row" style="padding-top:18px;align-items:flex-start"><div><h1 style="font-size:32px">${TPL[s.type].n}</h1><p class="mut">${fdl(s.date)}. <span id="prog">${n} van ${t} sets gedaan</span></p></div><button class="fix" data-a="close">${s.status=="active"?"Overzicht":"Sluiten"}</button></div>
 ${s.type=="RC"||s.type=="PR"?"":`<div class="note"><b>Warming-up, 7 minuten.</b> 3 minuten rustig fietsen of touwtjespringen, dan 8 open books en 8 heupdraaien per kant, 10 lege squats en 15 lichte external rotations.</div>`}
 ${s.items.map((i,x)=>exCard(s,i,x)).join("")}
 <p style="margin-top:24px"><button class="go" data-a="finish">${s.status=="active"?"Training afronden":"Wijzigingen opslaan"}</button></p><button class="lnk" data-a="delask">Training verwijderen</button>`}
function exCard(s,i,x){const k=EX[i.ex],W=hasW(i.ex),l=i.sets[i.sets.length-1],alts=(SLOT[i.slot]||[]).filter(a=>a!=i.ex&&usable(C,a)&&!s.items.some(q=>q.ex==a)),sp=k.load?stepW(C,k):1,all=i.sets.every(q=>q.d);
 const ramp=i.role=="m"&&k.m=="w"&&l.tw>40?[.4,.6,.8].map((p,j)=>nl(Math.max(k.load=="bar"?20:sp,Math.round(l.tw*p/sp)*sp))+" kg × "+[8,5,3][j]).join(", "):"";
 return`<section class="ex" id="ex${x}"><div class="row"><h3>${k.n}</h3><button class="fix" data-a="info" data-x="${i.ex}">Uitleg</button></div><div class="two"><div>${figure(i.ex,0)}<span>Start</span></div><div>${figure(i.ex,1)}<span>Einde</span></div></div>
 <p>${k.c.map(esc).join(". ")}.</p>
 <p class="mut">${k.side?"Per kant. ":""}${W&&hold(k)(l.tw)?hold(k)(l.tw)+". ":""}${i.rest>=120?"Rust "+nl(i.rest/60)+" min. ":"Rust "+i.rest+" s. "}${k.m=="w"&&!k.reps?`Stop als je nog ${i.rir} ${i.rir==1?"herhaling":"herhalingen"} over hebt.`:k.m=="mb"||i.role=="p"?"Elke herhaling zo snel mogelijk.":""}${i.cap?" Je zit op het maximum van je materiaal: zak in 3 seconden en doe meer herhalingen.":""}${i.gap?` Iets lichter, want het is ${i.gap} dagen geleden.`:""}${i.est&&k.m=="w"?" Dit startgewicht is een schatting. Pas het gerust aan.":""}</p>
 ${ramp?`<p class="mut">Opwarmsets: ${ramp}.</p>`:""}${i.sets[0].top?`<div class="note"><b>Je bent klaar voor een PR-poging.</b> Alleen doen met goede techniek en veiligheidssteunen of een spotter. Voelt het niet goed, laat deze set dan open.</div>`:""}
 <div class="set h"><span>Set</span><span style="text-align:center">${W?"Kg":""}</span><span style="text-align:center">${unit(i.ex)[0].toUpperCase()+unit(i.ex).slice(1)}</span><span></span></div>
 ${i.sets.map((q,j)=>`<div class="set num${q.d?" ok":""}${q.top?" top":""}" id="r${x}-${j}"><span>${q.top?"PR":j+1-(i.sets[0].top?1:0)}</span>${W?`<input id="w${x}-${j}" data-c="w" data-i="${x}" data-j="${j}" inputmode="decimal" aria-label="Gewicht set ${j+1}" value="${nl(q.w)}">`:"<span></span>"}<input id="p${x}-${j}" data-c="r" data-i="${x}" data-j="${j}" inputmode="numeric" aria-label="${unit(i.ex)} set ${j+1}" value="${q.r}"><button data-a="set" data-i="${x}" data-j="${j}" aria-pressed="${!!q.d}">${q.d?"Klaar":"Vink af"}</button></div>`).join("")}
 <div id="eff${x}"${all||i.eff!=null?"":" hidden"}>${k.m=="w"&&!k.reps||k.lo&&k.m=="bw"?`<p style="margin:12px 0 0"><b>Hoeveel had je nog over in je laatste set?</b></p><div class="rir">${[0,1,2,3,4].map(v=>`<button data-a="eff" data-i="${x}" data-v="${v}" class="chip" aria-pressed="${i.eff===v}">${v==4?"4+":v}</button>`).join("")}</div>`:""}</div>
 <div class="chips" style="margin-top:10px"><button data-a="addset" data-i="${x}">Set erbij</button>${i.sets.length>1?`<button data-a="delset" data-i="${x}">Set eraf</button>`:""}${alts.length&&!i.sets.some(q=>q.d)?`<button data-a="swap" data-i="${x}">Wissel oefening</button>`:""}</div></section>`}
function redo(x){const s=C.sessions[open],e=$("#ex"+x);if(e)e.outerHTML=exCard(s,s.items[x],x);prog()}
function prog(){const s=C.sessions[open],p=$("#prog");if(p)p.textContent=s.items.reduce((a,i)=>a+i.sets.filter(q=>q.d).length,0)+" van "+s.items.reduce((a,i)=>a+i.sets.length,0)+" sets gedaan"}

/* ---------- agenda ---------- */
function vCal(){const d=today(),P=phase(C,d),w=week(C,d,14),G=[...C.games.list].sort((a,b)=>a.date<b.date?-1:1).filter(g=>g.date>=d);
 return`<h1 style="padding-top:18px">Agenda</h1><p><b>${PH[P.k].n}.</b> ${P.why}. ${PH[P.k].d}</p>
 <h2>Komende twee weken</h2>${w.map((x,i)=>{const T=throwLvl(C,x.date),ds=dt(x.date);return`<button class="day${i?"":" t"}" data-a="day" data-d="${x.date}"><span><b>${DN[ds.getDay()].slice(0,2)}</b><small>${ds.getDate()} ${MN[ds.getMonth()]}</small></span><span><b>${TPL[x.type].n}</b><small>${x.done?"Gedaan. ":""}${T.any.length?"":THR[T.l]}${T.any.map(g=>esc(g.opp||"Wedstrijd")+(g.time?" "+esc(g.time):"")).join(", ")}</small></span>${T.any.length?`<span class="tag">${{start:"Jij pitcht",maybe:"Misschien",no:"Wedstrijd"}[(T.game||T.any[0]).role]}</span>`:"<span></span>"}</button>`}).join("")}<p class="mut">Sla je een dag over of gooi je meer dan gepland, dan schuift dit vanzelf mee.</p>
 <h2>Gooien in een gewone week</h2><p class="mut">Voor één afwijkende dag tik je hierboven op de dag.</p>${weekSel()}
 <h2>Wedstrijden</h2>${G.length?G.slice(0,40).map(g=>`<button class="day" data-a="game" data-id="${esc(g.id)}"><span><b>${fd(g.date)}</b></span><span>${esc(g.opp||"Wedstrijd")}<br><small>${esc(g.time)}</small></span><span class="tag">${{start:"Jij pitcht",maybe:"Misschien",no:"Niet"}[g.role]}</span></button>`).join(""):`<p>Nog geen wedstrijden. Zet je schema erin, dan weet de app precies wanneer je off-season is.</p>`}
 <p><button data-a="game" data-id="">Wedstrijd toevoegen</button></p>
 <h3 style="margin-top:26px">Heel schema uploaden</h3><p class="mut">Een agendabestand (.ics), een CSV, of tekst met op elke regel een datum en tegenstander, bijvoorbeeld "3-4-2027 14:00 HCAW".</p><label>Bestand<input type="file" id="gfile" accept=".ics,.csv,.txt,text/calendar,text/csv,text/plain"></label><label style="margin-top:10px">Of plak de tekst<textarea id="gtext" rows="4"></textarea></label><label style="margin-top:10px">Jouw rol in deze wedstrijden<select id="grole"><option value="maybe">Misschien aan de beurt</option><option value="start">Ik pitch</option><option value="no">Ik pitch niet</option></select></label><p><button data-a="parse">Lees schema</button></p><div id="gprev"></div>`}

/* ---------- oefeningen ---------- */
let fq="";function vEx(){const st=replay(C),C1={legs:"Benen",hinge:"Billen en hamstrings",push:"Borst, schouders en triceps",pull:"Rug",arm:"Armcare en armen",core:"Romp",pw:"Explosief",mob:"Mobiliteit"},by={};for(const i in EX){const k=EX[i],g=k.mob?"mob":k.m=="mb"||k.fix?"pw":Object.keys(k.g).sort((a,b)=>k.g[b]-k.g[a])[0];(by[g]=by[g]||[]).push(i)}
 return`<h1 style="padding-top:18px">Oefeningen en PR's</h1><p>Tik op een oefening om je PR in te stellen, je verloop te zien of hem uit te zetten.</p><label>Zoeken<input id="q" data-c="q" type="search" value="${esc(fq)}"></label>${Object.keys(C1).map(g=>`<div class="grp"><h2>${C1[g]}</h2>${by[g].map(i=>`<button class="li" data-a="info" data-x="${i}" data-n="${esc(EX[i].n.toLowerCase())}">${figure(i,1)}<span><b>${EX[i].n}</b><small>${!usable(C,i)?(C.lifts[i]?.off?"Uitgezet":"Materiaal ontbreekt"):st[i].last?"Laatst "+fd(st[i].last):"Nog niet gedaan"}</small></span><span class="rx num">${bestT(i,st[i])}</span></button>`).join("")}</div>`).join("")}`}
const bestT=(i,x)=>!x.best?"":EX[i].m=="w"?nl(x.best.w)+" kg<br><small>× "+x.best.r+"</small>":EX[i].fix||EX[i].m=="mb"?"":x.best.r+ush(i)+(ush(i)?"":" ×");
const filt=()=>{document.querySelectorAll(".grp").forEach(g=>{let n=0;g.querySelectorAll(".li").forEach(b=>{const h=!b.dataset.n.includes(fq.toLowerCase());b.hidden=h;n+=!h});g.hidden=!n})};
function info(id){const k=EX[id],st=replay(C)[id],o=C.lifts[id]||{},h=st.hist.slice(-40).map(p=>({d:p.date,y:p.e}));
 dialog(`<button class="x" data-a="dx">Sluiten</button><h2 style="margin-top:8px">${k.n}</h2><div class="two"><div>${figure(id,0)}<span>Start</span></div><div>${figure(id,1)}<span>Einde</span></div></div><p>${k.why}</p><ol>${k.c.map(c=>`<li>${c}</li>`).join("")}</ol><p><a href="https://www.youtube.com/results?search_query=${encodeURIComponent(k.q)}" target="_blank" rel="noopener" style="color:var(--act);font-weight:600">Bekijk video's van deze oefening</a></p>
 ${k.m=="w"?`<h3>Je PR</h3><p class="mut">${st.best?`Nu: ${nl(st.best.w)} kg × ${st.best.r} (${fd(st.best.date,1)}).`:"Nog geen PR."} ${k.hand?"Gewicht per hand. ":k.load=="bar"?"Inclusief stang van 20 kg. ":""}${st.est?"":k.reps?"":`Geschat maximum voor 1 herhaling: ${nl(st.e)} kg.`}</p><div class="row" style="align-items:end"><label>Gewicht (kg)<input id="prw" inputmode="decimal" value="${st.best?nl(st.best.w):""}"></label><label>${k.reps?"Seconden":"Herhalingen"}<input id="prr" inputmode="numeric" value="${st.best?st.best.r:1}"></label><button class="fix" data-a="pr" data-x="${id}">Opslaan</button></div><p class="mut">Vanaf nu rekent de app met deze waarde.</p>`:st.best&&!k.fix?`<h3>Je beste</h3><p>${st.best.r}${ush(id)||" herhalingen"}${k.m=="mb"?"":" op "+fd(st.best.date,1)}</p>`:""}
 ${h.length>1?`<h3>Verloop</h3><p class="mut">${k.m=="w"&&!k.reps?"Geschat maximum in kg":k.reps?"Gewicht in kg":unit(id)[0].toUpperCase()+unit(id).slice(1)}</p>${line(h,{l:"Verloop "+k.n})}`:""}
 ${st.prs.length?`<h3>PR's</h3>${st.prs.slice(-6).reverse().map(p=>`<p class="num">${fd(p.date,1)}: <b>${nl(p.w)} kg</b> × ${p.r}</p>`).join("")}`:""}
 <p><button data-a="off" data-x="${id}">${o.off?"Weer gebruiken in mijn schema":"Niet meer in mijn schema"}</button></p>`)}

/* ---------- voortgang ---------- */
function vProg(){const st=replay(C),v=[...C.logs.velo].sort((a,b)=>a.d<b.d?-1:1),now=v.length?v[v.length-1].v:C.profile.velo,best=Math.max(now,...v.map(x=>x.v)),goal=C.profile.goal,bw=[...C.logs.bw].sort((a,b)=>a.d<b.d?-1:1),d=today(),S=Object.values(C.sessions).filter(trained).sort((a,b)=>a.date<b.date?1:-1),wk={};for(const s of S)if(diff(d,s.date)<7&&s.date<=d)for(const i of s.items)for(const g in EX[i.ex]?.g||{})if(EX[i.ex].g[g]>=.4)wk[g]=(wk[g]||0)+doneSets(i).length;
 const prs=Object.keys(EX).flatMap(i=>st[i].prs.map(p=>({i,...p}))).sort((a,b)=>a.date<b.date?1:-1).slice(0,8);
 return`<div class="hero" style="padding-bottom:20px"><h1>${best>=goal?"Doel gehaald":"Op weg naar "+nl(goal)+" mph"}</h1><p class="big num">${nl(best)} <span style="font-size:28px">mph</span></p><p class="why">${best>=goal?"Stel bij Instellingen een nieuw doel in.":"Nog "+nl(goal-best)+" mph te gaan."}</p></div>
 ${v.length>1?`<div style="margin-top:16px">${line(v.map(x=>({d:x.d,y:x.v})),{goal,l:"Fastballsnelheid in mph"})}</div>`:""}
 <h2>Snelheid meten</h2><div class="row" style="align-items:end"><label>Snelste pitch (mph)<input id="nv" inputmode="decimal"></label><label>Datum<input id="nvd" type="date" value="${d}"></label><button class="fix" data-a="velo">Opslaan</button></div>${v.length?`<p class="mut">Laatste: ${v.slice(-3).reverse().map(x=>nl(x.v)+" mph op "+fd(x.d)).join(", ")}. <button class="lnk" data-a="undo" data-k="velo">Laatste verwijderen</button></p>`:""}
 <h2>Lichaamsgewicht</h2><p class="mut">Bij collegepitchers hing lichaamsgewicht het sterkst samen met fastballsnelheid, gevolgd door spiermassa. Groter worden helpt dus, zolang het vooral spier is.</p>${bw.length>1?line(bw.map(x=>({d:x.d,y:x.v})),{l:"Lichaamsgewicht in kg"}):""}<div class="row" style="align-items:end"><label>Gewicht (kg)<input id="nb" inputmode="decimal" placeholder="${nl(C.profile.bw||0)}"></label><button class="fix" data-a="bw">Opslaan</button></div>
 <h2>Sets in de laatste 7 dagen</h2>${Object.keys(GRP).map(g=>`<div class="bar"><span>${GRP[g]}</span><i style="--w:${Math.min(100,(wk[g]||0)*5)}%"></i><span class="num">${wk[g]||0}</span></div>`).join("")}
 <h2>Laatste PR's</h2>${prs.map(p=>`<button class="day" data-a="info" data-x="${p.i}"><span><b>${fd(p.date)}</b></span><span>${EX[p.i].n}</span><span class="num"><b>${nl(p.w)} kg</b></span></button>`).join("")||"<p>Je eerste PR verschijnt hier zodra je zwaarder tilt dan je vorige beste.</p>"}
 <h2>Trainingen</h2>${S.slice(0,60).map(s=>`<button class="day" data-a="past" data-d="${s.date}"><span><b>${fd(s.date)}</b></span><span>${TPL[s.type].n}</span><span class="num">${s.items.reduce((a,i)=>a+doneSets(i).length,0)} sets</span></button>`).join("")||"<p>Nog geen trainingen gelogd.</p>"}<p><button data-a="retro">Vergeten training toevoegen</button></p>`}

/* ---------- instellingen ---------- */
function vSet(){const p=C.profile,f=(id,l,v,path,m)=>`<label>${l}<input id="${id}" data-c="set" data-p="${path}" inputmode="${m||"decimal"}" value="${esc(typeof v=="number"?nl(v):v??"")}"></label>`;
 return`<h1 style="padding-top:18px">Instellingen</h1><h2>Jij</h2><div class="g2">${f("i1","Lichaamsgewicht (kg)",p.bw,"bw")}${f("i2","Tijd per training (min)",p.min,"min")}${f("i3","Startsnelheid (mph)",p.velo,"velo")}${f("i4","Doel (mph)",p.goal,"goal")}</div>
 <h2>Trainingsfase</h2><label>Fase<select id="i5" data-c="phase"><option value="auto">Automatisch, op basis van mijn wedstrijden</option>${Object.keys(PH).map(k=>`<option value="${k}"${p.phase==k?" selected":""}>${PH[k].n}</option>`).join("")}</select></label>
 <h2>Materiaal</h2>${eqSel()}
 ${backup()}
 <h2>Hoe de app denkt</h2><p>Off-season begint met spieropbouw, gaat over in maximale kracht en eindigt de laatste 7 weken voor je eerste wedstrijd met kracht naar snelheid. In het seizoen train je twee keer per week zwaar, rond je wedstrijden.</p><p>Na elke training stelt de app je gewichten bij met je herhalingen en wat je nog over had. Elke vierde stevige week wordt lichter. Cuffwerk blijft altijd licht.</p><p>Kracht is één deel van 95 mph. Je techniek, je gooiprogramma, slaap en eten bepalen de rest. De app vervangt geen coach of fysiotherapeut.</p>`}

/* ---------- back-up ---------- */
const lastB=()=>C.profile.backup?"Laatste back-up: "+fd(C.profile.backup,1)+".":"Je hebt nog geen back-up gemaakt.";
const backup=()=>`<h2>Je gegevens</h2><p>${APP?"Alles staat op deze telefoon: trainingen, gewichten, PR's, snelheid en agenda. Verwijder je de app, dan verdwijnt dat ook. Bewaar daarom af en toe een back-up in Bestanden of iCloud.":"Stap je over naar de app op je beginscherm? Kopieer hier je gegevens en plak ze daar bij Terugzetten."}</p><p class="mut">${APP?lastB():""} Opgeslagen trainingen: ${Object.values(C.sessions).filter(trained).length}.</p><div class="chips">${APP?`<button data-a="bfile">Back-up maken</button>`:""}<button data-a="bcopy">Kopieer gegevens</button><button data-a="brest">Terugzetten</button></div>`;
const dump=()=>JSON.stringify({app:"pitcher-trainer",v:1,op:new Date().toISOString(),C});
function readDump(t){const o=JSON.parse(t);if(o.app!="pitcher-trainer"||!o.C||!o.C.profile||typeof o.C.sessions!="object")throw 0;const n={sessions:{}};for(const k of DOCS)n[k]=merge(DEF[k],o.C[k]||{});
 for(const[k,s]of Object.entries(o.C.sessions))if(/^\d{4}-\d\d-\d\d$/.test(k)&&s&&TPL[s.type]&&Array.isArray(s.items)){s.items=s.items.filter(i=>EX[i.ex]&&Array.isArray(i.sets)&&i.sets.length);for(const i of s.items)for(const q of i.sets)for(const z of["w","r","tw","tr"])q[z]=num(q[z]);s.id=s.date=k;n.sessions[k]=s}
 if(!Array.isArray(n.games.list)||!Array.isArray(n.logs.velo)||!Array.isArray(n.logs.bw))throw 0;n.games.list=n.games.list.filter(g=>/^\d{4}-\d\d-\d\d$/.test(g.date));return n}
let pend=null;

/* ---------- scherm ---------- */
const TABS=[["dag","Vandaag",'<path d="M3 12h2M19 12h2M5 8v8M8 6v12M16 6v12M19 8v8M8 12h8"/>'],["cal","Agenda",'<path d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4"/>'],["ex","Oefeningen",'<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>'],["prog","Voortgang",'<path d="M4 19V5M4 19h16M7 15l4-4 3 2 5-6"/>'],["set","Instellingen",'<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>']];
function render(){if(mode=="wait")return;const n=$("#nav");n.hidden=!C.profile.setup;n.innerHTML=TABS.map(([k,t,i])=>`<button data-a="tab" data-v="${k}"${tab==k?' aria-current="page"':""}><svg viewBox="0 0 24 24" aria-hidden="true">${i}</svg>${t}</button>`).join("");
 $("#app").innerHTML=(!C.profile.setup?vSetup:{dag:vDay,cal:vCal,ex:vEx,prog:vProg,set:vSet}[tab])();anim();if(open)wake();else if(wl){wl.release();wl=null}if(tab=="ex"&&fq)filt()}
function dialog(h){const d=$("#dlg");d.innerHTML=h;if(!d.open)d.showModal();d.scrollTop=0}
$("#dlg").addEventListener("click",e=>{if(e.target.id=="dlg")e.target.close()});
const top_=()=>scrollTo(0,0);

let wl=null;async function wake(){if(!APP||!open||wl||document.visibilityState!="visible")return;try{wl=await navigator.wakeLock?.request("screen")||null;wl?.addEventListener("release",()=>wl=null)}catch{wl=null}}
/* ---------- rusttimer ---------- */
let tEnd=0,tIv;function rest(s){tEnd=Date.now()+s*1000;$("#timer").hidden=false;clearInterval(tIv);tIv=setInterval(tick,250);tick()}
function tick(){const l=Math.ceil((tEnd-Date.now())/1000),e=$("#timer");e.classList.toggle("z",l<=0);$("#tt").textContent=l>0?"Rust "+Math.floor(l/60)+":"+pad(l%60):"Volgende set";if(l<-60){clearInterval(tIv);e.hidden=true}}

/* ---------- acties ---------- */
const readNum=(id)=>num($("#"+id)?.value);
const A={
 async bfile(){const name="pitcher-trainer-"+today()+".json",f=new File([dump()],name,{type:"application/json"});
  try{if(navigator.canShare?.({files:[f]}))await navigator.share({files:[f]});else{const u=URL.createObjectURL(f),a=document.createElement("a");a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),5000)}
   C.profile.backup=today();save("profile");render();toast("Back-up gemaakt.")}catch(e){if(e.name!="AbortError")toast("Back-up maken lukte niet. Gebruik Kopieer gegevens.")}},
 async bcopy(){try{await navigator.clipboard.writeText(dump());toast("Gegevens gekopieerd. Plak ze in de app bij Terugzetten.")}catch{dialog(`<button class="x" data-a="dx">Sluiten</button><h2 style="margin-top:8px">Je gegevens</h2><label>Selecteer alles en kopieer<textarea id="bout" rows="8" readonly></textarea></label>`);$("#bout").value=dump();$("#bout").select()}},
 brest(){pend=null;dialog(`<button class="x" data-a="dx">Sluiten</button><h2 style="margin-top:8px">Gegevens terugzetten</h2><label>Kies je back-up<input type="file" id="bin" accept=".json,application/json"></label><label style="margin-top:12px">Of plak je gekopieerde gegevens<textarea id="btx" rows="5"></textarea></label><p><button class="go" data-a="bcheck">Verder</button></p>`)},
 async bcheck(){try{const f=$("#bin").files[0];pend=readDump(f?await f.text():$("#btx").value.trim())}catch{toast("Dit is geen geldige back-up van Pitcher trainer.");return}
  const n=Object.keys(pend.sessions).length,m=Object.keys(C.sessions).length;dialog(`<h2 style="margin-top:8px">Alles vervangen?</h2><p>De back-up bevat ${n} ${n==1?"training":"trainingen"} en ${pend.games.list.length} wedstrijden. Wat nu in de app staat (${m} ${m==1?"training":"trainingen"}) wordt hierdoor vervangen.</p><div class="row"><button data-a="dx">Annuleren</button><button class="go" style="min-height:44px" data-a="bdo">Vervangen</button></div>`)},
 bdo(){if(!pend)return;const old=Object.keys(C.sessions);C=pend;pend=null;for(const k of DOCS)save(k);for(const k of new Set([...old,...Object.keys(C.sessions)]))save("s/"+k);open=null;tab="dag";$("#dlg").close();render();top_();toast("Je gegevens staan terug.")},
 inst(){skipI=true;render()},
 tab(b){tab=b.dataset.v;open=null;render();top_()},local(){mode="local";render();say("Je gegevens staan alleen op dit apparaat.")},
 setup(){const p=C.profile,bw=readNum("s-bw");if(bw<40||bw>200){toast("Vul eerst je lichaamsgewicht in.");$("#s-bw").focus();return}
  Object.assign(p,{bw,min:lim(readNum("s-min")||90,20,180),velo:readNum("s-velo")||91,goal:readNum("s-goal")||95,setup:1});
  for(const i of["squat","deadlift","bench","dbbench","rdl","pulldown"]){const w=readNum("s-w-"+i);if(w>0)C.lifts[i]={...C.lifts[i],pr:{w,r:lim(Math.round(readNum("s-r-"+i))||1,1,30),ts:Date.now()}}}
  const g=$("#s-game").value;if(g)C.games.list.push({id:"g"+Date.now(),date:g,time:"",opp:"Eerste wedstrijd",role:"maybe"});
  C.logs.velo.push({d:today(),v:p.velo});C.logs.bw.push({d:today(),v:bw});DOCS.forEach(save);render();top_()},
 eq(b){const k=b.dataset.k;C.profile.eq[k]=C.profile.eq[k]?0:1;save("profile");$("#eqb").innerHTML=eqIn()},
 chk(b){const k=b.dataset.k,v=+b.dataset.v;chk[k]==v?delete chk[k]:chk[k]=v;const y=scrollY;render();scrollTo(0,y)},
 type(b){typ=b.dataset.v||null;render();top_()},
 begin(){const s=build(C,replay(C),today(),chk,typ);delete s.P;s.status="active";s.ts=Date.now();saveS(s);open=s.id;typ=null;render();top_()},
 edit(b){open=b.dataset.d;tab="dag";render();top_()},past(b){const s=C.sessions[b.dataset.d];dialog(`<button class="x" data-a="dx">Sluiten</button><h2 style="margin-top:8px">${TPL[s.type].n}</h2><p>${fdl(s.date)}</p>${log(s)}<p><button class="go" data-a="edit" data-d="${s.date}">Aanpassen</button></p>`)},
 close(){shut=open;open=null;render();top_()},
 set(b){const s=C.sessions[open],i=s.items[b.dataset.i],j=+b.dataset.j,q=i.sets[j],k=EX[i.ex];q.d=q.d?0:1;
  if(q.d){if(q.w>0&&k.m=="w"&&!q.top){const st=replay({...C,sessions:Object.fromEntries(Object.entries(C.sessions).filter(([d])=>d!=s.id))})[i.ex];if(st.best&&q.r>0&&q.w>st.best.w)toast("Nieuw PR: "+k.n+" "+nl(q.w)+" kg")}
   if(q.top)toast(q.r>0?"Nieuw PR: "+nl(q.w)+" kg":"Goed geprobeerd. Je volgende gewichten houden hier rekening mee.");
   else if(k.m=="w"&&!k.reps&&q.r<=q.tr-2&&q.w>=q.tw){const sp=stepW(C,k),n=Math.max(k.load=="bar"?20:sp,Math.floor(q.w*.95/sp)*sp);let c=0;for(const z of i.sets.slice(j+1))if(!z.d&&z.w>=q.w&&n<q.w){z.w=n;c=1}if(c)toast("De volgende sets staan op "+nl(n)+" kg.")}
   if(s.date==today()&&s.status=="active")rest(i.rest)}
  saveS(s);redo(+b.dataset.i)},
 eff(b){const s=C.sessions[open],i=s.items[b.dataset.i];i.eff=+b.dataset.v;saveS(s);redo(+b.dataset.i)},
 addset(b){const s=C.sessions[open],i=s.items[b.dataset.i],l=i.sets[i.sets.length-1];i.sets.push({...l,d:0,top:0});saveS(s);redo(+b.dataset.i)},
 delset(b){const s=C.sessions[open],i=s.items[b.dataset.i];i.sets.pop();saveS(s);redo(+b.dataset.i)},
 swap(b){const s=C.sessions[open],x=+b.dataset.i,i=s.items[x],l=SLOT[i.slot].filter(a=>usable(C,a)&&(a==i.ex||!s.items.some(q=>q.ex==a))),n=l[(l.indexOf(i.ex)+1)%l.length],h={...C,sessions:Object.fromEntries(Object.entries(C.sessions).filter(([d])=>d<s.id))};
  const ni=item(C,replay(h),n,i.role,s.ph,{date:s.date,type:s.type,easy:s.deload||s.ph=="tra",low:s.chk?.sleep==1||s.chk?.mus==1,rec:{}});ni.slot=i.slot;s.items[x]=ni;saveS(s);redo(x)},
 finish(){const s=C.sessions[open];if(!s.items.some(i=>i.sets.some(q=>q.d))){toast("Vink eerst minstens één set af.");return}s.status="done";s.end=s.end||Date.now();saveS(s);open=null;$("#timer").hidden=true;clearInterval(tIv);tab=s.date==today()?"dag":"prog";render();top_()},
 delask(){dialog(`<h2 style="margin-top:8px">Deze training verwijderen?</h2><p>De gelogde sets van ${fdl(open)} verdwijnen. Dit kun je niet terugdraaien.</p><div class="row"><button data-a="dx">Bewaren</button><button class="go" style="min-height:44px" data-a="del">Verwijderen</button></div>`)},
 del(){const id=open;delete C.sessions[id];save("s/"+id);open=null;$("#dlg").close();$("#timer").hidden=true;render();top_()},
 info(b){info(b.dataset.x)},dx(){$("#dlg").close()},
 pr(b){const w=readNum("prw"),r=lim(Math.round(readNum("prr"))||1,1,120);if(w<=0||w>500){toast("Vul een geldig gewicht in.");return}const i=b.dataset.x;C.lifts[i]={...C.lifts[i],pr:{w,r,ts:Date.now()}};save("lifts");render();info(i);toast("PR opgeslagen.")},
 off(b){const i=b.dataset.x;C.lifts[i]={...C.lifts[i],off:C.lifts[i]?.off?0:1};save("lifts");render();info(i)},
 velo(){const v=readNum("nv"),d=$("#nvd").value||today();if(v<40||v>110){toast("Vul een snelheid in mph in.");return}C.logs.velo.push({d,v});save("logs");render();toast("Snelheid opgeslagen.")},
 bw(){const v=readNum("nb");if(v<40||v>200){toast("Vul je gewicht in kilo in.");return}C.logs.bw=C.logs.bw.filter(x=>x.d!=today());C.logs.bw.push({d:today(),v});C.profile.bw=v;save("logs");save("profile");render();toast("Gewicht opgeslagen.")},
 undo(b){const l=C.logs[b.dataset.k];l.sort((a,b)=>a.d<b.d?-1:1).pop();save("logs");render()},
 day(b){const d=b.dataset.d,T=throwLvl(C,d),o=C.throws.over[d];dialog(`<button class="x" data-a="dx">Sluiten</button><h2 style="margin-top:8px">${fdl(d)}</h2><label>Gooien op deze dag<select id="dt1" data-c="over" data-d="${d}"><option value="">Zoals normaal (${THR[C.throws.week[dt(d).getDay()]||0].toLowerCase()})</option>${THR.map((t,i)=>`<option value="${i}"${o==i&&o!=null?" selected":""}>${t}</option>`).join("")}</select></label>${T.any.map(g=>`<p><button data-a="game" data-id="${esc(g.id)}">${esc(g.opp||"Wedstrijd")} aanpassen</button></p>`).join("")}<p><button data-a="game" data-id="" data-d="${d}">Wedstrijd toevoegen</button></p>`)},
 game(b){const g=C.games.list.find(x=>x.id==b.dataset.id)||{id:"",date:b.dataset.d||today(),time:"",opp:"",role:"maybe"};dialog(`<button class="x" data-a="dx">Sluiten</button><h2 style="margin-top:8px">${g.id?"Wedstrijd aanpassen":"Wedstrijd toevoegen"}</h2><div class="g2"><label>Datum<input id="gd" type="date" value="${g.date}"></label><label>Tijd<input id="gt" type="time" value="${esc(g.time)}"></label></div><label style="margin-top:12px">Tegenstander<input id="go" value="${esc(g.opp)}"></label><label style="margin-top:12px">Jouw rol<select id="gr">${[["start","Ik pitch"],["maybe","Misschien aan de beurt"],["no","Ik pitch niet"]].map(([v,t])=>`<option value="${v}"${g.role==v?" selected":""}>${t}</option>`).join("")}</select></label><p><button class="go" data-a="gsave" data-id="${esc(g.id)}">Opslaan</button></p>${g.id?`<button class="lnk" data-a="gdel" data-id="${esc(g.id)}">Wedstrijd verwijderen</button>`:""}`)},
 gsave(b){const d=$("#gd").value;if(!d){toast("Kies een datum.");return}const g={id:b.dataset.id||"g"+Date.now(),date:d,time:$("#gt").value,opp:$("#go").value.trim().slice(0,80),role:$("#gr").value};C.games.list=C.games.list.filter(x=>x.id!=g.id).concat(g);save("games");$("#dlg").close();render()},
 gdel(b){C.games.list=C.games.list.filter(x=>x.id!=b.dataset.id);save("games");$("#dlg").close();render()},
 async parse(){const f=$("#gfile").files[0];let t=$("#gtext").value;if(f)t+="\n"+await f.text();const have=new Set(C.games.list.map(g=>g.date+g.time+g.opp));found=parseGames(t,today()).filter(g=>!have.has(g.date+g.time+g.opp));
  $("#gprev").innerHTML=found.length?`<p><b>${found.length} ${found.length==1?"wedstrijd":"wedstrijden"} gevonden.</b> Vink uit wat niet klopt.</p>${found.map((g,i)=>`<label class="row" style="font-weight:400;font-size:16px;border-bottom:1px solid var(--line)"><input type="checkbox" class="fix" id="gx${i}" checked style="width:24px;min-height:44px;margin:0"><span>${fd(g.date,1)} ${esc(g.time)} ${esc(g.opp)}</span></label>`).join("")}<p><button class="go" data-a="gimp">Toevoegen aan agenda</button></p>`:`<p class="note">Geen nieuwe datums gevonden. Zet op elke regel een datum, zoals 3-4-2027, gevolgd door de tegenstander.</p>`},
 gimp(){const r=$("#grole").value,n=found.filter((g,i)=>$("#gx"+i).checked).map((g,i)=>({...g,role:r,id:"g"+Date.now()+"-"+i}));C.games.list.push(...n);save("games");render();toast(n.length+(n.length==1?" wedstrijd":" wedstrijden")+" toegevoegd.")},
 retro(){dialog(`<button class="x" data-a="dx">Sluiten</button><h2 style="margin-top:8px">Vergeten training</h2><label>Datum<input id="rd" type="date" max="${today()}" value="${add(today(),-1)}"></label><label style="margin-top:12px">Training<select id="rt">${Object.keys(TPL).filter(t=>t!="RE").map(t=>`<option value="${t}">${TPL[t].n}</option>`).join("")}</select></label><p><button class="go" data-a="retrogo">Invullen</button></p>`)},
 retrogo(){const d=$("#rd").value;if(!d||d>today()){toast("Kies een dag tot en met vandaag.");return}if(C.sessions[d]){toast("Op deze dag staat al een training.");return}const c={...C,sessions:Object.fromEntries(Object.entries(C.sessions).filter(([x])=>x<d))},s=build(c,replay(c),d,{},$("#rt").value);delete s.P;s.status="active";s.ts=+dt(d);saveS(s);open=d;tab="dag";$("#dlg").close();render();top_()},
 "t+"(){tEnd=Math.max(tEnd,Date.now())+30000;tick()},tx(){clearInterval(tIv);$("#timer").hidden=true}
};
document.addEventListener("click",e=>{const b=e.target.closest("[data-a]");if(!b)return;const d=$("#dlg");if(b.dataset.a=="edit"&&d.open)d.close();A[b.dataset.a](b)});
document.addEventListener("input",e=>{const t=e.target,c=t.dataset.c;if(c=="q"){fq=t.value;filt()}});
document.addEventListener("change",e=>{const t=e.target,c=t.dataset.c;if(!c)return;
 if(c=="w"||c=="r"){const s=C.sessions[open],x=+t.dataset.i,j=+t.dataset.j,i=s.items[x];let v=Math.max(0,num(t.value));if(c=="r")v=Math.round(v);const old=i.sets[j][c];i.sets[j][c]=v;t.value=c=="w"?nl(v):v;if(c=="w")i.sets.forEach((q,n)=>{if(n>j&&!q.d&&!q.top&&!i.sets[j].top&&q.w==old){q.w=v;const z=$("#w"+x+"-"+n);if(z)z.value=nl(v)}});saveS(s)}
 if(c=="wk"){C.throws.week[t.dataset.d]=+t.value;save("throws");if(C.profile.setup){const y=scrollY,id=t.id;render();scrollTo(0,y);$("#"+id)?.focus({preventScroll:true})}}
 if(c=="over"){if(t.value==="")delete C.throws.over[t.dataset.d],C.throws.over={...C.throws.over};else C.throws.over[t.dataset.d]=+t.value;save("throws");render()}
 if(c=="phase"){C.profile.phase=t.value;save("profile")}
 if(c=="set"){const p=t.dataset.p.split("."),txt=t.dataset.p=="mb",v=txt?t.value:num(t.value);if(!txt&&v<=0){toast("Vul een getal groter dan 0 in.");const o=p.length>1?C.profile[p[0]][p[1]]:C.profile[p[0]];t.value=o==null?"":nl(o);return}p.length>1?C.profile[p[0]][p[1]]=v:C.profile[p[0]]=v;save("profile");toast("Opgeslagen.")}
});
document.addEventListener("visibilitychange",()=>{wake();if(document.visibilityState=="hidden")flush();else if(today()!=lastDay){lastDay=today();chk={};typ=null;open=null;render()}});
const hot=window.claude?.hot;hot?.snapshot?.(()=>({tab,open,chk,tEnd}));
const boot=d=>{if(d){tab=d.tab||tab;open=d.open||null;chk=d.chk||{};if(d.tEnd>Date.now())rest((d.tEnd-Date.now())/1000)}start()};
hot?.ready?hot.ready(boot):boot(hot?.data);
}
