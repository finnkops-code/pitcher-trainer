// Dashboard voor coaches: team, sleutels, overzicht per pitcher en planning.
{
const LOC="ja-JP";
const $=s=>document.querySelector(s),esc=s=>String(s??"").replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";"),r1=x=>x==null?null:Math.round(x*10)/10;
const nm=x=>x==null||x===""?"–":String(r1(x)).replace(".",LOC=="nl-NL"||LOC=="es-ES"?",":".");
const fdt=d=>d?new Date(d.length==10?d+"T12:00":d).toLocaleDateString(LOC,{weekday:"short",day:"numeric",month:"short"}):"–";
const ago=t=>{if(!t)return"まだなし";const m=(Date.now()-new Date(t))/6e4;return m<60?Math.max(1,Math.round(m))+" 分前":m<1440?Math.round(m/60)+" 時間前":Math.round(m/1440)+" 日前"};
const mergeD=(d,v)=>{const o={...d};for(const k in v)o[k]=v[k]&&typeof v[k]=="object"&&!Array.isArray(v[k])&&d&&d[k]&&typeof d[k]=="object"&&!Array.isArray(d[k])?mergeD(d[k],v[k]):v[k];return o};
let ME=null,team=null,R=[],data={},plans=[],view="team",sel=null,busy=0,draft=null;
const toast=t=>{const e=$("#toast");e.textContent=t;e.style.display="block";clearTimeout(toast.t);toast.t=setTimeout(()=>e.style.display="none",3500)};
const errT=e=>({invalid_credentials:"メールアドレスかパスワードが違います。",email_not_confirmed:"届いたメールでメールアドレスを確認してください。",offline:"接続がありません。",user_already_exists:"このメールアドレスのアカウントはすでにあります。",weak_password:"8文字以上のパスワードにしてください。",over_email_send_rate_limit:"メール送信が多すぎます。1時間後に再度お試しください。",not_allowed:"このチームではその操作はできません。",seat_limit:"その枠数はまだ使えません。サブスクリプションなしでは最大3人の試用チームを作成できます。"})[e&&e.code]||"うまくいきませんでした。もう一度お試しください。";
const players=()=>R.filter(r=>r.player_id),pname=r=>r.player_name||r.label||r.email||"選手";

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

function vAuth(){return`<main><div class="auth"><h1>Pitcher trainer コーチ版</h1><p class="mut">投手の投球セッション、ワークアウト、腕の負荷を確認。チームのワークアウトを作成し、各投手に専用のキーを渡せます。</p>
 <label>メールアドレス<input id="ae" type="email" autocomplete="username"></label><label>パスワード<input id="ap" type="password" autocomplete="current-password"></label>
 <p class="row"><button class="go" data-a="in">ログイン</button><button class="b" data-a="up">アカウント作成</button></p><p><button class="lnk" data-a="rs">パスワードを忘れた</button></p><p class="mut" style="margin-top:30px"><a href="privacy.html">プライバシーポリシー</a> · <a href="voorwaarden.html">利用規約</a></p></div></main>`}
function vNew(){return`<main><h1>チームを作成</h1><p class="mut">必要な投手枠の数を選んでください。各枠に、1人の投手がアプリで入力する固有のキーが付きます。投手ごとの支払いは後日対応。</p><p>作成できる枠: ${Math.max(0,ME.allowance??3)} ${ (ME.allowance??3)==1?"plek":"plekken"} aanmaken.</p>
 <div class="card"><label>チーム名<input id="tn" maxlength="80"></label><label>投手数<input id="ts" type="number" min="1" max="200" value="${Math.max(1,Math.min(10,ME.allowance??3))}"></label><p><button class="go" data-a="mk">チームを作成</button></p></div>${foot()}</main>`}

