// Tekent de oefenfiguur uit een houding; knieën en ellebogen volgen uit de lengte van botten.
function joint(ax,ay,bx,by,L,dir){let dx=bx-ax,dy=by-ay,d=Math.hypot(dx,dy)||.01;const M=2*L-.2;if(d>M){bx=ax+dx/d*M;by=ay+dy/d*M;dx=bx-ax;dy=by-ay;d=M}
 const h=Math.sqrt(Math.max(0,L*L-d*d/4));return[ax+dx/2+dy/d*h*dir,ay+dy/2-dx/d*h*dir,bx,by]}
function figure(id,t,cls){
 const k=EX[id],e=t,p=k.A.map((a,i)=>i<12?a+(k.B[i]-a)*e:(e<.5?a:k.B[i])),r=n=>Math.round(n*10)/10,
 [hx,hy,sx,sy,ax,ay,bx,by,fx,fy,gx,gy,k1,k2,e1_,e2_]=p,bend=i=>k.A[i]+(k.B[i]-k.A[i])*e;
 const J=(x,y,u,v,L,i)=>joint(x,y,u,v,L,bend(i)),K1=J(hx,hy,fx,fy,20.5,12),K2=J(hx,hy,gx,gy,20.5,13),E1=J(sx,sy,ax,ay,12.3,14),E2=J(sx,sy,bx,by,12.3,15);
 const limb=(x,y,q,w,c)=>`<path d="M${r(x)} ${r(y)}L${r(q[0])} ${r(q[1])}L${r(q[2])} ${r(q[3])}" class="${c}" stroke-width="${w}"/>`;
 const foot=(q,c,i)=>{const s=k.front&&bend(i)<0?-1:1,lift=k.toe&&q[3]<88,up=q[3]<80&&!k.toe&&Math.abs(q[2]-hx)>26;return`<path d="M${r(q[2])} ${r(q[3])}l${up?0:6*s} ${up?5:lift?5:1.5}" class="${c}" stroke-width="5"/>`};
 const tl=Math.hypot(sx-hx,sy-hy),ux=(sx-hx)/tl,uy=(sy-hy)/tl,cx=sx+ux*10.5,cy=sy+uy*10.5,up=-uy>.35;
 const rot=Math.atan2(ux,-uy)*57.3;
 let back="",mid="",top="";const h1=[E1[2],E1[3]],h2=[E2[2],E2[3]];
 for(const q of k.pr||[]){const[a,x,y,z,w]=q;
  if(a=="bench")back+=`<path d="M${x} ${z}H${y}" class="pad"/><path d="M${x+4} ${z+3}V92M${y-4} ${z+3}V92" class="leg"/>`;
  if(a=="box")back+=`<rect x="${x}" y="${z+2}" width="${y-x}" height="${91-z}" class="box"/>`;
  if(a=="wall")back+=`<path d="M${x} 0V92" class="leg" stroke-width="3"/>`;
  if(a=="inc")back+=`<path d="M${x} ${z+4}L60 ${w}H${y+2}" class="pad"/><path d="M44 66V92M${y-4} ${w+3}V92" class="leg"/>`;
  if(a=="inc2")back+=`<path d="M${x+4} ${z}L${y} ${w+12}" class="pad"/><path d="M62 72V92M${y-4} ${w+18}V92" class="leg"/>`}
 const plate=(x,y)=>`<circle cx="${r(x)}" cy="${r(y)}" r="11" class="pl"/><circle cx="${r(x)}" cy="${r(y)}" r="2.2" class="hub"/>`,
 db=(x,y,a)=>`<g transform="translate(${r(x)} ${r(y)}) rotate(${a||0})"><path d="M-6 0H6" class="leg"/><rect x="-8.5" y="-4" width="5" height="8" rx="1.2" class="eq"/><rect x="3.5" y="-4" width="5" height="8" rx="1.2" class="eq"/></g>`;
 const q=k.eq;
 if(q=="barb"){const s=id=="squat";top+=plate(s?sx-2:h1[0],s?sy-1:h1[1])}
 if(q=="barf")top+=plate(sx+5,sy);if(q=="barh")top+=plate(hx-2,hy-6);
 if(q=="db"){mid+=db(...h2);top+=db(...h1)}if(q=="db1")top+=db(...h1);if(q=="dbc")top+=db(h1[0]-(k.front?2:0),h1[1],90);
 if(q=="dbr")top+=db(h1[0],h1[1],90-140*e+20);
 if(q=="cable"){back+=`<rect x="${k.an[0]-3}" y="${k.an[1]<0?-13:-8}" width="6" height="${k.an[1]<0?4:100}" class="box"/>`;mid+=`<path d="M${k.an[0]} ${k.an[1]}L${r(h1[0])} ${r(h1[1])}" class="wire"/>`;top+=`<circle cx="${r(h1[0])}" cy="${r(h1[1])}" r="2.6" class="eq"/>`}
 if(q=="lat"){mid+=`<path d="M${k.an[0]} ${k.an[1]}L${r(h1[0])} ${r(h1[1])}" class="wire"/>`;top+=`<path d="M${r(h1[0]-11)} ${r(h1[1]+2)}L${r(h1[0])} ${r(h1[1]-1)}L${r(h1[0]+11)} ${r(h1[1]+2)}" class="leg"/>`}
 if(q=="pu")back+=`<path d="M40 2H84M42 2V-13M82 2V-13" class="leg"/>`;
 if(q=="land"){mid+=`<path d="M116 91L${r(h1[0]-2)} ${r(h1[1]-1)}" class="leg" stroke-width="3"/>`;top+=`<circle cx="${r(h1[0]+9)}" cy="${r(h1[1]+(91-h1[1])*9/(116-h1[0]))}" r="7" class="pl"/>`}
 if(q=="ball"){const fly=e>.9&&id!="slam"?10:0;top+=`<circle cx="${r(h1[0]+4+fly)}" cy="${r(h1[1]+(id=="slam"?e*8:0))}" r="6.5" class="ball"/>`}
 if(q=="aqs")back+=`<ellipse cx="${r(sx-4)}" cy="${r(sy-1)}" rx="11" ry="8.5" class="aq"/>`;
 if(q=="aqh")top+=`<rect x="${r(h1[0]-19)}" y="${r(h1[1]-6)}" width="38" height="14" rx="7" class="aq" transform="rotate(${r(-18*e)} ${r(h1[0])} ${r(h1[1])})"/>`;
 if(q=="bike")back+=`<circle cx="26" cy="76" r="15" class="wh"/><circle cx="92" cy="76" r="15" class="wh"/><path d="M26 76L44 56L57 78L82 50L92 76M26 76H57M44 56L82 50M38 54H50" class="leg"/>`;
 if(id=="nordic")back+=`<circle cx="36" cy="82" r="9" class="pl"/>`;
 if(id=="cossack"||id=="lateral"||k.front){}
 const far=limb(hx,hy,K2,7.5,"far")+foot(K2,"far",13),farArm=limb(sx,sy,E2,5.5,"far");
 const head=`<g transform="translate(${r(cx)} ${r(cy)}) rotate(${r(rot)})"><circle r="6.3" class="skin"/><path d="M-6.6 -1A6.6 6.6 0 0 1 6.6 -1Z" class="cap"/>${k.front?'<path d="M-5 -1.2Q0 1.6 5 -1.2Z" class="cap"/>':'<path d="M4 -2.4H11.5V-.6H4Z" class="cap"/>'}</g>`;
 return`<svg viewBox="0 -14 120 108" class="fig ${cls||""}" role="img" aria-label="${k.n}"><path d="M2 93H118" class="floor"/>${back}${k.front?"":farArm}${far}${mid}<path d="M${r(hx)} ${r(hy)}L${r(sx)} ${r(sy)}" class="tor"/><path d="M${r(hx-ux*1)} ${r(hy-uy*1)}l${r(ux*2)} ${r(uy*2)}" class="hip"/>${head}${limb(hx,hy,K1,8,"near")}${foot(K1,"near",12)}${k.front?limb(sx,sy,E2,5.5,"near"):""}${q=="db"||q=="barb"||q=="ball"?top+limb(sx,sy,E1,6,"near"):limb(sx,sy,E1,6,"near")+top}</svg>`}
