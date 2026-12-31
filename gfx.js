/* A small WebGL2 renderer: sun shadows, procedural stone, grass, snow, water, sky, smoke. Everything is generated here. */
const cv=document.getElementById('cv'),gl=cv.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'high-performance'});
const PI=Math.PI,nrm=v=>{const l=Math.hypot(...v)||1;return v.map(q=>q/l)},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const mul=(a,b)=>{const o=new Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return o};
const persp=(f,a,n,r)=>{const t=1/Math.tan(f/2);return[t/a,0,0,0,0,t,0,0,0,0,(r+n)/(n-r),-1,0,0,2*r*n/(n-r),0]};
const view=(e,t)=>{const f=nrm([e[0]-t[0],e[1]-t[1],e[2]-t[2]]),r=nrm(cross([0,1,0],f)),u=cross(f,r);return{r,u,f,m:[r[0],u[0],f[0],0,r[1],u[1],f[1],0,r[2],u[2],f[2],0,-dot(r,e),-dot(u,e),-dot(f,e),1]}};
const R3={
 y:a=>[Math.cos(a),0,Math.sin(a),0,1,0,-Math.sin(a),0,Math.cos(a)],
 q:([x,y,z,w])=>[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w),2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w),2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]};
/* instance = three rows of an affine matrix, then a tint */
const put=(A,i,R,x,y,z,sx,sy,sz,t)=>{const o=i*16;A[o]=R[0]*sx;A[o+1]=R[1]*sy;A[o+2]=R[2]*sz;A[o+3]=x;A[o+4]=R[3]*sx;A[o+5]=R[4]*sy;A[o+6]=R[5]*sz;A[o+7]=y;A[o+8]=R[6]*sx;A[o+9]=R[7]*sy;A[o+10]=R[8]*sz;A[o+11]=z;A[o+12]=t[0];A[o+13]=t[1];A[o+14]=t[2];A[o+15]=t[3]};

/* ---- shaders ---- */
const COM=`uniform vec3 uSun,uSC,uZen,uHor,uEye;uniform vec4 uFog,uSpy;uniform vec4 uL[5];uniform vec3 uLC[5];uniform float uT;uniform sampler2D uN;uniform highp sampler2DShadow uSh;uniform mat4 uLP;uniform vec4 uW;
void spy(){if(uSpy.z>0.&&distance(gl_FragCoord.xy,uSpy.xy)>uSpy.z)discard;}
vec3 skyc(vec3 d){float h=max(d.y,0.);vec3 c=mix(uHor,uZen,1.-exp(-h*3.4));float s=max(dot(d,uSun),0.);c+=uSC*(pow(s,6.)*.05+pow(s,48.)*.10)*(1.-uFog.w*.75);return c;}
float shad(vec3 p,vec3 n){vec4 l=uLP*vec4(p+n*.09,1.);vec3 q=l.xyz*.5+.5;if(q.x<.002||q.x>.998||q.y<.002||q.y>.998||q.z>1.)return 1.;float s=0.;for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)s+=texture(uSh,vec3(q.xy+vec2(i,j)*.00055,q.z-.0011));return s/9.;}
vec3 lit(vec3 a,vec3 N,float ro,float me,float ao,float wrap,vec3 P){vec3 V=normalize(uEye-P),H=normalize(V+uSun);float nl=dot(N,uSun),d=clamp((nl+wrap)/(1.+wrap),0.,1.),s=d>0.?shad(P,N):0.;
 float nh=max(dot(N,H),0.),nv=max(dot(N,V),.04),al=ro*ro,dd=nh*nh*(al*al-1.)+1.,D=al*al/(3.14*dd*dd),F=pow(1.-max(dot(V,H),0.),5.);vec3 f0=mix(vec3(.04),a,me),fr=f0+(1.-f0)*F;
 vec3 gr=mix(uHor,vec3(.30,.27,.18),.62)*.42,amb=mix(gr,mix(uHor,uZen,.45),N.y*.5+.5)*uFog.z*ao;
 vec3 c=a*(1.-me)*(uSC*d*s*.95+amb)+uSC*s*fr*min(D*.25/(nv+.25),6.)*max(nl,0.);
 vec3 r=reflect(-V,N);c+=skyc(vec3(r.x,abs(r.y),r.z))*(f0+(1.-f0)*pow(1.-nv,5.)*.6)*(1.-ro*.85)*ao*uFog.z;
 for(int i=0;i<5;i++){vec3 L=uL[i].xyz-P;float q=dot(L,L);if(uL[i].w>0.)c+=a*uLC[i]*uL[i].w*max(dot(N,L)/sqrt(q)*.8+.2,0.)/(1.+q*.16);}return c;}
vec3 fin(vec3 c,vec3 P){vec3 v=P-uEye;float d=length(v),k=uFog.x*exp(-max(P.y-4.,0.)*.018);float f=1.-exp(-d*k-pow(d*k*.55,2.));vec3 D=v/d;c=mix(c,skyc(vec3(D.x,max(D.y,.0)*.5,D.z)),clamp(f,0.,1.));return c;}
vec4 tone(vec3 c){c*=uFog.y;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);c=pow(clamp(c,0.,1.),vec3(1./2.2));vec2 q=gl_FragCoord.xy;c+=(fract(sin(dot(q,vec2(12.98,78.2)))*43758.5)-.5)/255.;return vec4(c,1.);}
vec4 tri(vec3 p,vec3 n){vec3 w=abs(n);w=w*w*w;w/=w.x+w.y+w.z;return texture(uN,p.zy)*w.x+texture(uN,p.xz)*w.y+texture(uN,p.xy)*w.z;}
vec3 bump(vec3 P,vec3 N,float h,float k){vec3 a=dFdx(P),b=dFdy(P),r1=cross(b,N),r2=cross(N,a);float d=dot(a,r1);vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2);return normalize(abs(d)*N-g*k);}`;
const VI=`in vec3 aP,aN;in vec4 aC;in vec4 i0,i1,i2,iT;uniform mat4 uVP;uniform float uT;uniform vec4 uW;
vec3 bend(vec3 p,inout vec3 l){int m=int(aC.a*16.+.5);if(m==5){float s=sin(uT*(1.3+abs(uW.x)*.12)+i0.w*.7+i2.w*.5+l.y*2.);p.x+=(s*.05+uW.x*.012)*l.y*l.y*uW.y;}
 if(m==6){float a=l.x;p.y+=sin(a*3.4-uT*7.)*.16*a;p.z+=cos(a*2.6-uT*6.)*.22*a;}return p;}`;
const S={};
function prog(k,v,f){const p=gl.createProgram();for(const [t,s] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){const o=gl.createShader(t);gl.shaderSource(o,'#version 300 es\nprecision highp float;precision highp int;\n'+s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS)&&!gl.isContextLost())throw Error(k+': '+gl.getShaderInfoLog(o));gl.attachShader(p,o)}
  ['aP','aN','aC','i0','i1','i2','iT'].forEach((n,i)=>gl.bindAttribLocation(p,i,n));gl.linkProgram(p);const u={};for(let i=0,n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i<n;i++){const a=gl.getActiveUniform(p,i).name;u[a.replace('[0]','')]=gl.getUniformLocation(p,a)}S[k]={p,u}}