function vTeam(){const P=players();if(!P.length)return`<h1>${esc(team.name)}</h1><div class="card"><p>まだ投手が連携していません。各投手にキーを渡してください: <button class="lnk" data-a="go" data-v="keys">選手とキー</button>。アプリの設定、アカウントとチームで入力します。</p></div>`;
 return`<h1>${esc(team.name)}</h1><p class="mut">過去30日。腕の負荷は7日間の投球数と、その前4週間の平均との比較です。</p><div class="tw"><table><tr><th>投手</th><th class="n">投球数 7日間</th><th>腕の負荷</th><th class="n">最高球速 (mph)</th><th class="n">精度</th><th class="n">ストライク%</th><th class="n">ワークアウト 7日</th><th>最近のワークアウト</th><th>最終アクティブ</th></tr>
 ${P.map(r=>{const c=data[r.player_id];if(!c)return"";const s=stats(c),w=s.W;return`<tr><td><button class="lnk" data-a="pl" data-v="${esc(r.player_id)}">${esc(pname(r))}</button></td><td class="n">${w.a}</td><td>${w.hi?`<span class="tag bad">急増</span>`:w.r!=null?`<span class="tag ok">${nm(w.r)}×</span>`:`<span class="tag n">データ不足</span>`}</td><td class="n">${nm(s.top)}</td><td class="n">${nm(s.acc)}</td><td class="n">${s.sp==null?"–":Math.round(s.sp)+"%"}</td><td class="n">${s.wk7}</td><td>${fdt(s.last)}</td><td>${ago(r.last_sync)}</td></tr>`}).join("")}</table></div>`}

function vPlayer(){const r=R.find(x=>x.player_id==sel),c=data[sel];if(!r||!c)return`<p>この投手はもうチームにいません。</p>`;const s=stats(c),w=s.W,st=replay(c);
 const prs=Object.keys(st).filter(id=>st[id].best&&st[id].best.w>0&&EX[id]&&EX[id].m=="w").sort((a,b)=>(st[b].best.date||"").localeCompare(st[a].best.date||"")).slice(0,10);
 const B=s.B.slice().sort((a,b)=>b.t-a.t).slice(0,30),S=s.S.slice().sort((a,b)=>b.date.localeCompare(a.date)).slice(0,20);
 return`<p><button class="lnk" data-a="go" data-v="team">← チームに戻る</button></p><h1>${esc(pname(r))}</h1>
 <div class="kpis"><div class="kpi"><b>${w.a}</b><span>球(7日間)${w.wk?"、平均 "+w.wk+" 週あたり":""}</span></div><div class="kpi"><b>${nm(s.top)}</b><span>最高球速 (mph)、30日</span></div><div class="kpi"><b>${nm(s.acc)}</b><span>精度、30日</span></div><div class="kpi"><b>${s.sp==null?"–":Math.round(s.sp)+"%"}</b><span>ストライク率、30日</span></div></div>
 ${w.hi?`<div class="card"><span class="tag bad">腕の負荷</span> この投手は ${Math.round((w.r-1)*100)}% 普段より多く投げています。投球量の急な増加は腕と肘の既知のリスクです。短いセッションか低い強度を計画してください。</div>`:""}
 <h2>投球セッション</h2>${B.length?`<div class="tw"><table><tr><th>日付</th><th>種類</th><th class="n">投球数</th><th class="n">強度</th><th class="n">平均球速</th><th class="n">最高球速</th><th class="n">精度</th><th class="n">ストライク%</th><th>フォーカス</th></tr>${B.map(x=>`<tr><td>${fdt(x.date)}</td><td>${esc(TK[x.kind]||x.kind)}</td><td class="n">${x.n}</td><td class="n">${x.int?x.int+"%":"–"}</td><td class="n">${nm(x.va)}</td><td class="n">${nm(x.vm)}</td><td class="n">${nm(x.acc)}</td><td class="n">${x.sp==null?"–":Math.round(x.sp)+"%"}</td><td>${esc(x.foc||"")}</td></tr>`).join("")}</table></div>`:`<p class="mut">まだ投球セッションがありません。</p>`}
 <h2>ワークアウト</h2>${S.length?`<div class="tw"><table><tr><th>日付</th><th>ワークアウト</th><th>実施内容</th></tr>${S.map(x=>`<tr><td>${fdt(x.date)}</td><td>${esc(sName(x))}${x.plan?` <span class="tag n">コーチ作成</span>`:""}</td><td class="w">${x.items.filter(i=>doneSets(i).length&&EX[i.ex]).map(i=>{const D=doneSets(i);return esc(EX[i.ex].n)+" "+D.length+"×"+D.map(q=>q.r).join("/")+(D.some(q=>q.w)?" @ "+nm(Math.max(...D.map(q=>+q.w||0)))+" kg":"")}).join("; ")}</td></tr>`).join("")}</table></div>`:`<p class="mut">ワークアウトはまだありません。</p>`}
 <h2>試合</h2>${(()=>{const G=gLogs(c).sort((a,b)=>a.date<b.date?1:-1).slice(0,15);return G.length?`<div class="tw"><table><tr><th>日付</th><th>対戦相手</th><th class="n">投球回</th><th class="n">投球数</th><th class="n">K</th><th class="n">BB</th><th class="n">H</th><th class="n">ストライク%</th><th class="n">最高球速</th><th class="n">疲労度</th></tr>${G.map(g=>{const l=g.log;return`<tr><td>${fdt(g.date)}</td><td>${esc(g.opp||"")}</td><td class="n">${outsTxt(l.o)}</td><td class="n">${l.p}</td><td class="n">${l.k}</td><td class="n">${l.bb}</td><td class="n">${l.h}</td><td class="n">${l.s?Math.round(l.s/l.p*100)+"%":"–"}</td><td class="n">${nm(l.v)}</td><td class="n">${l.f||"–"}</td></tr>`}).join("")}</table></div>`:`<p class="mut">まだ試合の記録はありません。</p>`})()}
 <h2>自己ベスト</h2>${prs.length?`<div class="tw"><table><tr><th>種目</th><th class="n">重量</th><th class="n">回数</th><th>日付</th></tr>${prs.map(id=>`<tr><td>${esc(EX[id].n)}</td><td class="n">${nm(st[id].best.w)} kg</td><td class="n">${st[id].best.r}</td><td>${fdt(st[id].best.date)}</td></tr>`).join("")}</table></div>`:`<p class="mut">自己ベストはまだありません。</p>`}
 <p class="mut" style="margin-top:24px">チェックイン、睡眠、不調はコーチと共有されません。</p>`}

