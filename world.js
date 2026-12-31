/* Terrain, castles, physics and the computer player. No drawing here.
   x runs from the red castle (-33) to the blue one (+33), y is up, z is depth. Metres and seconds. */
const LV=[
 {n:'העמק',sub:'יום בהיר, בלי רוח',guards:4,wind:0,hill:0,river:{w:5,d:5.5},wl:.2,arc:.62,sun:[-.45,.62,.55],sc:[3.3,3,2.6],zen:[.10,.27,.62],hor:[.62,.76,.90],amb:.95,fog:.0015,cloud:.42,tree:[.20,.34,.09]},
 {n:'הגבעה',sub:'גבעה חוסמת את הדרך ורוח קלה',guards:6,wind:3,hill:9,river:null,wl:-9,arc:.5,sun:[-.72,.34,.42],sc:[3.9,2.5,1.35],zen:[.14,.26,.50],hor:[.95,.72,.48],amb:.8,fog:.0017,cloud:.5,tree:[.55,.24,.05],dry:1},
 {n:'הקניון',sub:'תהום עמוקה, שקיעה ורוח',guards:8,wind:5,hill:0,river:{w:11,d:19},wl:-11,arc:.42,sun:[.80,.24,.34],sc:[4.1,1.9,.85],zen:[.15,.17,.36],hor:[.92,.52,.36],amb:.72,fog:.0018,cloud:.62,tree:[.24,.27,.08],dry:.6,diff:2.5},
 {n:'השלג',sub:'הר מושלג ורוח חזקה',guards:10,wind:7,hill:12,river:null,wl:-9,arc:.36,sun:[-.35,.42,.62],sc:[2.1,2.15,2.4],zen:[.42,.52,.66],hor:[.80,.85,.91],amb:1.05,fog:.003,cloud:.85,tree:[.10,.17,.11],snow:1,fall:1,exp:.5},
 {n:'הסערה',sub:'גשם, ברקים ורוח שמשתנה בכל ירייה',guards:12,wind:10,hill:13,river:null,wl:-9,arc:.3,sun:[.4,.55,.5],sc:[.75,.85,1.0],zen:[.10,.13,.17],hor:[.27,.32,.37],amb:.85,fog:.0033,cloud:1,tree:[.10,.17,.07],wet:1,fall:2,gust:1,exp:.8},
 {n:'הלילה',sub:'ירח, לפידים והר גבוה באמצע',guards:14,wind:9,hill:15,river:null,wl:-9,arc:.26,sun:[-.42,.5,.55],sc:[.62,.78,1.15],zen:[.010,.022,.055],hor:[.05,.085,.15],amb:.62,fog:.0035,cloud:.35,tree:[.09,.15,.07],night:1,gust:1,exp:.72}];
const levelOf=n=>{if(n<=LV.length)return{...LV[n-1]};const L={...LV[1+(n-7)%5]};L.guards=Math.min(20,14+(n-6));L.wind=Math.min(13,9+(n-6)*.5);L.hill=L.hill?Math.min(19,L.hill+(n-6)*.7):0;L.arc=.22;L.gust=1;return L};
const G0=9.81,CX=33,GUN=22.2,BR=.24;
const rnd=(a=1,b)=>b===undefined?Math.random()*a:a+Math.random()*(b-a),clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),lerp=(a,b,t)=>a+(b-a)*t,sst=(a,b,v)=>{v=clamp((v-a)/(b-a),0,1);return v*v*(3-2*v)};
let SEED=1;const h2=(x,y)=>{let n=Math.imul(x,374761393)+Math.imul(y,668265263)+Math.imul(SEED,982451653)|0;n=Math.imul(n^n>>>13,1274126177);return((n^n>>>16)>>>0)/4294967296};
const vn=(x,y)=>{const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j,a=u*u*(3-2*u),b=v*v*(3-2*v);return lerp(lerp(h2(i,j),h2(i+1,j),a),lerp(h2(i,j+1),h2(i+1,j+1),a),b)};
const fbm=(x,y,o=4)=>{let s=0,a=.5;for(;o--;){s+=a*vn(x,y);const t=x*1.6+y*1.2;y=y*1.6-x*1.2;x=t+5.3;a*=.5}return s};
const ridge=(x,y)=>{let s=0,a=.55;for(let o=0;o<5;o++){const r=1-Math.abs(vn(x,y)*2-1);s+=a*r*r;const t=x*1.7+y*1.1;y=y*1.7-x*1.1+3;x=t;a*=.48}return s};