function shaders(){
prog('solid',VI+`out vec3 vP,vN,vL,vS;flat out vec3 vO;out vec4 vC,vT;void main(){vec3 l=aP;vec4 w=vec4(aP,1.);vP=vec3(dot(i0,w),dot(i1,w),dot(i2,w));vP=bend(vP,l);vS=sqrt(vec3(i0.x*i0.x+i1.x*i1.x+i2.x*i2.x,i0.y*i0.y+i1.y*i1.y+i2.y*i2.y,i0.z*i0.z+i1.z*i1.z+i2.z*i2.z));vec3 n=aN/(vS*vS);vN=vec3(dot(i0.xyz,n),dot(i1.xyz,n),dot(i2.xyz,n));vL=aP;vO=aN;vC=aC;vT=iT;gl_Position=uVP*vec4(vP,1.);}`,
COM+`in vec3 vP,vN,vL,vS;flat in vec3 vO;in vec4 vC,vT;out vec4 o;void main(){spy();int m=int(vC.a*16.+.5);vec3 N=normalize(vN),a=vC.rgb,V=normalize(uEye-vP);float ro=.85,me=0.,ao=1.,wr=0.;
 if(m==1){vec3 q=vL*vS,e=(.5-abs(vL))*vS;vec3 ax=step(vec3(.5),abs(vO));vec3 e2=e+ax*9.;float ed=min(e2.x,min(e2.y,e2.z));vec3 ln=vO;
  vec4 t=tri(q*.42+vT.a*7.,ln),t2=tri(q*1.7+vT.a*3.,ln);float wob=(t2.g-.5)*.07;float px=fwidth(vP.x)+fwidth(vP.y)+fwidth(vP.z);float mort=mix(smoothstep(.0,.07+px*.5,ed+wob),.86,smoothstep(.05,.22,px));
  float h=t.g*.075+t2.r*.045+smoothstep(0.,.13,ed+wob)*.05;N=bump(vP,N,h,.55);a=mix(vec3(.40,.365,.31),vec3(.66,.61,.52),t.r*1.6-.3)*mix(vec3(1.),vT.rgb,1.6);a=mix(a,vec3(.52,.42,.30),smoothstep(.55,.75,t.b)*.4);a*=.72+.5*t2.g;
  vec4 g=tri(vP*.09,N);a*=.72+.55*g.r;float moss=smoothstep(.56,.72,g.g+.12*N.y+(t2.r-.5)*.3)*(1.-uW.z);a=mix(a,vec3(.17,.20,.085),moss*.55);
  a*=mix(.38,1.,mort);ao=mix(.5,1.,mort);ro=.9;}
 else if(m==10){vec4 t=tri(vP*.3,N),t2=tri(vP*1.1,N);N=bump(vP,N,t.g*.12+t2.g*.05,1.);a=mix(vec3(.25,.23,.20),vec3(.52,.49,.43),t.r)*(.55+.8*t2.g);a=mix(a,vec3(.15,.18,.07),smoothstep(.5,.7,t.b+N.y*.12-.05)*.6*(1.-uW.z));ro=.92;}
 else if(m==3){vec4 t=texture(uN,vec2(vL.x*.35*vS.x+vL.z*.35*vS.z,vL.y*.06*vS.y)*vec2(1.,1.)+vT.a);float pl=abs(fract((abs(N.y)>.7?vL.x*vS.x:vL.z*vS.z+vL.x*vS.x)*2.2)-.5);float gap=smoothstep(.5,.44,pl);a*=(.55+.8*t.g)*mix(.3,1.,gap);N=bump(vP,N,t.g*.02+gap*.02,1.);ro=.75;}
 else if(m==2){vec4 t=tri(vL*1.3,normalize(vL+.01));me=1.;ro=.34+.3*t.g;a*=.7+.5*t.r;}
 else if(m==5){a*=vT.rgb;wr=.55;ro=.8;N=normalize(N+vec3(0,.35,0));float th=pow(max(dot(-V,uSun),0.),3.);a*=1.+th*1.2;ao=clamp(.45+vL.y*.12+length(vL.xz)*.16,.35,1.);}
 else if(m==7||m==6){a*=vT.rgb;vec4 t=texture(uN,vL.xy*2.);a*=.75+.5*t.g;wr=.2;if(m==6&&!gl_FrontFacing)N=-N;}
 else if(m==8){a=vec3(.012);ro=1.;}
 else if(m==9){o=tone(a*(vT.a+1.));return;}
 if(!gl_FrontFacing&&m!=6&&m!=5)N=-N;
 if(uW.z>0.&&m!=8){float s=smoothstep(.45,.75,N.y+(texture(uN,vP.xz*.35).g-.5)*.5)*(m==5?.75:.95);a=mix(a,vec3(.86,.90,.96),s*uW.z);me*=1.-s;ro=mix(ro,.7,s);}
 if(uW.w>0.){a*=.72;ro=mix(ro,.28,.75);}
 o=tone(fin(lit(a,N,ro,me,ao,wr,vP),vP));}`);
prog('depth',VI+`uniform mat4 uLP;void main(){vec3 l=aP;vec4 w=vec4(aP,1.);vec3 p=vec3(dot(i0,w),dot(i1,w),dot(i2,w));p=bend(p,l);gl_Position=uLP*vec4(p,1.);}`,'void main(){}');
prog('land',`in vec3 aP,aN;uniform mat4 uVP;out vec3 vP,vN;void main(){vP=aP;vN=aN;gl_Position=uVP*vec4(aP,1.);}`,
COM+`in vec3 vP,vN;out vec4 o;uniform vec4 uCr[12];uniform vec3 uG;uniform float uWL;void main(){spy();vec3 N=normalize(vN);float D=distance(uEye,vP);
 vec4 a1=texture(uN,vP.xz*.013),a2=texture(uN,vP.xz*.09),a3=texture(uN,vP.xz*.55),rk=tri(vP*vec3(.06,.13,.06),N),rk2=tri(vP*.33,N);
 float sl=1.-N.y,near=smoothstep(60.,8.,D);
 vec3 gr=mix(vec3(.085,.135,.030),vec3(.21,.235,.065),a2.r*1.3-.1);gr=mix(gr,vec3(.33,.27,.12),clamp(smoothstep(.45,.7,a1.g)*.6+uG.x*.75,0.,1.)*(.55+.45*a2.g));gr*=.55+.9*a3.g;
 vec3 dirt=mix(vec3(.20,.135,.080),vec3(.36,.27,.175),a3.r)*(.6+.8*a2.g);
 vec3 rock=mix(vec3(.23,.205,.18),vec3(.47,.43,.37),rk.r*1.5-.25)*(.45+1.*rk2.g);rock=mix(rock,rock*vec3(1.25,.88,.64),uG.y);
 float w=abs(vP.x);float path=smoothstep(1.9,.9,abs(vP.z+sin(vP.x*.3)*1.1)+(a2.g-.5)*2.2)*smoothstep(4.,9.,w)*smoothstep(30.,26.,w);
 float yard=smoothstep(8.6,6.6,max(abs(w-33.),abs(vP.z)*.92)+(a2.r-.5)*2.);
 vec3 a=mix(gr,dirt,clamp(max(path,yard)+smoothstep(uWL+1.5,uWL+.25,vP.y)*.95,0.,1.));
 float rm=smoothstep(.20,.36,sl+(rk.g-.5)*.3+smoothstep(26.,70.,vP.y)*.1);a=mix(a,rock,rm);
 float sn=max(uW.z*smoothstep(.62,.30,sl+(rk2.r-.5)*.35),smoothstep(44.,62.,vP.y+(a2.r-.5)*26.)*smoothstep(.55,.3,sl));a=mix(a,vec3(.84,.885,.95),sn);
 for(int i=0;i<12;i++){float d=distance(vP.xz,uCr[i].xy);if(d<uCr[i].z*2.)a=mix(vec3(.055,.043,.035),a,smoothstep(.35,1.15,d/uCr[i].z+(a3.g-.5)*.8));}
 float h=mix(a3.g*.06+a2.g*.12,rk2.g*.35+rk.g*.8,rm)*(1.-sn*.75);N=bump(vP,N,h,mix(.35,1.,near));
 float ro=mix(.93,.6,sn);if(uW.w>0.){a*=.66;ro=mix(ro,.16,smoothstep(.45,.62,a2.r)*step(sl,.12)+.25);}
 float ao=1.-.45*yard*0.;o=tone(fin(lit(a,N,ro,0.,ao,.08,vP),vP));}`);
prog('water',`in vec3 aP;uniform mat4 uVP;uniform float uWL;out vec3 vP;out float vH;void main(){vP=vec3(aP.x,uWL,aP.z);vH=uWL-aP.y;gl_Position=uVP*vec4(vP,1.);}`,
COM+`in vec3 vP;in float vH;out vec4 o;void main(){spy();if(vH<0.)discard;vec2 p=vP.xz;vec2 a=texture(uN,p*.05+vec2(.010,.022)*uT).rg+texture(uN,p*.13-vec2(.02,.013)*uT).gr+texture(uN,p*.021+uT*.006).rg-1.5;
 vec3 N=normalize(vec3(a.x*.22,1.,a.y*.22)),V=normalize(uEye-vP),r=reflect(-V,N);r.y=abs(r.y);float F=.03+.97*pow(1.-max(dot(N,V),0.),5.);vec3 deep=mix(vec3(.10,.17,.13),vec3(.012,.055,.062),smoothstep(0.,2.6,vH))*(uZen+uHor)*.75;
 vec3 c=mix(deep,skyc(r),F);c+=uSC*pow(max(dot(r,uSun),0.),260.)*3.*shad(vP,vec3(0,1,0));float f=smoothstep(.32,.02,vH+(texture(uN,p*.4+uT*.03).g-.5)*.4);c=mix(c,vec3(.75)*(uHor+.1),f*.6);o=tone(fin(c,vP));}`);
prog('sky','out vec2 q;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);q=p;gl_Position=vec4(p,.99999,1.);}',
COM+`in vec2 q;out vec4 o;uniform vec3 uR,uU,uF;uniform vec2 uA;uniform float uCl,uNt,uFl;void main(){spy();vec3 d=normalize(uR*q.x*uA.x+uU*q.y*uA.y-uF);vec3 c=skyc(d);float s=max(dot(d,uSun),0.);
 if(uNt>.5){vec2 g=d.xz/(abs(d.y)+.35)*55.;vec2 i=floor(g),f=fract(g)-.5;float r=fract(sin(dot(i,vec2(127.1,311.7)))*43758.5);c+=step(.975,r)*smoothstep(.13,0.,length(f))*vec3(.8,.9,1.)*(.4+.6*fract(r*91.))*smoothstep(0.,.25,d.y);float m=smoothstep(.99915,.99935,s);c=mix(c,vec3(1.5,1.55,1.5)*(.7+.5*texture(uN,d.xy*3.).g),m);}
 else c+=uSC*smoothstep(.9996,.9999,s)*9.*(1.-uFog.w);
 if(d.y>0.){vec2 p=d.xz/(d.y+.10)*.055+uT*vec2(.0011+uW.x*.0003,.0004);float n=texture(uN,p).r*.58+texture(uN,p*2.7+.3).r*.27+texture(uN,p*7.1).g*.15;float n2=texture(uN,p+uSun.xz*.018).r*.58+texture(uN,p*2.7+.3+uSun.xz*.03).r*.27+.075;
  float cv=smoothstep(.72-uCl*.42,.92-uCl*.30,n);float sh=clamp(.55+(n-n2)*4.2,0.,1.);vec3 cc=mix(uZen*.55+uHor*.28,uHor*.55+uSC*.24,sh)*mix(1.,.75,uCl*uCl);cc+=uSC*pow(s,12.)*.25*(1.-cv);c=mix(c,cc+uFl*vec3(.7,.75,1.)*n,cv*smoothstep(0.,.13,d.y)*.95);}
 o=tone(c);}`);
prog('puff',`layout(location=0) in vec4 a;layout(location=1) in vec4 b;layout(location=2) in vec4 c;uniform mat4 uVP;uniform vec3 uR,uU;out vec2 q;out vec4 vB,vC;out vec3 vP;void main(){q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;float s=sin(b.y),k=cos(b.y);vec2 r=vec2(q.x*k-q.y*s,q.x*s+q.y*k)*a.w;vP=a.xyz+uR*r.x+uU*r.y;vB=b;vC=c;gl_Position=uVP*vec4(vP,1.);}`,
COM+`in vec2 q;in vec4 vB,vC;in vec3 vP;out vec4 o;void main(){spy();float r=length(q);if(r>1.)discard;float n=texture(uN,q*.22+vB.z).r*.65+texture(uN,q*.6+vB.z*3.).g*.35;float al=vC.a*smoothstep(1.,.15,r+(n-.5)*1.1);
 if(vB.x>.5){float f=smoothstep(1.,.0,r+(n-.5)*.9);vec3 c=vC.rgb*f*vC.a;o=vec4(pow(min(c,1.),vec3(.45)),0.)*f;return;}
 vec3 N=normalize(vec3(q.x,q.y,1.2-r));vec3 c=vC.rgb*(uSC*.42*(.55+.45*dot(nrmV(N),uSun))+mix(uHor,uZen,.4)*uFog.z*.9);for(int i=0;i<5;i++)if(uL[i].w>0.){vec3 L=uL[i].xyz-vP;c+=vC.rgb*uLC[i]*uL[i].w*.5/(1.+dot(L,L)*.16);}o=vec4(tone(fin(c*(.7+.5*n),vP)).rgb*al,al);}`.replace('in vec2 q;','uniform vec3 uR,uU;vec3 nrmV(vec3 n){return normalize(uR*n.x+uU*n.y+cross(uR,uU)*n.z);}\nin vec2 q;'));
prog('fall',`uniform mat4 uVP;uniform vec3 uEye,uR,uU;uniform float uT,uK,uWx;out float al;out vec2 q;float h(float n){return fract(sin(n*12.9898)*43758.5453);}void main(){float i=float(gl_InstanceID);vec3 s=vec3(h(i),h(i+.31),h(i+.77));vec3 B=vec3(46.,30.,46.);vec3 v=uK>1.5?vec3(uWx*.9,-26.,0.):vec3(uWx*.55+sin(uT+i)*.5,-2.6,cos(uT*.8+i)*.5);
 vec3 p=mod(s*B+v*uT-uEye,B)-B*.5+uEye;q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vec3 up=uK>1.5?-normalize(v)*.42:uU*.05;vec3 rt=uK>1.5?uR*.009:uR*.05;p+=rt*q.x+up*q.y;float d=distance(p,uEye);al=smoothstep(1.5,4.,d)*(uK>1.5?.30:.9);gl_Position=uVP*vec4(p,1.);}`,
`in float al;in vec2 q;out vec4 o;uniform float uK;uniform vec3 uHor;uniform vec4 uSpy;void main(){if(uSpy.z>0.)discard;float a=uK>1.5?al*(1.-abs(q.x)):al*smoothstep(1.,.3,length(q));o=vec4((uK>1.5?uHor+.25:vec3(.95))*a,a);}`);
prog('dots',`layout(location=0) in vec4 a;layout(location=1) in vec4 c;uniform mat4 uVP;uniform float uPx;out vec4 vC;void main(){gl_Position=uVP*vec4(a.xyz,1.);gl_PointSize=a.w*uPx;vC=c;}`,`in vec4 vC;out vec4 o;uniform vec4 uSpy;void main(){if(uSpy.z>0.)discard;float r=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,.8,r)*vC.a;vec3 c=mix(vec3(.08,.02,.02),vC.rgb,smoothstep(.85,.6,r));o=vec4(c*a,a);}`);
}

