// Maakt *.en.js uit de Nederlandse bron. Gebruik: node gen.js <src> <out>
const acorn=require("acorn"),walk=require("acorn-walk"),fs=require("fs"),path=require("path");
const [SRC,OUT,LANG="en"]=process.argv.slice(2),D=JSON.parse(fs.readFileSync(__dirname+"/nl-"+LANG+".json","utf8")),P=JSON.parse(fs.readFileSync(__dirname+"/pairs-"+LANG+".json","utf8")),skip=new Set(D.skip);
eval(fs.readFileSync(__dirname+"/extract.js","utf8").split("const want=")[0].replace(/^const acorn.*$/m,"").replace("const SRC=","const _S=").replace("const want0=","var want0="));
const miss=new Set();
for(const f of ["data.js","engine.js","app.js","coach.js"]){let code=fs.readFileSync(SRC+"/"+f,"utf8");const ast=acorn.parse(code,{ecmaVersion:2022}),items=[];
 walk.full(ast,n=>{if(n.type=="Literal"&&typeof n.value=="string"){for(const r of runs2(code.slice(n.start+1,n.end-1)))items.push([n.start+1+r[0],n.start+1+r[1],r[2]])}else if(n.type=="TemplateElement"){for(const r of runs2(code.slice(n.start,n.end)))items.push([n.start+r[0],n.start+r[1],r[2],1])}});
 items.sort((a,b)=>b[0]-a[0]);for(const [a,b,t,tp] of items){const tr=D.t[t]!=null?D.t[t]:tp&&D.ts[t]!=null?D.ts[t]:null;if(tr!=null)code=code.slice(0,a)+tr+code.slice(b);else if(0)code=code.slice(0,a)+D.t[t]+code.slice(b);else if(want0(t)&&!skip.has(t))miss.add(t)}
 for(const [x,y] of P[f]||[]){if(!code.includes(x))console.error(LANG+": pair niet gevonden in "+f+": "+x.slice(0,60));code=code.split(x).join(y)}
 fs.writeFileSync(path.join(OUT,f.replace(".js","."+LANG+".js")),code)}
if(miss.size)console.error("Nog niet vertaald:\n"+[...miss].join("\n"));
