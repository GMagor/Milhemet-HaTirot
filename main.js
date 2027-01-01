/* Turns, camera, controls, sound and screens. */
{
const $=i=>document.getElementById(i),show=(i,v)=>$(i).hidden=!v,CALM=matchMedia('(prefers-reduced-motion:reduce)').matches,D2=PI/180;
let cfg={ai:0,hard:1,names:['אדום','כחול'],mine:'',snd:true,spy:true,follow:false,view:null,level:1,wins:[0,0]};
try{cfg={...cfg,...JSON.parse(localStorage.getItem('castles-he')||'{}')}}catch(e){}
const save=()=>{try{localStorage.setItem('castles-he',JSON.stringify(cfg))}catch(e){}};
const AI=()=>cfg.ai===1,net=()=>cfg.ai===2,me=()=>Link.role==='guest'?1:0;let NW=[0,0],NN=['','']; /* two phones: wins and names */
const name=p=>net()?(NN[p]||'').trim()||(p===me()?'אני':'היריב'):p&&AI()?'המחשב':(cfg.names[p]||'').trim()||['אדום','כחול'][p];
let W,G,mode='menu',T=0,clock=0,slow=1,cam={e:[0,20,70],t:[0,6,0],f:.8},want=null,snapCam=true,shake=0,spyBox=null,bolt=6,tone0=1;
const fresh=()=>({turn:0,shots:[0,0],ball:null,aim:[{el:42,ya:0,pw:.42},{el:42,ya:0,pw:.42}],recoil:[0,0],prev:[[],[]],dots:[],miss:[0,0],plan:null,hit:null,total:0});

/* ---- sound ---- */
let AC=null,windG=null;
const audio=()=>{if(!cfg.snd)return;try{AC=AC||new AudioContext;AC.resume();if(!windG){const n=AC.sampleRate*3,b=AC.createBuffer(1,n,AC.sampleRate),a=b.getChannelData(0);let l=0;for(let i=0;i<n;i++){l=l*.97+(Math.random()*2-1)*.03;a[i]=l*6*Math.min(1,i/8000,(n-i)/8000)}const s=AC.createBufferSource(),f=AC.createBiquadFilter();windG=AC.createGain();s.buffer=b;s.loop=true;f.type='bandpass';f.frequency.value=420;f.Q.value=.5;windG.gain.value=0;s.connect(f).connect(windG).connect(AC.destination);s.start()}}catch(e){}};
function noise(d,f0,f1,v,at=0,type='lowpass'){if(!AC||!cfg.snd||mode==='menu')return;const n=AC.sampleRate*d|0,b=AC.createBuffer(1,n,AC.sampleRate),a=b.getChannelData(0);for(let i=0;i<n;i++)a[i]=(Math.random()*2-1)*Math.pow(1-i/n,2.2);const s=AC.createBufferSource(),q=AC.createBiquadFilter(),g=AC.createGain(),t=AC.currentTime+at;s.buffer=b;q.type=type;q.frequency.setValueAtTime(f0,t);q.frequency.exponentialRampToValueAtTime(f1,t+d);g.gain.value=v;s.connect(q).connect(g).connect(AC.destination);s.start(t)}
function tone(f,to,d,v,type='sine',at=0){if(!AC||!cfg.snd||mode==='menu')return;const t=AC.currentTime+at,o=AC.createOscillator(),g=AC.createGain();o.type=type;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(to,t+d);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0005,t+d);o.connect(g).connect(AC.destination);o.start(t);o.stop(t+d)}

/* ---- battle ---- */
const guns=p=>W.gun[p],tot=()=>W.guards.length/2;
function battle(n,playing,seed){W=makeWorld(n,seed);scene(W);SC.sun=light(W.L);G=fresh();G.total=tot();const s=5+Math.ceil(G.total/4);G.shots=[s,s];G.turn=n%2?0:1;if(AI()&&playing)G.turn=0;if(net()&&playing){G.turn=me();G.gust=14}PF=[];shake=0;slow=1;clock=0;snapCam=true;
  mode=playing?'intro':'menu';for(const i of ['setup','end','menu','inv'])show(i,false);show('setup',!playing);show('top',playing);show('bar',false);hud();
  if(playing){if(!net()){cfg.level=n;save()}say(`שלב ${n}: ${W.L.n}`,W.L.sub+`. ${G.total} שומרים בכל טירה`,3.4)}else say('','',0);fit()}
let sayT=0;function say(a,b,s){$('big').querySelector('h1').textContent=a;$('big').querySelector('p').textContent=b;$('big').classList.toggle('v',s>0);sayT=s}
const tip=t=>{if($('tip').textContent!==t)$('tip').textContent=t};
function hud(){for(const p of [0,1]){const e=$('p'+p);e.classList.toggle('on',mode!=='over'&&mode!=='intro'&&(net()||G.turn===p));e.querySelector('b').textContent=name(p);e.querySelector('span').innerHTML=`<i>${left(W,p)} שומרים</i> <i>${G.shots[p]} יריות</i>`}
  $('lv').textContent=`שלב ${W.n}: ${W.L.n}`;const w=W.wind;$('wind').innerHTML=w?`<svg viewBox="0 0 24 14" aria-hidden="true" style="transform:scaleX(${w<0?-1:1})"><path d="M2 7h19M15 2l6 5-6 5"/></svg><span dir="rtl">רוח ${Math.abs(w)}</span>`:'<span dir="rtl">אין רוח</span>';
  const off=mode!=='aim'||isAI();for(const i of ['el','ya','pw','fire'])$(i).disabled=off||(i==='fire'&&net()&&!armed())}