/* ---- meshes ---- */
const vao=(arr,n,inst)=>{const v=gl.createVertexArray();gl.bindVertexArray(v);arr.forEach(([d,s],i)=>{const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,d,gl.STATIC_DRAW);gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,s,gl.FLOAT,false,0,0)});return v};
function mesh(b){const m={n:b.p.length/3};m.v=vao([[new Float32Array(b.p),3],[new Float32Array(b.n),3],[new Float32Array(b.c),4]]);return m}
/* a drawable: one mesh, many instances */
function batch(m,max){const v=gl.createVertexArray(),A=new Float32Array(max*16),b=gl.createBuffer();const src=m.src;gl.bindVertexArray(v);
  src.forEach(([buf,s],i)=>{gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,s,gl.FLOAT,false,0,0)});
  gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,A.byteLength,gl.DYNAMIC_DRAW);for(let i=0;i<4;i++){gl.enableVertexAttribArray(3+i);gl.vertexAttribPointer(3+i,4,gl.FLOAT,false,64,i*16);gl.vertexAttribDivisor(3+i,1)}
  return{v,A,n:0,max,verts:m.n,up(){gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferSubData(gl.ARRAY_BUFFER,0,A,0,this.n*16)},free(){gl.deleteBuffer(b);gl.deleteVertexArray(v)}}}