/* ---- ground ---- */
function height(L,x,z){
  let h=2.2+(fbm(x*.045+9,z*.045)-.47)*5;
  if(L.hill){const e=Math.exp(-(x*x)/(105)-(z*z)/520);h+=L.hill*e*(.86+.35*(fbm(x*.16,z*.16)-.3))+e*(ridge(x*.11,z*.11)-.45)*4}
  if(L.river){const m=Math.sin(z*.05)*4+Math.sin(z*.021+2)*5,q=(x-m*sst(0,26,Math.abs(z)))/L.river.w,k=Math.exp(-Math.pow(Math.abs(q),L.river.d>9?4:2.2));h-=L.river.d*k*(1+(L.river.d>9?(ridge(x*.13,z*.13)-.5)*.35:0))}
  for(const s of [-1,1]){const d=Math.hypot(x-s*CX,z*.96),t=sst(22,13.5,d);h=lerp(h,L.base[s<0?0:1],t)}
  const r=Math.max(0,Math.hypot(x*.82,z<0?z*1.15:z*.72)-84);if(r>0){const k=sst(20,270,r);h+=k*(4+ridge(x*.0075+3,z*.0075)*92+fbm(x*.05,z*.05)*8)+sst(0,70,r)*fbm(x*.02+7,z*.02)*6}
  return h}

