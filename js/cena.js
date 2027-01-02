/* Caieiras Pesca: cena 3D da abertura (WebGL2, sem bibliotecas).
   Enquadramento meio dentro, meio fora d'água: a foto em cima, o peixe embaixo.
   Só existe na abertura, começa depois que a página carregou e para quando sai da tela. */
(function () {
  "use strict";
  const canvas = document.getElementById("cena");
  if (!canvas || navigator.connection?.saveData) return;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const gl = canvas.getContext("webgl2", { antialias: (devicePixelRatio || 1) < 1.5, alpha: false, powerPreference: "high-performance" });
  if (!gl) return;
  const V = "?v=20270104";

  /* ---------- Shaders ---------- */
  const COMMON = `#version 300 es
precision highp float;
uniform mat4 uVP; uniform vec3 uCam,uSun,uF; uniform vec4 uLuz; uniform float uT;
uniform sampler2D uOndas,uRuido;
const vec3 K=vec3(.17,.062,.046);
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
vec3 ceu(vec3 rd){return mix(vec3(.50,.66,.86),vec3(.06,.17,.50),smoothstep(0.,.7,rd.y))+vec3(1.,.95,.8)*(pow(max(dot(rd,uSun),0.),30.)*.8+pow(max(dot(rd,uSun),0.),900.)*9.);}
`;
  const TELA_V = `#version 300 es
out vec2 vN;void main(){vN=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.;gl_Position=vec4(vN,1.,1.);}`;
  const TELA_F = COMMON + `
in vec2 vN;out vec4 o;
uniform vec3 uR,uU;uniform vec4 uLente;uniform float uPx;
float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
uniform sampler2D uFoto,uMasc;uniform vec4 uQuadro;uniform float uSemGarca;
/* Foto viva: nuvens correm devagar, a água ondula em perspectiva e a garça fica parada */
vec3 foto(vec2 n){
  vec2 u=uQuadro.xy+vec2(n.x,-n.y)*uQuadro.zw;
  const float HZ=.776;
  if(u.y>HZ){
    float d=(u.y-HZ)/(1.-HZ),z=1./(d+.06);
    vec2 w=vec2((u.x-.5)*z*1.5,z*1.1);
    vec2 a=texture(uOndas,w*.17+uT*vec2(.010,.035)).rg-.5,b=texture(uOndas,w*.47-uT*vec2(.022,-.05)).gr-.5;
    vec2 k=(a*.0085+b*.004)*vec2(1.,.75)*smoothstep(0.,.5,d);
    k*=1.-max(texture(uMasc,u).r,texture(uMasc,u+k).r);
    vec3 c=dec(texture(uFoto,clamp(u+k,.002,.998)).rgb);
    if(uSemGarca>.5)c=mix(c,dec(texture(uFoto,vec2(u.x-.30,u.y)+k).rgb),smoothstep(.0,.12,textureLod(uMasc,u,4.).r)); /* no celular o barco ocupa o lugar da garça */
    float g=pow(clamp(a.x+b.y+.40,0.,1.),9.);
    return c*(1.+(a.y+b.x)*.30*smoothstep(0.,.3,d)*(1.-texture(uMasc,u).r))+vec3(.55,.72,1.)*g*.5*smoothstep(.02,.3,d)*(1.-texture(uMasc,u).r);
  }
  float s=smoothstep(.70,.58,u.y);vec2 f=vec2(.022,-.003)*s;
  float p=fract(uT/26.),q=fract(uT/26.+.5);
  return dec(mix(texture(uFoto,clamp(u-f*(p-.5),.002,.998)).rgb,texture(uFoto,clamp(u-f*(q-.5),.002,.998)).rgb,abs(p*2.-1.)));
}
vec3 normal(vec2 p,float t){
  float g=1./(1.+t*.028);
  vec2 s=(texture(uOndas,p/13.+uT*vec2(.012,.006)).rg-.5)*.34
        +(texture(uOndas,p.yx/4.7-uT*vec2(.021,-.017)).gr-.5)*.30
        +(texture(uOndas,p/1.55+uT*vec2(.05,.03)).rg-.5)*.20;
  s+=vec2(.053*cos(p.x*.62+uT*.95)+.021*cos(dot(p,vec2(.35,.8))-uT*1.15),.048*cos(dot(p,vec2(.35,.8))-uT*1.15));
  return normalize(vec3(-s.x*g*1.25,1.,-s.y*g*1.25));}
void main(){
  vec2 v=(vN+uLente.zw)*uLente.xy;
  vec3 rd=normalize(uF+v.x*uR+v.y*uU),ro=uCam;
  float h0=altura(ro.xz+rd.xz*2.),li=lente(uCam+rd);bool sub=li>0.;ro.y=sub?min(ro.y,h0-.02):ro.y;
  vec3 c;float T=900.;
  float t=(abs(rd.y)>1e-4)?(h0-ro.y)/rd.y:-1.;
  if(t>0.&&t<160.)for(int i=0;i<(sub?4:0);i++){t=max((altura(ro.xz+rd.xz*t)-ro.y)/rd.y,0.);if(t>160.)break;}
  if(!sub){
    c=foto(vN);
    /* esmaecer: perto da superfície a foto ganha a cor da água */
    c=mix(c,vec3(.020,.120,.235),smoothstep(.75,.0,ro.y)*.6*smoothstep(.7,-1.,vN.y));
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
      float g=(-25.-ro.y)/min(rd.y,-1e-4);T=g;
      T=min(g,80.);if(g<80.){
        vec3 P=ro+rd*g;float r=texture(uRuido,P.xz/2.1).b,r2=texture(uRuido,P.xz/9.).g,
        dn=sin(P.x*5.+r2*9.+P.z*1.3)*.5+.5;
        s=vec3(.44,.36,.25)*(.45+.35*r+.25*dn*(.4+r2))*(vec3(.13,.24,.30)+vec3(.55,.75,.8)*caustica(P)*.62);}
    }
    vec3 e=exp(-K*T);c=s*e+agua(rd,uCam.y)*(1.-e);
    /* feixes de luz: soma da cáustica borrada ao longo do raio */
    float dz=2.25,z=dz*(.3+.4*h12(gl_FragCoord.xy)),f=0.;
    for(int i=0;i<6;i++){if(z>T)break;vec3 p=ro+rd*z;vec2 q=(p.xz-SOLAGUA.xz/SOLAGUA.y*p.y)/8.5+uT*vec2(.006,.004);
      f+=pow(textureLod(uRuido,q,3.2).r,1.8)*exp(-z*.11+p.y*.062);z+=dz;}
    c+=vec3(.20,.50,.58)*f*.43*(.35+1.4*pow(max(dot(rd,SOLAGUA)*.5+.5,0.),3.));
    /* menisco: fio claro onde a lente corta a água */
    c+=vec3(.5,.55,.5)*(smoothstep(.007,.0,li)*.55+smoothstep(.05,.0,li)*.10);
  }
  float cz=dot(rd,uF);
  vec4 w=uVP*vec4(ro+rd*max(T,0.),1.);gl_FragDepth=clamp(w.z/w.w*.5+.5,0.,1.);
  c*=1.-(sub?.30:.14)*dot(vN*.72,vN*.72);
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

  const MALHA_V = COMMON + `
layout(location=0)in vec3 p;layout(location=1)in vec3 n;layout(location=2)in vec3 cor;layout(location=3)in vec2 uv;
uniform mat4 uM;out vec3 vP,vN,vC;out vec2 vU;
void main(){vec4 w=uM*vec4(p,1.);vN=mat3(uM)*n;
  vP=w.xyz;vC=cor;vU=uv;gl_Position=uVP*w;}`;
  const MALHA_F = COMMON + AR + `
in vec3 vP,vN,vC;in vec2 vU;uniform float uBrilho;out vec4 o;
void main(){
  vec3 n=normalize(vN),rd=normalize(vP-uCam);if(dot(n,rd)>0.)n=-n;
  vec3 a=vC;float esp=uBrilho;
  if(vU.x>=0.){
    float g=texture(uRuido,vec2(vU.x*.16,vU.y*1.7)).b,g2=texture(uRuido,vec2(vU.x*.05,vU.y*.6)).g;
    float j=abs(fract(vU.y*5.)-.5);
    a*=(.50+.75*g)*(.7+.6*g2)*mix(.22,1.,smoothstep(.5,.44,j));esp=.25;
    if(vU.y<.17&&vC.r<.34)a=mix(a,vec3(.58,.40,.06)*(.6+.6*g),.85);}
  if(lente(vP)<0.){if(vP.y<altura(vP.xz)*.5)discard;o=vec4(tom(ar(a,n,rd,normalize(vec3(-.32,.66,.68)),1.,.9,60.,1.2)),1.);return;}
  float l=max(dot(n,SOLAGUA),0.);
  vec3 c=a*(vec3(.12,.28,.40)*(.7+.4*n.y)+vec3(.9,1.,1.)*l*(.55+caustica(vP)*1.1)*exp(vP.y*.05));
  c+=esp*vec3(.8,1.,1.)*pow(max(dot(n,normalize(SOLAGUA-rd)),0.),60.)*(.5+caustica(vP));
  o=vec4(tom(naAgua(c,vP)),1.);}`;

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
  if(lente(vP)>0.)discard;
  if(vP.y<altura(vP.xz)*.5)discard;
  vec3 g=normalize(vN),rd=normalize(vP-uCam);if(dot(g,rd)>0.)g=-g;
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
    vec2 q=vec2((vO.x+2.02)/1.30,1.-(floor(vU.y)+fract(vU.y)*1.08-1.06)/1.62);
    if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.)a=mix(a,vec3(.72,.68,.58),texture(uNome,vec2(q.x,1.-q.y),-.7).a*smoothstep(.12,.34,ru(vO.xy*1.3)*.8+nv*.3)*.9);}
  /* relevo fino a partir da altura b */
  vec3 dx=dFdx(vP),dy=dFdy(vP),r1=cross(dy,g),r2=cross(g,dx);float dt=dot(dx,r1);
  vec3 n=normalize(abs(dt)*g-sign(dt)*(dFdx(b)*r1+dFdy(b)*r2)*.8+g*1e-9);
  float ao=vC.a*vC.a*.55+vC.a*.45;if(vMat==3)ao=ao*.6+.45;
  vec3 c=ar(a,n,rd,normalize(vSol),vS,ao,gl,br);
  /* luz da água dançando no costado */
  if(vMat==0||vMat==6)c+=a*vec3(1.,.95,.8)*caustica(vec3(vP.x*1.3,0.,vP.y*3.+vP.z))*smoothstep(.55,.05,vP.y)*smoothstep(.5,-.2,g.y)*1.3*ao;
  c+=vec3(.35,.42,.5)*smoothstep(.022,.0,abs(vP.y-altura(vP.xz)*.5))*.5*ru(vP.xz*.8+uT*.03);
  o=vec4(tom(c),1.);}`;

  const REFLEXO_F = COMMON + `
in vec3 vP,vN;in vec4 vC;flat in int vMat;out vec4 o;
void main(){if(vP.y>0.||lente(vP)>0.)discard;vec3 n=normalize(vN);
  float v=texture(uRuido,vec2(vP.x*.3,vP.y*1.6-uT*.02)).g;
  o=vec4(tom(vC.rgb*(.22+.30*max(n.z,0.))*(.6+.8*v)+vec3(.008,.025,.055)),smoothstep(-1.1,-.02,vP.y)*.66*(.72+.28*sin(vP.y*46.+vP.x*5.+uT*3.)));}`;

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
in vec3 vP;out vec4 o;void main(){if(lente(vP)<0.){if(vP.y<altura(vP.xz)*.5)discard;o=vec4(.93,.95,1.,.62);return;}vec3 c=naAgua(vec3(.55,.75,.8)*(.6+caustica(vP)*.5),vP);o=vec4(tom(c),.85);}`;

  const PONTO_V = COMMON + `
uniform float uBolha,uPx;uniform vec3 uFonte;uniform vec2 uGota;out float vA;out float vB;out vec3 vW;
float h(float n){return fract(sin(n)*43758.5453);}
void main(){float i=float(gl_VertexID);vec3 r=vec3(h(i*1.3+.7),h(i*2.1+4.),h(i*3.7+9.));vec3 p;float s;
  if(uBolha>1.5){float a=uGota.x-r.z*.16,an=r.x*6.283,f=uGota.y;vec2 h2=vec2(cos(an),sin(an))*(.25+1.1*r.y*r.y)*f;
    p=uFonte+vec3(h2.x*a,(1.3+2.6*h(i*5.3)*(1.-.55*r.y))*f*a-4.9*a*a,h2.y*a);s=(.008+.022*h(i*9.1)*h(i*9.1));vB=2.;vA=step(0.,a)*step(0.,p.y)*.9;
  }else if(uBolha<0.){vec3 B=vec3(11.,9.,11.);p=r*B+vec3(sin(uT*.13+i)*.3,uT*.03,cos(uT*.11+i)*.3);
    vec3 o=uCam-B*.5-vec3(0.,0.,3.);p=o+mod(p-o,B);s=.010+.018*h(i*5.1);vB=0.;
    vA=.34*smoothstep(0.,-.4,p.y)*smoothstep(7.5,4.,distance(p,uCam))*(.5+.5*h(i*7.));
  }else{float L=2.2+1.6*r.y,a=fract(uT/L+r.z);s=(.010+.045*r.x*r.x)*(.7+.5*a);
    p=uFonte+vec3((r.x-.5)*3.2+sin(uT*3.+i)*.05,-2.2+a*3.1,(r.y-.5)*2.6+cos(uT*2.6+i)*.05);
    vB=1.;vA=uBolha*smoothstep(0.,.1,a)*smoothstep(-.02,-.14,p.y);}
  vW=p;gl_Position=uVP*vec4(p,1.);gl_PointSize=min(s*uPx/gl_Position.w,90.);if(vA<.01)gl_PointSize=0.;}`;
  const PONTO_F = COMMON + `
in float vA,vB;in vec3 vW;out vec4 o;void main(){if((lente(vW)<0.)!=(vB>1.5))discard;vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);if(r>1.)discard;
  if(vB>1.5){o=vec4(mix(vec3(.62,.74,.90),vec3(1.),smoothstep(.5,0.,length(q-vec2(-.3,-.35)))),vA*(1.-r*.7));return;}
  if(vB<.5){o=vec4(vec3(.72,.90,.95),vA*(1.-r)*(1.-r));return;}
  vec3 n=vec3(q.x,-q.y,sqrt(1.-r));float e=pow(r,3.)*.75,s=smoothstep(.93,.99,dot(n,normalize(vec3(-.4,.6,.68))));
  o=vec4(mix(vec3(.35,.68,.80),vec3(1.),s+e*.4),vA*(.10+e+s));}`;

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
    return [1, 2, 3].map((j) => { const m0 = (b[j] - p[j]) / ((b[0] - p[0]) || 1) * h, m1 = (n[j] - a[j]) / ((n[0] - a[0]) || 1) * h;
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
  const CX = -2.2, CICLO = 8.2; // centro da cena; duração de uma pescaria completa
  const sun = norm([-.45, .62, -.64]);
  const FOTO = [1320, 1995, .5]; // largura, altura, centro horizontal (a garça)
  const frame = { uSun: sun, uOndas: 0, uRuido: 1, uCor: 2, uRelevo: 3, uFoto: 4, uMasc: 5, uNome: 6 };
  let P = {}, M = {}, W = 0, H = 0, q = 1, mx = 0, my = 0, tx = 0, ty = 0, lz = 0, lzAlvo = 0, lxp = 0, lyp = 0, ax = 0, ay = 0;

  const linha = { vao: gl.createVertexArray(), buf: gl.createBuffer(), d: new Float32Array(48 * 2 * 7) };
  gl.bindVertexArray(linha.vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, linha.buf);
  gl.bufferData(gl.ARRAY_BUFFER, linha.d.byteLength, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 28, 0);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 28, 16);
  const nada = gl.createVertexArray();

  const CARDUME = Array.from({ length: 6 }, (_, i) => { const r = (k) => { const v = Math.sin(i * 12.99 + k * 37.7) * 43758.5; return v - Math.floor(v); };
    return { y: -1.5 - r(1) * 1.9, a: r(2) * .9, r: 3.6 + r(3) * 1.8, k: .5 + r(4) * .35, f: r(5) * 9 }; });

  // s = 0 só a foto, s = 1 metade dentro d'água; r = quanto a abertura já rolou
  function render(s, t, r = 0) {
    const asp = W / H, tall = asp < 1.14;
    const pos = [-2.2 + mx * .3 + Math.sin(t * .23) * .05, mix(1.3, .05, s) - r * .5 + my * .03 + Math.sin(t * .5) * .012, tall ? 7.5 : 6.8];
    const F = [0, 0, -1], R = norm(cross(F, [0, 1, 0])), U = cross(R, F);
    const tan = Math.tan((tall ? 50 : 40) * Math.PI / 360), n = .05, f = 1000;
    const lx = 0, ly = tall ? .31 : .14; // desloca a cena para baixo e deixa o alto para o texto
    const proj = new Float32Array([1 / (tan * asp), 0, 0, 0, 0, 1 / tan, 0, 0, lx, ly, -(f + n) / (f - n), -1, 0, 0, -2 * f * n / (f - n), 0]);
    const view = new Float32Array([R[0], U[0], -F[0], 0, R[1], U[1], -F[1], 0, R[2], U[2], -F[2], 0, -dot(R, pos), -dot(U, pos), dot(F, pos), 1]);
    const dl = norm([0, 1, 2].map((i) => F[i] + R[i] * (ax + lx) * tan * asp + U[i] * (ay + ly) * tan));
    Object.assign(frame, { uLuz: [...dl, lz], uVP: mul(proj, view), uCam: pos, uT: t, uR: R, uU: U, uF: F, uLente: [tan * asp, tan, lx, ly], uTela: [W, H], uPx: H / tan });

    // Foto em "cover", presa embaixo; ao descer ela sobe e aproxima
    const fa = FOTO[0] / FOTO[1], zoom = 1.05 + .06 * s, sobe = (tall ? .15 : .08) * s, fw = Math.min(1, asp / fa) / zoom, fh = Math.min(1, fa / asp) / zoom;
    frame.uQuadro = [clamp(FOTO[2] - (tall ? .12 * s : 0) + mx * .008 + Math.sin(t * .09) * .004, fw / 2, 1 - fw / 2), 1 - fh / 2 - .002 + sobe * fh, fw / 2, fh / 2]; // sobe: a foto sai do caminho enquanto a água chega
    frame.uSemGarca = tall ? 1 : 0;
    gl.viewport(0, 0, W, H);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.ALWAYS);
    use(P.tela);
    gl.bindVertexArray(nada);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.depthFunc(gl.LEQUAL);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    /* ---- Barco e pescaria: um ciclo de CICLO segundos que roda sozinho, sem depender da rolagem ---- */
    const u = t < 0 ? 0 : t % CICLO, hw = tan * asp * pos[2];
    const k = tall ? clamp(hw * .285, .5, .72) : Math.min(.86, hw * .21), ab = Math.min(1, hw / 3.6);
    const BX = CX + (tall ? .24 * hw : Math.min(hw - 2.3, 3.4));
    const fisga = ss(2.15, 2.3, u) * (1 - ss(5.0, 5.5, u)), luta = ss(2.15, 2.3, u) * (1 - ss(3.9, 4.1, u)), ergue = ss(3.75, 4.5, u) * (1 - ss(5.5, 6.2, u));
    const arma = ss(6.5, 6.95, u) * (1 - ss(6.98, 7.16, u)), solta = ss(7.0, 7.16, u) * (1 - ss(7.3, 8.0, u));
    const puxa = luta * (.5 + .5 * Math.sin(u * 7));
    const mar = (x) => .085 * Math.sin(x * .62 + t * .95) + .06 * Math.sin(x * .35 - t * 1.15);
    const yaw = .30 + Math.sin(t * .21) * .05, ar_ = .030 * Math.sin(t * 1.15 + .4) + fisga * .028 + puxa * .016, ro = .045 * Math.sin(t * .95 + 1.3) + luta * .03;
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(ar_), sp = Math.sin(ar_), cr = Math.cos(ro), sr = Math.sin(ro);
    const MB = new Float32Array([cy * cp * k, sp * k, -sy * cp * k, 0, (-cy * sp * cr + sy * sr) * k, cp * cr * k, (sy * sp * cr + cy * sr) * k, 0, (cy * sp * sr + sy * cr) * k, -cp * sr * k, (-sy * sp * sr + cy * cr) * k, 0, BX, mar(BX) * .5 - .05, 0, 1]);
    const noBarco = (v) => [0, 1, 2].map((i) => MB[i] * v[0] + MB[4 + i] * v[1] + MB[8 + i] * v[2] + MB[12 + i]);
    const gira = (v, e, a) => { const c = Math.cos(a), s_ = Math.sin(a), x = v[0] - e[0], y = v[1] - e[1]; return [c * x + s_ * y + e[0], -s_ * x + c * y + e[1], v[2]]; };
    const pose = [.02 + .012 * Math.sin(t * 1.7) + fisga * .17 + puxa * .10 + arma * .14 - solta * .10, -fisga * .10 + .05 * Math.sin(t * .6) - ergue * .12, .015 * Math.sin(t * 1.3) + luta * .16 + puxa * .10 + ergue * .52 + arma * .62 - solta * .16];
    const reta = gira(gira([-3.008, 1.625, .058], [.27, 1], pose[2]), [.33, .45], pose[0]), pontaReta = noBarco(reta);

    // Isca: desce, treme na boca do peixe, sobe com ele e volta no próximo arremesso
    const poco = noBarco([-3.05, 0, .06]), L0 = [poco[0], (tall ? -.80 : -.88) + mar(poco[0]) * .4, poco[2] + .1];
    let lure, tilt = Math.sin(t * .9) * .12, peixe = null;
    const pend = [pontaReta[0] + Math.sin(t * 2) * .03, pontaReta[1] - .42, pontaReta[2]];
    if (u < .9) lure = [L0[0], mix(-.02, L0[1], ss(0, .9, u)), L0[2]];
    else if (u < 6) lure = [L0[0] + Math.sin(t * 1.3) * .03, L0[1] + Math.sin(t * 2.2) * .04, L0[2]];
    else if (u < 7.1) lure = pend;
    else { const f = clamp((u - 7.1) / (CICLO - 7.1)), e = 1 - (1 - f) * (1 - f); lure = [mix(pend[0], L0[0], e) - Math.sin(f * Math.PI) * .25, mix(pend[1], -.02, f * f) + Math.sin(f * Math.PI) * .45, mix(pend[2], L0[2], e)]; }

    // Peixe: ataca, briga perto da câmera, sai da água e entra no barco. Pontos relativos à isca
    if (u > .25 && u < 5.75) {
      const K = tall ? 1.35 : 1.6, dentro = noBarco([-.75, .28, 0]), borda = noBarco([-1.15, .98, .2]);
      const rel = (x, y, z) => [L0[0] + x * ab, L0[1] + y, L0[2] + z];
      const lado = tall ? -1 : 1, rota = [[.25, ...rel(-5.2 * lado, -.30, -2.6)], [1.1, ...rel(-3.1 * lado, -.22, .9)], [1.75, ...rel(-1.25 * lado, -.12, .9)], [2.2, ...rel(-.42 * lado, -.02, .1)],
        [2.65, ...rel(tall ? 1.5 : .75, tall ? .04 : -.16, 1.5)], [3.1, ...rel(tall ? 2.6 : -1.0, tall ? .06 : -.02, 1.7)], [3.5, ...rel(tall ? 1.0 : -.35, -.05, 1.1)], [3.85, ...rel(-.02, .45, .25)], [4.15, L0[0], .42, L0[2]], [4.55, mix(L0[0], borda[0], .45), .98, borda[2] + .1], [5.0, ...borda], [5.45, ...dentro], [5.8, ...dentro]];
      const c = path(rota, u), v = norm(sub(path(rota, u + .06), path(rota, u - .06))), fora = ss(3.75, 4.1, u);
      const alto = norm([pontaReta[0] - c[0] + .12 * Math.sin(u * 9) * fora, pontaReta[1] - c[1], pontaReta[2] - c[2] + .25]);
      const d = norm([0, 1, 2].map((i) => mix(v[i] * (i === 1 ? .6 : 1), alto[i], Math.max(fora * .96, luta * .22))));
      peixe = [aim(c, d, K, Math.sin(u * 5) * .12 * luta + fora * (1.25 + Math.sin(u * 13) * .16)), [u * (luta > .3 || fora > .1 ? 19 : 11), Math.sin(u * 8) * .7 * (luta + fora * .9), 1 + .5 * luta + .4 * fora], fora];
      if (u > 2.17) { lure = c.map((x, i) => x + d[i] * .645 * K * .49); tilt = -1.1; }
    }
    const tr = norm(sub(lure, pontaReta)), forca = .05 + .62 * fisga + .22 * puxa - .1 * solta;
    const loc = [0, 1, 2].map((i) => (MB[i * 4] * tr[0] + MB[i * 4 + 1] * tr[1] + MB[i * 4 + 2] * tr[2]) / k * forca);
    const ponta = noBarco(reta.map((x, i) => x + loc[i]));

    gl.activeTexture(gl.TEXTURE0);
    use(P.reflexo, { uM: MB, uPose: pose, uCurva: loc, uEspelho: 1 });
    // Reflexo com a malha leve: primeiro só a profundidade, depois a cor, para não somar camadas
    gl.colorMask(false, false, false, false); drawLeve(M.barco);
    gl.colorMask(true, true, true, true); gl.enable(gl.BLEND); drawLeve(M.barco); gl.disable(gl.BLEND);
    use(P.barco, { uM: MB, uPose: pose, uCurva: loc, uEspelho: 0 }); draw(M.barco);

    if (pos[1] < .9) {
      use(P.peixe);
      if (peixe) { set({ uM: peixe[0], uNado: peixe[1] }); draw(M.peixe); }
      for (const e of CARDUME) {
        const b = -(t * .11 + e.a) + 1.2;
        set({ uM: aim([pos[0] + Math.cos(b) * e.r, e.y * (tall ? 1.3 : .9) + Math.sin(t * .4 + e.f) * .12, -5 + Math.sin(b) * e.r * .5], [Math.sin(b), .05, -Math.cos(b) * .5], e.k, 0), uNado: [t * 7 + e.f, -.3, 1] });
        draw(M.peixe);
      }
    }
    if (u < 5.4 || u > 6.3) {
      const c2 = Math.cos(tilt), s2 = Math.sin(tilt), e = u > 2.2 && u < 6 ? .85 : 1.05;
      use(P.malha, { uM: new Float32Array([c2 * e, s2 * e, 0, 0, -s2 * e, c2 * e, 0, 0, 0, 0, e, 0, ...lure, 1]), uBrilho: 1.1 });
      draw(M.isca);
      const b = [lure[0] - s2 * .2, lure[1] + c2 * .2, lure[2]], N = 48, pt = [], bar = .22 * (1 - fisga) * (u > 7.1 ? 1.6 : 1);
      for (let i = 0; i <= N; i++) { const w = i / N, g = Math.sin(w * Math.PI) * bar; pt.push([mix(ponta[0], b[0], w) - g * (.45 + .3 * Math.sin(t * .8 + w * 2)), mix(ponta[1], b[1], w), mix(ponta[2], b[2], w) + g * .3]); }
      for (let i = 0, o = 0; i < N; i++) for (const sd of [1, -1]) { const p1 = pt[i], p2 = pt[i + 1]; linha.d.set([...p1, sd, ...p2], o); o += 7; }
      gl.enable(gl.BLEND);
      use(P.linha);
      gl.bindVertexArray(linha.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, linha.buf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, linha.d);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, N * 2);
    }

    // Partículas em suspensão, bolhas e respingos (arremesso e saída do peixe)
    gl.enable(gl.BLEND); gl.depthMask(false);
    gl.bindVertexArray(nada);
    use(P.ponto, { uBolha: -1, uFonte: pos });
    if (pos[1] < .8) {
      gl.drawArrays(gl.POINTS, 0, 220);
      const cruz = ss(.3, .9, s) * (1 - ss(1.6, 3.4, t)) * .9 + .1;
      set({ uBolha: cruz, uFonte: [pos[0], pos[1] - .2, pos[2] - 3] });
      gl.drawArrays(gl.POINTS, 0, cruz > .15 ? 150 : 24);
      if (luta > .02) { set({ uBolha: luta * .8, uFonte: [lure[0], lure[1] + 1.5, lure[2]] }); gl.drawArrays(gl.POINTS, 0, 80); }
    }
    for (const [q0, forte, n_] of [[0, .55, 60], [3.92, 1, 190]]) {
      const a = u - q0;
      if (a > 0 && a < 1.1 && (q0 || t > CICLO)) { set({ uBolha: 2, uFonte: [L0[0], 0, L0[2]], uGota: [a, forte] }); gl.drawArrays(gl.POINTS, 0, n_); }
    }
    gl.depthMask(true);
  }

  /* ---------- Rolagem, tamanho e ritmo ---------- */
  // A câmera desce sozinha até a linha d'água (desce) e a rolagem aprofunda um pouco (r)
  const hero = canvas.parentElement;
  let s = 0, r = 0, t0 = 0, last = 0, raf = 0, passo = 1000 / 60, amostra = [], visivel = true, hh = 1, desce = 0;
  function resize() {
    // O teto de 1,6 mantém o custo por quadro baixo em telas de celular; o texto é HTML e continua nítido
    const area = canvas.clientWidth * canvas.clientHeight || 1, d = Math.min(devicePixelRatio || 1, 1.5, Math.sqrt(1.1e6 / area)) * q, w = Math.round(canvas.clientWidth * d), h = Math.round(canvas.clientHeight * d);
    if (w !== W || h !== H) { W = canvas.width = w; H = canvas.height = h; }
    hh = hero.offsetHeight || 1;
  }
  // Compara a mediana dos quadros com o ritmo da tela (60, 120, 144 Hz) e ajusta a resolução.
  // A troca acontece antes de desenhar: mudar o tamanho depois deixaria um quadro preto.
  function ajusta(ms) {
    amostra.push(ms);
    if (amostra.length < 24) return;
    const o = amostra.sort((a, b) => a - b), med = o[12];
    passo = Math.max(Math.min(passo, o[4]), 1000 / 75);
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
    desce = Math.min(desce + dt / 1.9, 1);
    s = ss(0, 1, desce);
    r += (clamp(scrollY / hh) - r) * (1 - Math.exp(-dt * 9));
    mx += (tx - mx) * Math.min(dt * 3, 1); my += (ty - my) * Math.min(dt * 3, 1);
    ax += (lxp - ax) * Math.min(dt * 5, 1); ay += (lyp - ay) * Math.min(dt * 5, 1); lz += (lzAlvo - lz) * Math.min(dt * 2, 1);
    render(s, Math.max(t0 - .7, 0), r);
  }
  function play(on) {
    cancelAnimationFrame(raf); raf = 0;
    if (on && !still && visivel && !document.hidden) { last = performance.now(); amostra = []; raf = requestAnimationFrame(loop); }
  }

  const src = { tela: [TELA_V, TELA_F], malha: [MALHA_V, MALHA_F], peixe: [PEIXE_V, PEIXE_F], barco: [BARCO_V, BARCO_F], reflexo: [BARCO_V, REFLEXO_F], linha: [LINHA_V, LINHA_F], ponto: [PONTO_V, PONTO_F] };
  const inicia = async () => {
    const raw = Object.entries(src).map(([k, a]) => [k, prog(...a)]);
    const [, , , , , , , isca, peixe, barco] = await Promise.all([
      texture(0, "ondas.webp"), texture(1, "ruido.webp"), texture(2, "peixe-cor.webp"), texture(3, "peixe-relevo.webp"),
      texture(4, "foto.webp"), texture(5, "foto-mascara.webp"), texture(6, "assets/marca/logotipo-branco.webp"),
      mesh("isca.json", [3, 3, 3, 2]), mesh("peixe.json", [3, 3, 4, 2]), mesh("barco.json", [], true),
    ]);
    raw.forEach(([k, p]) => (P[k] = ready(p)));
    M = { isca, peixe, barco };
    resize();
    if (still) { desce = s = 1; t0 = 4.9; }
    render(s, Math.max(t0 - .7, 0));
    canvas.classList.add("on");
    hero.classList.add("viva");
    new ResizeObserver(() => { resize(); render(s, Math.max(t0 - .7, 0), r); }).observe(canvas);
    // Fora da tela, zero trabalho: o resto da página rola sem a cena
    new IntersectionObserver((es) => { visivel = es[es.length - 1].isIntersecting; play(visivel); }).observe(canvas);
    const luz = (e) => { lxp = e.clientX / innerWidth * 2 - 1; lyp = 1 - e.clientY / innerHeight * 2; lzAlvo = 1; };
    addEventListener("pointermove", luz, { passive: true });
    addEventListener("pointerdown", luz, { passive: true });
    addEventListener("touchmove", (e) => luz(e.touches[0]), { passive: true });
    addEventListener("touchend", () => { lzAlvo = 0; }, { passive: true });
    if (matchMedia("(hover: hover)").matches) addEventListener("pointermove", (e) => { tx = e.clientX / innerWidth * 2 - 1; ty = 1 - e.clientY / innerHeight * 2; }, { passive: true });
    document.addEventListener("visibilitychange", () => play(!document.hidden));
    play(true);
  };
  const depois = () => (window.requestIdleCallback || setTimeout)(() => inicia().catch((e) => console.error(e)), { timeout: 1500 });
  if (document.readyState === "complete") depois(); else addEventListener("load", depois, { once: true });
  canvas.addEventListener("webglcontextlost", () => { play(false); canvas.classList.remove("on"); hero.classList.remove("viva"); });

  // Para testes: congela e desenha um instante
  window.CENA = { quadro(ss_, t, w, h) { play(false); if (w) { W = canvas.width = w; H = canvas.height = h; } s = ss_; render(ss_, t); return canvas.toDataURL("image/png"); } };
})();