function vKeys(){return`<h1>選手とキー</h1><p class="mut">${R.length} 枠。投手ごとに1つのキーを渡してください。アプリの設定、アカウントとチームで入力します。キーは1アカウントのみ有効です。ログインできる端末は同時に1台で、新しい端末に切り替えられるのは月3回まで。それ以上はあなたが新しい端末を許可します。</p>
 <div class="tw"><table><tr><th>枠の名前</th><th>キー</th><th>投手</th><th>最終アクティブ</th><th></th></tr>${R.map(r=>`<tr><td><input value="${esc(r.label||"")}" data-c="label" data-id="${esc(r.seat_id)}" placeholder="Bijvoorbeeld rugnummer" maxlength="60"></td><td><code>${esc(r.code)}</code> <button class="b" data-a="cp" data-v="${esc(r.code)}">コピー</button></td><td>${r.player_id?esc(pname(r))+(r.email?`<br><span class="mut">${esc(r.email)}</span>`:""):`<span class="mut">未使用</span>`}</td><td>${r.player_id?ago(r.last_sync):""}</td><td>${r.player_id?`<button class="b" data-a="dev" data-v="${esc(r.player_id)}">端末を許可</button> <button class="b del" data-a="free" data-v="${esc(r.seat_id)}">枠を解放</button>`:""}</td></tr>`).join("")}</table></div>`}

