// Trainingslogica. Alles is afgeleid van wat je logt, dus een correctie achteraf werkt overal door.
const DEF={profile:{bw:null,velo:91,goal:95,min:90,eq:{bar:1,db:1,cable:1,lat:1,mb:1,aq:1,rack:1,bench:1,pullup:0},max:{bar:120,db:40,cable:100},step:{bar:2.5,db:2,cable:2.5},mb:"1, 3, 9",aq:10,phase:"auto",setup:0},lifts:{},games:{list:[]},throws:{week:{},over:{},lt:[],ctp:null},logs:{velo:[],bw:[],chk:{},health:{}},own:{list:[],ex:[],acts:[]},bp:{list:[],player:"",sync:0},pens:{}};
const pad=n=>String(n).padStart(2,"0"),iso=d=>d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate()),dt=s=>{const[a,b,c]=s.split("-");return new Date(+a,b-1,+c,12)},add=(s,n)=>{const d=dt(s);d.setDate(d.getDate()+n);return iso(d)},diff=(a,b)=>Math.round((dt(a)-dt(b))/864e5);
const f1=(n)=>1+(Math.max(1,n)-1)/30, e1=(w,n)=>w*f1(n), lim=(x,a,b)=>Math.min(b,Math.max(a,x));
const doneSets=it=>it.sets.filter(s=>s.d&&s.r>0);
const clean=(t,n)=>String(t??"").replace(/'/g,"’").replace(/[<>&"`]/g,"").replace(/\s+/g," ").trim().slice(0,n||50);
// Eigen oefeningen worden gewone oefeningen; eigen workouts krijgen hun zwaarte uit wat je echt deed.
function reg(c){if(c.profile.mb=="3, 5")c.profile.mb="1, 3, 9";
 if(c.profile.eqv!=2){const q=c.profile.eq;for(const k of["bar","db","cable","lat","mb","aq"])q[k]=1;if(!q.rack&&!q.bench){q.rack=q.bench=1;q.pullup=0}c.profile.eqv=2}
 for(const o of c.own.ex){const n=clean(o.n)||"Ejercicio propio",g=GRP[o.g]?o.g:"core";EX[o.id]={n,q:n,m:["w","bw","sec"].includes(o.m)?o.m:"w",load:o.m=="w"?"free":undefined,lo:o.m=="sec"?20:6,hi:o.m=="sec"?90:30,g:{[g]:1},arm:["push","pull","arm"].includes(g)?1:0,light:g=="arm"||g=="core"?1:0,own:1,why:"Tu propio ejercicio.",c:[],eq:"",A:[58,50,60,24,63,48,60,48,64,90,56,90,1,1,-1,-1],B:[58,50,60,24,78,14,74,14,64,90,56,90,1,1,-1,-1]}}}
const sName=s=>s.type=="OW"&&s.name?clean(s.name):TPL[s.type].n;
function traits(s){const T=TPL[s.type]||{};if(s.type!="OW")return T;let l=0,u=0,h=0;for(const i of s.items){const k=EX[i.ex];if(!k||k.light||k.mob)continue;const n=doneSets(i).length||(s.status=="plan"?i.sets.length:0);l+=n*((k.g.legs||0)+(k.g.hinge||0));u+=n*((k.g.push||0)+(k.g.pull||0));if(k.m=="w")h+=n}return{heavy:h>=8,low:l>=6,up:u>=6}}
const isHeavy=s=>traits(s).heavy;
const actHeavy=a=>a.i>=3&&a.min>=40;
const trained=s=>s.status=="done"||s.items.some(i=>doneSets(i).length);

function replay(c){
 const st={},bw=c.profile.bw||85,get=id=>st[id]||(st[id]={e:EX[id].rt?EX[id].rt*bw:null,est:true,last:null,best:null,reps:null,hist:[],prs:[],tried:null});
 for(const id in EX)get(id);
 const ev=[];
 for(const id in c.lifts){const p=c.lifts[id]&&c.lifts[id].pr;if(EX[id]&&p&&p.w>0)ev.push({t:p.ts||0,id,p})}
 for(const s of Object.values(c.sessions))if(trained(s))ev.push({t:s.ts||+dt(s.date),s});
 ev.sort((a,b)=>a.t-b.t);
 for(const v of ev){
  if(v.p){const x=get(v.id);x.e=e1(v.p.w,v.p.r||1);x.est=false;x.best={w:v.p.w,r:v.p.r||1,date:iso(new Date(v.t)),man:1};continue}
  for(const it of v.s.items){const x=EX[it.ex]&&get(it.ex),D=doneSets(it);if(!x||!D.length&&!it.sets.some(s=>s.top&&s.d))continue;
   const k=EX[it.ex],date=v.s.date;x.last=date;
   if(k.m!="w"){const b=Math.max(...D.map(s=>s.r));if(!x.best||b>x.best.r)x.best={w:0,r:b,date};
    if(!k.fix&&k.m!="mb"){const hit=D.every(s=>s.r>=s.tr);x.reps=hit&&it.eff!=0?Math.min(k.hi,b+(k.m=="sec"?5:1)):Math.max(k.lo,hit?b:b-1)}x.hist.push({date,e:b});continue}
   for(const s of D)if(!x.best||s.w>x.best.w){const old=x.best;x.best={w:s.w,r:s.r,date};if(old)x.prs.push({date,w:s.w,r:s.r,old:old.w})}
   for(const s of it.sets)if(s.top&&s.d){x.tried=date;if(s.r>0)x.e=Math.max(x.e,e1(s.w,s.r));else x.e*=.97;x.est=false}
   const W=D.filter(s=>!s.top);
   if(W.length&&!k.reps){const ef=it.eff==null?it.rir:it.eff,obs=Math.max(...W.map(s=>e1(s.w,s.r+ef)));
    const plan=it.sets.filter(s=>!s.top).length,hit=W.every(s=>s.r>=s.tr&&s.w>=s.tw)&&W.length>=plan/2;
    if(x.est){x.e=x.e==null?obs:lim(obs,x.e*.4,x.e*2.5);x.est=false}
    else if(obs>x.e)x.e=Math.min(obs,x.e*1.05);
    else if(hit){const d=ef-it.rir;if(!it.easy)x.e*=d>0?1.025:d==0?1.015:d==-1?1:.985}
    else if(ef<3&&!it.easy)x.e=Math.max(x.e*.95,(2*x.e+obs)/3);
    x.hist.push({date,e:x.e})
   }else if(k.reps&&W.length){const w=Math.max(...W.map(s=>s.w)),ok=W.every(s=>s.r>=s.tr);x.est=false;x.e=ok?w+stepW(c,k):w;x.hist.push({date,e:w})}
  }
 }
 return st}

function throwLvl(c,d){
 const g=c.games.list.filter(g=>g.date==d);let l=c.throws.over[d]!=null?+c.throws.over[d]:+(c.throws.week[dt(d).getDay()]||0),game=null;
 for(const x of g){if(x.role=="start"){l=5;game=x}else if(x.role=="maybe"){l=Math.max(l,4);game=game||x}}
 if(gLogs(c).some(x=>x.date==d))l=5;const B=bpAll(c).filter(x=>x.date==d),LT=(c.throws.lt||[]).filter(x=>x.date==d);for(const x of LT)l=Math.max(l,+x.rpe>=8||+x.dist>=60?3:2);for(const x of B)l=Math.max(l,x.kind=="gm"?5:x.kind=="is"?4:3);
 return{l,game,any:g,bp:B,lt:LT}}

// ---- Gooisessies op de telefoon
const PT={FB:"Recta",SI:"Sinker",CT:"Cutter",SL:"Slider",SW:"Sweeper",CB:"Curveball",CH:"Changeup",SP:"Splitter",KN:"Knuckleball"};
const PCOL={FB:"#d62828",SI:"#f77f00",CT:"#9c6644",SL:"#2a9d8f",SW:"#06b28a",CB:"#5a3ad1",CH:"#3a86ff",SP:"#9d4edd",KN:"#6c757d"};
const TK={bp:"Bullpen",sim:"Bullpen con cuentas",gm:"Partido",ct:"Test de control"};
const _ba=new WeakMap();
// Alle gooisessies: eigen (telefoon) plus opgehaald van de teamtablet, als samenvatting.
function bpAll(c){const P=c.pens||{},key=(c._pv||0)+"|"+Object.keys(P).length+"|"+(c.bp?c.bp.list.length+":"+c.bp.sync:""),h=_ba.get(P);if(h&&h.key==key&&h.bp===c.bp)return h.v;
 const own=Object.values(P).filter(s=>s&&Array.isArray(s.pitches)&&s.pitches.length).map(s=>({...bpSum({...s,kind:s.kind=="gm"?"gm":"bp"}),own:1,pk:s.kind})),ids=new Set(own.map(x=>x.id));
 const v=own.concat((c.bp&&c.bp.list||[]).filter(x=>!ids.has(x.id))).sort((a,b)=>a.t-b.t);_ba.set(P,{key,bp:c.bp,v});return v}

// ---- Armbelasting: worpen van de laatste 7 dagen tegen het weekgemiddelde van de 4 weken ervoor
function dayLoad(c,d){let n=0,gm=0;for(const x of bpAll(c))if(x.date==d){n+=x.n*(x.int?Math.max(.5,x.int/100):1);if(x.kind=="gm")gm=1}if(!gm)for(const g of gLogs(c))if(g.date==d)n+=+g.log.p;for(const t of c.throws.lt||[])if(t.date==d)n+=t.n*lim((+t.rpe||5)/10,.3,1);return n}
function wLoad(c,d){let a=0,ch=0,first=null;for(let i=0;i<28;i++){const x=dayLoad(c,add(d,-i));if(i<7)a+=x;ch+=x;if(x)first=i}
 const wk=ch/4,ok=first!=null&&first>=13&&wk>=20;return{a:Math.round(a),wk:Math.round(wk),r:ok?a/wk:null,hi:ok&&a/wk>1.3&&a>=40}}
// ---- Leeftijd en Pitch Smart (MLB en USA Baseball): max pitches per dag en rustdagen
const ageOf=(c,d)=>{const y=Math.round(+c.profile.by);return y>1900?(d?+d.slice(0,4):new Date().getFullYear())-y:null};
const ageGrp=a=>a==null?"adult":a<13?"u13":a<16?"u16":a<19?"u19":"adult";
const PSM=[[10,75],[12,85],[14,95],[16,95],[18,105],[22,120]],PSR={y:[20,35,50,65],m:[30,45,60,75],a:[30,45,60,80]};
function psLim(a){if(a==null||a>22)return null;const b=Math.max(9,a);return{max:(PSM.find(x=>b<=x[0])||[0,120])[1],t:b<=14?PSR.y:b<=18?PSR.m:PSR.a}}
function restAfter(a,n){const L=psLim(a);let r=0;if(L&&n)for(const x of L.t)if(n>x)r++;return r}
const gLogs=c=>(c.games.list||[]).filter(g=>g.log&&+g.log.p>0);
function pitchesOn(c,d){const B=bpAll(c).filter(x=>x.date==d);let n=B.reduce((a,x)=>a+x.n,0);for(const g of gLogs(c))if(g.date==d&&!B.some(x=>x.kind=="gm"))n+=+g.log.p;return n}
function psState(c,d){const a=ageOf(c,d),L=psLim(a);if(!L)return null;let until=null,last=null;
 for(let i=1;i<=7;i++){const dd=add(d,-i),n=pitchesOn(c,dd);if(!n)continue;const r=restAfter(a,n),free=add(dd,r+1);if(!until||free>until){until=free;last={date:dd,n,r}}}
 return{a,max:L.max,today:pitchesOn(c,d),until:until&&until>d?until:null,last}}
const outsTxt=o=>{o=Math.round(+o)||0;const f=o%3;return Math.floor(o/3)+(f?(f==1?"⅓":"⅔"):"")};

// ---- Klachten op de lichaamskaart: vaste regels, aanpassingen en patronen
const BODY={nek:["Cuello",["pull"]],shL:["Hombro izquierdo",["push","pull","arm"]],shR:["Hombro derecho",["push","pull","arm"]],elL:["Codo izquierdo",["arm"]],elR:["Codo derecho",["arm"]],faL:["Antebrazo y mano izquierda",["arm"]],faR:["Antebrazo y mano derecha",["arm"]],borst:["Pecho",["push"]],bovenrug:["Espalda alta",["pull"]],onderrug:["Zona lumbar",["hinge"]],buik:["Abdomen y costado",["core"]],hpL:["Cadera e ingle izquierda",["legs","hinge"]],hpR:["Cadera e ingle derecha",["legs","hinge"]],hmL:["Isquio izquierdo",["hinge"]],hmR:["Isquio derecho",["hinge"]],quL:["Muslo izquierdo",["legs"]],quR:["Muslo derecho",["legs"]],knL:["Rodilla izquierda",["legs"]],knR:["Rodilla derecha",["legs"]],kuL:["Gemelo y espinilla izquierda",["legs"]],kuR:["Gemelo y espinilla derecha",["legs"]],enL:["Tobillo y pie izquierdo",["legs"]],enR:["Tobillo y pie derecho",["legs"]]};
const PKIND={stijf:"Rígido",spier:"Agujetas",gooi:"Dolor al lanzar",scherp:"Agudo o punzante",tint:"Hormigueo o entumecimiento"};
const armIds=c=>{const H=c.profile.hand=="L"?"L":"R";return["sh"+H,"el"+H,"fa"+H]};
const painDay=(c,d)=>((c.logs.pain||{})[d])||{};
function painEval(c,d){const P=c.logs.pain||{},A=armIds(c),a=ageOf(c,d),o={noThrow:0,noArm:0,doctor:0,wait:0,groups:[],rep:[]},G=new Set(),t=painDay(c,d);
 for(const[id,x]of Object.entries(t)){const v=+x.v||0;if(!v||!BODY[id])continue;const arm=A.includes(id);
  if(arm&&(x.k=="scherp"||x.k=="tint")){o.noThrow=o.noArm=o.doctor=1}
  if(arm&&v>=4)o.noThrow=o.noArm=1;
  if(arm&&a!=null&&a<16)o.noThrow=1;
  if(!arm&&v>=4)for(const g of BODY[id][1])G.add(g)}
 let hi=null;for(let i=1;i<=30;i++){const dd=add(d,-i),q=P[dd]||{};if(A.some(id=>q[id]&&+q[id].v>=4)){hi=dd;break}}
 if(hi){let ok=0;for(let dd=add(hi,1);dd<=d;dd=add(dd,1)){const q=P[dd],k=(c.logs.chk||{})[dd]||{},m=q?Math.max(0,...A.map(id=>q[id]?+q[id].v||0:0)):null;if(m!=null?m<2:k.arm==3)ok++}if(ok<2){o.noThrow=o.noArm=o.wait=1}}
 for(const id of Object.keys(BODY)){let n=0;for(let i=0;i<14;i++){const q=(P[add(d,-i)]||{})[id];if(q&&+q.v>=2)n++}if(n>=3){o.rep.push(id);o.doctor=1}}
 o.groups=[...G];return o}
// Wat er de dag ervoor gebeurde, naast klachten de dag erna (alleen binnen dezelfde pitcher).
function painPat(c){const P=c.logs.pain||{},A=armIds(c),K=c.logs.chk||{},days=Object.keys(P).concat(Object.keys(K)).sort();if(days.length<10)return[];
 const t=iso(new Date()),from=add(t,-150),S=c.sessions||{},armDay=d=>{const s=S[d];return!!(s&&s.items&&s.items.some(i=>EX[i.ex]&&EX[i.ex].arm&&doneSets(i).length))},up=d=>{const s=S[d];return!!(s&&s.items&&s.items.some(i=>EX[i.ex]&&((EX[i.ex].g||{}).push>=.5||(EX[i.ex].g||{}).pull>=.5)&&doneSets(i).length>=2))},lo=d=>{const s=S[d];return!!(s&&s.items&&s.items.some(i=>EX[i.ex]&&((EX[i.ex].g||{}).legs>=.5||(EX[i.ex].g||{}).hinge>=.5)&&doneSets(i).length>=2))},thr=d=>pitchesOn(c,d)>=30;
 const TR={arm:["armtraining",armDay],up:["entrenamiento pesado de tren superior",up],lo:["entrenamiento pesado de piernas",lo],thr:["una sesión de 30+ lanzamientos",thr]},R={arm:A,onderrug:["onderrug"],benen:["hmL","hmR","quL","quR","knL","knR"]},out=[];
 const seen=[...new Set(days)].filter(d=>d>=from&&d<=t);
 for(const[rk,ids]of Object.entries(R))for(const[tk,[tn,f]]of Object.entries(TR)){let a=0,an=0,b=0,bn=0;for(const d of seen){const q=P[d]||{},hurt=ids.some(id=>q[id]&&+q[id].v>=2)||rk=="arm"&&(K[d]||{}).arm==1;if(f(add(d,-1))){an++;a+=hurt}else{bn++;b+=hurt}}
  if(an>=4&&bn>=4){const ra=a/an,rb=b/bn;if(ra-rb>=.35&&a>=3)out.push({r:rk,t:tk,tn,a,an,b,bn,bad:1});else if(rb-ra>=.35&&b>=3)out.push({r:rk,t:tk,tn,a,an,b,bn,bad:0})}}
 return out}

// ---- Opbouwschema voor gooien na een rustperiode (algemeen interval-gooiprogramma)
const RAMP=[[14,2],[18,2],[18,3],[27,2],[27,3],[37,2],[37,3],[46,2],[46,3],[0,20,50],[0,30,75],[0,40,90]];
const rampSteps=c=>{const a=ageOf(c);return RAMP.filter(s=>!(a!=null&&a<16&&s[0]>37))};
function rampState(c,d){const R=c.throws.ramp;if(!R||!R.on)return null;const S=rampSteps(c),i=Math.min(R.i||0,S.length),done=R.done||{},last=Object.values(done).sort().pop()||null,pe=painEval(c,d);
 const ps=psState(c,d),n1=last?add(last,2):d,next=ps&&ps.until&&ps.until>n1?ps.until:n1,ready=i<S.length&&next<=d&&!pe.noThrow,step=S[i];return{i,n:S.length,step,ready,last,next,pe,fin:i>=S.length,today:Object.entries(done).find(([k,v])=>v==d)}}
function rampAdvise(c,d){if(c.throws.ramp&&c.throws.ramp.on)return 0;let gap=0;for(let i=1;i<=60;i++){if(dayLoad(c,add(d,-i))>0||pitchesOn(c,add(d,-i))>0)break;gap++}return gap>=14&&gap<60?gap:0}

// ---- Command-test: vaste locaties, advies wanneer
const CTL=[["Arriba lado del brazo",3.5,4],["Arriba lado del guante",13.5,4],["Abajo lado del brazo",3.5,18],["Abajo lado del guante",13.5,18],["Abajo al centro",8.5,18.5]];
function ctPlan(c){const H=c.profile.hand=="L"?"L":"R",A=(c.profile.ars&&c.profile.ars.length?c.profile.ars:["FB","CH","SL"]).slice(0,3),L=[];
 const pts=[...A,A[0]].slice(0,4);for(const t of pts)for(const[n,x,y]of CTL)L.push({t,n,x:H=="R"?x:17-x,y});
 let s=7;const rnd=()=>(s=(s*16807)%2147483647)/2147483647;for(let i=L.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[L[i],L[j]]=[L[j],L[i]]}return L}
function ctLast(c){const l=Object.values(c.pens||{}).filter(s=>s.kind=="ct"&&s.status=="done").map(s=>iso(new Date(s.date))).sort();return l[l.length-1]||null}
function ctOk(c,d,chk0){const T=throwLvl(c,d),tm=throwLvl(c,add(d,1));if(T.game||tm.game||T.l<2||T.l>3)return false;if(wLoad(c,d).hi)return false;if(d==iso(new Date())){const r=recovery(c,d,chk0);if(r.arm<70||chk0&&chk0.arm&&chk0.arm<3)return false}return true}
function ctAdvice(c,d,chk0){const L=ctLast(c),due=L?add(L,14):d,from=due>d?due:d;for(let i=0;i<14;i++){const x=add(from,i);if(ctOk(c,x,i==0&&x==d?chk0:null))return{date:x,due,last:L}}return{date:null,due,last:L}}
// Gezondheid en check-in rond een gooidag: slaap (1 slecht, 3 goed), HRV t.o.v. eigen gemiddelde, armgevoel, belasting.
function hRow(c,d){const H=c.logs.health||{},K=c.logs.chk||{},h=H[d],k=K[d]||{};let sl=null;if(h&&+h.s>0)sl=+h.s<6.5?1:+h.s>=7.5?3:2;else if(k.sleep)sl=k.sleep;
 let hrv=null;if(h&&+h.hrv>0){const p=[];for(let i=1;i<=30;i++){const q=H[add(d,-i)];if(q&&+q.hrv>0)p.push(+q.hrv)}if(p.length>=5)hrv=+h.hrv/(p.reduce((a,b)=>a+b,0)/p.length)}
 return{sl,hrv,ac:k.arm||null,wr:wLoad(c,add(d,-1)).r}}
// ---- Twins Bullpen: belasting van gelogde bullpens en verbanden met je training
const BPK={bp:"Bullpen",is:"Intersquad",gm:"Partido"};
const bpBest=c=>Math.max(+c.profile.velo||0,...c.logs.velo.map(v=>+v.v||0),...bpAll(c).map(x=>+x.vm||0));
function bpLoad(c,B){const best=bpBest(c);let u=0;for(const x of B){let f=x.kind=="gm"?1.3:x.kind=="is"?1.15:1;if(x.int)f=lim(Math.pow(x.int/100,1.5)*1.1,.35,1.35)*(x.kind=="gm"?1.1:1);else if(x.va&&best)f=lim(1+(x.va-(best-5))*.06,.75,1.35)*(x.kind=="gm"?1.1:1);u+=(+x.n||0)*f}
 const k=lim(u/32,.3,2.5);return{arm:34*k,pull:18*k,legs:10*k,hinge:10*k}}
function bpSum(s){const all=s.pitches.filter(p=>p&&isFinite(+p.x)),reg=s.excl?[]:all.filter(p=>!p.f),use=reg.length?reg:all,avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null,r1=x=>x==null?null:Math.round(x*10)/10,
 t=use.filter(p=>p.tx!=null&&isFinite(+p.tx)),ds=t.map(p=>Math.hypot(p.x-p.tx,p.y-p.ty)),V=a=>a.map(p=>+p.v).filter(v=>v>40&&v<110),PI=p=>{if(s.sets&&s.sets.length){const t=s.sets[Math.min(p.si||0,s.sets.length-1)];return t&&+t.int||null}return+s.int||null},wI=all.map(PI).filter(Boolean),hv=use.filter(p=>{const i=PI(p);return i==null||i>=90}),va=V(hv),vr0=V(use),vm=V(all),d=new Date(s.date);
 return{id:clean(s.id,40),date:iso(d),t:+d||0,kind:BPK[s.kind]?s.kind:"bp",n:all.length,nr:reg.length,ex:s.excl?1:0,acc:r1(avg(ds.map(x=>Math.max(0,Math.min(100,100*(1-(x-2)/12)))))),hit:t.length?r1(ds.filter(x=>x<=6).length/t.length*100):null,sp:use.length?r1(use.filter(p=>p.r!="B").length/use.length*100):null,va:r1(avg(va)),vr:r1(avg(vr0)),int:wI.length?Math.round(avg(wI)):null,vm:vm.length?Math.max(...vm):null,foc:clean(s.focus,80)}}
const FAC=[{k:"sl",n:"Dormiste mal",d:"menos de 6,5 horas de sueño o mal en tu check-in",A:r=>r.sl==1,B:r=>r.sl==3},{k:"hrv",n:"HRV más baja de lo normal",d:"HRV 10% o más por debajo de tu media",A:r=>r.hrv!=null&&r.hrv<.9,B:r=>r.hrv!=null&&r.hrv>=1},{k:"ac",n:"Brazo de lanzar sensible en el check-in",A:r=>r.ac&&r.ac<=2,B:r=>r.ac==3},{k:"wr",n:"Lanzaste mucho más de lo normal",d:"en los 7 días anteriores, 30% por encima de tu media semanal",A:r=>r.wr!=null&&r.wr>1.3,B:r=>r.wr!=null&&r.wr<=1.1},{k:"lo",n:"Piernas cansadas",d:"piernas recuperadas menos del 75%",A:r=>r.lo<75,B:r=>r.lo>=85},{k:"up",n:"Tren superior cargado",d:"pecho y espalda recuperados menos del 75%",A:r=>r.up<75,B:r=>r.up>=85},{k:"arm",n:"Brazo de lanzar aún no recuperado",d:"brazo recuperado menos del 60%",A:r=>r.arm<60,B:r=>r.arm>=85},
 {k:"yl",n:"Pierna pesada el día anterior",A:r=>r.yl,B:r=>!r.yl&&!r.yu},{k:"yu",n:"Tren superior pesado el día anterior",A:r=>r.yu,B:r=>!r.yl&&!r.yu},{k:"sd",n:"Primero fuerza, el mismo día",A:r=>r.sd,B:r=>!r.sd}];
const MET=[["va","velo",.7,"mph","más","menos"],["acc","precisión",4,"puntos","más","menos"],["sp","strike%",5,"procentpunt","hoger","lager"]];
const _bi=new WeakMap();
function bpIns(c){const all=bpAll(c),L=all.filter(x=>!x.ex&&x.nr>=8),last=L.reduce((a,x)=>x.date>a?x.date:a,""),key=L.length+"|"+Object.values(c.sessions).filter(s=>s.date<=last&&trained(s)).length+"|"+c.own.acts.length,h=_bi.get(all);
 if(h&&h.key==key)return h.v;
 const S=Object.values(c.sessions).filter(trained),rows=L.map(x=>{const r=recovery(c,x.date),y=S.find(s=>s.date==add(x.date,-1)),Y=y?traits(y):{};return{...x,lo:(r.legs+r.hinge)/2,up:(r.push+r.pull)/2,arm:r.arm,yl:Y.heavy&&Y.low?1:0,yu:Y.heavy&&Y.up?1:0,sd:S.some(s=>s.date==x.date&&(s.ts||0)<x.t)?1:0,...hRow(c,x.date)}});
 const mean=a=>a.reduce((x,y)=>x+y,0)/a.length,hurt={},res=FAC.map(f=>{const A=rows.filter(f.A),B=rows.filter(f.B),m=MET.map(([k,n,th,u,up,dn])=>{const a=A.map(r=>r[k]).filter(v=>v!=null),b=B.map(r=>r[k]).filter(v=>v!=null);if(a.length<3||b.length<3)return{k,n,u,up,dn,na:a.length,nb:b.length};const df=mean(a)-mean(b);return{k,n,u,up,dn,na:a.length,nb:b.length,df,sig:Math.abs(df)>=th}});
  if(m.some(x=>x.sig&&x.df<0))hurt[f.k]=1;return{...f,nA:A.length,nB:B.length,m}});
 const v={rows,res,hurt,n:L.length};_bi.set(all,{key,v});return v}

function phase(c,d){
 const P=(k,why,left)=>({k,why,left});
 if(c.profile.phase&&c.profile.phase!="auto")return P(c.profile.phase,"Ajustado por ti");
 const G=c.games.list.map(g=>diff(g.date,d)).sort((a,b)=>a-b),nx=G.find(x=>x>=0),pv=[...G].reverse().find(x=>x<0);
 if(nx!=null&&(nx<=7||(pv!=null&&pv>=-14&&nx<=21)))return P("sea",nx?"Próximo partido en "+nx+(nx==1?" día":" días"):"Día de partido",nx);
 if(pv!=null&&pv>=-14&&(nx==null||nx>28))return P("tra","Tu último partido acaba de pasar",nx);
 if(nx!=null){const w=Math.ceil(nx/7),t="Faltan "+w+(w==1?" semana":" semanas")+" para tu primer partido";return nx<=49?P("pow",t,nx):nx<=112?P("str",t,nx):P("hyp",t,nx)}
 const s0=Object.keys(c.sessions).sort()[0]||d,w=Math.floor(Math.max(0,diff(d,s0))/7)%16;
 return w<6?P("hyp","Pretemporada, aún no hay partidos en tu calendario"):w<12?P("str","Pretemporada, aún no hay partidos en tu calendario"):P("pow","Pretemporada, aún no hay partidos en tu calendario")}

function past(c,d){return Object.values(c.sessions).filter(s=>s.date<d&&trained(s))}
function deload(c,d,ph){
 if(!["hyp","str","pow"].includes(ph))return false;
 const p=past(c,d),dl=p.filter(s=>s.deload&&diff(d,s.date)<=27).map(s=>s.date).sort()[0];
 if(dl)return diff(d,dl)<7;
 return p.filter(s=>isHeavy(s)&&diff(d,s.date)<=23).length>=(ph=="pow"?9:12)}

function recovery(c,d,chk){
 const f={legs:0,hinge:0,push:0,pull:0,arm:0,core:0};
 for(const s of past(c,d)){const n=diff(d,s.date);if(n>9)continue;
  for(const it of s.items){const k=EX[it.ex];if(!k)continue;const q=doneSets(it).length*8*(it.eff!=null&&it.eff<=0?1.25:1)*(it.easy?.7:1)*(k.light?.4:1);for(const g in k.g)f[g]+=q*k.g[g]*Math.pow(.5,n/(g=="arm"?1.2:1))}}
 for(const a of c.own.acts){const n=diff(d,a.date);if(n<0||n>6)continue;const q=Math.min(85,(+a.min||0)/60*[0,12,28,50][a.i]);for(const g of a.g)if(g in f)f[g]+=q*Math.pow(.5,n)}
 const T=[{},{arm:4},{arm:16,pull:8},{arm:34,pull:18,legs:10,hinge:10},{arm:48,pull:26,legs:15,hinge:15},{arm:62,pull:36,legs:22,hinge:24}];
 for(let n=1;n<7;n++){const th=throwLvl(c,add(d,-n)),t=th.bp.length||th.lt.length?bpLoad(c,[...th.bp,...th.lt.map(x=>({kind:"bp",n:x.n*.6,int:lim((+x.rpe||5)*10,30,100)}))]):T[th.l];for(const g in t)f[g]+=t[g]*Math.pow(.5,n-.5)}
 const m=chk&&chk.mus==1?1.35:1,r={};
 for(const g in f)r[g]=Math.round(100-Math.min(100,f[g]*m));
 if(chk&&chk.arm==2)r.arm=Math.max(0,r.arm-25);if(chk&&chk.arm==1)r.arm=0;
 return r}

function pick(c,d,chk){
 const P=phase(c,d),ph=PH[P.k],rec=recovery(c,d,chk),p=past(c,d),I=bpIns(c),hLo=I.hurt.lo||I.hurt.yl,hUp=I.hurt.up||I.hurt.yu,T=throwLvl(c,d),tm=throwLvl(c,add(d,1)),ys=throwLvl(c,add(d,-1)),on=n=>p.find(s=>s.date==add(d,-n)),why=[];
 const R=(type,...w)=>({type,why:w,rec,P,T,tm});
 if(T.l>=4&&T.game)return R("PR",T.game.role=="start"?"Hoy lanzas. Solo activación, nada de entrenamiento pesado.":"Hoy puedes entrar a lanzar. Solo activación.");
 const act=n=>c.own.acts.filter(a=>a.date==add(d,-n)),hv=n=>on(n)&&isHeavy(on(n))||act(n).some(actHeavy),tired=act(0).some(actHeavy);let run=0;while(on(run+1)&&on(run+1).type!="RE"||act(run+1).some(a=>a.i>1))run++;
 if(run>=6)return R("RE","Has entrenado 6 días seguidos. Hoy creces descansando.");
 if(tired)return R("RC","Hoy ya hiciste una actividad pesada. Déjalo ahí o haz solo trabajo ligero.");
 if(tm.game)return R("RC","Partido mañana: hoy mantente fresco.");
 const W=wLoad(c,add(d,-1)),wHi=W.hi;let h7=0;for(let n=1;n<7;n++)if(hv(n))h7++;const two=hv(1)&&hv(2);
 if(h7>=ph.cap)return R("RC","Esta semana ya hiciste "+h7+" sesiones pesadas. Es estímulo suficiente para esta fase.");
 if(two)return R("RC","Dos días pesados seguidos. Hoy ligero, para darlo todo mañana.");
 if(P.k=="sea"&&hv(1))return R("RC","Ayer entrenaste pesado. En temporada dejas un día suave en medio.");
 const cand=P.k=="sea"?["FA","FB"]:["LA","UA","LB","UB"],lastOf=t=>{const x=p.filter(s=>s.type==t).map(s=>s.date).sort().pop();return x?Math.min(10,diff(d,x)):10};
 const sc=cand.map(t=>{const k=TPL[t],r=Math.min(...k.g.map(g=>g=="arm"?rec[g]+30:rec[g]));let v=r+lastOf(t)*7;
  if(k.up){if(wHi)v-=40;if(T.l>=3)v-=18;if(ys.l>=3)v-=18;if(tm.l>=3)v-=hUp?60:25;if(chk&&chk.arm<3)v-=40}
  if(k.low){if(T.l>=3)v+=12;if(ys.l>=3)v+=6;if(tm.l>=3)v-=hLo?60:8}
  if(t=="FA"&&ys.l>=4)v+=30;const y1=on(1)&&traits(on(1));if(y1&&(y1.low&&k.low||y1.up&&k.up))v-=1000;return{t,r,v}}).sort((a,b)=>b.v-a.v);
 const ok=sc.find(x=>x.v>-500&&x.r>=(P.k=="sea"?45:60));
 if(!ok)return R("RC","Tus músculos no están lo bastante recuperados para una sesión pesada.");
 const k=TPL[ok.t];why.push(k.g.filter(g=>g!="arm").map(g=>GRP[g]+" "+rec[g]+"%").join(", ")+" hersteld.");
 if(k.low&&T.l>=3)why.push("Hoy lanzas fuerte, así que las piernas encajan mejor. Lanza primero, entrena después.");
 else if(k.low&&ys.l>=3)why.push("Tu brazo descansa después de ayer.");
 else if(T.l>=2)why.push("Lanza primero y luego haz la fuerza.");
 if(k.low&&tm.l>=3)why.push("Mañana lanzas fuerte, quédate con el peso indicado.");
 if(tm.l>=3&&hLo&&!k.low)why.push("Mañana lanzas. Tus bullpens muestran que lanzas peor tras pierna pesada, así que hoy nada pesado de piernas.");
 if(wHi&&!k.up)why.push("En la última semana lanzaste un "+Math.round((W.r-1)*100)+"% más de lo normal. Tu tren superior y tu brazo descansan un poco.");
 if(tm.l>=3&&hUp&&!k.up)why.push("Mañana lanzas. Tus bullpens muestran que lanzas peor con el tren superior cargado, así que hoy nada pesado de tren superior.");
 return R(ok.t,...why)}

const ballFor=(c,want)=>{const l=String(c.profile.mb).split(/[;,\s]+(?=\d)/).map(x=>parseFloat(x.replace(",","."))).filter(x=>x>0);return l.length?l.reduce((a,b)=>Math.abs(b-want)<Math.abs(a-want)?b:a):want};
function usable(c,id){const k=EX[id];return!!EX[id]&&!(c.lifts[id]&&c.lifts[id].off)&&needs(id).every(n=>c.profile.eq[n])}
function needs(id){const k=EX[id],l={bar:"bar",plate:"bar",db:"db",cable:id=="pulldown"?"lat":"cable",aq:"aq"}[k.load];return[...(k.need||[]),...(l?[l]:[]),...(k.m=="mb"&&k.load!="aq"?["mb"]:[])]}
function maxW(c,k){return k.load=="free"?999:k.load=="plate"?60:k.load=="bar"?c.profile.max.bar:k.load=="db"?c.profile.max.db:c.profile.max.cable}
function stepW(c,k){return k.load=="plate"?2.5:+c.profile.step[k.load]||2.5}

function item(c,st,id,role,ph,o){
 const k=EX[id],x=st[id],P=PH[ph];let[n,lo,hi,rir]=role=="m"?P.m:role=="s"?P.s:P.a,rest=role=="m"?(ph=="hyp"?150:180):role=="s"?120:75;
 if(role=="c"){n=ph=="sea"||o.type=="PR"?2:3;lo=12;hi=15;rir=3;rest=45}
 if(role=="k"){n=ph=="sea"?2:3;lo=8;hi=12;rir=2;rest=45}
 if(role=="p"){n=o.type=="PR"?2:P.p;rest=75}
 if(role=="o"){n=k.m=="min"?1:2;rest=15}
 if(k.light&&role=="a"){lo=Math.max(lo,10);hi=15;rest=60}
 if(o.easy){n=Math.max(1,Math.round(n*.6));rir=Math.min(4,rir+2)}
 else if(o.low){if(n>2&&role!="c")n--;rir=Math.min(4,rir+1)}
 const it={ex:id,role,rir,rest,eff:null,sets:[]};if(o.easy)it.easy=1;
 const mk=(w,r)=>{for(let i=0;i<n;i++)it.sets.push({tw:w,tr:r,w,r,d:0})};
 if(k.m=="mb"){mk(k.load=="aq"?+c.profile.aq||0:ballFor(c,id=="slam"&&ph=="hyp"?9:id=="shotput"&&(ph=="pow"||ph=="sea")?1:3),k.reps0);return it}
 if(k.fix){mk(0,k.fix);return it}
 if(k.m!="w"){mk(0,x.reps||k.lo+(k.m=="sec"?5:1));return it}
 if(x.e==null){mk(0,lo);it.est=true;return it}
 let e=x.e;const rl=REL[id];if(x.est&&rl&&!st[rl[0]].est)e=st[rl[0]].e*rl[1];if(x.last&&!x.est){const g=diff(o.date,x.last);e*=g>60?.85:g>28?.9:g>14?.95:1;if(g>14)it.gap=g}
 const sp=stepW(c,k),mx=maxW(c,k),mn=k.load=="bar"?20:sp;
 if(k.reps){mk(lim(Math.floor(e/sp)*sp,mn,mx),x.est?30:40);it.est=x.est;return it}
 let w=Math.floor(e/f1(lo+rir)/sp+1e-6)*sp;it.est=x.est;
 if(x.est)w=Math.floor(w*.9/sp)*sp;
 w=Math.round(w*100)/100;
 if(w>mx){w=mx;it.cap=1}w=Math.max(w,mn);
 const reps=Math.floor((e/w-1)*30+1-rir+1e-6);
 mk(w,lim(reps,w==mn?Math.min(lo,5):lo,it.cap?hi+6:hi));
 // PR-poging
 const b=x.best;
 if(role=="m"&&k.load=="bar"&&k.big&&b&&x.hist.length>=4&&!x.est&&!o.easy&&!o.low&&["str","pow"].includes(ph)&&o.rec[Object.keys(k.g)[0]]>=80&&(!x.tried||diff(o.date,x.tried)>=21)){
  const aim=Math.min(mx,Math.floor(e*.95/sp)*sp);if(aim>=b.w+sp&&aim>w)it.sets.unshift({tw:aim,tr:1,w:aim,r:1,d:0,top:1})}
 return it}

const roleOf=(id,first)=>{const k=EX[id];return k.mob?"o":k.m=="mb"&&k.load!="aq"||k.fix?"p":k.g.core>=.5?"k":k.light?"c":k.m=="w"&&k.big&&first?"m":k.m=="w"&&k.big?"s":"a"};
// Letters per blok: A1 en A2 wissel je af, met kortere rust.
function label(its){const g=[...new Set(its.map(i=>i.bl))];for(const i of its){if(!i.bl)continue;const m=its.filter(q=>q.bl==i.bl);i.lab="ABCDEFGH"[g.indexOf(i.bl)]+(m.length>1?m.indexOf(i)+1:"");i.r0=i.r0||i.rest;i.rest=m.length>1&&i.role!="m"&&i.role!="o"?Math.min(i.r0,i.role=="s"?75:i.role=="a"?60:45):i.r0}}
const workT=it=>{const k=EX[it.ex],s=it.sets[0];return it.sets.length*((k.m=="min"?s.tr*60:(k.m=="sec"||k.reps?s.tr:Math.max(20,s.tr*4))*(k.side?2:1))+it.rest)+40};
const mins=its=>Math.round((its.length?420:0)/60+its.reduce((a,i)=>a+workT(i)+(i.role=="m"?300:0),0)/60);

function build(c,st,d,chk,typ){
 chk={...(chk||{})};const pe=painEval(c,d),pat=painPat(c),age=ageOf(c,d),ag=ageGrp(age),pw=[];if(pe.noArm&&chk.arm!=1){chk.arm=1;pw.push("Se quitaron los ejercicios que cargan el brazo por tus molestias.")}if(pe.groups.length)pw.push("Ajustado a tus molestias: sin carga pesada en "+pe.groups.map(g=>GRP[g].toLowerCase()).join(", ")+".");
 const armPat=pat.find(p=>p.bad&&p.r=="arm"&&p.t=="arm");if(armPat&&throwLvl(c,add(d,1)).l>=2&&chk.arm!=1){chk.arm=2;pw.push("Hoy sin entrenamiento de brazo: en tu caso, las molestias en el brazo coincidían con entrenar el brazo el día antes de lanzar.")}
 const cp=typ&&typ.startsWith("coach:")?((c.coach&&c.coach.plans)||[]).find(p=>p.id==typ.slice(6)&&p.data&&Array.isArray(p.data.items)):null,P=pick(c,d,chk),own=cp?{n:cp.title||"Entrenamiento de tu coach",ex:cp.data.items.map(i=>i&&i.ex).filter(x=>EX[x])}:typ&&typ.startsWith("own:")?c.own.list.find(o=>o.id==typ.slice(4))||{n:"Entrenamiento propio",ex:[]}:null,type=own?"OW":typ||P.type,ph=P.P.k,dl=deload(c,d,ph),low=chk.sleep==1||chk.mus==1,T=TPL[type],o={date:d,type,easy:dl||ph=="tra",low,rec:P.rec};
 let its=[];const used=new Set();
 for(const e of T.l){const[bl,sl,role]=e.split(" ");let l=SLOT[sl].filter(i=>usable(c,i)&&!used.has(i));
  if(chk.arm==1){l=l.filter(i=>!EX[i].arm);if(sl=="squat"&&l.includes("goblet"))l=["goblet"]}
  if(chk.arm==2)l=l.filter(i=>!EX[i].arm);
  if(pe.groups.length)l=l.filter(i=>!pe.groups.some(g=>((EX[i].g||{})[g]||0)>=.5));
  if(!l.length)continue;used.add(l[0]);const it=item(c,st,l[0],role,ph,o);it.slot=sl;it.bl=bl;its.push(it)}
 label(its);
 if(own){let big=0;for(const id of own.ex){const k=EX[id];if(!k||chk.arm>=1&&k.arm||pe.groups.some(g=>((k.g||{})[g]||0)>=.5))continue;const r=roleOf(id,!big);if(r=="m")big=1;const it=item(c,st,id,r,ph,o);it.slot=Object.keys(SLOT).find(s=>SLOT[s][0]==id);its.push(it)}}
 if(cp){const q=cp.data.items.filter(i=>i&&EX[i.ex]).map(i=>({...i}));for(const it of its){const j=q.findIndex(x=>x.ex==it.ex&&!x.u);if(j<0)continue;const x=q[j];x.u=1;const n=Math.max(1,Math.min(12,Math.round(+x.n)||it.sets.length)),b=it.sets[0]||{w:0,tr:8},w=x.w!=null&&x.w!==""&&isFinite(+x.w)?+x.w:b.w,r=Math.max(1,Math.round(+x.r)||b.tr);it.sets=Array.from({length:n},()=>({tw:w,tr:r,w,r,d:0}));if(+x.rest)it.rest=+x.rest;if(x.note)it.note=String(x.note).slice(0,120);it.coach=1}}
 if(ag=="u13"&&!cp&&type!="RE"&&type!="PR"){its=[];for(const id of["cmj","broad","bound","pushup","deadbug","sideplank","openbook","h9090"]){if(!EX[id]||chk.arm>=1&&EX[id].arm)continue;const it=item(c,st,id,["cmj","broad","bound"].includes(id)?"p":id=="openbook"||id=="h9090"?"o":"k",ph,{...o,easy:1});it.slot=id;its.push(it)}label(its);pw.push("Menores de 13 años: movimiento, saltos y core con tu propio peso. Sin pesas.")}
 else if(ag=="u16"){for(const it of its){const k=EX[it.ex];if(k&&k.m=="w"){const st_=c.profile.step&&c.profile.step[k.load]||2.5;it.sets=it.sets.slice(0,2).map(s=>{const w=Math.max(0,Math.round(s.w*.7/st_)*st_),r=Math.max(10,Math.min(15,s.r+4));return{tw:w,tr:r,w,r,d:0}})}for(const s of it.sets)delete s.top}pw.push("Jóvenes de 13 a 16 años: técnica primero, pesos ligeros, 10 a 15 repeticiones, con la supervisión de un entrenador.")}
 else if(ag=="u19"){for(const it of its)for(const s of it.sets)delete s.top}
 const lim_=own?1e9:chk.min||c.profile.min||90,cut=["fore","calf","sp","tri","carry","delt","curl","arot","stab","add","y","side","er","ham","rot","anti","face","thrust","split","land","lunge","jump","bug"];
 for(const s of cut){if(mins(its)<=lim_)break;its=its.filter(i=>i.slot!=s);label(its)}
 while(mins(its)>lim_&&its.some(i=>i.sets.length>2)){const i=its.reduce((a,b)=>b.sets.length>a.sets.length?b:a);i.sets.pop()}
 const why=cp?["Entrenamiento de tu coach."].concat(cp.data.note?[String(cp.data.note).slice(0,200)]:[]).concat(chk.arm==1?["Se quitaron los ejercicios que cargan el brazo por tu check-in."]:[]):typ&&typ!=P.type?["Elegido por ti. El consejo era: "+TPL[P.type].n+"."].concat(own&&P.type=="RC"||own&&P.type=="RE"?[P.why[0]]:[]):[...P.why];
 why.push(...pw);if(dl)why.push("Semana ligera: llevas tres semanas fuertes, ahora tu cuerpo se pone al día.");
 if(low)why.push("Ajustado a cómo te sientes: algunas series menos y más reserva.");
 return{id:d,date:d,type,...(own?{name:own.n}:{}),...(cp?{plan:cp.id}:{}),ph,deload:dl?1:0,status:"plan",chk:{...chk},why,items:its,P}}

function week(c,d,n,startIdx){
 const cc={...c,sessions:{...c.sessions}},st=replay(c),out=[];
 for(let i=0;i<n;i++){const x=add(d,i),ex=cc.sessions[x];
  if(ex&&(trained(ex)||ex.status=="done")){out.push({date:x,type:ex.type,name:sName(ex),done:1});continue}
  const s=build(cc,st,x,{});out.push({date:x,type:s.type,ph:s.ph,deload:s.deload});
  if(s.type!="RE")cc.sessions[x]={...s,status:"done",items:s.items.map(i=>({...i,eff:2,sets:i.sets.map(q=>({...q,d:1}))}))}}
 return out}

const MN=["jan","feb","maa","apr","mei","jun","jul","aug","sep","okt","nov","dec"],ME={mar:2,mrt:2,may:4,oct:9};
function parseGames(t,today){
 const out=[],push=(date,time,opp)=>{if(/^\d{4}-\d\d-\d\d$/.test(date)&&iso(dt(date))==date)out.push({date,time:time||"",opp:(opp||"").replace(/\\([,;])/g,"$1").replace(/^[\s,;:|"-]+|[\s,;:|"-]+$/g,"").replace(/[,;|\t]+/g," ").replace(/\s+/g," ").slice(0,80)})};
 if(/BEGIN:VEVENT/.test(t)){t=t.replace(/\r?\n[ \t]/g,"");for(const v of t.split("BEGIN:VEVENT").slice(1)){const m=v.match(/DTSTART[^:\n]*:(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)\d\d(Z?))?/),s=(v.match(/SUMMARY[^:\n]*:(.*)/)||[])[1];if(!m)continue;
   if(m[6]){const z=new Date(Date.UTC(+m[1],m[2]-1,+m[3],+m[4],+m[5]));push(iso(z),pad(z.getHours())+":"+pad(z.getMinutes()),s)}else push(m[1]+"-"+m[2]+"-"+m[3],m[4]?m[4]+":"+m[5]:"",s)}return out}
 for(const L of t.split(/\r?\n/)){let m,y,mo,da;
  if(m=L.match(/(\d{4})-(\d{1,2})-(\d{1,2})/)){y=+m[1];mo=+m[2];da=+m[3]}
  else if(m=L.match(/\b(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4}|\d{2})\b/)){da=+m[1];mo=+m[2];y=+m[3];if(y<100)y+=2000}
  else if(m=L.match(/\b(\d{1,2})\s+(jan|feb|maa|mrt|mar|apr|mei|may|jun|jul|aug|sep|okt|oct|nov|dec)[a-z]*\.?(?:\s+(\d{4}))?/i)){da=+m[1];const k=m[2].toLowerCase();mo=(ME[k]!=null?ME[k]:MN.indexOf(k))+1;y=+m[3]||0}
  else if(m=L.match(/\b(\d{1,2})[-\/](\d{1,2})\b(?!:)/)){da=+m[1];mo=+m[2];y=0}
  else continue;
  if(!y){y=+today.slice(0,4);if(y+"-"+pad(mo)+"-"+pad(da)<today)y++}
  const rest=L.replace(m[0]," "),h=rest.match(/\b([01]?\d|2[0-3])[:.]([0-5]\d)\b/);
  push(y+"-"+pad(mo)+"-"+pad(da),h?pad(h[1])+":"+h[2]:"",(h?rest.replace(h[0]," "):rest).replace(/\b(ma|di|wo|do|vr|za|zo|maandag|dinsdag|woensdag|donderdag|vrijdag|zaterdag|zondag)\b\.?/gi," ").replace(/\buur\b/i," "))}
 return out}