const isAI=()=>AI()&&G.turn===1,armed=()=>Link.on&&G.shots[me()]>0&&left(W,0)>0&&left(W,1)>0;
function startTurn(){mode='aim';clock=0;G.plan=null;G.hit=null;document.documentElement.style.setProperty('--p',G.turn?'var(--b)':'var(--a)');show('bar',true);
  if(isAI()){const a=G.aim[1];G.plan={...think(W,1,cfg.hard,G.miss[1]),from:{...a}}}
  preview();hud();fit();tip(net()?netTip():isAI()?'המחשב מכוון':`${name(G.turn)}, כוונו אל הטירה של ${name(1-G.turn)}`)}
function preview(){const a=G.aim[G.turn];G.dots=[];const b=shoot(W,G.turn,a),P=[];let e=null,i=0;while(!e){e=ballStep(W,b,1/60);if(i++%3==0)P.push([b.x,b.y,b.z])}
  if(!isAI()){const n=Math.max(4,P.length*W.L.arc|0);P.slice(0,n).forEach((q,k)=>G.dots.push([...q,7-3*k/n,1,.97,.9,1-.7*k/n]))}
  for(const q of G.prev[G.turn])G.dots.push([...q,4.5,1,.22,.14,.75]);
  $('el').value=a.el;$('ya').value=a.ya;$('pw').value=a.pw*100;$('elo').textContent=a.el.toFixed(1)+'°';$('yao').textContent=(a.ya>0?'+':'')+a.ya.toFixed(1)+'°';$('pwo').textContent=Math.round(a.pw*100)+'%'}
function fire(){if(mode!=='aim'||(net()&&!armed()))return;const p=G.turn,a=G.aim[p],d=aimDir(W,p,a),b=shoot(W,p,a);G.ball=b;b.wind=W.wind;if(net())Link.send({t:'shot',gid:G.gid,el:a.el,ya:a.ya,pw:a.pw,w:W.wind});G.shots[p]--;G.dots=[];G.trail=[];mode='fly';clock=0;slow=1;hud();tip('הכדור באוויר');show('bar',!cfg.follow);fit();muzzle(p,b,d,1)}
function muzzle(p,b,d,v){G.recoil[p]=1.1;
  for(let i=0;i<16;i++){const k=rnd(4,20);puff(b.x+d[0]*i*.07,b.y+d[1]*i*.07,b.z+d[2]*i*.07,d[0]*k+rnd(-2,2),d[1]*k+rnd(-2,2),d[2]*k+rnd(-2,2),rnd(.25,.6),3,rnd(.08,.2),[1,.5,.14],1.1,{fire:1})}
  for(let i=0;i<44;i++){const k=rnd(1,15);puff(b.x,b.y,b.z,d[0]*k+rnd(-1.6,1.6),d[1]*k+rnd(-.8,1.8),d[2]*k+rnd(-1.6,1.6),rnd(.3,.7),rnd(1,2),rnd(1.6,4.2),[.80,.79,.77],.5)}
  G.flash=1;G.flashAt=[b.x+d[0],b.y+d[1]+.3,b.z+d[2]];if(v===1)shake=.6;noise(1.6,2600,60,v);noise(.18,9000,900,.6*v);tone(95,26,.7,.9*v);noise(2.6,300,50,.35,.35)}
function impact(e){const b=G.ball,p=G.turn,sp=Math.hypot(b.vx,b.vy,b.vz),dir=[b.vx/sp,b.vy/sp,b.vz/sp];
  if(e.guard&&!G.through){G.through=(G.through||0)+1;const g=e.guard;const gv=[b.vx*.42,4,b.vz*.42];G.men+=drop(W,g,gv);if(net())Link.send({t:'men',gid:G.gid,g:g.i,v:gv});noise(.3,1200,200,.6);tone(210,80,.16,.4,'square');b.vx*=.72;b.vy*=.72;b.vz*=.72;return}
  let r={men:0,stones:0};G.hit=[b.x,b.y,b.z];
  if(e.lost){G.hit=null}
  else{const k0=W.dyn.length,pow=clamp((sp-12)/28,.1,1);r=blast(W,b.x,b.y,b.z,dir,pow);const st=!!(e.block||e.guard);boom(b,dir,st,r.stones);
    if(net()){const D=W.dyn.slice(k0);Link.send({t:'hit',gid:G.gid,at:G.hit,dir,pow,st,b:D.filter(q=>!q.man).map(q=>q.i),g:D.filter(q=>q.man).map(q=>q.i)})}}
  if(e.lost&&net())Link.send({t:'hit',gid:G.gid,at:null});
  G.men+=r.men;G.ball=null;mode='impact';clock=0;G.stones=r.stones;
  G.prev[p]=G.trail.filter((_,i)=>i%2==0);hud()}