/* ---- castles ---- */
const BH=.6;
function castle(W,s){
  const T=W.blocks,by=W.L.base[s<0?0:1]-.25,start=T.length;
  const add=(x,y,z,ry,sx,sy,sz,o={})=>{const g=rnd(.82,1.08),b={x:s*CX-s*x,y:by+y,z,ry:s>0?Math.PI-ry:ry,sx,sy,sz,t:o.t||[g*rnd(.97,1.03),g,g*rnd(.94,1.02),Math.random()],nb:[],side:s<0?0:1,ground:y<.7,alive:true,k:o.k||'stone',fixed:!!o.fixed};
    b.c=Math.cos(b.ry);b.s=Math.sin(b.ry);T.push(b);return b};
  /* local x points at the enemy: x -> front */
  const F=add,put=(wx,z,y)=>W.slots[s<0?0:1].push({x:s*CX-s*wx,z,y});
  const tower=(x,z,R,n,slots)=>{const k=Math.round(2*Math.PI*R/1.05);for(let c=0;c<n+3;c++){const cr=c>=n,out=c>=n-1?.24:c<2?.16:0,r=R+out;for(let i=0;i<k;i++){if(cr&&c>n&&i%2)continue;const a=(i+(c%2&&!cr?.5:0))/k*Math.PI*2;F(x+Math.cos(a)*r,c*BH+BH/2,z+Math.sin(a)*r,Math.PI/2+a,2*Math.PI*(r+.2)/k,BH,cr?.42:.72)}}
    F(x,n*BH-.12,z,0,R*1.52,.24,R*1.52,{t:[.62,.46,.32,0],k:'wood'});
    for(const [q,w] of slots)put(x+q,z+w,by+n*BH);
    for(const a of [Math.PI,Math.PI*.62,Math.PI*1.38])F(x-Math.cos(a)*(R+.33),n*BH*.55,z+Math.sin(a)*(R+.33),Math.PI/2-a,.2,1.25,.16,{t:[.05,.045,.04,0],k:'slit'})};
  const wall=(x0,z0,x1,z1,n,th,nx,nz,slots,gate)=>{const dx=x1-x0,dz=z1-z0,l=Math.hypot(dx,dz),k=Math.round(l/1.12),ry=-Math.atan2(dz,dx);
    for(let c=0;c<n+2;c++)for(let i=0;i<=k;i++){const cr=c>=n,odd=c%2&&!cr;if(!odd&&i==k)continue;if(cr&&i%2)continue;let f=(i+(odd?0:.5))/k,w=l/k;if(odd&&(i==0||i==k)){w/=2;f=i?1-.25/k:.25/k}
      const px=x0+dx*f,pz=z0+dz*f;if(gate&&c<6&&Math.abs(pz)<1.5-(c>3?(c-3)*.45:0))continue;const o=cr?th/2-.21:0;F(px+nx*o,c*BH+BH/2,pz+nz*o,ry,w*1.01,BH,cr?.42:th)}
    for(const f of slots)put(x0+dx*f-nx*.12,z0+dz*f-nz*.12,by+n*BH)};
  const A=6,B=6.6;
  tower(A,-B,1.95,15,[[0,-.5],[.2,.6]]);tower(A,B,1.95,15,[[0,-.6],[.2,.5]]);tower(-A,-B,1.95,17,[[0,-.5],[0,.6]]);tower(-A,B,1.95,17,[[0,-.6],[0,.5]]);
  wall(A,-B+1.9,A,B-1.9,10,1.4,1,0,[.12,.34,.66,.88],true);wall(-A,-B+1.9,-A,B-1.9,10,1.3,-1,0,[]);
  wall(-A+1.9,-B,A-1.9,-B,10,1.3,0,-1,[.3,.7]);wall(-A+1.9,B,A-1.9,B,10,1.3,0,1,[.3,.7]);
  /* gate */
  F(A+.1,1.7,0,Math.PI/2,3.1,3.6,.24,{t:[.42,.27,.17,0],k:'wood'});
  /* keep */
  const K=2.7,kx=-1.7,N=19;wall(kx+K,-K,kx+K,K,N,.9,1,0,[]);wall(kx-K,-K,kx-K,K,N,.9,-1,0,[]);wall(kx-K+.45,-K,kx+K-.45,-K,N,.9,0,-1,[]);wall(kx-K+.45,K,kx+K-.45,K,N,.9,0,1,[]);
  F(kx,N*BH-.12,0,0,K*2-.7,.24,K*2-.7,{t:[.62,.46,.32,0],k:'wood'});
  for(const [q,w] of [[1.3,-1.4],[1.4,0],[1.3,1.4]])put(kx+q,w,by+N*BH);
  for(const z of [-1.2,1.2])for(const y of [6.6,9])F(kx+K+.47,y,z,Math.PI/2,.34,1.1,.14,{t:[.05,.045,.04,0],k:'slit'});
  W.flags.push({x:s*CX-s*kx,y:by+N*BH,z:0,side:s<0?0:1,alive:true});
  /* gun platform, cannot be destroyed */
  const gx=CX-GUN;for(let c=0;c<2;c++)for(let i=0;i<15;i++){const a=(i+(c%2)*.5)/15*Math.PI*2;F(gx+Math.cos(a)*2.35,c*BH+.2,Math.sin(a)*2.35,Math.PI/2+a,1.06,BH,.8,{fixed:1})}
  F(gx,.62,0,.2,3.5,.5,3.5,{fixed:1});F(gx,.61,0,.99,3.5,.5,3.5,{fixed:1});
  /* who touches whom */
  const M=T.slice(start).filter(b=>!b.fixed),g=new Map(),key=(x,y,z)=>x+','+y+','+z;
  M.forEach(b=>{const k=key(Math.floor(b.x/2),Math.floor(b.y/1.2),Math.floor(b.z/2));(g.get(k)||g.set(k,[]).get(k)).push(b)});
  for(const b of M)for(let i=-2;i<3;i++)for(let j=-2;j<3;j++)for(let k=-2;k<3;k++)for(const q of g.get(key(Math.floor(b.x/2)+i,Math.floor(b.y/1.2)+j,Math.floor(b.z/2)+k))||[]){if(q===b)continue;
    const dy=Math.abs(q.y-b.y),d=Math.hypot(q.x-b.x,q.z-b.z),R=(Math.max(b.sx,b.sz)+Math.max(q.sx,q.sz))/2+.12;if(dy<(b.sy+q.sy)/2+.06&&d<R&&(dy>.3||d<R))b.nb.push(q)}
}
/* The same seed builds the same battlefield on two phones */
function makeWorld(n,seed){if(seed===undefined)return build(n);const R=Math.random;let a=seed|0;Math.random=()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};try{return build(n)}finally{Math.random=R}}
function build(n){SEED=n*7+(Math.random()*1000|0);const L=levelOf(n);L.base=[5,5+(L.diff||0)];if(L.river&&L.river.d>9)L.base=[6,8.5];
  const W={L,n,blocks:[],slots:[[],[]],flags:[],guards:[],dyn:[],craters:[],heap:new Map(),hash:new Map()};
  castle(W,-1);castle(W,1);W.blocks.forEach((b,i)=>b.i=i);
  for(let p=0;p<2;p++){const s=p?1:-1,S=[...W.slots[p]],pick=[],N=Math.min(L.guards,S.length);while(pick.length<N)pick.push(S.splice(Math.random()*S.length|0,1)[0]);
    for(const q of pick){let sup=null,bd=9;for(const b of W.blocks)if(b.side==p&&!b.fixed){const top=b.y+b.sy/2;if(Math.abs(top-q.y)<.4){const d=Math.hypot(b.x-q.x,b.z-q.z)-(b.k=='wood'?1:0);if(d<bd){bd=d;sup=b}}}
      W.guards.push({x:q.x,y:sup?sup.y+sup.sy/2:q.y,z:q.z,side:p,sup,alive:true,ry:(s<0?0:Math.PI)+rnd(-.4,.4),ph:rnd(9),h:rnd(1.22,1.32),d:null})}}
  W.guards.forEach((g,i)=>g.i=i);
  for(const f of W.flags){let bd=9;for(const b of W.blocks)if(b.k=='wood'&&b.side==f.side){const d=Math.hypot(b.x-f.x,b.y-f.y,b.z-f.z);if(d<bd){bd=d;f.sup=b}}}
  W.blocks.forEach(b=>{if(!b.fixed)cells(b,k=>(W.hash.get(k)||W.hash.set(k,new Set).get(k)).add(b))});
  W.gun=[-1,1].map((s,p)=>({x:s*GUN,y:L.base[p]+1.55,z:0,s}));
  W.wind=0;newWind(W);return W}
