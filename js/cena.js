/* Caieiras Pesca: cena 3D da abertura (WebGL2, sem bibliotecas).
   Roteiro de 4 s, uma vez por visita: o pescador arremessa, a câmera mergulha com a isca até o fundo do mar,
   a garateia engata na argola da seção Produtos (HTML de verdade) e ele a iça até a tela.
   Não prende a rolagem: rolar, tocar ou teclar acelera o roteiro. Fora da tela, a cena para. */
(function () {
  "use strict";
  const canvas = document.getElementById("cena");
  if (!canvas || navigator.connection?.saveData) return;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const gl = canvas.getContext("webgl2", { antialias: Math.min(devicePixelRatio || 1, 1.5, Math.sqrt(1.1e6 / (innerWidth * innerHeight))) < 1.4, alpha: false, powerPreference: "high-performance" });
  if (!gl) return;
  const V = "?v=20270106";

  /* ---------- Shaders ---------- */
  const COMMON = `#version 300 es
precision highp float;
uniform mat4 uVP; uniform vec3 uCam,uSun,uF; uniform vec4 uLuz; uniform float uT;
uniform sampler2D uOndas,uRuido;
const vec3 K=vec3(.19,.078,.045);
const vec3 SOLAGUA=normalize(vec3(-.30,.86,-.42));
float swell(vec2 p){return .085*sin(p.x*.62+uT*.95)+.06*sin(dot(p,vec2(.35,.8))-uT*1.15);}
float altura(vec2 p){return swell(p)+(textureLod(uOndas,p/13.+uT*vec2(.012,.006),2.).b-.5)*.34;}
/* Linha d'água na "lente": pontos a 0,9 m da câmera, acima ou abaixo da onda */
float lente(vec3 p){vec3 d=p-uCam;vec3 q=uCam+d*(.9/max(dot(d,uF),.01));
  return swell(q.xz)*.38+.022*sin(q.x*2.3-uT*1.3+sin(q.x*1.1+uT*.4))+.012*sin(q.x*5.3+uT*1.7+sin(q.x*2.1-uT))+.004*sin(q.x*11.-uT*2.3)-q.y;}
vec3 dec(vec3 c){return c*c*(c*.305+.682)+c*.0125;}
vec3 tom(vec3 x){x*=1.05;x=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14);return pow(clamp(x,0.,1.),vec3(1./2.2));}
vec3 agua(vec3 rd,float y){
  float d=max(-y,0.);
  vec3 c=mix(vec3(.022,.140,.290),vec3(.0035,.019,.045),1.-exp(-d*.12));
  c*=.42+1.15*smoothstep(-.75,1.,rd.y);
  c+=vec3(.12,.32,.40)*pow(max(dot(rd,SOLAGUA),0.),5.)*exp(-d*.085);
  c+=vec3(.20,.36,.38)*pow(max(dot(rd,uLuz.xyz),0.),26.)*uLuz.w*smoothstep(2.,12.,d)*.34;
  return c;}
float caustica(vec3 p){
  vec2 q=p.xz-SOLAGUA.xz/SOLAGUA.y*p.y;
  float a=texture(uRuido,q/4.6+uT*vec2(.021,.013)).r,b=texture(uRuido,q.yx/5.9-uT*vec2(.017,.011)).r;
  return min(a,b)*2.6+a*b;}
vec3 naAgua(vec3 c,vec3 p){
  float t=distance(p,uCam);vec3 rd=(p-uCam)/t;vec3 e=exp(-K*t);
  return c*e+agua(rd,uCam.y)*(1.-e);}
vec3 mar(vec3 a,vec3 n,vec3 rd,vec3 p,float ao){
  return a*((vec3(.10,.26,.36)*(.65+.45*n.y)+vec3(.07,.12,.13)*max(dot(n,-rd),0.))*ao+vec3(.95,1.,.92)*max(dot(n,SOLAGUA)*.8+.2,0.)*(.5+caustica(p)*1.25)*(.35+.65*ao)*exp(p.y*.04));}
vec3 ceu(vec3 rd){return mix(vec3(.50,.66,.86),vec3(.06,.17,.50),smoothstep(0.,.7,rd.y))+vec3(1.,.95,.8)*(pow(max(dot(rd,uSun),0.),30.)*.8+pow(max(dot(rd,uSun),0.),900.)*9.);}
`;
  const TELA_V = `#version 300 es
out vec2 vN;void main(){vN=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.;gl_Position=vec4(vN,1.,1.);}`;
  const TELA_F = COMMON + `
in vec2 vN;out vec4 o;
uniform vec3 uR,uU;uniform vec4 uLente;uniform float uPx;
float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
uniform sampler2D uFoto,uMasc;uniform vec4 uQuadro;uniform vec2 uGarca; /* deslocamento da garça, que está mais perto que o fundo */
/* Foto viva: nuvens correm devagar, a água ondula em perspectiva e a garça fica parada */
vec3 fundoFoto(vec2 u){
  const float HZ=.776;
  if(u.y>HZ){
    float d=(u.y-HZ)/(1.-HZ),z=1./(d+.06);
    vec2 w=vec2((u.x-.5)*z*1.5,z*1.1);
    vec2 a=texture(uOndas,w*.17+uT*vec2(.010,.035)).rg-.5,b=texture(uOndas,w*.47-uT*vec2(.022,-.05)).gr-.5;
    vec2 k=(a*.0085+b*.004)*vec2(1.,.75)*smoothstep(0.,.5,d);
    vec3 c=dec(texture(uFoto,clamp(u+k,.002,.998)).rgb);
    float m=smoothstep(.02,.95,texture(uMasc,u).g);if(m>0.)c=mix(c,dec(texture(uFoto,clamp(u+k-vec2(.15,0.),.002,.998)).rgb),m);
    float g=pow(clamp(a.x+b.y+.40,0.,1.),9.);
    return c*(1.+(a.y+b.x)*.30*smoothstep(0.,.3,d))+vec3(.42,.80,.95)*g*.34*smoothstep(.02,.3,d);
  }
  float s=smoothstep(.70,.58,u.y);vec2 f=vec2(.022,-.003)*s;
  float p=fract(uT/26.),q=fract(uT/26.+.5);
  return dec(mix(texture(uFoto,clamp(u-f*(p-.5),.002,.998)).rgb,texture(uFoto,clamp(u-f*(q-.5),.002,.998)).rgb,abs(p*2.-1.)));
}
vec3 foto(vec2 n,out float ga){
  vec2 u=uQuadro.xy+vec2(n.x,-n.y)*uQuadro.zw,g=u+uGarca;vec3 c=fundoFoto(u);
  ga=g.y<.998?smoothstep(.15,.80,texture(uMasc,g).r):0.;return ga>0.?mix(c,dec(texture(uFoto,g).rgb),ga):c;}
vec3 normal(vec2 p,float t){
  float g=1./(1.+t*.028);
  vec2 s=(texture(uOndas,p/13.+uT*vec2(.012,.006)).rg-.5)*.34
        +(texture(uOndas,p.yx/4.7-uT*vec2(.021,-.017)).gr-.5)*.30
        +(texture(uOndas,p/1.55+uT*vec2(.05,.03)).rg-.5)*.20;
  s+=vec2(.053*cos(p.x*.62+uT*.95)+.021*cos(dot(p,vec2(.35,.8))-uT*1.15),.048*cos(dot(p,vec2(.35,.8))-uT*1.15));
  return normalize(vec3(-s.x*g*1.25,1.,-s.y*g*1.25));}
uniform vec3 uCova; /* placa enterrada: x do centro, meia largura, força */
const float FUNDO=-5.95;
uniform sampler2D uAreia;uniform vec4 uTapa; /* parte da tela coberta pela placa: esquerda, direita, alto (pixels), ligada */
vec3 chao(vec3 ro,vec3 rd,float g){
  vec3 P=ro+rd*g;vec2 p=P.xz;vec3 t=texture(uAreia,p/3.).rgb;float co=textureLod(uRuido,p/9.,1.).g;
  vec3 n=normalize(vec3(1.-t.x*2.,1.,1.-t.y*2.));
  vec3 a=mix(vec3(.47,.37,.25),vec3(.69,.61,.47),t.z)*(.70+.55*co);
  float d=length(vec2(max(abs(p.x-uCova.x)-uCova.y,0.),(p.y-2.15)*1.3));
  return mar(a,n,rd,P,1.-uCova.z*.62*exp(-d*3.2));}
void main(){
  if(uTapa.w>.5&&gl_FragCoord.x>uTapa.x&&gl_FragCoord.x<uTapa.y&&gl_FragCoord.y<uTapa.z){o=vec4(0.,0.,0.,1.);gl_FragDepth=0.;return;}
  vec2 v=(vN+uLente.zw)*uLente.xy;
  vec3 rd=normalize(uF+v.x*uR+v.y*uU),ro=uCam;
  float h0=altura(ro.xz+rd.xz*2.),li=lente(uCam+rd);bool sub=li>0.;ro.y=sub?min(ro.y,h0-.02):ro.y;
  vec3 c;float T=900.;
  float t=(abs(rd.y)>1e-4)?(h0-ro.y)/rd.y:-1.;
  if(t>0.&&t<160.)for(int i=0;i<(sub?4:0);i++){t=max((altura(ro.xz+rd.xz*t)-ro.y)/rd.y,0.);if(t>160.)break;}
  if(!sub){
    float ga;c=foto(vN,ga);
    /* esmaecer: perto da superfície a foto ganha a cor da água */
    c=mix(c,vec3(.032,.216,.381),max(smoothstep(.75,.0,ro.y)*.30*smoothstep(.5,-1.,vN.y),smoothstep(-.085,.0,li)*.88*(1.-ga*.75))); /* a água de cima chega na linha com a cor da de baixo */
    T=900.;
  }else{
    vec3 s=vec3(0.);
    if(rd.y>.002&&t>=0.&&t<80.){
      vec3 P=ro+rd*t,n=-normal(P.xz*1.,t*.35);
      vec3 q=refract(rd,n,1.33);
      float F=.02+.98*pow(1.-max(dot(n,-rd),0.),5.);
      vec3 in_=agua(reflect(rd,n),uCam.y-.6)*1.15+vec3(.02,.07,.09)*caustica(P)*.5;
      s=dot(q,q)>0.?mix(ceu(normalize(vec3(q.x,abs(q.y)+.02,q.z)))*.95+vec3(.04,.12,.15),in_,F):in_;
      T=t;
    }else{
      float g=(FUNDO-ro.y)/min(rd.y,-1e-4);T=min(g,80.);
      if(g<60.)s=chao(ro,rd,g)*.82*exp(-g*.045);
    }
    vec3 e=exp(-K*T);c=s*e+agua(rd,uCam.y)*(1.-e);
    /* feixes de luz: soma da cáustica borrada ao longo do raio */
    float dz=2.3,z=dz*.45,f=0.;
    for(int i=0;i<5;i++){if(z>T)break;vec3 p=ro+rd*z;vec2 q=(p.xz-SOLAGUA.xz/SOLAGUA.y*p.y)/8.5+uT*vec2(.006,.004);
      float w=textureLod(uRuido,q,3.2).r;f+=w*w*1.12*exp(-z*.11+p.y*.062);z+=dz;}
    c+=vec3(.20,.50,.58)*f*.50*(.35+1.4*pow(max(dot(rd,SOLAGUA)*.5+.5,0.),3.));
    /* menisco: fio claro onde a lente corta a água */
    c+=vec3(.5,.55,.5)*(smoothstep(.005,.0,li)*.10+smoothstep(.05,.0,li)*.03);
  }
  float cz=dot(rd,uF);
  vec4 w=uVP*vec4(ro+rd*max(T,0.),1.);gl_FragDepth=clamp(w.z/w.w*.5+.5,0.,1.);
  c*=1.-(sub?.24:.18)*dot(vN*.72,vN*.72);
  if(!sub){o=vec4(pow(max(c,0.),vec3(1./2.2))+(h12(gl_FragCoord.xy+fract(uT)*9.)-.5)/90.,1.);return;}
  o=vec4(tom(c)+(h12(gl_FragCoord.xy)-.5)/160.,1.);}`;

  const AR = `
const vec3 QUENTE=vec3(1.,.84,.62);
vec3 ar(vec3 a,vec3 n,vec3 rd,vec3 L,float s,float ao,float gl,float br){
  float d=max(dot(n,L),0.)*s;
  vec3 c=a*(QUENTE*d*1.25+mix(vec3(.03,.10,.16),vec3(.22,.29,.46),n.y*.5+.5)*ao);
  c+=a*vec3(.95,.80,.66)*pow(max(dot(n,normalize(vec3(-.62,-.12,.72)))*.5+.5,0.),2.)*ao*.42; /* rebatida da água */
  vec3 h=normalize(L-rd);float f=.04+.96*pow(1.-max(dot(n,-rd),0.),5.);
  c+=QUENTE*pow(max(dot(n,h),0.),gl)*br*(.3+f)*s*(gl*.03+.2)*.7;
  c+=.7*mix(vec3(.08,.15,.24),vec3(.34,.42,.62),smoothstep(-.3,.5,reflect(rd,n).y))*f*br*ao;
  c+=vec3(1.,.62,.28)*pow(1.-max(dot(n,-rd),0.),3.)*max(dot(n,uSun)*.7+.3,0.)*ao*.55*(a*.8+.06);
  return c;}
`;

  /* Barco da logo. Ossos: 0 casco, 1 tronco e braços, 2 cabeça, 3 vara (enverga com a linha) */
  const BARCO_V = COMMON + `
layout(location=0)in vec4 p;layout(location=1)in vec4 n;layout(location=2)in vec4 cor;layout(location=3)in vec2 uv;
uniform mat4 uM;uniform vec3 uPose,uCurva;uniform float uEspelho;
out vec3 vP,vN,vO,vSol;out vec4 vC;out vec2 vU;out float vS;flat out int vMat;
void gira(inout vec3 q,inout vec3 m,vec2 e,float a){float c=cos(a),s=sin(a);mat2 r=mat2(c,-s,s,c);q.xy=r*(q.xy-e)+e;m.xy=r*m.xy;}
void main(){
  int k=int(n.w+.5),os=k/10;vMat=k-os*10;vec3 q=p.xyz*4.,m=n.xyz;vO=q;
  if(os==3)gira(q,m,vec2(.27,1.),uPose.z);else if(os==1)gira(q,m,vec2(.27,1.),uPose.z*uv.x);
  if(os==2)gira(q,m,vec2(.21,1.08),uPose.y);
  if(os>0)gira(q,m,vec2(.33,.45),uPose.x);
  if(os==3)q+=uCurva*pow(uv.x,2.2);
  vec4 w=uM*vec4(q,1.);vN=mat3(uM)*m;vSol=mat3(uM)*vec3(-.50,.66,.56);
  if(uEspelho>.5){w.y=-w.y;vN.y=-vN.y;w.x+=(sin(w.y*17.+uT*2.6)+sin(w.y*31.-uT*3.7)*.5)*.085*smoothstep(0.,.5,-w.y);}
  vP=w.xyz;vC=vec4(cor.rgb*cor.rgb,cor.a);vU=uv;vS=p.w;gl_Position=uVP*w;}`;
  const BARCO_F = COMMON + AR + `
in vec3 vP,vN,vO,vSol;in vec4 vC;in vec2 vU;in float vS;flat in int vMat;uniform sampler2D uNome;out vec4 o;
float ru(vec2 p){return texture(uRuido,p).b;}
void main(){
  float hg=altura(vP.xz)*.5,bd=vP.y-hg;
  vec3 g=normalize(vN),rd=normalize(vP-uCam);if(dot(g,rd)>0.)g=-g;
  if(lente(vP)>0.){ /* visto de dentro d'água: só o que está submerso, na sombra, com a luz do fundo */
    bd=vP.y-swell(vP.xz)*.5-.012;if(bd>.0)discard;
    float v=texture(uRuido,vec2(vU.x*.11,vU.y*.83)).b;vec3 a=mix(vC.rgb*(.4+.7*v),vec3(.03,.04,.022),.5)*.55;
    vec3 c=a*(vec3(.10,.24,.30)*(.9-.5*g.y)+vec3(.6,.85,.8)*caustica(vP*1.4)*.55*smoothstep(.9,-.4,g.y));
    o=vec4(tom(mix(c,naAgua(c,vP),.75)),smoothstep(.0,-.02,bd));return;}
  if(bd<-.03)discard;
  vec3 a=vC.rgb;float b=0.,gl=24.,br=.35,nv=texture(uRuido,vO.xy*.37+vO.z*.21).g;
  if(vMat==0){ /* madeira do casco: veio comprido, tinta gasta, marca de água */
    float v=texture(uRuido,vec2(vU.x*.11,vU.y*.83),1.2).b,v2=texture(uRuido,vec2(vU.x*.45,vU.y*1.7),1.).b;b=v*.004;
    a*=(.55+.9*v)*(.72+.56*nv);a=mix(a,vec3(.36,.27,.18),smoothstep(.56,.80,v2*.45+nv*.6)*.45);
    float h=abs(vP.y);a*=mix(.38,1.,smoothstep(.03,.17,h+nv*.06));a=mix(a,vec3(.035,.055,.022),smoothstep(.10,.02,h+nv*.05)*.6);
    br=mix(1.3,.35,smoothstep(.02,.2,h));gl=mix(90.,20.,smoothstep(.02,.2,h));
  }else if(vMat==1){float v=texture(uRuido,vec2(vU.x*.16,vU.y*.9+vO.z*.5),1.2).b;b=v*.003;a*=(.6+.8*v)*(.8+.4*nv);br=.9;gl=60.;}
  else if(vMat==2){vec2 t=abs(g.z)>.6?vO.xy:abs(g.x)>.6?vO.zy:vO.xz;float v=ru(t*3.1);b=v*.0016;a*=.84+.22*v+.14*nv;br=.06;gl=8.;}
  else if(vMat==3){float v=ru(vO.xy*2.6+vO.z);b=v*.002;a*=.82+.35*v;a+=vec3(.10,.018,.01)*pow(1.-abs(dot(g,rd)),2.);br=.45;gl=18.;}
  else if(vMat==4){float w=sin(vU.x*46.+3.14*step(.5,fract(vU.y*.9)))*sin(vU.y*5.7);b=w*.0016;a*=.80+.22*w+.3*(ru(vO.xz*2.)-.5);br=.10;gl=10.;}
  else if(vMat==5){br=2.2;gl=110.;}
  else{float v=ru(vO.xy*.9+vO.z);b=v*.002;a*=.78+.4*v;a=mix(a,vec3(.15,.085,.04),smoothstep(.62,.72,v*.6+nv*.5)*.6);br=.8;gl=50.;}
  if(vMat==0&&vO.z>0.){ /* nome da loja pintado na proa */
    vec2 q=vec2((vO.x+2.06)/1.38,(vO.y-(.50+.44*pow(abs(vO.x)/2.6,2.3)-.435))/.235);
    if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.)a=mix(a,vec3(.72,.68,.58),texture(uNome,vec2(q.x,1.-q.y),-.7).a*smoothstep(.02,.20,ru(vO.xy*1.3)*.8+nv*.3)*.92);}
  /* relevo fino a partir da altura b */
  vec3 dx=dFdx(vP),dy=dFdy(vP),r1=cross(dy,g),r2=cross(g,dx);float dt=dot(dx,r1);
  vec3 n=normalize(abs(dt)*g-sign(dt)*(dFdx(b)*r1+dFdy(b)*r2)*.8+g*1e-9);
  float ao=vC.a*vC.a*.55+vC.a*.45;if(vMat==3)ao=ao*.6+.45;
  vec3 c=ar(a,n,rd,normalize(vSol),vS,ao,gl,br);
  /* luz da água dançando no costado */
  if(vMat==0||vMat==6)c+=a*vec3(1.,.95,.8)*caustica(vec3(vP.x*1.3,0.,vP.y*3.+vP.z))*smoothstep(.55,.05,vP.y)*smoothstep(.5,-.2,g.y)*1.3*ao;
  c=mix(c,vec3(.30,.44,.56),smoothstep(.030,.0,bd)*.45*ru(vP.xz*.8+uT*.03)); /* película de água na linha de flutuação */
  o=vec4(tom(c),smoothstep(-.012,.014,bd));}`;

  const REFLEXO_F = COMMON + `
in vec3 vP,vN;in vec4 vC;flat in int vMat;out vec4 o;
void main(){if(vP.y>0.||lente(vP)>0.)discard;vec3 n=normalize(vN);
  float v=texture(uRuido,vec2(vP.x*.3,vP.y*1.6-uT*.02)).g;
  o=vec4(tom(vC.rgb*(.22+.30*max(n.z,0.))*(.6+.8*v)*.7+vec3(.004,.020,.045)),smoothstep(-.9,-.02,vP.y)*.44*smoothstep(.15,.75,v*.9+.30*sin(vP.y*52.+vP.x*6.+uT*3.)+.12));}`;

  const PEIXE_V = COMMON + `
layout(location=0)in vec3 p;layout(location=1)in vec3 n;layout(location=2)in vec4 t;layout(location=3)in vec2 uv;
uniform mat4 uM;uniform vec3 uNado;out vec3 vP,vN,vT,vB;out vec2 vU;
void main(){
  float u=clamp(.5+p.z/.645,0.,1.),k=6.2,a=uNado.z*(.010+.085*u*u),f=u*k-uNado.x;
  vec3 q=p;q.x+=sin(f)*a+uNado.y*(u-.35)*(u-.35)*.22;
  float dx=(cos(f)*k*a+sin(f)*uNado.z*.17*u+uNado.y*(u-.35)*.44)/.645;
  vec3 m=normalize(vec3(n.x,n.y,n.z-dx*n.x)),s=normalize(vec3(t.x+dx*t.z,t.y,t.z));
  vec4 w=uM*vec4(q,1.);vP=w.xyz;vN=mat3(uM)*m;vT=mat3(uM)*s;vB=cross(vN,vT)*t.w;vU=uv;gl_Position=uVP*w;}`;
  const PEIXE_F = COMMON + AR + `
in vec3 vP,vN,vT,vB;in vec2 vU;uniform sampler2D uCor,uRelevo;out vec4 o;
void main(){
  bool fora=lente(vP)<0.;if(fora&&vP.y<altura(vP.xz)*.5)discard;
  vec3 m=texture(uRelevo,vU).rgb*2.-1.;
  vec3 n=normalize(normalize(vT)*m.x*1.3+normalize(vB)*m.y*1.3+normalize(vN)*m.z),rd=normalize(vP-uCam);
  vec3 g=normalize(vN);if(dot(g,rd)>0.&&dot(n,rd)>.3)n=reflect(n,g);
  vec3 a=dec(texture(uCor,vU).rgb);float l=dot(a,vec3(.33));
  a=mix(a*2.3+vec3(.020,.017,.006),vec3(.74,.80,.80)*smoothstep(.0,.26,l)*1.45,.58);a+=vec3(.20,.125,.018)*smoothstep(.055,.0,l)*(.35+.65*abs(vU.x-.3)*2.2);
  if(fora){o=vec4(tom(ar(a*1.15,n,rd,normalize(vec3(-.32,.66,.68)),1.,.9,70.,1.6)),1.);return;}
  float lu=max(dot(n,SOLAGUA)*.8+.2,0.),ca=caustica(vP),pr=exp(vP.y*.045);
  vec3 c=a*(vec3(.085,.25,.36)*(.65+.45*n.y)+vec3(.85,1.,.95)*lu*(.55+ca*1.25)*pr);
  float e=pow(max(dot(n,normalize(SOLAGUA-rd)),0.),26.),f=pow(1.-max(dot(n,-rd),0.),3.);
  c+=vec3(.75,.95,1.)*e*(.30+ca)*pr*.55+agua(reflect(rd,n),uCam.y)*(.10+.55*f)*smoothstep(.02,.15,l);
  o=vec4(tom(naAgua(c,vP)),1.);}`;

  const LINHA_V = COMMON + `
layout(location=0)in vec4 p;layout(location=1)in vec3 q;uniform vec2 uTela;out vec3 vP;
void main(){vec4 a=uVP*vec4(p.xyz,1.),b=uVP*vec4(q,1.);vec2 d=normalize((b.xy/b.w-a.xy/a.w)*uTela+1e-5);
  a.xy+=vec2(-d.y,d.x)*p.w*uTela.yx/(uTela.x*uTela.y)*1.5*a.w;vP=p.xyz;gl_Position=a;}`;
  const LINHA_F = COMMON + `
in vec3 vP;out vec4 o;void main(){if(lente(vP)<0.){o=vec4(.93,.95,1.,.70);return;}vec3 c=naAgua(vec3(.55,.75,.8)*(.6+caustica(vP)*.5),vP);o=vec4(tom(c),.85);}`;

  const PONTO_V = COMMON + `
uniform float uBolha,uPx;uniform vec3 uFonte;out float vA;out float vB;out vec3 vW;
float h(float n){return fract(sin(n)*43758.5453);}
void main(){float i=float(gl_VertexID);vec3 r=vec3(h(i*1.3+.7),h(i*2.1+4.),h(i*3.7+9.));vec3 p;float s;
  if(uBolha<0.){vec3 B=vec3(11.,9.,11.);p=r*B+vec3(sin(uT*.13+i)*.3,uT*.03,cos(uT*.11+i)*.3);
    vec3 o=uCam-B*.5-vec3(0.,0.,3.);p=o+mod(p-o,B);s=.010+.018*h(i*5.1);vB=0.;
    vA=.34*smoothstep(0.,-.4,p.y)*smoothstep(7.5,4.,distance(p,uCam))*(.5+.5*h(i*7.));
  }else{float L=2.2+1.6*r.y,a=fract(uT/L+r.z);s=(.010+.045*r.x*r.x)*(.7+.5*a);
    p=uFonte+vec3((r.x-.5)*3.2+sin(uT*3.+i)*.05,-2.2+a*3.1,(r.y-.5)*2.6+cos(uT*2.6+i)*.05);
    vB=1.;vA=uBolha*smoothstep(0.,.1,a)*smoothstep(-.02,-.14,p.y);}
  vW=p;gl_Position=uVP*vec4(p,1.);gl_PointSize=min(s*uPx/gl_Position.w,90.);if(vA<.01)gl_PointSize=0.;}`;
  const PONTO_F = COMMON + `
in float vA,vB;in vec3 vW;out vec4 o;void main(){if(lente(vW)<0.)discard;vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);if(r>1.)discard;
  if(vB<.5){o=vec4(vec3(.72,.90,.95),vA*(1.-r)*(1.-r));return;}
  vec3 n=vec3(q.x,-q.y,sqrt(1.-r));float e=pow(r,3.)*.75,s=smoothstep(.93,.99,dot(n,normalize(vec3(-.4,.6,.68))));
  o=vec4(mix(vec3(.35,.68,.80),vec3(1.),s+e*.4),vA*(.10+e+s));}`;

  /* Peças da pescaria e do fundo: 0 corpo da isca, 1 olho, 2 metal, 3 acrílico, 4 ferro da argola, 5 pedra, 6 alga */
  const PECA_V = COMMON + `
layout(location=0)in vec4 p;layout(location=1)in vec4 n;layout(location=2)in vec4 cor;layout(location=3)in vec2 uv;
uniform mat4 uM;uniform float uEsc;out vec3 vP,vN,vO,vY;out vec4 vC;out vec2 vU;flat out int vMat;
void main(){
  vY=normalize(uM[1].xyz);vMat=int(n.w+.5);vec3 q=p.xyz*uEsc;vO=q;
  if(vMat==6){float f=uv.x*uv.x*uv.y;q.x+=(sin(uT*1.25+q.x*1.9+q.z*2.3-uv.x*1.6)*.20+.06)*f;q.z+=sin(uT*.9+q.x*3.1+uv.x)*.10*f;}
  vec4 w=uM*vec4(q,1.);vP=w.xyz;vN=mat3(uM)*n.xyz;vC=vec4(cor.rgb*cor.rgb,cor.a);vU=uv;gl_Position=uVP*w;}`;
  const PECA_F = COMMON + AR + `
in vec3 vP,vN,vO,vY;in vec4 vC;in vec2 vU;flat in int vMat;uniform float uEco;out vec4 o;
vec3 rugas(vec3 p,vec3 n,float k){vec3 w=abs(n)*abs(n);w/=w.x+w.y+w.z;vec2 a=texture(uOndas,p.zy).rg-.5,b=texture(uOndas,p.xz).rg-.5,c=texture(uOndas,p.xy).rg-.5;
  return normalize(n-k*(w.x*vec3(0.,a.y,a.x)+w.y*vec3(b.x,0.,b.y)+w.z*vec3(c.x,c.y,0.)));}
vec3 trip(vec3 p,vec3 n){vec3 w=abs(n)*abs(n);w/=w.x+w.y+w.z;return texture(uRuido,p.zy).rgb*w.x+texture(uRuido,p.xz).rgb*w.y+texture(uRuido,p.xy).rgb*w.z;}
void main(){
  bool sub=lente(vP)>0.;if(!sub&&vP.y<altura(vP.xz)*.5&&vMat>3)discard;
  vec3 g=normalize(vN),rd=normalize(vP-uCam);if(dot(g,rd)>0.)g=-g;
  vec3 a=vC.rgb,n=g;float ao=vC.a,F0=.05,br=1.,al=1.,met=0.;
  if(vMat==0){ /* pintura: dorso queimado, flanco laranja, barriga pérola, listras de tigre e escamas */
    float s=vU.x,d=abs(vU.y*2.-1.),esc=smoothstep(.77,.72,s)*smoothstep(.02,.08,s);
    a=mix(vec3(.90,.82,.62),vec3(1.,.56,.022),smoothstep(.10,.34,d));a=mix(a,vec3(.93,.175,.008),smoothstep(.34,.60,d));a=mix(a,vec3(.085,.020,.006),smoothstep(.72,.95,d));
    vec2 q=vec2(s*44.,(vU.y-.5)*40.);q.y+=step(1.,mod(q.x,2.))*.5;vec2 c=fract(q)-vec2(.15,.5);float r=length(c*vec2(.80,1.));
    float bo=smoothstep(.44,.60,r);vec3 ts=normalize(vY-g*dot(vY,g)),tv=cross(g,ts);n=normalize(g+(ts*c.x*-.55+tv*c.y*.75)*esc*(1.-bo));a*=1.-.42*bo*esc;a*=1.+.35*esc*smoothstep(.45,.1,r)*(.4+.6*fract(sin(dot(floor(q),vec2(12.9,78.2)))*437.5));
    float tg=sin((s*8.2+sin(d*7.+s*9.)*.10)*6.2832);a=mix(a,vec3(.018,.008,.006),smoothstep(.28,.55,tg-(1.-d)*1.05)*esc*.95);
    float gu=s-.775-.045*cos((d-.45)*3.4);a=mix(a,vec3(.55,.022,.008),smoothstep(.05,.0,abs(gu+.030))*smoothstep(.55,.2,d)*.9);a*=1.-.75*smoothstep(.010,.003,abs(gu))*smoothstep(.02,.15,d);
    float bc=d-.30-.5*(1.-s);a*=1.-.8*smoothstep(.020,.006,abs(bc))*smoothstep(.915,.94,s);
    a=mix(a,vec3(.10,.020,.006),smoothstep(.955,.995,s)*.55);
  }else if(vMat==1){
    float r=vU.x,st=.75+.5*texture(uRuido,vec2(vU.y*3.,r*.15)).b;a=mix(vec3(.95,.62,.05)*st,vec3(.78,.16,.01),smoothstep(.55,.88,r));a=mix(a,vec3(.004),smoothstep(.52,.46,r)+smoothstep(.88,.93,r));br=2.;
  }else if(vMat==2){a=vec3(.60,.585,.55);met=1.;}
  else if(vMat==3){a=vec3(.62,.82,.86);al=.20;br=1.6;}
  else if(vMat==4){vec3 t=trip(vO*.55,g);a=mix(vec3(.34,.35,.36),vec3(.30,.105,.030),smoothstep(.42,.66,t.b*.6+t.g*.55));n=rugas(vO*.9,g,.7);met=.55*smoothstep(.60,.40,t.g);br=.7;}
  else if(vMat==5){vec3 t=trip(vO*.9,g),t2=t.bbb;a*=(.40+1.25*t.b)*(.6+.8*t.r);n=rugas(vO*.8,g,1.25);a=mix(a,vec3(.045,.085,.022)*(.5+t2.b),smoothstep(.15,.75,g.y+t.g*.7-.35)*.75);a=mix(a,vec3(.34,.22,.24),smoothstep(.70,.80,t.g+t2.b*.15)*.5);}
  else{a*=(.35+.9*vU.x)*(.8+.3*vC.a);}
  vec3 R=reflect(rd,n),L=normalize(vec3(-.32,.66,.68));float f=F0+(1.-F0)*pow(1.-max(dot(n,-rd),0.),5.),fr=pow(1.-max(dot(n,-rd),0.),2.);
  vec3 c;
  if(!sub){
    c=ar(a*(1.-met*.6),n,rd,L,1.,ao,90.,br*1.3);if(met>0.)c+=a*met*mix(vec3(.05,.10,.17),vec3(.62,.72,.95),smoothstep(-.35,.6,R.y))*ao;
    if(vMat==3)al=.16+.6*fr+f;o=vec4(tom(c),min(al+dot(c,vec3(.12)),1.));return;}
  c=mar(a*(1.-met*.75),n,rd,vP,ao);
  if(vMat>4){if(vMat==6)c+=a*vec3(.9,1.3,.5)*pow(max(dot(rd,SOLAGUA),0.),2.)*1.6;o=vec4(tom(naAgua(c,vP)),1.);return;}
  if(vMat<4)c+=a*(1.-met)*vec3(.62,.30,.16)*(.35+.65*max(dot(n,-rd),0.))*(.4+.6*ao); /* luz de câmera: devolve o laranja que a água rouba */
  /* reflexo do verniz: o clarão da superfície em cima, o azul fundo embaixo */
  vec3 env=agua(R,vP.y*.5)*1.1+vec3(.55,.85,.90)*smoothstep(.45,.95,R.y)*(.45+caustica(vP+R*2.)*.9)*exp(vP.y*.05)+vec3(.9,1.,.95)*pow(max(dot(R,SOLAGUA),0.),40.)*1.6;
  c+=env*mix(vec3(f)*br*1.3,a*1.5,met)*(.3+.7*ao);
  c+=vec3(.9,1.,1.)*pow(max(dot(n,normalize(normalize(vec3(-.35,.75,.55))-rd)),0.),110.)*br*1.1;
  if(vMat==3)al=.14+.55*fr+f;
  c=mix(c,naAgua(c,vP),uEco);
  o=vec4(tom(c),al);}`;

  /* Partículas do roteiro, calculadas em JS: 0 bolha, 1 nuvem de areia, 2 gota no ar, 3 espuma */
  const PART_V = COMMON + `
layout(location=0)in vec4 p;layout(location=1)in vec3 q;uniform float uPx;out vec3 vW,vQ;
void main(){vW=p.xyz;vQ=q;gl_Position=uVP*vec4(p.xyz,1.);gl_PointSize=clamp(p.w*uPx/gl_Position.w,1.5,500.);if(q.y<.004)gl_PointSize=0.;}`;
  const PART_F = COMMON + `
in vec3 vW,vQ;out vec4 o;
void main(){
  vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);if(r>1.)discard;bool sub=lente(vW)>0.;
  if(vQ.x<.5){if(!sub)discard;
    vec3 n=vec3(q.x,-q.y,sqrt(1.-r));float e=pow(r,2.6),s=smoothstep(.90,.985,dot(n,normalize(vec3(-.38,.62,.68)))),k=smoothstep(.80,.97,dot(n,normalize(vec3(.45,-.62,.55))));
    vec3 c=mix(vec3(.20,.50,.66),vec3(.72,.94,1.),e*.8+.2*n.y)+s+k*.25;o=vec4(tom(c*.9),vQ.y*clamp(.10+e*.62+s+k*.3,0.,1.)*smoothstep(1.,.93,r));return;}
  if(vQ.x<1.5){
    float a=vQ.z*6.283,c=cos(a),s=sin(a);vec2 u=mat2(c,-s,s,c)*q*.16+vQ.z*3.7;float t=texture(uRuido,u).g*.65+texture(uRuido,u*2.3).b*.45;
    float d=smoothstep(1.,.0,sqrt(r)+(.62-t)*.95);if(d<.01)discard;
    vec3 k=vec3(.58,.49,.35)*(vec3(.20,.36,.44)+vec3(.55,.66,.60)*(.35+t)*(1.-.35*q.y));o=vec4(tom(naAgua(k,vW)),d*vQ.y);return;}
  if(vQ.x<2.5){if(sub)discard;o=vec4(mix(vec3(.55,.68,.86),vec3(1.),smoothstep(.55,0.,length(q-vec2(-.3,-.35)))),vQ.y*(1.-r*.75));return;}
  float a=vQ.z*6.283,c=cos(a),s=sin(a),t=texture(uRuido,mat2(c,-s,s,c)*q*.22+vQ.z).b;
  float d=smoothstep(1.,.15,sqrt(r)+(.5-t)*.8);o=vec4(mix(vec3(.70,.86,.94),vec3(1.),t),d*vQ.y);}`;

  function prog(v, f) {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
      const sh = gl.createShader(t);
      gl.shaderSource(sh, s);
      gl.compileShader(sh);
      gl.attachShader(p, sh);
      p[t] = sh;
    }
    gl.linkProgram(p);
    return p;
  }
  function ready(p) {
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      throw new Error("cena: " + (gl.getShaderInfoLog(p[gl.VERTEX_SHADER]) || "") + (gl.getShaderInfoLog(p[gl.FRAGMENT_SHADER]) || "") + gl.getProgramInfoLog(p));
    }
    const u = {};
    for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) {
      const a = gl.getActiveUniform(p, i);
      u[a.name] = [gl.getUniformLocation(p, a.name), a.type];
    }
    return { p, u };
  }
  let cur;
  function set(vals) {
    for (const k in vals) {
      const e = cur.u[k];
      if (!e) continue;
      const v = vals[k], l = e[0];
      switch (e[1]) {
        case gl.FLOAT_MAT4: gl.uniformMatrix4fv(l, false, v); break;
        case gl.FLOAT_VEC4: gl.uniform4fv(l, v); break;
        case gl.FLOAT_VEC3: gl.uniform3fv(l, v); break;
        case gl.FLOAT_VEC2: gl.uniform2fv(l, v); break;
        case gl.SAMPLER_2D: gl.uniform1i(l, v); break;
        default: gl.uniform1f(l, v);
      }
    }
  }
  function use(pr, vals) { cur = pr; gl.useProgram(pr.p); set(frame); set(vals); }

  /* ---------- Arquivos ---------- */
  async function texture(unit, file) {
    const img = new Image();
    img.src = (file.includes("/") ? file : "assets/cena/" + file) + V;
    await img.decode();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    const an = gl.getExtension("EXT_texture_filter_anisotropic");
    if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4);
  }
  async function mesh(file, sizes, compacta) {
    const r = await fetch("assets/cena/" + file + V);
    if (!r.ok) throw new Error(file);
    /* Malha em base64 dentro de JSON: há hospedagem que recusa .bin. */
    const j = await r.json();
    const b = Uint8Array.from(atob(j.b64), (c) => c.charCodeAt(0)).buffer, [nv, ni] = new Uint32Array(b, 0, 2), st = compacta ? 20 : sizes.reduce((a, c) => a + c) * 4;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(b, 8, nv * st), gl.STATIC_DRAW);
    let o = 0;
    if (compacta) [[4, gl.SHORT, true, 0], [4, gl.BYTE, false, 8], [4, gl.UNSIGNED_BYTE, true, 12], [2, gl.HALF_FLOAT, false, 16]].forEach(([s, tp, no, of], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, s, tp, no, st, of); });
    else sizes.forEach((s, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, s, gl.FLOAT, false, st, o); o += s * 4; });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(b, 8 + nv * st, ni * 2), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { vao, n: j.principal || ni, total: ni };
  }
  const draw = (m) => { gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0); };
  const drawLeve = (m) => { gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.total - m.n, gl.UNSIGNED_SHORT, m.n * 2); };

  /* ---------- Contas ---------- */
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const norm = (a) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
  const mix = (a, b, t) => a + (b - a) * t;
  const mul = (a, b) => {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
    return o;
  };
  // Caminho suave (Catmull-Rom) por pontos [instante, x, y, z]
  function path(k, u) {
    let i = 0; while (i < k.length - 2 && u > k[i + 1][0]) i++;
    const a = k[i], b = k[i + 1], p = k[Math.max(i - 1, 0)], n = k[Math.min(i + 2, k.length - 1)], h = b[0] - a[0], x = clamp((u - a[0]) / h), x2 = x * x, x3 = x2 * x;
    return a.slice(1).map((_, j_) => { const j = j_ + 1, m0 = (b[j] - p[j]) / ((b[0] - p[0]) || 1) * h, m1 = (n[j] - a[j]) / ((n[0] - a[0]) || 1) * h;
      return (2 * x3 - 3 * x2 + 1) * a[j] + (x3 - 2 * x2 + x) * m0 + (3 * x2 - 2 * x3) * b[j] + (x3 - x2) * m1; });
  }
  // Matriz de um objeto que olha na direção d (-z local)
  function aim(p, d, k, roll = 0) {
    const z = norm(d).map((v) => -v); let x = norm(cross([0, 1, 0], z)), y = cross(z, x);
    const c = Math.cos(roll), s = Math.sin(roll);
    [x, y] = [x.map((v, i) => v * c + y[i] * s), y.map((v, i) => v * c - x[i] * s)];
    return new Float32Array([...x.map((v) => v * k), 0, ...y.map((v) => v * k), 0, ...z.map((v) => v * k), 0, ...p, 1]);
  }

  /* ---------- Roteiro ---------- */
  // Instantes da abertura, em segundos
  const ARMA = .42, AGUA = .92, FISGA = 1.94, PUXA = 2.14, FIM = 4.3;
  const CX = -2.2, FUNDO = -5.95, TOPO_FUNDO = .775; // centro da cena; areia; altura da tela em que a placa aparece enterrada
  const sun = norm([-.45, .62, -.64]);
  const FOTO = [1320, 1995, .5]; // largura, altura, centro horizontal (a garça)
  const frame = { uSun: sun, uOndas: 0, uRuido: 1, uCor: 2, uRelevo: 3, uFoto: 4, uMasc: 5, uNome: 6, uAreia: 7 };
  let P = {}, M = {}, W = 0, H = 0, q = 1, mx = 0, my = 0, tx = 0, ty = 0, lz = 0, lzAlvo = 0, lxp = 0, lyp = 0, ax = 0, ay = 0;
  const hero = canvas.parentElement, placa = document.getElementById("produtos");
  let larg = 0; // largura da abertura em pixels de CSS
  let FINAL = .63; // topo da placa no fim, em fração da altura da cena (lido do layout)

  const fita = (n) => { // buffer dinâmico
    const b = { vao: gl.createVertexArray(), buf: gl.createBuffer(), d: new Float32Array(n * 7) };
    gl.bindVertexArray(b.vao); gl.bindBuffer(gl.ARRAY_BUFFER, b.buf); gl.bufferData(gl.ARRAY_BUFFER, b.d.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 28, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 28, 16);
    return b;
  };
  const envia = (b, n) => { gl.bindVertexArray(b.vao); gl.bindBuffer(gl.ARRAY_BUFFER, b.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, b.d, 0, n * 7); };
  const linha = fita(49 * 2), pos_ = fita(640), nada = gl.createVertexArray();
  const acaso = (n) => { const v = Math.sin(n) * 43758.5453; return v - Math.floor(v); };

  const CARDUME = Array.from({ length: 7 }, (_, i) => { const r = (k) => acaso(i * 12.99 + k * 37.7); return { y: -1.5 - r(1) * 1.9, a: r(2) * .9, r: 3.6 + r(3) * 1.8, k: .5 + r(4) * .35, f: r(5) * 9 }; });

  // Câmera: desce com a isca, espera no fundo, sobe com a placa. [instante, altura, inclinação]
  const CAMERA = [[0, 1.3, 0], [.45, .86, 0], [.90, .12, .01], [1.12, -.75, .15], [1.42, -2.75, .17], [1.74, -4.25, .05], [1.95, -4.5, 0], [2.26, -4.5, 0], [2.52, -3.75, -.06], [2.86, -2.05, -.12], [3.16, -.66, -.02], [3.44, .02, 0], [3.6, .02, 0]];

  /* u = tempo da abertura; t = tempo corrente (ondas, peixes); r = quanto a abertura já rolou.
     Devolve onde o HTML da seção Produtos tem de estar neste quadro. */
  function render(u, t, r = 0) {
    const asp = W / H, tall = asp < 1.14, camera = (x) => { const c = path(CAMERA, x); if (tall && c[0] < 0) c[0] *= .87; return c; }, cam = camera(u), fim = u >= FIM;
    const pos = [CX + mx * .3 + Math.sin(t * .23) * .05, cam[0] - r * .5 + my * .03 + Math.sin(t * .5) * .012, tall ? 7.5 : 6.8];
    const tan = Math.tan((tall ? 50 : 40) * Math.PI / 360), n = .05, f = 1000, fx = tan * asp;
    const lx = 0, ly = tall ? .11 : -.03; // altura da linha d'água na tela
    const cap = cam[1], F = [0, -Math.sin(cap), -Math.cos(cap)], R = [1, 0, 0], U = cross(R, F);
    const proj = new Float32Array([1 / fx, 0, 0, 0, 0, 1 / tan, 0, 0, lx, ly, -(f + n) / (f - n), -1, 0, 0, -2 * f * n / (f - n), 0]);
    const view = new Float32Array([R[0], U[0], -F[0], 0, R[1], U[1], -F[1], 0, R[2], U[2], -F[2], 0, -dot(R, pos), -dot(U, pos), dot(F, pos), 1]);
    const dl = norm([0, 1, 2].map((i) => F[i] + R[i] * (ax + lx) * fx + U[i] * (ay + ly) * tan)), vp = mul(proj, view);
    Object.assign(frame, { uLuz: [...dl, lz], uVP: vp, uCam: pos, uT: t, uR: R, uU: U, uF: F, uLente: [fx, tan, lx, ly], uTela: [W, H], uPx: H / tan });
    // Tela (fração, 0 no alto) para mundo, no plano z, e a volta
    const mundo = (x, y, z, c = pos[1]) => { const D = pos[2] - z; return [pos[0] + (x * 2 - 1 + lx) * fx * D, c + (1 - y * 2 + ly) * tan * D, z]; };
    const naTela = (p) => { const w = vp[3] * p[0] + vp[7] * p[1] + vp[11] * p[2] + vp[15]; return [(vp[0] * p[0] + vp[4] * p[1] + vp[8] * p[2] + vp[12]) / w * .5 + .5, .5 - (vp[1] * p[0] + vp[5] * p[1] + vp[9] * p[2] + vp[13]) / w * .5, w]; };

    /* ---- Placa (seção Produtos): enterrada na areia, depois içada em três puxadas ---- */
    const Z0 = 2.2, enterrada = [CX, mundo(.5, TOPO_FUNDO, Z0, camera(2.1)[0])[1], Z0];
    const zp = mix(Z0, .2, ss(PUXA + .2, 3.3, u));
    const ICA = [[PUXA, TOPO_FUNDO], [2.30, .775], [2.50, FINAL - .035], [2.64, FINAL - .017], [2.88, FINAL - .165], [3.02, FINAL - .115], [3.24, FINAL - .012], [3.42, FINAL - .030], [3.66, FINAL + .016], [3.92, FINAL - .005], [FIM, FINAL]];
    const topo = fim ? FINAL : u < PUXA ? naTela(enterrada)[1] : path(ICA, u)[0];
    const treme = ss(FISGA, FISGA + .02, u) * (1 - ss(PUXA + .1, PUXA + .3, u));
    const giro = fim ? 0 : treme * Math.sin(u * 95) * .10 + ss(PUXA + .15, PUXA + .4, u) * (1 - ss(3.1, FIM, u)) * Math.sin((u - PUXA) * 6.4) * 1.25;
    const areiaTela = naTela([pos[0], FUNDO + .05, Z0])[1];
    const Ra = tall ? .088 : .085, sobeA = Ra * .52; // raio da argola e quanto dela aparece acima da placa
    const argola = mundo(.5, topo, zp); { const D = pos[2] - zp; argola[1] = pos[1] + ((1 - topo * 2 + ly) * tan * D + sobeA); }
    if (cap) { const p = naTela(argola), alvo = topo - sobeA / (tan * (pos[2] - zp)) * .5; argola[1] += (p[1] - alvo) * 2 * tan * (pos[2] - zp); }

    // Foto em "cover", presa embaixo; ao descer ela sobe e aproxima
    const s = clamp((1.3 - pos[1]) / 1.25), fa = FOTO[0] / FOTO[1], zoom = (tall ? Math.max(2.15, Math.min(1, asp / fa) / .42) : 1.15) + .04 * s, desceu = tall ? ss(.55, .05, pos[1]) : ss(.34, .06, pos[1]), sobe = (tall ? .13 : .02) * desceu, fw = Math.min(1, asp / fa) / zoom, fh = Math.min(1, fa / asp) / zoom;
    frame.uQuadro = [clamp(FOTO[2] + (tall ? .5 : .066) + mx * .008 + Math.sin(t * .09) * .004, fw / 2, 1 - fw / 2), 1 - fh / 2 - .002 + sobe * fh, fw / 2, fh / 2];
    // Em tela larga o título chega até a garça: ela vai para a margem esquerda
    const margem = (Math.max(larg - 1440, 0) / 2 + 72) / 2 / (larg || 1);
    frame.uGarca = [larg > 1560 ? (.41 - margem) * fw : 0, tall ? 0 : .28 * desceu * fh];
    gl.viewport(0, 0, W, H);
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.ALWAYS);
    const tp = W / (larg || 1), lp = placa ? placa.offsetLeft : 0; // o que a placa esconde não é desenhado
    use(P.tela, { uTapa: [(lp + 44) * tp, (lp + (placa?.offsetWidth || 0) - 44) * tp, H - topo * H - 52 * tp, placa && u > PUXA + .6 ? 1 : 0], uCova: [pos[0], (fx * (pos[2] - Z0)) * .9, u < 3 ? 1 : 0] });
    gl.bindVertexArray(nada);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.depthFunc(gl.LEQUAL);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    /* ---- Barco e pescador ---- */
    const hw = fx * pos[2], k = tall ? clamp(hw * .255, .46, .72) : clamp((hw - .15) / 5.36, .5, .9);
    const arma = ss(0, .30, u) * (1 - ss(ARMA - .04, ARMA + .12, u)), solta = ss(ARMA - .02, ARMA + .12, u) * (1 - ss(.9, 1.6, u));
    const bomba = ss(PUXA, PUXA + .1, u) * (1 - ss(3.6, FIM, u)) * (.5 + .5 * Math.sin((u - PUXA) * 16.5 - 1.2)); // puxadas da vara
    const fisga = ss(FISGA, FISGA + .06, u), forca_ = fisga * (.62 + .38 * (1 - ss(3.5, FIM, u))), ergue = ss(PUXA, PUXA + .3, u) * (1 - ss(3.5, FIM, u) * .55);
    const marola = (x) => .085 * Math.sin(x * .62 + t * .95) + .06 * Math.sin(x * .35 - t * 1.15);
    const yaw = .30 + Math.sin(t * .21) * .03, BX = pos[0] - mx * .3 + (tall ? -.05 * hw : .12) + 3.008 * Math.cos(.30) * k;
    const inc = .026 * Math.sin(t * 1.15 + .4) + forca_ * .022 + bomba * .030, rol = .040 * Math.sin(t * .95 + 1.3) + bomba * .03;
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(inc), sp = Math.sin(inc), cr = Math.cos(rol), sr = Math.sin(rol);
    const MB = new Float32Array([cy * cp * k, sp * k, -sy * cp * k, 0, (-cy * sp * cr + sy * sr) * k, cp * cr * k, (sy * sp * cr + cy * sr) * k, 0, (cy * sp * sr + sy * cr) * k, -cp * sr * k, (-sy * sp * sr + cy * cr) * k, 0, BX, marola(BX) * .5 - .05 - forca_ * .012, 0, 1]);
    const noBarco = (v) => [0, 1, 2].map((i) => MB[i] * v[0] + MB[4 + i] * v[1] + MB[8 + i] * v[2] + MB[12 + i]);
    const gira = (v, e, a) => { const c = Math.cos(a), s_ = Math.sin(a), x = v[0] - e[0], y = v[1] - e[1]; return [c * x + s_ * y + e[0], -s_ * x + c * y + e[1], v[2]]; };
    const pose = [.02 + .012 * Math.sin(t * 1.7) + forca_ * .10 + bomba * .12 + arma * .20 - solta * .14, -fisga * .06 + .05 * Math.sin(t * .6), .015 * Math.sin(t * 1.3) + ergue * .16 + bomba * .16 + arma * .80 - solta * .22];
    const reta = gira(gira([-3.008, 1.625, .058], [.27, 1], pose[2]), [.33, .45], pose[0]), pontaReta = noBarco(reta);

    /* ---- Isca: arremesso, afundamento e fisgada. Nariz preso à linha, garateia embaixo ---- */
    const E = mix(.46, .42, ss(2.5, 3.2, u)), G = [.030, -.781, 0]; // tamanho; ponto da curva da garateia que segura a argola
    const pend = [pontaReta[0] + Math.sin(t * 2) * .02 + arma * .55, pontaReta[1] - .55 + arma * .25, pontaReta[2] + .05];
    const ZI = tall ? 4.2 : 3.5, nasc = mundo(.5, .5, ZI, 0), L0 = [nasc[0] + (tall ? .05 : .10), 0, ZI];
    const presa = [argola[0] - G[0] * E, argola[1] + Ra * .835 - G[1] * E, argola[2]];
    const quase = [enterrada[0] + .02, enterrada[1] + sobeA + Ra * .835 - G[1] * E + .10, Z0];
    const noMergulho = (x, y, z) => { const c = camera(x); return c[0] + (pos[2] - z) * Math.tan(Math.atan((1 - y * 2 + ly) * tan) - c[1]); }; // altura que põe a isca na fração y da tela no instante x
    const VOO = [[ARMA, ...pend], [.58, mix(pend[0], L0[0], .25) - .1, pend[1] + .62, mix(pend[2], ZI, .30)], [.76, mix(pend[0], L0[0], .7), mix(pend[1], 0, .35) + .25, mix(pend[2], ZI, .72)], [AGUA, ...L0], [1.10, L0[0] + .03, noMergulho(1.10, .58, ZI), ZI], [1.34, L0[0] - .10, noMergulho(1.34, .54, ZI - .1), ZI - .1], [1.58, L0[0] + .06, noMergulho(1.58, .55, ZI - .5), ZI - .5], [1.78, mix(L0[0], quase[0], .7), quase[1] + .16, mix(ZI, Z0, .8)], [FISGA - .05, ...quase], [FISGA, ...quase]];
    const ondeIsca = (x) => path(VOO, x);
    let isca = u < ARMA ? pend : u < FISGA ? ondeIsca(u) : presa;
    if (u > FISGA - .12 && u < FISGA) isca = isca.map((v, i) => mix(v, presa[i], ss(FISGA - .12, FISGA, u)));
    const voando = ss(ARMA, ARMA + .06, u) * (1 - ss(AGUA - .02, AGUA + .12, u)), caindo = ss(AGUA, AGUA + .2, u) * (1 - ss(FISGA - .3, FISGA - .05, u));
    const praVara = norm(sub(pontaReta, isca)), cima = norm([praVara[0] * .7 + Math.sin(u * 10.5) * .34 * caindo, 1, praVara[2] * .25 + .18 * caindo]);
    const nariz = norm([0, 1, 2].map((i) => mix(mix(cima[i], praVara[i] * (i === 2 ? .2 : 1), voando), praVara[i], fisga)));
    const roda = -.38 + Math.sin(t * .8) * .16 * (1 - caindo) + caindo * Math.sin(u * 7.3) * .85 + voando * Math.sin((u - ARMA) * 11) * .9, ex = norm(cross(nariz, [0, 0, 1])), ez = cross(ex, nariz), c0 = Math.cos(roda), s0 = Math.sin(roda);
    const X = ex.map((v, i) => v * c0 + ez[i] * s0), Zz = cross(X, nariz);
    if (u >= FISGA) { const g = [0, 1, 2].map((i) => X[i] * G[0] + nariz[i] * G[1]); isca = [0, 1, 2].map((i) => argola[i] + (i === 1 ? Ra * .835 : 0) - g[i] * E); }
    const MI = new Float32Array([...X.map((v) => v * E), 0, ...nariz.map((v) => v * E), 0, ...Zz.map((v) => v * E), 0, ...isca, 1]);
    const no = [0, 1, 2].map((i) => isca[i] + nariz[i] * .535 * E);

    // A vara enverga na direção da linha
    const tr = norm(sub(no, pontaReta)), forca = .04 + .52 * forca_ + .30 * bomba + .12 * arma - .14 * solta;
    const loc = [0, 1, 2].map((i) => (MB[i * 4] * tr[0] + MB[i * 4 + 1] * tr[1] + MB[i * 4 + 2] * tr[2]) / k * forca);
    const ponta = noBarco(reta.map((x, i) => x + loc[i]));

    gl.activeTexture(gl.TEXTURE0);
    if (pos[1] > -3.2) {
      if (pos[1] > -.25) { // reflexo: primeiro só a profundidade, depois a cor, para não somar camadas
        use(P.reflexo, { uM: MB, uPose: pose, uCurva: loc, uEspelho: 1 });
        gl.colorMask(false, false, false, false); drawLeve(M.barco);
        gl.colorMask(true, true, true, true); gl.enable(gl.BLEND); drawLeve(M.barco);
      }
      gl.enable(gl.BLEND);
      use(P.barco, { uM: MB, uPose: pose, uCurva: loc, uEspelho: 0 }); draw(M.barco);
      gl.disable(gl.BLEND);
    }
    if (pos[1] < -1.2) { // pedras e algas
      const e = clamp(fx * 4.6 / 2.55, .5, 1);
      use(P.peca, { uM: new Float32Array([e, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, CX, FUNDO + .02, 0, 1]), uEsc: 16, uEco: 1 }); draw(M.fundo);
    }

    /* ---- Peixes: um persegue a isca no mergulho; depois todos rondam o barco ---- */
    if (pos[1] < .9) {
      use(P.peixe);
      const lado = Math.min(1, fx * 3), CACA = [[1.0, 2.6 * lado, .2, -1.2], [1.28, 1.30 * lado, .25, -.7], [1.54, .62 * lado, .12, -.55], [1.76, .50 * lado, .10, -.62], [1.94, .72 * lado, .30, -.35], [2.18, 1.7 * lado, .75, .1], [2.5, 3.9 * lado, 1.3, .4]];
      if (u < 2.5) {
        const g = (x) => { const a = path(CACA, x), b = ondeIsca(Math.min(x, FISGA)); return [b[0] + a[0], b[1] + a[1], b[2] + a[2]]; };
        const a = g(u), b = g(u + .03);
        if (u > 1) { set({ uM: aim(a, sub(b, a), tall ? 1.15 : 1.5, 0), uNado: [u * 17, (u > 1.76 ? .9 : .15), 1.25] }); draw(M.peixe); }
      } else if (u > 3.05) {
        const a = t * .36 + 2.2, rx = (tall ? 1.5 : 3.1) * Math.min(1, hw / 3.6);
        set({ uM: aim([pos[0] + Math.cos(a) * rx, -.72 + Math.sin(t * .37) * .08, Math.sin(a) * 1.5 - 2.2], [-Math.sin(a) * rx, .05 * Math.cos(t * .37), Math.cos(a) * 1.5], tall ? 1.1 : 1.4, Math.sin(t * .6) * .05), uNado: [t * 6, -.5, 1] });
        draw(M.peixe);
      }
      for (const e of CARDUME) {
        const b = -(t * .11 + e.a) + 1.2;
        set({ uM: aim([pos[0] + Math.cos(b) * e.r, e.y * (tall ? 1.1 : .9) + Math.sin(t * .4 + e.f) * .12, -4.6 + Math.sin(b) * e.r * .5], [Math.sin(b), .05, -Math.cos(b) * .5], e.k, 0), uNado: [t * 7 + e.f, -.3, 1] });
        draw(M.peixe);
      }
    }

    /* ---- Linha, argola e isca ---- */
    gl.enable(gl.BLEND);
    {
      const N = 48, pt = [], bar = u < ARMA ? .03 : (1 - fisga) * (.10 + .30 * ss(ARMA, AGUA, u) * (1 - ss(1.1, 1.8, u) * .6)), vib = treme * .012;
      for (let i = 0; i <= N; i++) { const w = i / N, a = Math.sin(w * Math.PI), g = a * bar; pt.push([mix(ponta[0], no[0], w) - g * (.5 + .3 * Math.sin(t * .8 + w * 2)) + a * vib * Math.sin(u * 140 + w * 20), mix(ponta[1], no[1], w) + g * voando * .6, mix(ponta[2], no[2], w) + g * .3]); }
      pt.push(no.map((v, i) => v * 2 - pt[N - 1][i]));
      for (let i = 0, o = 0; i <= N; i++) for (const sd of [1, -1]) { linha.d.set([...pt[i], sd, ...pt[i + 1]], o); o += 7; }
      use(P.linha); envia(linha, N * 2 + 2);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, N * 2 + 2);
    }
    use(P.peca, { uM: new Float32Array([Ra, 0, 0, 0, 0, Ra, 0, 0, 0, 0, Ra, 0, ...argola, 1]), uEsc: 4, uEco: .45 });
    if (u > 1.3) drawLeve(M.isca);
    set({ uM: MI, uEco: .2 }); draw(M.isca);

    /* ---- Partículas em suspensão, bolhas, respingos e areia ---- */
    gl.depthMask(false);
    gl.bindVertexArray(nada);
    if (pos[1] < .8) {
      use(P.ponto, { uBolha: -1, uFonte: pos }); gl.drawArrays(gl.POINTS, 0, 220);
      if (u > 3.3) { set({ uBolha: .12, uFonte: [pos[0], pos[1] - .2, pos[2] - 3] }); gl.drawArrays(gl.POINTS, 0, 24); }
    }
    let np = 0; const d = pos_.d, poe = (x, y, z, s_, tp, a, g = 0) => { if (a > .004 && np < 640) { d.set([x, y, z, s_, tp, a, g], np * 7); np++; } };
    const placaY = (x) => x < PUXA ? enterrada[1] : mundo(.5, path(ICA, x)[0], mix(Z0, .2, ss(PUXA + .2, 3.3, x)), camera(x)[0])[1];
    if (u > AGUA - .02 && u < 2.9) {
      const a = u - AGUA;
      if (a > 0 && a < .8) { // queda na água: coroa de gotas, espuma e bolhas arrastadas para baixo
        for (let i = 0; i < 110; i++) { const r1 = acaso(i * 1.7 + 1), r2 = acaso(i * 3.1 + 2), an = r1 * 6.283, f_ = .25 + 1.0 * r2 * r2, vy = (1.4 + 2.2 * acaso(i * 5.3)) * (1 - .5 * r2), y = vy * a - 4.9 * a * a; poe(L0[0] + Math.cos(an) * f_ * a, y, L0[2] + Math.sin(an) * f_ * a * .7, .006 + .020 * acaso(i * 9.1) ** 2, 2, y > 0 ? .95 : 0); }
        for (let i = 0; i < 12; i++) { const an = i * 2.4, c = ss(0, .25, a); poe(L0[0] + Math.cos(an) * .30 * c * acaso(i + 3), .03 - a * .25, L0[2] + Math.sin(an) * .2 * c, .10 + .28 * c, 3, .75 * (1 - ss(.05, .5, a)), acaso(i * 7.7)); }
      }
      if (a > 0) for (let i = 0; i < 90; i++) { const r1 = acaso(i * 2.3 + 5), r2 = acaso(i * 4.7 + 1), a_ = a - r2 * .12; if (a_ < 0) continue; const an = r1 * 6.283, rr = (.05 + .32 * acaso(i * 8.3)) * (1 - Math.exp(-a_ * 5)), y = -(.35 + 1.1 * r2) * (1 - Math.exp(-a_ * 3.5)) + .55 * a_ * a_ * (.6 + r1); poe(L0[0] + Math.cos(an) * rr + Math.sin(a_ * 9 + i) * .012, y, L0[2] + Math.sin(an) * rr, .010 + .050 * r1 ** 3, 0, y < -.01 ? (1 - ss(.7, 1.5, a_)) : 0); }
      for (let i = 0; i < 150; i++) { const te = AGUA + .04 + i / 150 * 1.0, a_ = u - te; if (a_ < 0 || a_ > 1.3) continue; const b = ondeIsca(te), r1 = acaso(i * 6.1), r2 = acaso(i * 2.9 + 7); poe(b[0] + (r1 - .5) * .12 + Math.sin(a_ * 8 + i) * .03, b[1] + .12 + a_ * (.5 + .9 * r1), b[2] + (r2 - .5) * .12, (.008 + .030 * r2 ** 3) * (1 + a_ * .5), 0, (1 - ss(.5, 1.3, a_)) * ss(0, .05, a_)); }
    }
    if (u > FISGA - .02 && u < 3.3) { // areia: o baque da fisgada e a placa arrancada do fundo
      const larg = fx * (pos[2] - Z0) * .9;
      for (const [q0, n_, f_] of [[FISGA, 9, .5], [PUXA + .12, 34, 1]]) { const a = u - q0; if (a < 0) continue; for (let i = 0; i < n_; i++) { const r1 = acaso(i * 3.3 + q0), r2 = acaso(i * 5.9 + q0), e = 1 - Math.exp(-a * 3.2), x = n_ < 10 ? (r1 - .5) * .9 : (r1 * 2 - 1) * larg * 1.05; poe(CX + x * (1 + e * .12), FUNDO + .12 + e * (.25 + .75 * r2) * f_, Z0 - .15 - r2 * .7, (.28 + .75 * e * (.6 + r1)) * (.5 + .5 * f_), 1, .62 * (1 - ss(.35, 1.25, a)) * ss(0, .06, a), r2); } }
    }
    if (u > PUXA && u < FIM + .6) for (let i = 0; i < 170; i++) { // bolhas que se soltam da borda enquanto ela sobe
      const te = PUXA + .12 + (i / 170) * 1.35, a = u - te; if (a < 0 || a > 1.0) continue;
      const r1 = acaso(i * 4.1 + 2), r2 = acaso(i * 7.7 + 3), zb = mix(Z0, .2, ss(PUXA + .2, 3.3, te)), lg = fx * (pos[2] - zb) * .93, lat = r2 > .55 ? Math.sign(r1 - .5) * (1.0 + .05 * r1) : r1 * 2 - 1;
      const y = placaY(te) + (r2 > .55 ? -r1 * .9 : .02) + a * (.45 + .8 * r1); poe(pos[0] + lat * lg + Math.sin(a * 9 + i) * .03, y, zb - .05, .010 + .050 * acaso(i * 1.9) ** 3, 0, y < -.02 ? (1 - ss(.4, 1, a)) * ss(0, .04, a) : 0);
    }
    if (np) { use(P.part); envia(pos_, np); gl.drawArrays(gl.POINTS, 0, np); }
    gl.depthMask(true); gl.disable(gl.BLEND);
    return { topo, giro, areia: areiaTela, fundo: clamp(-argola[1] / 5.4), naTela, Z0, fx };
  }

  /* ---------- Página: o HTML da seção Produtos acompanha a argola ---------- */
  const raiz = document.documentElement;
  let u = FIM + 1, vel = 1, r = 0, t0 = 3, last = 0, raf = 0, passo = 1000 / 60, amostra = [], visivel = true, hh = 1, natural = 0, frente = null, veu = null, graos = [];
  let duna = null, mascara = null;
  // Recorte macio e irregular do monte de areia na frente da placa
  function contorno(w, h) {
    if (mascara && mascara.width === w) return mascara;
    mascara = document.createElement("canvas"); mascara.width = w; mascara.height = h;
    const g = mascara.getContext("2d"); g.filter = `blur(${h * .05}px)`; g.beginPath(); g.moveTo(-20, h * 1.3);
    for (let x = -20; x <= w + 20; x += 6) { const v = x / w * larg; g.lineTo(x, h * (.46 + .13 * Math.sin(v * .011 + 1) + .09 * Math.sin(v * .031 + 2.2) + .04 * Math.sin(v * .083) + .03 * (acaso(x) - .5))); }
    g.lineTo(w + 20, h * 1.3); g.fill();
    g.filter = "none"; g.globalCompositeOperation = "destination-out"; const f = g.createLinearGradient(0, h * .72, 0, h); f.addColorStop(0, "transparent"); f.addColorStop(1, "#000"); g.fillStyle = f; g.fillRect(0, 0, w, h);
    return mascara;
  }

  // Nuvens de areia e bolhas que passam na frente da placa: a cena fica atrás do HTML, estas ficam por cima
  function montaFrente() {
    const sprite = (n, fn) => { const c = document.createElement("canvas"); c.width = c.height = n; fn(c.getContext("2d"), n); return `url(${c.toDataURL()})`; };
    const liso = (x, y, k) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g), h = (m, n) => acaso(m * 12.9 + n * 78.2 + k * 3.1); return mix(mix(h(i, j), h(i + 1, j), a), mix(h(i, j + 1), h(i + 1, j + 1), a), b); };
    const areia = [1, 2].map((k) => sprite(128, (g, n) => { const im = g.createImageData(n, n); for (let y = 0, o = 0; y < n; y++) for (let x = 0; x < n; x++, o += 4) {
      const r_ = Math.hypot(x / n * 2 - 1, y / n * 2 - 1), v = liso(x * .05, y * .05, k) * .5 + liso(x * .12, y * .12, k + 5) * .3 + liso(x * .28, y * .28, k + 9) * .2, l = .75 + v * .55 - (y / n - .5) * .25;
      im.data.set([138 * l, 168 * l, 158 * l, 235 * ss(1, .05, r_ + (.60 - v) * 1.25)], o); } g.putImageData(im, 0, 0); }));
    const bolha = sprite(48, (g, n) => { const m = n / 2, f = g.createRadialGradient(m, m, m * .45, m, m, m * .94); f.addColorStop(0, "rgba(170,225,245,.05)"); f.addColorStop(.8, "rgba(190,238,255,.42)"); f.addColorStop(1, "rgba(200,240,255,0)"); g.fillStyle = f; g.fillRect(0, 0, n, n); g.fillStyle = "rgba(255,255,255,.9)"; g.beginPath(); g.ellipse(m * .68, m * .60, m * .15, m * .10, -.7, 0, 7); g.fill(); });
    frente = document.createElement("div"); frente.className = "frente"; frente.setAttribute("aria-hidden", "true");
    graos = Array.from({ length: 34 }, (_, i) => { const el = document.createElement("i"), b = i >= 20; el.style.backgroundImage = b ? bolha : areia[i % 2]; if (b) el.className = "b"; frente.append(el); return { el, b, a: acaso(i * 5.3 + 1), c: acaso(i * 8.9 + 4), e: acaso(i * 2.7 + 6) }; });
    duna = document.createElement("canvas"); duna.className = "duna"; duna.width = W; duna.height = Math.round(64 * H / hh); frente.append(duna);
    veu = document.createElement("div"); veu.className = "veu"; placa.append(veu);
    hero.after(frente);
  }
  function mostra(c) {
    if (!placa) return;
    if (u >= FIM) return termina();
    const dy = c.topo * hh - natural, vis = (c.areia - c.topo) * hh, presa = c.areia < 1.06 && u < 3.1;
    placa.style.transform = `translate3d(0,${dy.toFixed(2)}px,0) rotate(${c.giro.toFixed(3)}deg)`;
    // Enterrada: o que está abaixo da areia fica cortado, e uma faixa da própria areia da cena cobre o corte
    placa.style.clipPath = presa ? `polygon(-3% -40px,103% -40px,103% ${(vis + 14).toFixed(1)}px,-3% ${(vis + 14).toFixed(1)}px)` : "none";
    if (duna) {
      duna.style.visibility = presa ? "visible" : "hidden";
      if (presa) {
        const e = H / hh, g = duna.getContext("2d");
        if (duna.width !== W) { duna.width = W; duna.height = Math.round(64 * e); mascara = null; }
        const y = c.areia * hh - 64 * .54;
        g.globalCompositeOperation = "copy"; g.drawImage(canvas, 0, Math.min(H - duna.height, (c.areia * hh + 6) * e), W, duna.height, 0, 0, W, duna.height);
        g.globalCompositeOperation = "destination-in"; g.drawImage(contorno(W, duna.height), 0, 0);
        duna.style.transform = `translate3d(0,${y.toFixed(1)}px,0)`;
      }
    }
    if (!frente) return;
    veu.style.opacity = (ss(.05, 1, c.fundo) * .50).toFixed(3);
    const a = u - PUXA - .06, D = larg / 1200;
    for (const g of graos) {
      const i = g.b ? a - .15 - g.e * .75 : a - g.e * .10, vida = g.b ? 1.1 : 1.25;
      if (i < 0 || i > vida) { if (g.on) { g.on = 0; g.el.style.opacity = 0; } continue; }
      g.on = 1;
      const y0 = g.b ? -4.9 + g.e * 2.6 : FUNDO + .05 + g.c * .75, p = c.naTela([CX + (g.a * 2 - 1) * c.fx * 4.6 * .93, y0 + i * (g.b ? .7 + g.c : .28 * (1 - i * .4)), Z0_]), e = g.b ? (.12 + .30 * g.c ** 2) : (1.5 + 2.1 * (1 - Math.exp(-i * 3))) * (.7 + .6 * g.c) * Math.max(D, .55);
      g.el.style.transform = `translate3d(${(p[0] * larg).toFixed(1)}px,${(p[1] * hh).toFixed(1)}px,0) scale(${e.toFixed(3)}) rotate(${(g.a * 360 + i * 20 * (g.c - .5)).toFixed(0)}deg)`;
      g.el.style.opacity = ((g.b ? .8 : .72) * ss(0, .07, i) * (1 - ss(vida * .3, vida, i))).toFixed(3);
    }
  }
  const Z0_ = 2.25;
  function termina() {
    if (!raiz.classList.contains("pesca") && !frente) return;
    raiz.classList.remove("pesca", "solta");
    if (placa) placa.style.transform = placa.style.clipPath = "";
    frente?.remove(); veu?.remove(); frente = veu = duna = mascara = null; graos = [];
  }
  const quadro = () => mostra(render(Math.min(u, FIM), t0, r));

  /* ---------- Tamanho e ritmo ---------- */
  function resize() {
    // O teto mantém o custo por quadro baixo em telas de celular; o texto é HTML e continua nítido
    const area = canvas.clientWidth * canvas.clientHeight || 1, d = Math.min(devicePixelRatio || 1, 1.5, Math.sqrt(1.1e6 / area)) * q, w = Math.round(canvas.clientWidth * d), h = Math.round(canvas.clientHeight * d);
    if (w !== W || h !== H) { W = canvas.width = w; H = canvas.height = h; }
    hh = hero.offsetHeight || 1; larg = hero.offsetWidth;
    if (placa) { natural = placa.offsetTop - hero.offsetTop; FINAL = clamp(natural / hh, .4, .95); }
  }
  // Compara a mediana dos quadros com o ritmo da tela (60, 120, 144 Hz) e ajusta a resolução.
  // A troca acontece antes de desenhar: mudar o tamanho depois deixaria um quadro preto.
  function ajusta(ms) {
    amostra.push(ms);
    if (amostra.length < 16) return;
    const o = amostra.sort((a, b) => a - b), med = o[8];
    passo = Math.max(Math.min(passo, o[3]), 1000 / 75);
    amostra = [];
    if (med > passo * 1.22 && q > .4) { q = Math.max(.4, q * (med > passo * 1.8 ? .68 : .84)); resize(); }
  }
  function loop(now) {
    raf = requestAnimationFrame(loop);
    const ms = now - last, dt = Math.min(ms / 1000, .05);
    last = now;
    // Com painel aberto a cena congela: a GPU fica livre para o vidro e as molas
    if (document.body.classList.contains("locked")) { amostra = []; return; }
    if (ms < 120) ajusta(ms);
    t0 += dt;
    if (u < FIM && (u += Math.min(ms / 1000, .09) * vel) >= FIM && q < 1) { q = Math.min(1, q * 1.3); amostra = []; resize(); } // o fundo do mar pesa mais que a cena parada
    r += (clamp(scrollY / hh) - r) * (1 - Math.exp(-dt * 9));
    mx += (tx - mx) * Math.min(dt * 3, 1); my += (ty - my) * Math.min(dt * 3, 1);
    ax += (lxp - ax) * Math.min(dt * 5, 1); ay += (lyp - ay) * Math.min(dt * 5, 1); lz += (lzAlvo - lz) * Math.min(dt * 2, 1);
    quadro();
  }
  function play(on) {
    cancelAnimationFrame(raf); raf = 0;
    if (on && !still && visivel && !document.hidden) { last = performance.now(); amostra = []; raf = requestAnimationFrame(loop); }
  }

  const src = { tela: [TELA_V, TELA_F], peca: [PECA_V, PECA_F], part: [PART_V, PART_F], peixe: [PEIXE_V, PEIXE_F], barco: [BARCO_V, BARCO_F], reflexo: [BARCO_V, REFLEXO_F], linha: [LINHA_V, LINHA_F], ponto: [PONTO_V, PONTO_F] };
  const inicia = async () => {
    const raw = Object.entries(src).map(([k, a]) => [k, prog(...a)]);
    const [, , , , , , , , isca, fundo, peixe, barco] = await Promise.all([
      texture(0, "ondas.webp"), texture(1, "ruido.webp"), texture(2, "peixe-cor.webp"), texture(3, "peixe-relevo.webp"),
      texture(4, "foto.webp"), texture(5, "foto-mascara.webp"), texture(6, "assets/marca/logotipo-branco.webp"), texture(7, "areia.webp"),
      mesh("isca.json", [], true), mesh("fundo.json", [], true), mesh("peixe.json", [3, 3, 4, 2]), mesh("barco.json", [], true),
    ]);
    raw.forEach(([k, p]) => (P[k] = ready(p)));
    M = { isca, fundo, peixe, barco };
    resize();
    // Aquece os shaders antes de aparecer e mede o aparelho para já começar na resolução certa
    for (const a of [2.6, 1.3]) render(a, t0);
    const px = new Uint8Array(4), espera = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); espera();
    const m0 = performance.now(); render(1.5, t0); espera(); const custo = performance.now() - m0;
    if (custo > 13) { q = clamp(Math.sqrt(13 / custo), .4, 1); resize(); }
    if (raiz.classList.contains("pesca") && !raiz.classList.contains("solta") && placa && scrollY < hh * .3) { window.PESCANDO = true; u = 0; montaFrente(); }
    quadro();
    canvas.classList.add("on");
    hero.classList.add("viva");
    new ResizeObserver(() => { resize(); quadro(); }).observe(canvas);
    // Fora da tela, zero trabalho: o resto da página rola sem a cena
    new IntersectionObserver((es) => { visivel = es[es.length - 1].isIntersecting; if (!visivel && u < FIM) { u = FIM; termina(); } play(visivel); }).observe(canvas);
    const luz = (e) => { lxp = e.clientX / innerWidth * 2 - 1; lyp = 1 - e.clientY / innerHeight * 2; lzAlvo = 1; };
    addEventListener("pointermove", luz, { passive: true });
    addEventListener("pointerdown", luz, { passive: true });
    addEventListener("touchmove", (e) => luz(e.touches[0]), { passive: true });
    addEventListener("touchend", () => { lzAlvo = 0; }, { passive: true });
    if (matchMedia("(hover: hover)").matches) addEventListener("pointermove", (e) => { tx = e.clientX / innerWidth * 2 - 1; ty = 1 - e.clientY / innerHeight * 2; }, { passive: true });
    // Quem tem pressa não espera: rolar ou teclar acelera; ir direto aos produtos encerra
    for (const ev of ["wheel", "touchmove", "scroll", "keydown"]) addEventListener(ev, () => { if (u < FIM) vel = 5; }, { passive: true });
    addEventListener("click", (e) => { if (u < FIM && e.target.closest?.('a[href$="#produtos"]')) { u = FIM; quadro(); } }, true);
    document.addEventListener("visibilitychange", () => play(!document.hidden));
    play(true);
  };
  const solta = (e) => { console.error(e); u = FIM; window.PESCANDO = false; window.SOLTA?.(); };
  const comeca = () => (window.requestIdleCallback || setTimeout)(() => inicia().catch(solta), { timeout: 250 });
  const foto_ = hero.querySelector(".foto-base");
  if (!foto_ || foto_.complete) comeca(); else { foto_.addEventListener("load", comeca, { once: true }); foto_.addEventListener("error", comeca, { once: true }); }
  canvas.addEventListener("webglcontextlost", () => { play(false); u = FIM; termina(); canvas.classList.remove("on"); hero.classList.remove("viva"); });

  // Para testes: congela e desenha um instante da abertura
  window.CENA = { FIM, quadro(u_, t, w, h) { play(false); if (w) { W = canvas.width = w; H = canvas.height = h; } if (!w) { q = 1; resize(); } u = u_; t0 = t ?? t0; if (u < FIM) { raiz.classList.add("pesca"); if (!frente) montaFrente(); } quadro(); return w ? canvas.toDataURL("image/png") : 0; } };
})();