/* smoke, stones and noise where a ball lands */
function boom(b,dir,st,stones){{const wet=b.y<W.L.wl+.3,n=st?46:34;
    if(!st)W.craters.push([b.x,b.z,1.5,0]);
    const col=wet?[.85,.9,.95]:st?[.62,.57,.49]:W.L.snow?[.9,.93,.97]:[.30,.22,.14];
    for(let i=0;i<n;i++){const v=nrm([rnd(-1,1)-dir[0]*.5,rnd(-.2,1.3),rnd(-1,1)]),k=rnd(1,st?8:7);puff(b.x,b.y+.2,b.z,v[0]*k,v[1]*k+(st?0:4),v[2]*k,rnd(.3,.8),rnd(1.1,2.4),rnd(1.2,3.6),col,st?.62:.75,{g:st?0:4,dr:2})}
    if(st)for(let i=0;i<12;i++)puff(b.x,b.y,b.z,rnd(-6,6)-dir[0]*4,rnd(0,8),rnd(-6,6),rnd(.08,.16),0,rnd(.2,.6),[1,.62,.2],1,{fire:1,g:9,dr:.4});
    for(const q of W.dyn)if(!q.man&&q.rest===0&&Math.random()<.35)puff(q.x,q.y,q.z,rnd(-1,1),rnd(0,1),rnd(-1,1),rnd(.4,.9),1.2,rnd(1.5,3.5),[.62,.57,.49],.42);
    shake=st?1:.5;noise(1.1,wet?3500:1600,70,.95);tone(70,28,.5,.7);if(st)for(let i=0;i<Math.min(16,4+stones/3);i++)noise(rnd(.08,.25),rnd(500,2200),160,.35,.12+rnd(1.5),'bandpass')}}
function verdict(){const m=G.men,p=G.turn;G.miss[p]=m?Math.max(0,G.miss[p]-1):G.miss[p]+1;
  if(m)say(m===1?'שומר אחד חוסל!':`${m} שומרים חוסלו!`,'',1.7);else say(G.hit&&Math.abs(G.hit[0])>21&&G.stones>0?'החומה נפגעה':'החטאה','',1.3);if(m)[0,4,7].slice(0,Math.min(3,m)).forEach((k,i)=>tone(330*2**(k/12),330*2**(k/12),.3,.16,'triangle',i*.09))}
function nextTurn(){if(net())return startTurn();const [a,b]=G.shots,la=left(W,0),lb=left(W,1);
  if(a===b&&(!la||!lb||!a)){if(la!==lb||(!la&&!lb))return over(la,lb);G.shots=[1,1];say('שוויון!','ירייה נוספת לכל אחד',2)}
  if(W.L.gust)newWind(W);G.turn=1-G.turn;startTurn()}
function over(la,lb){if(net()&&Link.role==='host')Link.send({t:'over',gid:G.gid,la,lb});G.ball=G.foe=null;mode='over';clock=0;const w=la===lb?-1:la>lb?0:1,k=[G.total-lb,G.total-la];show('bar',false);show('spy',false);hud();
  const lost=AI()&&w===1,wins=net()?NW:cfg.wins;let nx=W.n;if(w>=0){wins[w]++;if(!lost)nx=W.n+1}if(!net()){cfg.level=nx;save()}G.nx=nx;
  document.documentElement.style.setProperty('--p',w===1&&!AI()?'var(--b)':'var(--a)');
  $('et').textContent=w<0?'תיקו מוחלט':net()?(w===me()?'ניצחת בקרב!':`${name(w)} ניצח בקרב`):`${name(w)} ניצח בקרב!`;
  $('es').textContent=`שומרים שחוסלו: ${name(0)} ${k[0]}, ${name(1)} ${k[1]}. ניצחונות עד כה: ${wins[0]} מול ${wins[1]}.`+(nx>W.n?` השלב הבא: ${levelOf(nx).n}, ${levelOf(nx).guards} שומרים.`:'');
  $('next').disabled=false;$('next').textContent=nx>W.n?`לשלב ${nx}`:'ננסה שוב';G.winner=w;setTimeout(()=>{if(mode==='over')show('end',true)},w<0?300:1500);
  if(!lost)[392,523,659,784].forEach((f,i)=>{tone(f,f,.55,.2,'sawtooth',i*.16);tone(f/2,f/2,.55,.14,'square',i*.16)})}

/* ---- two phones: both fire whenever their own cannon is loaded ----
   Each phone decides what its own ball hit and tells the other. Stones and guards only ever go from standing to fallen,
   so the two battlefields always agree in the end. The host picks the field, the wind and the end of the battle. */
const ints=(a,n)=>Array.isArray(a)?a.filter(i=>Number.isInteger(i)&&i>=0&&i<n):[],num=(v,a,b)=>clamp(Number.isFinite(v)?v:0,a,b),vec=a=>Array.isArray(a)&&a.length===3&&a.every(Number.isFinite);
const fallen=()=>({db:W.blocks.filter(b=>!b.alive).map(b=>b.i),dg:W.guards.filter(g=>!g.alive).map(g=>g.i)});
const netTip=()=>!Link.on?'הקשר עם הטלפון השני נותק. מתחברים מחדש…':G.shots[me()]>0?'אש חופשית! כוונו וירו, לא מחכים ליריב':`נגמרו היריות שלכם. ל${name(1-me())} נשארו ${G.shots[1-me()]}`;
const refresh=()=>{hud();if(net()&&mode==='aim')tip(netTip())};
function newBattle(n){const seed=Math.random()*2**31|0;battle(n,true,seed);G.seed=seed;G.gid=Math.random().toString(36).slice(2,10);sendState();awake()}
const sendState=()=>{Link.send({t:'state',gid:G.gid,n:W.n,seed:G.seed,w:W.wind,s:G.shots,names:NN,wins:NW,...fallen()});if(mode==='over')Link.send({t:'over',gid:G.gid,la:left(W,0),lb:left(W,1)})};
/* bring the field level with what already fell, without replaying it */
function level(db,dg){for(const i of ints(db,W.blocks.length)){const b=W.blocks[i];if(!b.alive||b.fixed)continue;b.alive=false;b.gone=true;cells(b,k=>{const s=W.hash.get(k);s&&s.delete(b)})}
  for(const i of ints(dg,W.guards.length)){const g=W.guards[i];if(g.alive){g.alive=false;g.q=[0,0,0,1];g.rest=99}}flags();SC.first=true}