function geo(b){const src=[[b.p,3],[b.n,3],[b.c,4]].map(([d,s])=>{const q=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,q);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(d),gl.STATIC_DRAW);return[q,s]});return{src,n:b.p.length/3}}
const MB=()=>{const b={p:[],n:[],c:[]};
  const tri=(P,N,c)=>{P.forEach((q,i)=>{b.p.push(...q);b.n.push(...(N[0].length?N[i]:N));b.c.push(c[0],c[1],c[2],c[3]/16)})};
  b.box=(x,y,z,w,h,d,c,f=q=>q,fn=q=>q)=>{for(const [n,u,v] of [[[1,0,0],[0,1,0],[0,0,1]],[[-1,0,0],[0,0,1],[0,1,0]],[[0,1,0],[0,0,1],[1,0,0]],[[0,-1,0],[1,0,0],[0,0,1]],[[0,0,1],[1,0,0],[0,1,0]],[[0,0,-1],[0,1,0],[1,0,0]]]){const q=(a,e)=>f([0,1,2].map(i=>[x,y,z][i]+(n[i]+u[i]*a+v[i]*e)*[w,h,d][i]/2)),N=fn(n),Q=[N,N,N];tri([q(-1,-1),q(1,-1),q(1,1)],Q,c);tri([q(-1,-1),q(1,1),q(-1,1)],Q,c)}return b};
  /* surface of revolution around an axis from A to B; profile = [t along axis, radius] */
  b.lathe=(A,B,pr,c,seg=12,sx=1)=>{const d=[B[0]-A[0],B[1]-A[1],B[2]-A[2]],l=Math.hypot(...d),w=d.map(q=>q/l),u=nrm(cross(Math.abs(w[1])>.9?[1,0,0]:[0,1,0],w)),v=cross(w,u);
    const at=(i,j)=>{const a=j/seg*PI*2,[t,r]=pr[i];return[0,1,2].map(k=>A[k]+d[k]*t+(u[k]*Math.cos(a)*sx+v[k]*Math.sin(a))*r)};
    const nn=(i,j)=>{const a=j/seg*PI*2,p=pr[Math.max(0,i-1)],q=pr[Math.min(pr.length-1,i+1)],dr=q[1]-p[1],dt=(q[0]-p[0])*l;return nrm([0,1,2].map(k=>(u[k]*Math.cos(a)+v[k]*Math.sin(a))*dt-w[k]*dr))};
    for(let i=0;i<pr.length-1;i++)for(let j=0;j<seg;j++){const a=at(i,j),e=at(i+1,j),f=at(i+1,j+1),g=at(i,j+1),na=nn(i,j),ne=nn(i+1,j),nf=nn(i+1,j+1),ng=nn(i,j+1);tri([a,e,f],[na,ne,nf],c);tri([a,f,g],[na,nf,ng],c)}return b};
  b.leaf=(p,n,s,c,dir)=>{const o=dir?n:nrm([rnd(-1,1),rnd(-1,1),rnd(-1,1)]),u=nrm(cross(dir||[rnd(-1,1),rnd(-1,1),rnd(-1,1)],o)),v=dir?nrm(dir):cross(o,u),q=(a,e)=>p.map((k,i)=>k+(u[i]*a+v[i]*e)*s);tri([q(0,-1),q(.42,0),q(0,1)],n,c);tri([q(0,-1),q(0,1),q(-.42,0)],n,c);return b};
  b.tri=tri;return b};