function cells(b,f){const r=Math.max(b.sx,b.sz)/2+BR;for(let i=Math.floor((b.x-r)/2);i<=Math.floor((b.x+r)/2);i++)for(let j=Math.floor((b.y-b.sy/2-BR)/2);j<=Math.floor((b.y+b.sy/2+BR)/2);j++)for(let k=Math.floor((b.z-r)/2);k<=Math.floor((b.z+r)/2);k++)f(i+','+j+','+k)}
const newWind=W=>{const m=W.L.wind;W.wind=m?Math.round(rnd(m*.35,m))*(Math.random()<.5?-1:1):0};
const aimDir=(W,p,a)=>{const e=a.el*Math.PI/180,y=a.ya*Math.PI/180,s=W.gun[p].s;return[-s*Math.cos(e)*Math.cos(y),Math.sin(e),-s*Math.cos(e)*Math.sin(y)]};
const shotSpeed=pw=>15+pw*25;
function shoot(W,p,a){const g=W.gun[p],d=aimDir(W,p,a),v=shotSpeed(a.pw);return{x:g.x+d[0]*2,y:g.y+d[1]*2,z:g.z+d[2]*2,vx:d[0]*v,vy:d[1]*v,vz:d[2]*v,t:0,p}}
/* One step of the ball. Returns what it touched, if anything. */
function ballStep(W,b,dt,solid=true){b.vx+=(b.wind===undefined?W.wind:b.wind)*.2*dt;b.vy-=G0*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=b.vz*dt;b.t+=dt;
  if(solid&&Math.abs(b.x)>21){for(const g of W.guards)if(g.alive&&Math.abs(g.x-b.x)<.62&&Math.abs(g.z-b.z)<.62&&b.y>g.y-.1&&b.y<g.y+2.2)return{guard:g};
    const s=W.hash.get(Math.floor(b.x/2)+','+Math.floor(b.y/2)+','+Math.floor(b.z/2));if(s)for(const q of s){const dx=b.x-q.x,dz=b.z-q.z,u=dx*q.c-dz*q.s,w=dx*q.s+dz*q.c;if(Math.abs(u)<q.sx/2+BR&&Math.abs(w)<q.sz/2+BR&&Math.abs(b.y-q.y)<q.sy/2+BR)return{block:q}}}
  if(b.y<height(W.L,b.x,b.z)+.1)return{ground:1};
  return b.t>12||Math.abs(b.x)>150?{lost:1}:null}