const flags=()=>{for(const f of W.flags)if(f.alive&&f.sup&&!f.sup.alive)f.alive=false};
function foeHit(d){G.foe=null;G.quiet=1.7;if(!vec(d.at)||!vec(d.dir))return refresh();const [x,y,z]=d.at,D=d.dir,pow=num(d.pow,.1,1),R=2.9+pow*.8;let men=G.foeMen||0;G.foeMen=0;
  for(const i of ints(d.b,W.blocks.length)){const b=W.blocks[i];if(!b.alive||b.fixed)continue;const dx=b.x-x,dy=b.y-y,dz=b.z-z,l=Math.max(.3,Math.hypot(dx,dy,dz)),k=(1.5-l/R)*(3+pow*4);
    if(l<R)loosen(W,b,[dx/l*k*.8+D[0]*k*.7+rnd(-1,1),dy/l*k*.7+rnd(1,4),dz/l*k+rnd(-1.5,1.5)],7);else{loosen(W,b,[rnd(-.7,.7),rnd(-.5,0),rnd(-.7,.7)],1.6);b.dl=rnd(.35)}}
  for(const i of ints(d.g,W.guards.length))men+=drop(W,W.guards[i],[D[0]*3+rnd(-2,2),3+rnd(3),rnd(-3,3)]);
  flags();if(!d.st)W.craters.push([x,z,1.5,0]);boom({x,y,z},D,!!d.st,ints(d.b,W.blocks.length).length);
  if(men&&mode!=='over')say(men===1?'נפל לכם שומר!':`נפלו לכם ${men} שומרים!`,'',1.4);refresh()}
let aimT=0,aimS='';
function netSim(dt){const f=G.foe;
  if(f){f.age+=dt;let k=f.done?0:dt;while(k>0){const h=Math.min(k,1/240);k-=h;f.tr+=h;if(f.tr>.045){f.tr=0;puff(f.x,f.y,f.z,0,.2,0,.13,.35,1.3,[.75,.74,.73],.22)}if(ballStep(W,f,h)){f.done=true;break}}if(f.age>16)G.foe=null}
  if((aimT-=dt)<0&&Link.on&&mode==='aim'){aimT=.2;const a=G.aim[me()],s=a.el+'|'+a.ya+'|'+a.pw;if(s!==aimS){aimS=s;Link.send({t:'aim',el:a.el,ya:a.ya,pw:a.pw})}}
  if(Link.role!=='host'||!Link.on||mode==='over'||mode==='intro')return;
  if(W.L.gust&&(G.gust-=dt)<0){G.gust=14;newWind(W);Link.send({t:'wind',w:W.wind});if(mode==='aim')preview();hud()}
  G.quiet=Math.max(0,(G.quiet||0)-dt);if(G.ball||G.foe||G.quiet||(mode==='impact'&&clock<1.4))return;const la=left(W,0),lb=left(W,1),[a,b]=G.shots;
  if(!la||!lb||(!a&&!b)){if(la!==lb||!la)over(la,lb);else{G.shots=[1,1];Link.send({t:'shots',s:[1,1]});say('שוויון!','ירייה נוספת לכל אחד',2);refresh()}}}
Link.hello=()=>({name:cfg.mine,...(net()&&W&&G.gid?{gid:G.gid,n:W.n,s:G.shots[1],...fallen()}:{})});
Link.onmsg=d=>{const host=Link.role==='host',mine=d.gid===undefined||d.gid===G.gid;
  if(d.t==='bye'){Link.leave();Link.state='';cfg.ai=2;battle(1,false);ui();$('nst').textContent='השחקן השני יצא מהמשחק.';return}
  if(host&&d.t==='hi'){cfg.ai=2;NN=[cfg.mine,typeof d.name==='string'?d.name.slice(0,14):''];
    if(G.gid&&mode!=='menu'){if(d.gid===G.gid){level(d.db,d.dg);if(Number.isInteger(d.s))G.shots[1]=Math.min(G.shots[1],Math.max(0,d.s))}G.foe=null;sendState();refresh()}
    else newBattle(Number.isInteger(d.n)?clamp(d.n,1,99):1);return}
  if(host&&d.t==='again'){if(mode==='over')newBattle(G.nx);return}
  if(!host&&d.t==='state'){if(!Number.isInteger(d.n)||!Number.isInteger(d.seed)||typeof d.gid!=='string')return;cfg.ai=2;
    if(Array.isArray(d.names))NN=d.names.map(s=>String(s||'').slice(0,14));if(Array.isArray(d.wins))NW=[d.wins[0]|0,d.wins[1]|0];
    if(d.gid!==G.gid||mode==='menu'){battle(clamp(d.n,1,99),true,d.seed);G.gid=d.gid;awake()}
    G.foe=null;level(d.db,d.dg);W.wind=num(d.w,-20,20);if(Array.isArray(d.s))G.shots=[num(d.s[0],0,99),num(d.s[1],0,99)];if(mode==='aim')preview();refresh();return}
  if(d.t==='name'){NN[1-me()]=String(d.name||'').slice(0,14);if(mode!=='menu')refresh();return}
  if(!mine||mode==='menu')return;const p=1-me();
  if(d.t==='aim')G.aim[p]={el:num(d.el,-5,72),ya:num(d.ya,-16,16),pw:num(d.pw,0,1)};
  else if(d.t==='shot'){const a=G.aim[p]={el:num(d.el,-5,72),ya:num(d.ya,-16,16),pw:num(d.pw,0,1)},b=shoot(W,p,a);b.wind=num(d.w,-20,20);b.age=b.tr=0;G.foe=b;G.foeMen=0;G.shots[p]=Math.max(0,G.shots[p]-1);muzzle(p,b,aimDir(W,p,a),.35);refresh()}
  else if(d.t==='men'){const g=W.guards[d.g];if(g&&vec(d.v))G.foeMen=(G.foeMen||0)+drop(W,g,d.v);refresh()}
  else if(d.t==='hit')foeHit(d);
  else if(!host&&d.t==='wind'){W.wind=num(d.w,-20,20);if(mode==='aim')preview();refresh()}
  else if(!host&&d.t==='shots'&&Array.isArray(d.s)){G.shots=[num(d.s[0],0,99),num(d.s[1],0,99)];say('שוויון!','ירייה נוספת לכל אחד',2);refresh()}
  else if(!host&&d.t==='over'&&mode!=='over')over(num(d.la,0,99),num(d.lb,0,99))};