const ball=[[0,0],[.07,.5],[.18,.77],[.33,.94],[.5,1],[.67,.94],[.82,.77],[.93,.5],[1,0]],sph=r=>ball.map(([t,q])=>[t,q*r]);
let GEO;
function geometry(){GEO={};
  {const b=MB(),N=14,M=9,pt=(i,j)=>{const a=i%N/N*PI*2,e=j/M*PI,x=Math.sin(e)*Math.cos(a),y=Math.cos(e),z=Math.sin(e)*Math.sin(a),k=.42+.34*fbm(x*1.6+4,y*1.6+z*1.9+8,3);return[x*k,y*k*.8,z*k]};for(let j=0;j<M;j++)for(let i=0;i<N;i++){const A=pt(i,j),B=pt(i+1,j),C=pt(i+1,j+1),D=pt(i,j+1),f=(p,q,w)=>{const n=nrm(cross([w[0]-p[0],w[1]-p[1],w[2]-p[2]],[q[0]-p[0],q[1]-p[1],q[2]-p[2]]));if(Math.hypot(...n)>.5)b.tri([p,q,w],dot(n,p)<0?n.map(v=>-v):n,[1,1,1,10])};f(A,B,C);f(A,C,D)}GEO.rock=geo(b)}
  GEO.stone=geo(MB().box(0,0,0,1,1,1,[1,1,1,1]));GEO.plank=geo(MB().box(0,0,0,1,1,1,[.5,.36,.24,3]));GEO.slit=geo(MB().box(0,0,0,1,1,1,[0,0,0,8]));
  /* guard: about 1.85 m, facing +x */
  {const b=MB(),steel=[.62,.64,.68,2],skin=[.72,.48,.35,4],lea=[.16,.09,.05,0],team=[.95,.95,.95,7],mail=[.36,.37,.40,2],cy=(x0,y0,z0,x1,y1,z1,r0,r1,c,s=8)=>b.lathe([x0,y0,z0],[x1,y1,z1],[[0,0],[0,r0],[1,r1],[1,0]],c,s);
   for(const z of [-.12,.12]){cy(0,.42,z,0,.9,z*.9,.085,.115,lea);cy(.02,.05,z,0,.45,z,.075,.08,lea);b.box(.06,.05,z,.30,.10,.12,[.1,.06,.04,0])}
   b.lathe([0,.62,0],[0,1.50,0],[[0,.0],[0,.29],[.28,.215],[.45,.2],[.75,.245],[.92,.2],[1,.08]],team,14,.78);b.lathe([0,.92,0],[0,1.0,0],[[0,.19],[.2,.225],[.8,.225],[1,.19]],lea,14,.8);
   b.lathe([0,1.40,0],[0,1.52,0],[[0,.2],[.5,.17],[1,.1]],mail,12);b.lathe([0,1.46,0],[0,1.76,0],sph(.115),skin,12);
   b.lathe([0,1.63,0],[0,1.88,0],[[0,.225],[.08,.215],[.16,.135],[.5,.128],[.8,.08],[1,0]],steel,14);
   cy(0,1.42,-.24,.12,1.12,-.34,.075,.06,mail);cy(.12,1.12,-.34,.34,1.16,-.30,.055,.045,mail);b.lathe([.33,1.1,-.30],[.33,1.22,-.30],sph(.055),skin,8);
   cy(0,1.42,.24,.06,1.12,.35,.075,.06,mail);cy(.06,1.12,.35,.27,1.05,.30,.055,.045,mail);
   cy(.34,.06,-.31,.34,2.30,-.31,.021,.021,[.34,.22,.13,3],6);b.lathe([.34,2.28,-.31],[.34,2.62,-.31],[[0,.02],[.25,.06],[1,0]],steel,6,.4);
   /* shield */
   const sh=(y,z)=>[.33-(z*z)*.5,1.0+y,.27+z];const R=[[.38,.26],[.2,.27],[0,.24],[-.2,.16],[-.36,.02]];for(let i=0;i<4;i++)for(const s of [-1,1]){const a=sh(R[i][0],0),c=sh(R[i][0],R[i][1]*s),d=sh(R[i+1][0],R[i+1][1]*s),e=sh(R[i+1][0],0),n=nrm([1,0,s*.3]),k=s>0?team:[.92,.88,.78,0];b.tri([a,c,d],n,k);b.tri([a,d,e],n,k)}
   GEO.guard=geo(b)}
  /* cannon barrel along +x, pivot at the trunnions */
  {const b=MB(),br=[.95,.56,.20,2],bk=[.01,.01,.01,8];b.lathe([-1,0,0],[2,0,0],[[0,0],[.0,.06],[.02,.10],[.05,.11],[.07,.07],[.085,.12],[.1,.30],[.13,.33],[.15,.33],[.16,.30],[.33,.275],[.34,.30],[.37,.30],[.38,.265],[.60,.225],[.61,.25],[.635,.25],[.645,.215],[.90,.185],[.915,.21],[.94,.255],[.975,.26],[1,.24],[1,.145]],br,24);b.lathe([1.99,0,0],[1.4,0,0],[[0,.147],[1,.147],[1,0]],bk,16);b.lathe([.0,0,-.46],[0,0,.46],[[0,0],[0,.075],[1,.075],[1,0]],br,10);for(const s of [-1,1])b.box(.05,.30,s*.10,.5,.05,.05,br);GEO.barrel=geo(b)}
  {const b=MB(),w=[.36,.22,.12,3],ir=[.13,.13,.14,2];for(const s of [-1,1]){for(let i=0;i<6;i++){const y=[.02,-.13,-.28,-.43,-.58,-.70][i],x0=[-.4,-.75,-1.05,-1.35,-1.65,-1.85][i],x1=[.45,.55,.6,.62,.62,.55][i];b.box((x0+x1)/2,y-.05,s*.42,x1-x0,.16,.13,w)}
     /* wheel */
     const N=20,z=s*.72;for(let i=0;i<N;i++){const a=i/N*PI*2,e=(i+1)/N*PI*2,cx0=.15,cy0=-.62,P=(r,t,q)=>[cx0+Math.cos(t)*r,cy0+Math.sin(t)*r,z+q];for(const [r0,r1,q,c] of [[.62,.76,.07,w],[.76,.79,.075,ir]]){const n0=[Math.cos(a),Math.sin(a),0];b.tri([P(r1,a,-q),P(r1,e,-q),P(r1,e,q)],n0,c);b.tri([P(r1,a,-q),P(r1,e,q),P(r1,a,q)],n0,c);const ni=n0.map(k=>-k);b.tri([P(r0,a,-q),P(r0,e,q),P(r0,e,-q)],ni,c);b.tri([P(r0,a,-q),P(r0,a,q),P(r0,e,q)],ni,c);for(const f of [-1,1]){b.tri([P(r0,a,q*f),P(r1,a,q*f),P(r1,e,q*f)],[0,0,f],c);b.tri([P(r0,a,q*f),P(r1,e,q*f),P(r0,e,q*f)],[0,0,f],c)}}
       if(i%2==0)b.lathe(P(.08,a,0),P(.66,a,0),[[0,.04],[1,.032]],w,6)}b.lathe([.15,-.62,z-.13],[.15,-.62,z+.13],[[0,0],[0,.12],[1,.12],[1,0]],ir,12)}
   b.lathe([.15,-.62,-.75],[.15,-.62,.75],[[0,.05],[1,.05]],ir,8);b.box(-1.2,-.62,0,.2,.16,.8,w);b.box(.3,-.55,0,.16,.2,.8,w);GEO.carriage=geo(b)}
  GEO.ball=geo(MB().lathe([0,-1,0],[0,1,0],sph(1),[.16,.16,.17,2],14));
  /* trees: broadleaf and fir, made of many small leaves */
  for(let k=0;k<3;k++){const b=MB(),bark=[.20,.145,.10,3];b.lathe([0,-.6,0],[rnd(-.2,.2),4.4,rnd(-.2,.2)],[[0,.34],[.15,.22],[.6,.16],[1,.08]],bark,8);const cl=[];for(let i=0;i<9;i++){const a=i*2.4,r=i?rnd(.7,1.75):0;cl.push([Math.cos(a)*r,i?rnd(2.9,6.1):5.9,Math.sin(a)*r,rnd(1.15,1.75)]);if(i&&i<6)b.lathe([0,rnd(2,3),0],cl[i].slice(0,3),[[0,.09],[1,.03]],bark,5)}
    for(let i=0;i<1050;i++){const c=pick1(cl),d=nrm([rnd(-1,1),rnd(-.8,1),rnd(-1,1)]),r=c[3]*rnd(.72,1.04),p=[c[0]+d[0]*r,c[1]+d[1]*r*.85,c[2]+d[2]*r],g=rnd(.65,1.35);b.leaf(p,nrm([p[0]*.5+d[0],(p[1]-3.6)*.4+d[1],p[2]*.5+d[2]]),rnd(.24,.46),[g*rnd(.9,1.15),g,g*.9,5])}GEO['oak'+k]=geo(b)}
  for(let k=0;k<2;k++){const b=MB();b.lathe([0,-.6,0],[0,8.2,0],[[0,.26],[1,.03]],[.19,.13,.09,3],7);for(let l=0;l<17;l++){const y=1.1+l*.43,R=(8.7-y)*.31*rnd(.88,1.1),n=9+((17-l)*.75|0);for(let i=0;i<n;i++){const a=i/n*PI*2+l*1.3+rnd(-.15,.15),g=rnd(.6,1.25);for(let q=1;q<=3;q++){const r=R*q/3.2,p=[Math.cos(a)*r,y-r*.33+rnd(-.05,.05),Math.sin(a)*r];b.leaf(p,nrm([Math.cos(a)*.6,1,Math.sin(a)*.6]),.34+R*.22,[g,g*1.03,g,5],[Math.cos(a),-.35,Math.sin(a)])}}}GEO['fir'+k]=geo(b)}
  {const b=MB();for(let i=0;i<9;i++){const a=rnd(PI*2),r=rnd(.22),x=Math.cos(a)*r,z=Math.sin(a)*r,h=rnd(.25,.55),w=.025,e=rnd(PI),g=rnd(.7,1.3),l=[x+rnd(-.16,.16),h,z+rnd(-.16,.16)];b.tri([[x-Math.cos(e)*w,-.05,z-Math.sin(e)*w],[x+Math.cos(e)*w,-.05,z+Math.sin(e)*w],l],[0,1,0],[g,g,g,5])}GEO.grass=geo(b)}
  {const b=MB();b.lathe([0,0,0],[0,4.4,0],[[0,.055],[1,.035]],[.35,.24,.15,3],7);GEO.pole=geo(b);const f=MB(),n=12;for(let i=0;i<n;i++){const x0=i/n*2.2,x1=(i+1)/n*2.2,h=x=>.62-x*.12,y=3.7;f.tri([[x0,y-h(x0),0],[x1,y-h(x1),0],[x1,y+h(x1),0]],[0,0,1],[1,1,1,6]);f.tri([[x0,y-h(x0),0],[x1,y+h(x1),0],[x0,y+h(x0),0]],[0,0,1],[1,1,1,6])}GEO.flag=geo(f)}
  {const b=MB();b.lathe([0,0,0],[0,1,0],[[0,.03],[.8,.045],[.82,.09],[1,.10]],[.2,.12,.07,3],7);b.lathe([0,.95,0],[0,1.5,0],[[0,.08],[.25,.13],[.6,.07],[1,0]],[3.6,1.5,.35,9],8);GEO.torch=geo(b)}
}
const pick1=a=>a[Math.random()*a.length|0];

