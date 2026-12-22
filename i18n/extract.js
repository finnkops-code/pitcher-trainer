// Haalt alle zichtbare tekst uit string- en template-literals
const acorn=require("acorn"),walk=require("acorn-walk"),fs=require("fs");
const SRC=process.argv[2],files=["data.js","engine.js","figure.js","app.js"];
// tekstdelen in een fragment: buiten tags, plus attribuutwaarden die je ziet
function runs(raw){const out=[];let i=0;const re=/<[^>]*>|<[^>]*$/g;let m,last=0;
 const push=(s,off)=>{const t=s.trim();if(!t)return;const st=off+s.indexOf(t);out.push([st,st+t.length,t])};
 while((m=re.exec(raw))){push(raw.slice(last,m.index),last);const tag=m[0];let a;const ar=/(placeholder|aria-label|title|alt)="([^"$]*)"/g;while((a=ar.exec(tag))){const v=a[2].trim();if(v){const st=m.index+a.index+a[0].indexOf('"')+1+a[2].indexOf(v);out.push([st,st+v.length,v])}}last=m.index+tag.length}
 // fragment kan beginnen midden in een tag (na ${}) : skip tot >
 push(raw.slice(last),last);return out}
function runs2(raw){return runs(raw).map(r=>{let [a,b,t]=r;if(/^["']|="/.test(t)||/^[^<]*\/>/.test(t)){const k=t.lastIndexOf(">");if(k<0)return null;const u=t.slice(k+1),v=u.trim();if(!v)return null;a=a+k+1+u.indexOf(v);t=v;b=a+t.length}return[a,b,t]}).filter(Boolean)}
const want0=t=>/[A-Za-zÀ-ÿ]/.test(t)&&(/\s/.test(t)||/^[A-ZÀ-Ý]/.test(t)||/[à-ÿ]/.test(t))&&!/^[A-Z_]+$/.test(t)&&!/^[\w-]+:[\w#%-]/.test(t);
const want=t=>process.env.SINGLE?(!want0(t)&&/^[a-zà-ÿ][a-zà-ÿ'-]{2,}[.,:]?$/.test(t)):want0(t);
const all={};for(const f of files){const code=fs.readFileSync(SRC+"/"+f,"utf8"),ast=acorn.parse(code,{ecmaVersion:2022,ranges:true});const items=[];
 walk.full(ast,n=>{if(n.type=="Literal"&&typeof n.value=="string"){const raw=code.slice(n.start+1,n.end-1);for(const r of runs2(raw))items.push([n.start+1+r[0],n.start+1+r[1],r[2]])}
  else if(n.type=="TemplateElement"){const raw=code.slice(n.start,n.end);for(const r of runs2(raw))items.push([n.start+r[0],n.start+r[1],r[2]])}});
 all[f]=items.filter(x=>want(x[2]))}
fs.writeFileSync("items.json",JSON.stringify(all));const u=new Set();for(const f in all)all[f].forEach(x=>u.add(x[2]));
const L=[...u];fs.writeFileSync("strings.txt",L.join("\n"));console.log(Object.entries(all).map(([f,v])=>f+":"+v.length).join(" "),"uniek",L.length,"chars",L.join("").length)