function loosen(W,b,v,sp=4){if(!b.alive||b.fixed)return;b.alive=false;cells(b,k=>{const s=W.hash.get(k);s&&s.delete(b)});
  const q=Math.sin(b.ry/2);b.q=[0,q,0,Math.cos(b.ry/2)];b.v=v;b.w=[rnd(-sp,sp),rnd(-sp,sp),rnd(-sp,sp)];b.rest=0;b.dl=0;W.dyn.push(b)}
function drop(W,g,v){if(!g.alive)return 0;g.alive=false;g.q=[0,Math.sin(g.ry/2),0,Math.cos(g.ry/2)];g.v=v;g.w=[rnd(-4,4),rnd(-3,3),rnd(-6,6)];g.rest=0;g.man=true;g.sy=.6;W.dyn.push(g);return 1}
/* The hit itself: throws stones and guards near it, then brings down everything left without support */
function blast(W,x,y,z,dir,pow){const R=1.3+pow*.8,out={men:0,stones:0};
  for(const b of W.blocks)if(b.alive&&!b.fixed){const dx=b.x-x,dy=b.y-y,dz=b.z-z,d=Math.hypot(dx,dy,dz)-(Math.max(b.sx,b.sz)>2?.9:0);if(d<R+rnd(.35)){const k=(1.5-d/(R+.35))*(3+pow*4),l=Math.max(.3,d);loosen(W,b,[dx/l*k*.8+dir[0]*k*.7+rnd(-1,1),dy/l*k*.7+rnd(1,4),dz/l*k+rnd(-1.5,1.500)],7);out.stones++}}
  for(const g of W.guards)if(g.alive){const dx=g.x-x,dy=g.y+1-y,dz=g.z-z,d=Math.hypot(dx,dy*.8,dz);if(d<R+.95){const k=8/(d+.7);out.men+=drop(W,g,[dx*k*.6+dir[0]*3,3+rnd(4),dz*k*.6+rnd(-1,1)])}}
  out.stones+=settle(W);out.men+=orphans(W);return out}
function settle(W){const cost=new Map,Q=[];for(const b of W.blocks)if(b.alive&&!b.fixed&&b.ground){cost.set(b,0);Q.push(b)}
  for(let i=0;i<Q.length;i++){const b=Q[i],c=cost.get(b);for(const n of b.nb)if(n.alive){const up=n.y>b.y+.2||(n.k=='wood'&&n.y>b.y-.5),e=c+(up?0:1);if(e<=2&&e<(cost.has(n)?cost.get(n):9)){cost.set(n,e);Q.push(n)}}}
  let k=0;for(const b of W.blocks)if(b.alive&&!b.fixed&&!cost.has(b)){loosen(W,b,[rnd(-.7,.7),rnd(-.5,0),rnd(-.7,.7)],1.6);b.dl=rnd(.35);k++}return k}