/* ---- textures and targets ---- */
let NT,SHT,SHF;const SM=2048;
function targets(){const N=256,D=new Uint8Array(N*N*4);const per=(f,s)=>{const G=Array.from({length:f*f},()=>Math.random());return(x,y)=>{const i=Math.floor(x*f),j=Math.floor(y*f),u=x*f-i,v=y*f-j,a=u*u*(3-2*u),b=v*v*(3-2*v),g=(p,q)=>G[(q%f)*f+p%f];return lerp(lerp(g(i,j),g(i+1,j),a),lerp(g(i,j+1),g(i+1,j+1),a),b)}};
  const oc=(fs)=>{const o=fs.map(f=>per(f));return(x,y)=>{let s=0,a=.5,t=0;for(const f of o){s+=f(x,y)*a;t+=a;a*=.55}return s/t}},r=oc([4,8,16,32,64]),g=oc([16,32,64,128]),b=oc([6,12,48]);
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){const x=i/N,y=j/N,o=(j*N+i)*4,k=v=>clamp((v-.5)*1.7+.5,0,1)*255;D[o]=k(r(x,y));D[o+1]=k(g(x,y));D[o+2]=k(b(x,y));D[o+3]=Math.random()*255}
  NT=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,NT);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,N,N,0,gl.RGBA,gl.UNSIGNED_BYTE,D);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  const an=gl.getExtension('EXT_texture_filter_anisotropic');if(an)gl.texParameterf(gl.TEXTURE_2D,an.TEXTURE_MAX_ANISOTROPY_EXT,4);
  SHT=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,SHT);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,SM,SM);for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
  SHF=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,SHF);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,SHT,0);gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);gl.bindFramebuffer(gl.FRAMEBUFFER,null)}

