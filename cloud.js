// Verbinding met de server (Supabase): inloggen, functies aanroepen en documenten opslaan.
// Gebruikt door de app en door het dashboard voor de coach. Geen externe bibliotheken.
const Cloud=(()=>{
 const U=window.PT_CLOUD_URL||"https://cqkmgxdcelsjekpstxph.supabase.co",K=window.PT_CLOUD_KEY||"sb_publishable_k58tMEwVIExyywUgz2R9DA_penXGFLX",SK="pt:cloud";
 const ls={g(k){try{return JSON.parse(localStorage.getItem(k))}catch{return null}},s(k,v){try{v==null?localStorage.removeItem(k):localStorage.setItem(k,JSON.stringify(v))}catch{}}};
 let s=ls.g(SK),rf=null;
 const dev=()=>{let d=ls.g("pt:dev");if(!d||d.length<16){d=(crypto.randomUUID?crypto.randomUUID():Math.random().toString(36).slice(2)+Date.now().toString(36)+Math.random().toString(36).slice(2))+"-"+Date.now().toString(36);ls.s("pt:dev",d)}return d};
 const err=(code,status)=>{const e=new Error(code);e.code=code;e.status=status;return e};
 async function auth(path,body){let r;try{r=await fetch(U+"/auth/v1/"+path,{method:"POST",headers:{apikey:K,"Content-Type":"application/json"},body:JSON.stringify(body)})}catch{throw err("offline",0)}
  const j=await r.json().catch(()=>({}));if(!r.ok)throw err(j.error_code||j.code||j.error||("http_"+r.status),r.status);return j}
 function keep(j){s={at:j.access_token,rt:j.refresh_token,exp:Date.now()+((+j.expires_in||3600)-60)*1000,user:{id:j.user.id,email:j.user.email}};ls.s(SK,s)}
 async function token(){if(!s)throw err("not_signed_in",401);if(Date.now()>s.exp){rf=rf||auth("token?grant_type=refresh_token",{refresh_token:s.rt}).then(keep,e=>{if(e.status==400||e.status==401){s=null;ls.s(SK,null)}throw e}).finally(()=>rf=null);await rf}return s.at}
 async function api(path,o={}){const t=await token(),h={apikey:K,Authorization:"Bearer "+t,"x-device-id":dev()};if(o.body!==undefined)h["Content-Type"]="application/json";if(o.prefer)h.Prefer=o.prefer;
  let r;try{r=await fetch(U+"/rest/v1/"+path,{method:o.method||"GET",headers:h,body:o.body===undefined?undefined:JSON.stringify(o.body)})}catch{throw err("offline",0)}
  const tx=await r.text();let j=null;try{j=tx?JSON.parse(tx):null}catch{}
  if(!r.ok){const m=(j&&(j.message||j.code))||("http_"+r.status);throw err(String(m).replace(/^.*?\b([a-z_]+)$/,"$1"),r.status)}return j}
 return{
  user:()=>s&&s.user,dev,api,
  rpc:(f,a={})=>api("rpc/"+f,{method:"POST",body:a}),
  async signUp(email,pw){const j=await auth("signup",{email,password:pw});if(j.access_token){keep(j);return"in"}return"confirm"},
  async signIn(email,pw){keep(await auth("token?grant_type=password",{email,password:pw}));return s.user},
  async reset(email){await auth("recover",{email})},
  async signOut(){const t=s&&s.at;s=null;ls.s(SK,null);if(t)try{await fetch(U+"/auth/v1/logout",{method:"POST",headers:{apikey:K,Authorization:"Bearer "+t}})}catch{}},
  // Documenten van een gebruiker opslaan (upsert). rows: [{user_id,key,data,deleted}]
  put:rows=>api("docs?on_conflict=user_id,key",{method:"POST",body:rows,prefer:"resolution=merge-duplicates,return=minimal"}),
  docs:(uid,since)=>api("docs?select=key,data,deleted,updated_at,updated_by&user_id=eq."+uid+(since?"&updated_at=gt."+encodeURIComponent(since):"")+"&order=updated_at.asc")
 }})();
window.Cloud=Cloud;