const THL=()=>THR.map((t,i)=>`<option value="${i}">${esc(t)}</option>`).join("");
const exOpts=v=>Object.keys(EX).filter(id=>!EX[id].own).sort((a,b)=>EX[a].n.localeCompare(EX[b].n)).map(id=>`<option value="${id}"${id==v?" selected":""}>${esc(EX[id].n)}</option>`).join("");
function vPlan(){const t=iso(new Date());draft=draft||{day:add(t,1),who:"",kind:"workout",title:"",note:"",l:3,items:[{ex:"frontsquat",n:3,r:5,w:""}]};const d=draft,P=players();
 const up=plans.filter(p=>p.day>=t);
 return`<h1>予定</h1><p class="mut">その日、投手はアプリであなたのワークアウト(セット、回数、重量)を受け取ります。重量を空欄にすると、自己ベストからアプリが提案します。ワークアウトは変更しませんが、投手が腕の不調を報告した場合は腕に負担のかかる種目を外します。投球日の設定は投手の投球予定を変更します。</p>
 <div class="card"><div class="row"><div><label>日付</label><input type="date" id="pd" value="${d.day}"></div><div><label>対象</label><select id="pw"><option value="">チーム全体</option>${P.map(r=>`<option value="${esc(r.player_id)}"${d.who==r.player_id?" selected":""}>${esc(pname(r))}</option>`).join("")}</select></div><div><label>種類</label><select id="pk" data-c="kind"><option value="workout"${d.kind=="workout"?" selected":""}>Workout</option><option value="throw"${d.kind=="throw"?" selected":""}>Gooien</option></select></div></div>
 ${d.kind=="workout"?`<div class="row"><div style="flex:1;min-width:220px"><label>タイトル</label><input id="ptt" value="${esc(d.title)}" placeholder="Bijvoorbeeld Onderlichaam zwaar" style="width:100%"></div></div>
 <div class="tw" style="margin-top:12px"><table><tr><th>種目</th><th class="n">セット</th><th class="n">回数</th><th class="n">kg(任意)</th><th></th></tr>${d.items.map((x,i)=>`<tr><td><select data-i="${i}" data-f="ex">${exOpts(x.ex)}</select></td><td class="n"><input type="number" min="1" max="12" value="${x.n}" data-i="${i}" data-f="n"></td><td class="n"><input type="number" min="1" max="100" value="${x.r}" data-i="${i}" data-f="r"></td><td class="n"><input type="number" min="0" step="0.5" value="${x.w}" data-i="${i}" data-f="w"></td><td><button class="b del" data-a="rm" data-v="${i}">削除</button></td></tr>`).join("")}</table></div>
 <p><button class="b" data-a="addex">種目を追加</button></p>`:`<label>その日の投球</label><select id="pl">${THL()}</select>`}
 <label>投手へのメモ</label><textarea id="pn" rows="2" style="width:100%" maxlength="200">${esc(d.note)}</textarea>
 <p><button class="go" data-a="save">予定に追加</button></p></div>
 <h2>予定済み</h2>${up.length?`<div class="tw"><table><tr><th>日付</th><th>対象</th><th>種類</th><th>内容</th><th></th></tr>${up.map(p=>`<tr><td>${fdt(p.day)}</td><td>${p.player_id?esc(pname(R.find(r=>r.player_id==p.player_id)||{})):"チーム全体"}</td><td>${p.kind=="workout"?"ワークアウト":"投球"}</td><td class="w">${p.kind=="workout"?esc(p.title||"")+": "+(p.data.items||[]).map(x=>esc((EX[x.ex]||{n:x.ex}).n)+" "+x.n+"×"+x.r+(x.w!==""&&x.w!=null?" @ "+nm(x.w)+" kg":"")).join(", "):esc(THR[p.data.l]||"")}${p.data.note?`<br><span class="mut">${esc(p.data.note)}</span>`:""}</td><td><button class="b del" data-a="pdel" data-v="${esc(p.id)}">削除</button></td></tr>`).join("")}</table></div>`:`<p class="mut">まだ予定はありません。</p>`}`}

function draw(){const a=$("#app");if(!Cloud.user()){a.innerHTML=vAuth();return}if(busy&&!ME){a.innerHTML=`<main><p>読み込み中…</p></main>`;return}if(!ME)return;
 if(!team){a.innerHTML=`<header><b>Pitcher trainer</b><span class="sp"></span><button data-a="out">ログアウト</button></header>`+vNew();return}
 a.innerHTML=`<header><b>Pitcher trainer</b><span>${esc(team.name)}</span><span class="sp"></span><span>${esc(Cloud.user().email)}</span><button data-a="out">ログアウト</button></header>
 <nav>${[["team","概要"],["keys","選手とキー"],["plan","予定"]].map(([k,n])=>`<button data-a="go" data-v="${k}" aria-pressed="${view==k||view=="player"&&k=="team"}">${n}</button>`).join("")}<span style="flex:1"></span><button data-a="reload">更新</button></nav>
 <main>${busy?`<p class="mut">更新中…</p>`:""}${view=="keys"?vKeys():view=="plan"?vPlan():view=="player"?vPlayer():vTeam()}${foot()}</main>`}
const foot=()=>`<p class="mut" style="margin-top:40px;border-top:1px solid var(--line);padding-top:14px"><a href="privacy.html">プライバシーポリシー</a> · <a href="voorwaarden.html">利用規約</a> · <button class="lnk" data-a="del" style="color:var(--bad)">アカウントを削除</button></p>`;