/* ---- scene for one level ---- */
const TINT=[[.62,.035,.030,0],[.035,.13,.50,0]],WHITE=[1,1,1,0];
let SC=null;
function scene(W){if(SC){for(const b of SC.all)b.free();gl.deleteVertexArray(SC.land);SC.bufs.forEach(b=>gl.deleteBuffer(b))}
  const L=W.L,q={W,all:[],L};const mk=(k,g,n)=>{const b=batch(GEO[g],Math.max(1,n));q.all.push(b);return q[k]=b};
  /* land: fine in the middle, coarse towards the mountains */
  const N=230,mx=u=>66*u+420*u*u*u*u*u,P=new Float32Array((N+1)*(N+1)*3),Nn=new Float32Array(P.length),I=new Uint32Array(N*N*6);
  for(let j=0,o=0;j<=N;j++)for(let i=0;i<=N;i++,o+=3){const x=mx(i/N*2-1),z=mx(j/N*2-1)*.95-3;P[o]=x;P[o+1]=height(L,x,z);P[o+2]=z}
  for(let j=0;j<=N;j++)for(let i=0;i<=N;i++){const a=j*(N+1)+Math.max(0,i-1),b=j*(N+1)+Math.min(N,i+1),c=Math.max(0,j-1)*(N+1)+i,d=Math.min(N,j+1)*(N+1)+i,n=nrm([-(P[b*3+1]-P[a*3+1])/(P[b*3]-P[a*3]),1,-(P[d*3+1]-P[c*3+1])/(P[d*3+2]-P[c*3+2])]);Nn.set(n,(j*(N+1)+i)*3)}
  for(let j=0,o=0;j<N;j++)for(let i=0;i<N;i++){const a=j*(N+1)+i;I.set([a,a+N+1,a+1,a+1,a+N+1,a+N+2],o);o+=6}
  q.land=gl.createVertexArray();gl.bindVertexArray(q.land);q.bufs=[P,Nn].map((d,i)=>{const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,d,gl.STATIC_DRAW);gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,0,0);return b});const ib=gl.createBuffer();q.bufs.push(ib);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,I,gl.STATIC_DRAW);q.landN=I.length;gl.bindVertexArray(null);
  const cnt={stone:0,wood:0,slit:0};W.blocks.forEach(b=>b.slot=cnt[b.k]++);mk('stone','stone',cnt.stone).n=cnt.stone;mk('wood','plank',cnt.wood).n=cnt.wood;mk('slit','slit',cnt.slit).n=cnt.slit;
  const rk=[];for(let i=0;i<150;i++){const x=rnd(-60,60),z=rnd(-60,34);if(Math.abs(Math.abs(x)-CX)<15&&Math.abs(z)<15)continue;const s=rnd(.25,1.3)*(L.hill&&Math.abs(x)<14?1.25:1);rk.push([x,z,s])}
  mk('rocks','rock',rk.length).n=rk.length;rk.forEach(([x,z,s],i)=>put(q.rocks.A,i,R3.q(nrm([rnd(-1,1),rnd(-1,1),rnd(-1,1),rnd(1)])),x,height(L,x,z)+s*.05,z,s*2.4,s*1.7,s*2,[.7,.68,.66,Math.random()]));q.rocks.up();
  const tr={oak0:[],oak1:[],oak2:[],fir0:[],fir1:[]};for(let i=0,t=0;i<150&&t<4000;t++){const x=rnd(-95,95),z=rnd(-105,58);if(z>-15&&!(z>12&&Math.abs(x)>58))continue;if(Math.abs(Math.abs(x)-CX)<17&&z>-20)continue;const y=height(L,x,z),sl=Math.abs(height(L,x+1,z)-y)+Math.abs(height(L,x,z+1)-y);if(y<L.wl+.9||sl>1.3||fbm(x*.05+30,z*.05)<.44)continue;i++;const fir=L.snow||L.wet?Math.random()<.85:Math.random()<.3;pick1(fir?[tr.fir0,tr.fir1]:[tr.oak0,tr.oak1,tr.oak2]).push([x,y,z,fir])}
  for(const k in tr){const b=mk(k,k,tr[k].length);b.n=tr[k].length;tr[k].forEach(([x,y,z,fir],i)=>{const s=rnd(.8,1.45),g=rnd(.75,1.25),c=fir?[.075,.15,.07]:L.dry===1?pick1([[.62,.22,.04],[.52,.33,.05],[.30,.30,.07],[.50,.12,.04]]):L.tree;put(b.A,i,R3.y(rnd(7)),x,y,z,s,s*rnd(.9,1.15),s,[c[0]*g*rnd(.9,1.1),c[1]*g,c[2]*g,0])});b.up()}
  q.trees=Object.keys(tr).map(k=>q[k]);
  const gn=L.snow?500:4200;mk('grass','grass',gn);let gi=0;for(let t=0;t<gn*4&&gi<gn;t++){const x=rnd(-50,50),z=rnd(-26,30),y=height(L,x,z);if(y<L.wl+.7||Math.abs(height(L,x+.7,z)-y)>.45||(Math.abs(Math.abs(x)-CX)<8.5&&Math.abs(z)<9)||(Math.abs(z)<2&&Math.abs(x)>5))continue;const s=rnd(.8,1.7),g=rnd(.7,1.25),d=L.dry||0;put(q.grass.A,gi++,R3.y(rnd(7)),x,y,z,s,s,s,[lerp(.17,.36,d)*g,lerp(.24,.29,d)*g,.06*g,0])}q.grass.n=gi;q.grass.up();
  mk('guards','guard',W.guards.length).n=W.guards.length;mk('barrel','barrel',2).n=2;mk('car','carriage',2).n=2;mk('ball','ball',12);mk('pole','pole',2);mk('flag','flag',2);
  const T=[];if(L.night)for(const s of [-1,1])for(const [x,y,z] of [[7.2,4.2,2.2],[7.2,4.2,-2.2],[6,10.4,-6.6],[6,10.4,6.6]])T.push([s*CX-s*x,L.base[s<0?0:1]+y-(y>9?.8:0),z]);mk('torch','torch',T.length).n=T.length;T.forEach((t,i)=>put(q.torch.A,i,R3.y(0),...t,1.2,1.2,1.2,WHITE));q.torch.up();q.T=T;
  SC=q;SC.first=true;return q}
function sync(W,G,t){const q=SC,off=[0,0,0];const set=b=>{const B=b.k=='wood'?q.wood:b.k=='slit'?q.slit:q.stone;if(b.gone)return put(B.A,b.slot,R3.y(0),0,-99,0,0,0,0,b.t);b.q?put(B.A,b.slot,R3.q(b.q),b.x,b.y,b.z,b.sx,b.sy,b.sz,b.t):put(B.A,b.slot,R3.y(b.ry),b.x,b.y,b.z,b.sx,b.sy,b.sz,b.t)};
  if(q.first){W.blocks.forEach(set);q.first=false;q.stone.up();q.wood.up();q.slit.up()}
  let mv=false;for(const b of W.dyn)if(!b.man&&!(b.rest>1.2)){set(b);mv=true}if(mv){q.stone.up();q.wood.up();q.slit.up()}
  W.guards.forEach((g,i)=>{let k=g.h;if(!g.alive){if(g.rest>5)k*=Math.max(0,1-(g.rest-5)*.8);if(g.y<W.L.wl)k=0;put(q.guards.A,i,R3.q(g.q),g.x,g.y,g.z,k,k,k,TINT[g.side])}else put(q.guards.A,i,R3.y(-(g.ry+Math.sin(t*.5+g.ph)*.35)),g.x,g.y+Math.sin(t*1.7+g.ph)*.012,g.z,k,k*(1+Math.sin(t*1.7+g.ph)*.006),k,TINT[g.side])});q.guards.up();
  W.gun.forEach((g,p)=>{const a=G.aim[p],d=aimDir(W,p,a),yw=Math.atan2(d[2],d[0]),e=a.el*PI/180,rc=G.recoil[p],hx=Math.cos(yw),hz=Math.sin(yw),Y=R3.y(-yw),x=g.x-hx*rc,z=g.z-hz*rc;const X=[d[0],d[1],d[2]],Z=[-hz,0,hx],U=cross(Z,X);put(q.barrel.A,p,[X[0],U[0],Z[0],X[1],U[1],Z[1],X[2],U[2],Z[2]],x,g.y,z,1,1,1,WHITE);put(q.car.A,p,Y,x,g.y-.02,z,1,1,1,WHITE)});q.barrel.up();q.car.up();
  let n=0;const I=[1,0,0,0,1,0,0,0,1];for(const o of [G.ball,G.foe])if(o&&!o.done)put(q.ball.A,n++,I,o.x,o.y,o.z,BR,BR,BR,WHITE);for(const g of W.gun)for(const [a,b,c] of [[-1.3,0,1.7],[-1.3,0,2.15],[-.86,0,1.95],[-1.1,.38,1.93]])put(q.ball.A,n++,I,g.x-g.s*a,g.y-1.17+b,g.z+c-.5,BR,BR,BR,WHITE);q.ball.n=n;q.ball.up();
  n=0;for(const f of W.flags)if(f.alive){const w=W.wind<0?PI:0;put(q.pole.A,n,I,f.x,f.y,f.z,1,1,1,WHITE);put(q.flag.A,n++,R3.y(w+.25),f.x,f.y,f.z,1,1,1,TINT[f.side])}q.pole.n=q.flag.n=n;q.pole.up();q.flag.up()}

/* ---- smoke, dust, fire ---- */
let PF=[],PA=new Float32Array(1400*12),PV,PB,DV,DB,DA=new Float32Array(400*8),NV;
function puffs(){PV=gl.createVertexArray();PB=gl.createBuffer();gl.bindVertexArray(PV);gl.bindBuffer(gl.ARRAY_BUFFER,PB);gl.bufferData(gl.ARRAY_BUFFER,PA.byteLength,gl.DYNAMIC_DRAW);for(let i=0;i<3;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,4,gl.FLOAT,false,48,i*16);gl.vertexAttribDivisor(i,1)}
  DV=gl.createVertexArray();DB=gl.createBuffer();gl.bindVertexArray(DV);gl.bindBuffer(gl.ARRAY_BUFFER,DB);gl.bufferData(gl.ARRAY_BUFFER,DA.byteLength,gl.DYNAMIC_DRAW);for(let i=0;i<2;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,4,gl.FLOAT,false,32,i*16)}NV=gl.createVertexArray()}