const STAT={offline:'אין חיבור לאינטרנט, ובלעדיו אי אפשר לחבר שני טלפונים.',opening:'מכינים את הקישור…',ready:'מחכים לטלפון השני… שלחתם קישור? חזרו לכאן והשאירו את המסך הזה פתוח.',joining:'מצטרפים למשחק…',waiting:'המשחק עוד לא עונה. בקשו ממי שפתח אותו לחזור למסך המשחק, ובדקו שהקוד נכון. ממשיכים לנסות…',on:'מחוברים!',lost:'הקשר נותק. מתחברים מחדש…',nocode:'לא נמצא משחק עם הקוד הזה. בדקו את הקוד, או בקשו מהחבר לפתוח משחק חדש.',full:'במשחק הזה כבר יש שני שחקנים.',gone:'הקשר עם הטלפון השני אבד.'};
Link.onstat=s=>{$('ist').textContent=$('nst').textContent=(STAT[s]||'')+(s==='waiting'?` (${Link.note()})`:'');if(s==='ready'||s==='opening')qr();if(mode!=='menu'){if(s==='lost'||s==='gone')say('הקשר נותק',s==='gone'?'אפשר לחזור למסך הפתיחה מהתפריט':'מתחברים מחדש…',3);if(s==='on')say('','',0);refresh()}};
function qr(){const u=location.href.split('#')[0]+'#join='+Link.code;$('icode').textContent=Link.code;if($('qr').dataset.u===u||!window.qrcode)return;const q=qrcode(0,'M');q.addData(u);q.make();$('qr').innerHTML=q.createSvgTag({cellSize:8,margin:2,scalable:true});$('qr').dataset.u=u}
function invite(guest){show('setup',false);show('inv',true);for(const i of ['qr','ihow','icode','icopy'])show(i,!guest);show('who',false);$('ih').textContent=guest?'הצטרפות למשחק':'מזמינים שחקן'}
function join(c){c=Link.clean(c);if(!c)return;audio();cfg.ai=2;ui();NW=[0,0];invite(true);history.replaceState(null,'','#join='+c);
  const ask=!cfg.mine.trim();show('who',ask);if(!ask)return Link.join(c); /* a scanned code skips the start screen, so ask here */
  $('ist').textContent='';$('gn').value='';const ok=()=>{const v=$('gn').value.trim();if(!v){$('ist').textContent='כתבו שם, כדי שהיריב יידע מי משחק.';$('gn').focus();return}rename(v);audio();show('who',false);Link.join(c)};$('gj').onclick=ok;$('gn').onkeydown=e=>{if(e.key==='Enter')ok()}}