function orphans(W){let m=0;for(const g of W.guards)if(g.alive&&g.sup&&!g.sup.alive)m+=drop(W,g,[rnd(-1,1),.5,rnd(-1,1)]);for(const f of W.flags)if(f.alive&&f.sup&&!f.sup.alive)f.alive=false;return m}
function qrot(q,w,dt){const [x,y,z,s]=q,[a,b,c]=w,h=dt/2,r=[x+h*(a*s+b*z-c*y),y+h*(b*s+c*x-a*z),z+h*(c*s+a*y-b*x),s-h*(a*x+b*y+c*z)],l=Math.hypot(...r);return r.map(v=>v/l)}
function debris(W,dt,onLand){for(const b of W.dyn){if(b.rest>=1){b.rest+=dt;continue}if(b.dl>0){b.dl-=dt;continue}
    b.v[1]-=G0*dt;b.x+=b.v[0]*dt;b.y+=b.v[1]*dt;b.z+=b.v[2]*dt;b.q=qrot(b.q,b.w,dt);
    const k=Math.floor(b.x/1.1)+','+Math.floor(b.z/1.1),pile=b.man?0:Math.min(2.6,W.heap.get(k)||0),r=b.man?.3:b.sy*.42,h=height(W.L,b.x,b.z)+r+pile;
    if(b.y<h){b.y=h;const v=-b.v[1];if(v>3&&onLand)onLand(b,v);if(v<2.2){b.rest=1;b.v=[0,0,0];if(!b.man)W.heap.set(k,(W.heap.get(k)||0)+.17);if(b.man){const y=Math.atan2(b.q[1],b.q[3]);const c=Math.SQRT1_2;b.q=[Math.cos(y)*0+Math.sin(y)*c,Math.sin(y)*c*1,-Math.cos(y)*c*0+c*Math.cos(y),Math.cos(y)*c].map((n,i,a)=>n/Math.hypot(...a));b.y=h-.05}}
      else{b.v[1]=v*.28;b.v[0]*=.55;b.v[2]*=.55;b.w=b.w.map(n=>n*.5)}}}}
const left=(W,p)=>W.guards.filter(g=>g.alive&&g.side==p).length;

/* Where would this shot land? */
function trial(W,p,a){const b=shoot(W,p,a);let e=null;while(!(e=ballStep(W,b,1/70)));return{b,e}}
function think(W,p,skill,miss){const T=W.guards.filter(g=>g.alive&&g.side!=p);if(!T.length)return{el:40,ya:0,pw:.5};let best=null;
  for(const g of T.sort(()=>Math.random()-.5).slice(0,4)){const G=W.gun[p],ya=Math.atan2((g.z-G.z)*-G.s,Math.abs(g.x-G.x))*180/Math.PI;
    for(const el of [22,32,42,52,60]){let lo=0,hi=1;for(let i=0;i<11;i++){const pw=(lo+hi)/2,b=shoot(W,p,{el,ya,pw});let e=null,cross=null;while(!e){e=ballStep(W,b,1/60,false);if((b.x-g.x)*-G.s>=0){cross=b.y;break}}if(cross===null||cross<g.y+1)lo=pw;else hi=pw}
      const a={el,ya,pw:(lo+hi)/2},r=trial(W,p,a),d=Math.hypot(r.b.x-g.x,r.b.y-g.y-1,r.b.z-g.z)+rnd(.8);if(!best||d<best.d)best={...a,d}}}
  const k=[4.2,2.3,.9][skill]*Math.pow(.72,miss),q=()=>rnd(-1,1)+rnd(-1,1);return{el:best.el+q()*k*.8,ya:best.ya+q()*k*.9,pw:clamp(best.pw+q()*k*.016,0,1)}}