const puff=(x,y,z,vx,vy,vz,r,gr,life,c,a,o={})=>{if(PF.length<1300)PF.push({x,y,z,vx,vy,vz,r,gr,life,l:0,c,a,fire:o.fire||0,g:o.g||0,dr:o.dr??1.6,rot:rnd(7),vr:rnd(-.6,.6),s:Math.random()})};
function flow(dt,wind){for(const p of PF){p.l+=dt;const k=Math.exp(-p.dr*dt);p.vx=lerp(wind*.55,p.vx,k);p.vy=p.vy*k-p.g*dt;p.vz*=k;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.r+=p.gr*dt;p.gr*=1-dt*.9;p.rot+=p.vr*dt}PF=PF.filter(p=>p.l<p.life)}

/* ---- frame ---- */
let LP,Q={scale:1};
function light(L){const s=nrm(L.sun),D=90,e=s.map((v,i)=>v*D+[0,6,-2][i]),v=view(e,[0,6,-2]),X=50,Y=33;const o=[1/X,0,0,0,0,1/Y,0,0,0,0,-1/D,0,0,0,-1,1];LP=mul(o,v.m);return s}
function com(k,cam,VP){const s=S[k];gl.useProgram(s.p);const u=s.u,L=SC.L,F=(n,...a)=>u[n]&&gl['uniform'+a.length+'f'](u[n],...a);
  F('uSun',...SC.sun);F('uSC',...L.sc);F('uZen',...L.zen.map(v=>v+Q.flash*.35));F('uHor',...L.hor.map(v=>v+Q.flash*.45));F('uEye',...cam.e);F('uFog',L.fog,(L.exp||.46)*(cam.spy[2]>0?1.6:1),L.amb*(1+Q.flash*2.5),L.cloud);F('uSpy',...cam.spy);F('uT',Q.t);F('uW',Q.wind,1,L.snow?1:0,L.wet?1:0);
  if(u.uL)gl.uniform4fv(u.uL,Q.lp);if(u.uLC)gl.uniform3fv(u.uLC,Q.lc);if(u.uVP)gl.uniformMatrix4fv(u.uVP,false,VP);if(u.uLP)gl.uniformMatrix4fv(u.uLP,false,LP);if(u.uN)gl.uniform1i(u.uN,0);if(u.uSh)gl.uniform1i(u.uSh,1);F('uWL',L.wl);F('uR',...cam.v.r);F('uU',...cam.v.u);F('uF',...cam.v.f);return u}
const inst=b=>{if(!b||!b.n)return;gl.bindVertexArray(b.v);gl.drawArraysInstanced(gl.TRIANGLES,0,b.verts,b.n)};
function pass(cam,W,dots){const A=cam.w/cam.h,V=cam.v=view(cam.e,cam.t),VP=mul(persp(cam.f,A,.15,900),V.m),th=Math.tan(cam.f/2),q=SC;
  gl.viewport(cam.x,cam.y,cam.w,cam.h);gl.scissor(cam.x,cam.y,cam.w,cam.h);gl.enable(gl.SCISSOR_TEST);gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.BLEND);
  com('solid',cam,VP);for(const b of [q.stone,q.wood,q.slit,q.guards,q.barrel,q.car,q.ball,q.pole,q.flag,q.torch,q.rocks,...q.trees])inst(b);if(cam.spy[2]<=0)inst(q.grass);
  let u=com('land',cam,VP);const cr=new Float32Array(48);W.craters.slice(-12).forEach((c,i)=>cr.set(c,i*4));gl.uniform4fv(u.uCr,cr);gl.uniform3f(u.uG,q.L.dry||0,q.L.river&&q.L.river.d>9?1:0,0);gl.bindVertexArray(q.land);gl.drawElements(gl.TRIANGLES,q.landN,gl.UNSIGNED_INT,0);
  if(q.L.wl>-9.500||q.L.river){com('water',cam,VP);gl.bindVertexArray(q.land);gl.drawElements(gl.TRIANGLES,q.landN,gl.UNSIGNED_INT,0)}
  u=com('sky',cam,VP);gl.uniform2f(u.uA,th*A,th);gl.uniform1f(u.uCl,q.L.cloud);gl.uniform1f(u.uNt,q.L.night?1:0);gl.uniform1f(u.uFl,Q.flash);gl.depthFunc(gl.LEQUAL);gl.bindVertexArray(NV);gl.drawArrays(gl.TRIANGLES,0,3);
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
  if(PF.length){const f=V.f,e=cam.e;PF.forEach(p=>p.d=(p.x-e[0])*f[0]+(p.y-e[1])*f[1]+(p.z-e[2])*f[2]);PF.sort((a,b)=>a.d-b.d);PF.forEach((p,i)=>{const k=p.l/p.life,a=p.a*Math.min(1,p.l*14)*(1-k)*(p.fire?1:1-k*.3);PA.set([p.x,p.y,p.z,p.r,p.fire,p.rot,p.s,0,...p.c,a],i*12)});com('puff',cam,VP);gl.bindVertexArray(PV);gl.bindBuffer(gl.ARRAY_BUFFER,PB);gl.bufferSubData(gl.ARRAY_BUFFER,0,PA,0,PF.length*12);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,PF.length)}
  if(q.L.fall&&cam.spy[2]<=0){u=com('fall',cam,VP);gl.uniform1f(u.uK,q.L.fall);gl.uniform1f(u.uWx,Q.wind);gl.bindVertexArray(NV);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,q.L.fall>1?1700:1500)}
  if(dots&&dots.length){const n=Math.min(400,dots.length);dots.slice(0,n).forEach((d,i)=>DA.set(d,i*8));u=com('dots',cam,VP);gl.uniform1f(u.uPx,Q.px);gl.bindVertexArray(DV);gl.bindBuffer(gl.ARRAY_BUFFER,DB);gl.bufferSubData(gl.ARRAY_BUFFER,0,DA,0,n*8);gl.drawArrays(gl.POINTS,0,n)}
  gl.depthMask(true);gl.disable(gl.BLEND)}
function render(W,cam,spy,dots){
  const lp=new Float32Array(20),lc=new Float32Array(15);let n=0;for(const l of Q.lights){if(n>4)break;lp.set(l.slice(0,4),n*4);lc.set(l.slice(4),n*3);n++}Q.lp=lp;Q.lc=lc;
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,NT);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,null);
  gl.disable(gl.SCISSOR_TEST);gl.bindFramebuffer(gl.FRAMEBUFFER,SHF);gl.viewport(0,0,SM,SM);gl.depthMask(true);gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.useProgram(S.depth.p);gl.uniformMatrix4fv(S.depth.u.uLP,false,LP);gl.uniform1f(S.depth.u.uT,Q.t);gl.uniform4f(S.depth.u.uW,Q.wind,1,0,0);
  gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.5,2);const q=SC;for(const b of [q.stone,q.wood,q.guards,q.barrel,q.car,q.ball,q.pole,q.flag,q.rocks,...q.trees])inst(b);gl.disable(gl.POLYGON_OFFSET_FILL);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.bindTexture(gl.TEXTURE_2D,SHT);
  pass({...cam,x:0,y:0,w:cv.width,h:cv.height,spy:[0,0,0,0]},W,dots);if(spy)pass({...spy,spy:[spy.x+spy.w/2,spy.y+spy.h/2,spy.w/2,0]},W,null)}