const rename=v=>{cfg.mine=v.slice(0,14);save();$('mine').value=$('mn').value=cfg.mine;if(net()&&Link.role){NN[me()]=cfg.mine;Link.send({t:'name',name:cfg.mine});if(mode!=='menu')refresh()}};
const leaveInv=()=>{Link.leave();show('inv',false);show('setup',true);$('nst').textContent='';ui()};
let lock=null;const awake=()=>{try{navigator.wakeLock&&navigator.wakeLock.request('screen').then(l=>lock=l,()=>{})}catch(e){}};
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&net()&&mode!=='menu')awake()});
/* opened from a scanned code, or the hosting phone reloaded the page */
function wake(){const m=/^#join=([A-Za-z0-9]+)/.exec(location.hash),h=Link.wasHost();if(m)join(m[1]);else if(h){cfg.ai=2;ui();invite();Link.host(h)}}
addEventListener('hashchange',()=>{const m=/^#join=([A-Za-z0-9]+)/.exec(location.hash);if(m&&!(Link.role==='guest'&&Link.code===Link.clean(m[1])&&!Link.stop))join(m[1])});

/* ---- camera ---- */
const wide=()=>innerWidth>innerHeight*1.15,side=()=>cfg.view===null?wide():cfg.view==='side';
const clear=(e,m=1.8)=>{e[1]=Math.max(e[1],height(W.L,e[0],e[2])+m,W.L.wl+m);return e};
function shotCam(){const A=innerWidth/innerHeight,b=G.ball,g=guns(G.turn),s=g.s,B=W.L.base[G.turn];
  if(mode==='menu'){const a=T*.045+.35,phone=innerWidth<760,k=phone?52:58;return phone?{e:clear([-CX+Math.cos(a)*32,W.L.base[0]+11,Math.sin(a)*32],3),t:[-CX,W.L.base[0]-6,0],f:1.05,k:9}:{e:clear([Math.sin(a)*k*.8,16,Math.cos(a)*k+4],8),t:[Math.cos(a)*13,6,-Math.sin(a)*13],f:.8,k:9}}
  if(mode==='intro'){const u=clock/3.6,s2=u<.5?-1:1,q=(u%.5)*2;return{e:clear([s2*(12-q*3),W.L.base[s2<0?0:1]+7+q*3,20-q*7],3),t:[s2*32,W.L.base[s2<0?0:1]+6,0],f:wide()?.75:1.05,k:u<.5||u>.53?4:99}}
  if(mode==='over'){const w=G.winner<0?0:G.winner,s2=w?1:-1,a=clock*.13+.6,B2=W.L.base[w];return{e:clear([s2*CX-s2*Math.cos(a)*27,B2+13,Math.sin(a)*27]),t:[s2*CX,B2+(innerWidth<760?-1:6),0],f:wide()?.8:1.15,k:2}}
  if(!cfg.follow&&(mode==='fly'||mode==='impact'))return{...aimCam(s,B,A),k:3.2};
  if(mode==='fly'&&b){const v=Math.hypot(b.vx,b.vz)||1,near=Math.abs(b.x-(-s*CX))<17&&b.vy<0;
    if(clock<.35)return{...aimCam(s,B,A),k:3};
    if(near){G.look=G.look||clear([b.x-b.vx/v*13,Math.max(b.y+1.5,W.L.base[1-G.turn]+9),b.z+11]);return{e:G.look,t:[b.x,b.y,b.z],f:wide()?.75:1.0,k:5}}
    return{e:clear([b.x-b.vx/v*10,b.y+2.6,b.z-b.vz/v*10+5]),t:[b.x+b.vx*.35,b.y+b.vy*.22-.5,b.z],f:wide()?.8:1.05,k:4.5}}
  if(mode==='impact'){const h=G.hit||[-s*CX,8,0],a=clock*.16,dx=G.look?G.look[0]-h[0]:s*12,dz=G.look?G.look[2]-h[2]:12,l=Math.hypot(dx,dz)||1,r=wide()?17:20;return{e:clear([h[0]+(dx/l*Math.cos(a)-dz/l*Math.sin(a))*r,h[1]+7,h[2]+(dz/l*Math.cos(a)+dx/l*Math.sin(a))*r],3),t:[h[0],Math.max(h[1]-.5,3),h[2]],f:wide()?.8:1.05,k:2.6}}
  return{...aimCam(s,B,A),k:3.2}}
function aimCam(s,B,A){if(side()){const f=.62,tn=Math.tan(f/2),d=clamp(44/(tn*A),44,150),low=$('bar').offsetHeight/innerHeight;return{e:clear([0,9.5+d*.045,d],3),t:[0,9.8-d*tn*low*.9,-2],f}}
  const y=aimDir(W,s<0?0:1,{...G.aim[s<0?0:1],el:0}),e=[s*25.85,B+(A<1?3.9:3.7),s*(A<1?-.7:-1.1)],low=$('bar').offsetHeight/innerHeight;return{e,t:[e[0]+y[0]*40,e[1]-(A<1?1+low*22:4),e[2]+y[2]*40],f:A<1?1.0:.8}}
function moveCam(dt){want=shotCam();const k=snapCam||want.k===99?1:1-Math.exp(-dt*(CALM?20:want.k));if(want.k===99&&!snapCam){cam.e=want.e.slice();cam.t=want.t.slice()}snapCam=false;for(const q of ['e','t'])cam[q]=cam[q].map((v,i)=>lerp(v,want[q][i],k));cam.f=lerp(cam.f,want.f,k);if(mode!=='menu'||1)clear(cam.e,1)}
/* with the camera staying at the cannon, the spyglass stays up to show the hit */
const watching=()=>mode==='aim'||(!cfg.follow&&(mode==='fly'||mode==='impact'));
function spyCam(){if(!watching()||!spyBox)return null;const p=G.turn,g=guns(p),d=aimDir(W,p,{...G.aim[p],el:0}),B=W.L.base[1-p],r=devK;return{e:clear([g.x+d[0]*25,B+14,g.z+d[2]*25],3),t:[g.x+d[0]*50,B+6.2,g.z+d[2]*50],f:.68,x:spyBox.x*r|0,y:(innerHeight-spyBox.y-spyBox.d)*r|0,w:spyBox.d*r|0,h:spyBox.d*r|0}}

/* ---- loop ---- */
let last=0,devK=1,slowN=0,okN=0;
function resize(){devK=Math.min(1.75,devicePixelRatio||1)*Q.scale;cv.width=Math.max(2,innerWidth*devK|0);cv.height=Math.max(2,innerHeight*devK|0);Q.px=Math.min(2,devicePixelRatio||1)*Q.scale}
function fit(){const on=cfg.spy&&watching()&&!$('top').hidden;show('spy',on);if(!on){spyBox=null;return}const top=$('top').offsetHeight,w=innerWidth,h=innerHeight,sd=side()&&wide(),d=Math.round(sd?clamp(h*.27,96,200):clamp(Math.min(w*.40,h*.22),110,210)),x=sd?(w-d)/2:G.turn?w-d-18:18,y=sd&&h<480?$('mid').offsetHeight+16:top+18;spyBox={x,y,d};Object.assign($('spy').style,{left:x+'px',top:y+'px',width:d+'px',height:d+'px'})}
function sim(dt){clock+=dt;if(sayT>0&&(sayT-=dt)<=0)$('big').classList.remove('v');
  if(mode==='intro'&&clock>3.7)startTurn();
  else if(mode==='aim'&&isAI()&&G.plan&&$('menu').hidden){const u=sst(.5,2.1,clock),a=G.aim[1],f=G.plan.from;a.el=lerp(f.el,G.plan.el,u);a.ya=lerp(f.ya,G.plan.ya,u);a.pw=lerp(f.pw,G.plan.pw,u);preview();if(clock>2.5)fire()}
  else if(mode==='fly'){const b=G.ball,s=guns(G.turn).s,near=Math.abs(b.x+s*CX)<13&&b.vy<0;slow+=((near&&!CALM&&cfg.follow&&!net()?.33:1)-slow)*Math.min(1,dt*9);let k=dt*slow;while(k>0&&G.ball){const h=Math.min(k,1/240);k-=h;const e=ballStep(W,b,h);G.acc=(G.acc||0)+h;if(G.acc>.045){G.acc=0;G.trail.push([b.x,b.y,b.z]);puff(b.x,b.y,b.z,rnd(-.2,.2),rnd(0,.3),rnd(-.2,.2),.13,.35,1.3,[.75,.74,.73],.22)}if(e)impact(e)}}
  else if(mode==='impact'){slow=clock<.7&&!CALM&&cfg.follow&&!net()?.4:1;if(!G.said&&clock>(net()?.35:1)){for(const g of W.guards)if(!g.alive&&!g.cnt){g.cnt=1}G.said=true;verdict();hud()}if(clock>(net()?1.7:3.4))nextTurn()}
  if(net()&&mode!=='menu')netSim(dt);
  debris(W,Math.min(dt*(mode==='fly'||mode==='impact'?slow:1),1/30),(b,v)=>{if(!b.man&&Math.random()<.5)puff(b.x,b.y,b.z,rnd(-1,1),rnd(.3,1.2),rnd(-1,1),rnd(.25,.5),1,rnd(.8,1.8),W.L.snow?[.9,.92,.95]:[.5,.44,.36],.4)});
  flow(dt*slow,W.wind*.45);for(const p of [0,1])G.recoil[p]*=Math.exp(-dt*2.6);G.flash=Math.max(0,(G.flash||0)-dt*7);shake=Math.max(0,shake-dt*1.5);
  if(W.L.wet){bolt-=dt;if(bolt<0){bolt=rnd(6,14);Q.flash=CALM?.25:1;noise(3.4,500,40,.55,rnd(.4,1.4))}}Q.flash=Math.max(0,(Q.flash||0)-dt*(Math.random()<.2?7:2.4));
  if(W.L.night)for(const t of SC.T)if(Math.random()<dt*7)puff(t[0],t[1]+1.6,t[2],rnd(-.1,.1),rnd(.8,1.6),rnd(-.1,.1),rnd(.14,.24),.1,rnd(.25,.5),[1,.5,.13],.8,{fire:1,dr:.6});
  if(windG&&AC)windG.gain.setTargetAtTime(cfg.snd&&mode!=='menu'?.05+Math.abs(W.wind)*.022:0,AC.currentTime,.6)}
function lights(){const L=[];if(G.flash>0)L.push([...G.flashAt,G.flash*3,1,.62,.28]);if(SC.T.length){const e=mode==='aim'?[guns(G.turn).x,0,0]:cam.t;[...SC.T].sort((a,b)=>Math.abs(a[0]-e[0])-Math.abs(b[0]-e[0])).slice(0,4).forEach((t,i)=>L.push([t[0],t[1]+1.7,t[2],2.2*(.85+.15*Math.sin(T*11+i*3)*Math.sin(T*7.3+i)),1,.50,.17]))}return L}
function frame(n){const raw=(n-last)/1000||.016,dt=Math.min(.05,raw);last=n;T+=dt;
  if(raw>.036&&raw<.4)slowN++;else if(slowN)slowN-=.5;if(slowN>40&&Q.scale>.5){Q.scale*=.82;slowN=0;resize()}
  sim(dt);moveCam(dt);sync(W,G,T);Q.t=T;Q.wind=W.wind;Q.lights=lights();const j=CALM?0:shake*shake*.35,c={e:cam.e.map(v=>v+rnd(-j,j)),t:cam.t.map(v=>v+rnd(-j,j)),f:cam.f};
  render(W,c,spyCam(),mode==='aim'?G.dots:null);requestAnimationFrame(frame)}

/* ---- controls ---- */
const can=()=>mode==='aim'&&!isAI()&&$('menu').hidden,adj=(k,d)=>{if(!can())return;const a=G.aim[G.turn];if(k==='el')a.el=clamp(a.el+d,-5,72);if(k==='ya')a.ya=clamp(a.ya+d,-16,16);if(k==='pw')a.pw=clamp(a.pw+d,0,1);preview()};
let dr=null;cv.addEventListener('pointerdown',e=>{audio();if(can()){dr=[e.clientX,e.clientY];try{cv.setPointerCapture(e.pointerId)}catch(x){}}});
cv.addEventListener('pointermove',e=>{if(!dr||!can())return;const x=e.clientX-dr[0],y=e.clientY-dr[1];dr=[e.clientX,e.clientY];adj('el',-y*.14);if(side())adj('pw',-guns(G.turn).s*x*.0016);else adj('ya',x*.055)});
for(const k of ['pointerup','pointercancel'])cv.addEventListener(k,()=>dr=null);
$('el').oninput=e=>{if(can()){G.aim[G.turn].el=+e.target.value;preview()}};$('ya').oninput=e=>{if(can()){G.aim[G.turn].ya=+e.target.value;preview()}};$('pw').oninput=e=>{if(can()){G.aim[G.turn].pw=e.target.value/100;preview()}};
const go=()=>{audio();if(can()){G.men=0;G.said=false;G.look=null;G.through=0;fire()}};$('fire').onclick=go;
const fire0=fire;fire=function(){G.men=0;G.said=false;G.look=null;G.through=0;fire0()};
addEventListener('keydown',e=>{if(e.target.closest&&e.target.closest('input,button'))return;const k={ArrowUp:()=>adj('el',.5),ArrowDown:()=>adj('el',-.5),ArrowLeft:()=>adj('ya',-.25),ArrowRight:()=>adj('ya',.25),'+':()=>adj('pw',.005),'=':()=>adj('pw',.005),'-':()=>adj('pw',-.005),' ':go,Enter:go}[e.key];if(k&&mode!=='menu'){e.preventDefault();k()}});
$('jb').onclick=()=>join($('jc').value);$('jc').onkeydown=e=>{if(e.key==='Enter')join($('jc').value)};$('ileave').onclick=leaveInv;
$('icopy').onclick=async()=>{const u=location.href.split('#')[0]+'#join='+Link.code;try{await navigator.clipboard.writeText(u);$('icopy').textContent='הקישור הועתק'}catch(e){$('icopy').textContent=u}setTimeout(()=>$('icopy').textContent='העתקת קישור לשליחה',2500)};
$('view').onclick=()=>{cfg.view=side()?'back':'side';save();fit()};
$('menuB').onclick=()=>{show('menu',$('menu').hidden)};$('back').onclick=()=>show('menu',false);
for(const [i,k] of [['spyT','spy'],['zoomT','follow']])$(i).onclick=()=>{cfg[k]=!cfg[k];save();ui();fit()};
$('snd').onclick=()=>{cfg.snd=!cfg.snd;save();ui();if(cfg.snd)audio()};
$('fs').onclick=()=>{try{const p=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();p&&p.catch(()=>{})}catch(e){}};
$('neu').onclick=$('home').onclick=()=>{if(net()&&Link.role){Link.send({t:'bye'});setTimeout(Link.leave,150)}show('spy',false);battle(1+(Math.random()*3|0),false);ui()};
$('next').onclick=()=>{audio();if(net()){if(!Link.on)return;if(Link.role==='host')newBattle(G.nx);else{Link.send({t:'again'});$('next').disabled=true;$('next').textContent='רגע…'}return}battle(cfg.level,true)};
$('start').onclick=()=>{if(net()){if(!cfg.mine.trim()){$('nst').textContent='כתבו שם, כדי שהיריב יידע מי משחק.';$('mine').focus();return}audio();NW=[0,0];Link.code='';invite();Link.host();return}cfg.wins=[0,0];mode='x';audio();battle(1,true)};$('cont').onclick=()=>{mode='x';audio();battle(cfg.level,true)};
function ui(){for(const [i,k] of [['mode','ai'],['hard','hard']])$(i).querySelectorAll('button').forEach(b=>{b.setAttribute('aria-pressed',+b.dataset.v===+cfg[k]);b.onclick=()=>{cfg[k]=+b.dataset.v;save();ui()}});show('hard',AI());show('r0',!net());show('r1',!cfg.ai);show('nets',net());$('start').textContent=net()?'פתיחת משחק חדש':'לקרב!';show('nmr',net());$('mn').value=cfg.mine;$('mn').onchange=e=>rename(e.target.value.trim());$('mine').value=cfg.mine;$('mine').oninput=e=>{cfg.mine=e.target.value;save()};[0,1].forEach(i=>{$('n'+i).value=cfg.names[i];$('n'+i).oninput=e=>{cfg.names[i]=e.target.value;save()}});for(const [i,k] of [['snd','snd'],['spyT','spy'],['zoomT','follow']])$(i).setAttribute('aria-pressed',cfg[k]);show('cont',cfg.level>1&&!net());$('cont').textContent=`המשך משלב ${cfg.level}`}
addEventListener('resize',()=>{resize();fit()});
const hot=window.claude&&window.claude.hot;
function boot(d){ui();try{if(!gl)throw Error('no webgl2');shaders();geometry();targets();puffs();Q.flash=0;Q.lights=[];resize();const on=d&&d.on;if(on)cfg.level=d.level;battle(on?cfg.level:1,!!on);$('load').textContent='שני תותחים, שני צבאות, תור אחרי תור. חסלו יותר שומרים מהיריב וכל ניצחון יוביל לשדה קרב קשה יותר.';requestAnimationFrame(frame);wake()}
  catch(e){console.error(e);$('load').textContent='הדפדפן הזה לא מצליח להציג את המשחק בתלת ממד. נסו דפדפן אחר או עדכון גרסה.';$('start').disabled=true}}
cv.addEventListener('webglcontextlost',e=>e.preventDefault());cv.addEventListener('webglcontextrestored',()=>location.reload());
if(hot&&hot.snapshot)hot.snapshot(()=>({on:mode!=='menu',level:cfg.level}));
const start=d=>requestAnimationFrame(()=>setTimeout(()=>boot(d),30));
if(hot&&hot.ready)hot.ready(start);else start(hot&&hot.data);
}