const keepDraft=()=>{if(!draft||view!="plan")return;const g=id=>{const e=$(id);return e?e.value:undefined};draft.day=g("#pd")||draft.day;draft.who=g("#pw")??draft.who;draft.title=g("#ptt")??draft.title;draft.note=g("#pn")??draft.note;if($("#pl"))draft.l=+g("#pl")};
const A={
 async in(){try{await Cloud.signIn($("#ae").value.trim(),$("#ap").value);load()}catch(e){toast(errT(e))}},
 async up(){const e=$("#ae").value.trim(),p=$("#ap").value;if(p.length<8){toast("8文字以上のパスワードにしてください。");return}try{const r=await Cloud.signUp(e,p);r=="in"?load():toast("メールを確認してアカウントを有効にし、ここでログインしてください。")}catch(x){toast(errT(x))}},
 async rs(){const e=$("#ae").value.trim();if(!e){toast("先にメールアドレスを入力してください。");return}try{await Cloud.reset(e);toast("パスワード再設定のメールを送りました。")}catch(x){toast(errT(x))}},
 async del(b){if(b.dataset.sure!="1"){b.dataset.sure="1";b.textContent="アカウント、チーム、キー、予定が完全に削除されます。もう一度タップして確定してください。";return}try{await Cloud.rpc("delete_account");await Cloud.signOut();ME=team=null;R=[];draw();toast("アカウントを削除しました。")}catch(e){toast(errT(e))}},
 async out(){await Cloud.signOut();ME=team=null;R=[];draw()},
 async mk(){const n=$("#tn").value.trim(),s=Math.round(+$("#ts").value);if(!n){toast("チーム名を入力してください。");return}if(!(s>=1&&s<=200)){toast("投手数は1〜200で選んでください。");return}try{await Cloud.rpc("create_team",{p_name:n,p_seats:s});view="keys";await load();toast("チームを作成しました。")}catch(e){toast(errT(e))}},
 go(b){keepDraft();view=b.dataset.v;sel=null;draw();scrollTo(0,0)},
 pl(b){sel=b.dataset.v;view="player";draw();scrollTo(0,0)},
 reload(){keepDraft();load()},
 async cp(b){try{await navigator.clipboard.writeText(b.dataset.v);toast("キーをコピーしました。")}catch{toast(b.dataset.v)}},
 async dev(b){try{await Cloud.rpc("release_device",{p_player:b.dataset.v});toast("端末を許可しました。投手は新しい端末でログインできます。")}catch(e){toast(errT(e))}},
 async free(b){if(b.dataset.sure!="1"){b.dataset.sure="1";b.textContent="本当に?もう一度タップ";return}try{await Cloud.rpc("release_seat",{p_seat:b.dataset.v});await load();toast("枠を解放しました。新しいキーが発行され、古いキーは使えません。")}catch(e){toast(errT(e))}},
 addex(){keepDraft();draft.items.push({ex:"dbbench",n:3,r:8,w:""});draw()},
 rm(b){keepDraft();draft.items.splice(+b.dataset.v,1);draw()},
 async save(){keepDraft();const d=draft;if(!d.day){toast("日付を選んでください。");return}
  const row={team_id:team.id,player_id:d.who||null,day:d.day,kind:d.kind,title:d.kind=="workout"?(d.title.trim()||"コーチからのワークアウト"):null,data:d.kind=="workout"?{items:d.items.filter(x=>EX[x.ex]).map(x=>({ex:x.ex,n:Math.max(1,Math.min(12,Math.round(+x.n)||3)),r:Math.max(1,Math.min(100,Math.round(+x.r)||8)),w:x.w===""||x.w==null?"":Math.max(0,+x.w)})),note:d.note.trim()}:{l:d.l,note:d.note.trim()}};
  if(d.kind=="workout"&&!row.data.items.length){toast("種目を1つ以上選んでください。");return}
  try{await Cloud.api("plans",{method:"POST",body:row,prefer:"return=minimal"});plans=await Cloud.api("plans?select=*&team_id=eq."+team.id+"&day=gte."+add(iso(new Date()),-7)+"&order=day.asc")||[];d.title="";d.note="";draw();toast("予定に追加しました。")}catch(e){toast(errT(e))}},
 async pdel(b){try{await Cloud.api("plans?id=eq."+b.dataset.v,{method:"DELETE"});plans=plans.filter(p=>p.id!=b.dataset.v);draw()}catch(e){toast(errT(e))}}
};
document.addEventListener("click",e=>{const b=e.target.closest("[data-a]");if(b&&A[b.dataset.a]){e.preventDefault();A[b.dataset.a](b)}});
document.addEventListener("change",e=>{const t=e.target;
 if(t.dataset.c=="label")Cloud.rpc("label_seat",{p_seat:t.dataset.id,p_label:t.value}).then(()=>{const r=R.find(x=>x.seat_id==t.dataset.id);if(r)r.label=t.value;toast("保存しました。")},x=>toast(errT(x)));
 if(t.dataset.c=="kind"){keepDraft();draft.kind=t.value;draw()}
 if(t.dataset.f){const x=draft.items[+t.dataset.i];x[t.dataset.f]=t.value}});
document.addEventListener("keydown",e=>{if(e.key=="Enter"&&e.target.id=="ap")A.in()});
Cloud.user()?load():draw();
}
