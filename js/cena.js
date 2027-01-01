/* Caieiras Pesca: cena 3D do fundo (WebGL2, sem bibliotecas).
   Um shader de tela cheia desenha a foto do topo (com a água viva) e o mar por dentro;
   casco, isca e peixes são malhas de assets/cena/. A rolagem da página move a câmera:
   s = 0..1  mergulho (seção .hero)      s = 1..2  descida até a areia (resto da página) */
(function () {
  "use strict";
  const canvas = document.getElementById("cena");
  if (!canvas) return;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: false, powerPreference: "high-performance" });
  if (!gl) return;
  const V = "?v=20270102";
  const home = document.body.dataset.page === "home";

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
  return swell(q.xz)+(textureLod(uOndas,q.xz/13.+uT*vec2(.012,.006),0.).b-.5)*.34+.020*sin(q.x*5.3+uT*1.7+sin(q.x*2.1-uT))+.008*sin(q.x*11.-uT*2.3)-q.y;}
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
uniform sampler2D uFoto,uMasc;uniform vec4 uQuadro;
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
  if(t>0.&&t<160.)for(int i=0;i<4;i++){t=max((altura(ro.xz+rd.xz*t)-ro.y)/rd.y,0.);if(t>160.)break;}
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
    float dz=1.15,z=dz*(.3+.4*h12(gl_FragCoord.xy)),f=0.;
    for(int i=0;i<12;i++){if(z>T)break;vec3 p=ro+rd*z;vec2 q=(p.xz-SOLAGUA.xz/SOLAGUA.y*p.y)/8.5+uT*vec2(.006,.004);
      f+=pow(textureLod(uRuido,q,3.2).r,1.8)*exp(-z*.11+p.y*.062);z+=dz;}
    c+=vec3(.20,.50,.58)*f*.22*(.35+1.4*pow(max(dot(rd,SOLAGUA)*.5+.5,0.),3.));
    /* menisco: fio claro onde a lente corta a água */
    c+=vec3(.5,.55,.5)*(smoothstep(.007,.0,li)*.55+smoothstep(.05,.0,li)*.10);
  }
  float cz=dot(rd,uF);
  vec4 w=uVP*vec4(ro+rd*max(T,0.),1.);gl_FragDepth=clamp(w.z/w.w*.5+.5,0.,1.);
  c*=1.-(sub?.30:.14)*dot(vN*.72,vN*.72);
  if(!sub){o=vec4(pow(max(c,0.),vec3(1./2.2))+(h12(gl_FragCoord.xy+fract(uT)*9.)-.5)/90.,1.);return;}
  o=vec4(tom(c)+(h12(gl_FragCoord.xy)-.5)/160.,1.);}`;

  const MALHA_V = COMMON + `
layout(location=0)in vec3 p;layout(location=1)in vec3 n;layout(location=2)in vec3 cor;layout(location=3)in vec2 uv;
uniform mat4 uM;out vec3 vP,vN,vC;out vec2 vU;
void main(){vec4 w=uM*vec4(p,1.);vN=mat3(uM)*n;
  vP=w.xyz;vC=cor;vU=uv;gl_Position=uVP*w;}`;
  const MALHA_F = COMMON + `
in vec3 vP,vN,vC;in vec2 vU;uniform float uBrilho;out vec4 o;
void main(){
  vec3 n=normalize(vN),rd=normalize(vP-uCam);if(dot(n,rd)>0.)n=-n;
  vec3 a=vC;float esp=uBrilho;
  if(vU.x>=0.){
    float g=texture(uRuido,vec2(vU.x*.16,vU.y*1.7)).b,g2=texture(uRuido,vec2(vU.x*.05,vU.y*.6)).g;
    float j=abs(fract(vU.y*5.)-.5);
    a*=(.50+.75*g)*(.7+.6*g2)*mix(.22,1.,smoothstep(.5,.44,j));esp=.25;
    if(vU.y<.17&&vC.r<.34)a=mix(a,vec3(.58,.40,.06)*(.6+.6*g),.85);}
  float l=max(dot(n,SOLAGUA),0.);
  vec3 c=a*(vec3(.12,.28,.40)*(.7+.4*n.y)+vec3(.9,1.,1.)*l*(.55+caustica(vP)*1.1)*exp(vP.y*.05));
  c+=esp*vec3(.8,1.,1.)*pow(max(dot(n,normalize(SOLAGUA-rd)),0.),60.)*(.5+caustica(vP));
  if(vP.y>altura(vP.xz)+.02||lente(vP)<0.)discard;
  o=vec4(tom(naAgua(c,vP)),1.);}`;

  const PEIXE_V = COMMON + `
layout(location=0)in vec3 p;layout(location=1)in vec3 n;layout(location=2)in vec4 t;layout(location=3)in vec2 uv;
uniform mat4 uM;uniform vec3 uNado;out vec3 vP,vN,vT,vB;out vec2 vU;
void main(){
  float u=clamp(.5+p.z/.645,0.,1.),k=6.2,a=uNado.z*(.010+.085*u*u),f=u*k-uNado.x;
  vec3 q=p;q.x+=sin(f)*a+uNado.y*(u-.35)*(u-.35)*.22;
  float dx=(cos(f)*k*a+sin(f)*uNado.z*.17*u+uNado.y*(u-.35)*.44)/.645;
  vec3 m=normalize(vec3(n.x,n.y,n.z-dx*n.x)),s=normalize(vec3(t.x+dx*t.z,t.y,t.z));
  vec4 w=uM*vec4(q,1.);vP=w.xyz;vN=mat3(uM)*m;vT=mat3(uM)*s;vB=cross(vN,vT)*t.w;vU=uv;gl_Position=uVP*w;}`;
  const PEIXE_F = COMMON + `
in vec3 vP,vN,vT,vB;in vec2 vU;uniform sampler2D uCor,uRelevo;out vec4 o;
void main(){
  if(lente(vP)<0.)discard;
  vec3 m=texture(uRelevo,vU).rgb*2.-1.;
  vec3 n=normalize(normalize(vT)*m.x*1.3+normalize(vB)*m.y*1.3+normalize(vN)*m.z),rd=normalize(vP-uCam);
  vec3 g=normalize(vN);if(dot(g,rd)>0.&&dot(n,rd)>.3)n=reflect(n,g);
  vec3 a=dec(texture(uCor,vU).rgb);float l=dot(a,vec3(.33));
  a=mix(a*2.3+vec3(.020,.017,.006),vec3(.74,.80,.80)*smoothstep(.0,.26,l)*1.45,.58);a+=vec3(.20,.125,.018)*smoothstep(.055,.0,l)*(.35+.65*abs(vU.x-.3)*2.2);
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
in vec3 vP;out vec4 o;void main(){if(vP.y>altura(vP.xz)||lente(vP)<0.)discard;vec3 c=naAgua(vec3(.55,.75,.8)*(.6+caustica(vP)*.5),vP);o=vec4(tom(c),.85);}`;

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
    img.src = "assets/cena/" + file + V;
    await img.decode();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    const an = gl.getExtension("EXT_texture_filter_anisotropic");
    if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4);
  }
  async function mesh(file, sizes) {
    const r = await fetch("assets/cena/" + file + V);
    if (!r.ok) throw new Error(file);
    /* Malha em base64 dentro de JSON: há hospedagem que recusa .bin. */
    const b = Uint8Array.from(atob((await r.json()).b64), (c) => c.charCodeAt(0)).buffer, [nv, ni] = new Uint32Array(b, 0, 2), st = sizes.reduce((a, c) => a + c) * 4;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(b, 8, nv * st), gl.STATIC_DRAW);
    let o = 0;
    sizes.forEach((s, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, s, gl.FLOAT, false, st, o); o += s * 4; });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(b, 8 + nv * st, ni * 2), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { vao, n: ni };
  }
  const draw = (m) => { gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0); };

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
  // Curva suave por pontos [s, x, y, z...]
  function path(k, s) {
    let i = 0;
    while (i < k.length - 2 && s > k[i + 1][0]) i++;
    const a = k[i], b = k[i + 1], p = k[i - 1] || a, n = k[i + 2] || b, d = b[0] - a[0], t = clamp((s - a[0]) / d);
    return a.slice(1).map((_, j) => {
      const q = j + 1, m0 = p === a ? 0 : (b[q] - p[q]) / (b[0] - p[0]) * d, m1 = n === b ? 0 : (n[q] - a[q]) / (n[0] - a[0]) * d, t2 = t * t, t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * a[q] + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * b[q] + (t3 - t2) * m1;
    });
  }
  // Matriz de um objeto que olha na direção d (-z local)
  function aim(p, d, k, roll = 0) {
    const z = norm(d).map((v) => -v); let x = norm(cross([0, 1, 0], z)), y = cross(z, x);
    const c = Math.cos(roll), s = Math.sin(roll);
    [x, y] = [x.map((v, i) => v * c + y[i] * s), y.map((v, i) => v * c - x[i] * s)];
    return new Float32Array([...x.map((v) => v * k), 0, ...y.map((v) => v * k), 0, ...z.map((v) => v * k), 0, ...p, 1]);
  }

  /* ---------- Roteiro ---------- */
  const ISCA = [-3.38, -2.3, 0];
  const CAM = [ // s, posição, alvo
    [0, -2.2, 1.5, 7.4, -2.2, 1.5, 0],
    [.14, -2.2, .85, 7.2, -2.2, .85, 0],
    [.28, -2.2, .05, 6.8, -2.2, .05, 0],
    [.42, -2.3, -.85, 6.0, -2.3, -.55, 0],
    [.58, -2.9, -2.15, 4.3, -3.0, -2.0, 0],
    [.80, -2.85, -2.42, 2.9, -2.85, -2.38, 0],
    [1, -3.1, -3.9, 3.6, -3.3, -4.4, 0],
    [2, -3, -23.4, 4, -3, -23.9, -2],
  ];
  const PEIXE = [ // s, centro do peixe
    [.40, 3.6, -4.6, -8], [.56, .9, -3.2, -3.6], [.68, -1.35, -2.55, -.9], [.77, -2.42, -2.36, -.05], [.84, -2.75, -2.42, .15], [.93, -5.2, -3.6, -.6], [1.04, -10, -6, -3],
  ];
  const LEN = .645;
  const sun = norm([-.45, .62, -.64]);
  const FOTO = [1320, 1995, .5]; // largura, altura, centro horizontal (a garça)
  const frame = { uSun: sun, uOndas: 0, uRuido: 1, uCor: 2, uRelevo: 3, uFoto: 4, uMasc: 5 };
  let P = {}, M = {}, W = 0, H = 0, q = 1, mx = 0, my = 0, tx = 0, ty = 0, lz = 0, lzAlvo = 0, lxp = 0, lyp = 0, ax = 0, ay = 0, fundo = 0;

  const linha = { vao: gl.createVertexArray(), buf: gl.createBuffer(), d: new Float32Array(48 * 2 * 7) };
  gl.bindVertexArray(linha.vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, linha.buf);
  gl.bufferData(gl.ARRAY_BUFFER, linha.d.byteLength, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 28, 0);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 28, 16);
  const nada = gl.createVertexArray();

  const CARDUMES = [[-8, 9], [-13, 8], [-19, 7]].flatMap(([y, n], c) =>
    Array.from({ length: n }, (_, i) => { const r = (k) => { const v = Math.sin(i * 12.99 + c * 78.2 + k * 37.7) * 43758.5; return v - Math.floor(v); };
      return { y: y + r(1) * 2.2, c, a: r(2) * .95, r: 5.2 + r(3) * 2.6, k: .55 + r(4) * .5, f: r(5) * 9 }; }));

  function render(s, t) {
    const asp = W / H, tall = asp < .9;
    let c = path(CAM, s);
    const calm = 1 - ss(.9, 1, s) * .5;
    const pos = [c[0] + mx * .35 * calm + Math.sin(t * .23) * .05, c[1] + my * .12 * calm + Math.sin(t * .5) * .03, c[2]];
    if (tall) pos[2] += mix(3.1, 1.3, ss(.3, .75, s));
    const F = norm(sub(c.slice(3), pos)), R = norm(cross(F, [0, 1, 0])), U = cross(R, F);
    const tan = Math.tan((tall ? 50 : 40) * Math.PI / 360), n = .05, f = 1000;
    // deslocamento de lente: abre espaço para o texto sem entortar a perspectiva
    const lx = tall ? 0 : -(.26 * ss(.45, .7, s) * (1 - ss(.92, 1.05, s))), ly = tall ? -.30 * ss(.45, .7, s) * (1 - ss(.92, 1.05, s)) : 0;
    const proj = new Float32Array([1 / (tan * asp), 0, 0, 0, 0, 1 / tan, 0, 0, lx, ly, -(f + n) / (f - n), -1, 0, 0, -2 * f * n / (f - n), 0]);
    const view = new Float32Array([R[0], U[0], -F[0], 0, R[1], U[1], -F[1], 0, R[2], U[2], -F[2], 0, -dot(R, pos), -dot(U, pos), dot(F, pos), 1]);
    const dl = norm([0, 1, 2].map((i) => F[i] + R[i] * (ax + lx) * tan * asp + U[i] * (ay + ly) * tan));
    fundo = pos[1];
    Object.assign(frame, { uLuz: [...dl, lz], uVP: mul(proj, view), uCam: pos, uT: t, uR: R, uU: U, uF: F, uLente: [tan * asp, tan, lx, ly], uTela: [W, H], uPx: H / tan });

    // Foto em "cover", presa embaixo; ao descer ela sobe e aproxima
    const fa = FOTO[0] / FOTO[1], zoom = 1.05 + .10 * ss(0, .34, s), fw = Math.min(1, asp / fa) / zoom, fh = Math.min(1, fa / asp) / zoom;
    frame.uQuadro = [clamp(FOTO[2] + mx * .008 + Math.sin(t * .09) * .004, fw / 2, 1 - fw / 2), 1 - fh / 2 - my * .004 * (1 - fh) - .002, fw / 2, fh / 2];
    gl.viewport(0, 0, W, H);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.ALWAYS);
    use(P.tela);
    gl.bindVertexArray(nada);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.depthFunc(gl.LEQUAL);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    // Barco acompanha as mesmas ondas do shader
    const sw = .085 * Math.sin(t * .95) + .06 * Math.sin(-t * 1.15), ro = .030 * Math.sin(t * .95 + 1.3), pi = .035 * Math.sin(t * 1.15 + .4);
    const cr = Math.cos(ro), sr = Math.sin(ro), cp = Math.cos(pi), sp = Math.sin(pi);
    const MB = new Float32Array([cr, sr, 0, 0, -sr * cp, cr * cp, sp, 0, sr * sp, -cr * sp, cp, 0, 0, sw, 0, 1]);
    const onBoat = (v) => [0, 1, 2].map((i) => MB[i] * v[0] + MB[4 + i] * v[1] + MB[8 + i] * v[2] + MB[12 + i]);
    if (pos[1] < .8 && s < .95) {
      use(P.malha, { uM: MB, uBrilho: .1 });
      draw(M.barco);
    }

    // Peixe grande: persegue a isca e, depois do mergulho, ronda a câmera
    const K = 2.35;
    const fishes = [];
    let lure = [ISCA[0] + Math.sin(t * .7) * .05, ISCA[1] + sw * .6 + Math.sin(t * 1.1) * .05, ISCA[2]], tilt = Math.sin(t * .7) * .12;
    if (s > .38 && s < 1.04) {
      const fp = path(PEIXE, s), d = norm(sub(path(PEIXE, s + .03), path(PEIXE, s - .03)));
      const calmY = 1 - ss(.7, .77, s) * (1 - ss(.84, .9, s));
      fp[1] += Math.sin(t * .8) * .07 * calmY;
      const dir = norm([d[0], d[1] * .6, d[2]]);
      fishes.push([aim(fp, dir, K, Math.sin(t * .6) * .05), [t * 5.2 + s * 46, Math.sin(s * 30) * .5, 1]]);
      const bite = ss(.772, .80, s);
      const mouth = fp.map((v, i) => v + dir[i] * LEN * K * .49);
      mouth[1] -= .05;
      lure = lure.map((v, i) => mix(v, mouth[i], bite));
      tilt += bite * -1.1;
    }
    if (s > 1.02) {
      const a = t * .16 + s * 2.4, r = 5.4;
      const p = [pos[0] + Math.cos(a) * r, pos[1] - .5 + Math.sin(t * .21) * .7, pos[2] - 7.2 + Math.sin(a) * 3.4];
      fishes.push([aim(p, [-Math.sin(a) * r, .1, Math.cos(a) * 3.4], K, 0), [t * 3.4, -.5, .8]]);
    }
    if (s > .9) for (const e of CARDUMES) {
      if (Math.abs(e.y - pos[1]) > 7) continue;
      const a = (e.c % 2 ? -1 : 1) * (t * .13 + e.a) + e.c * 2.1, w = e.c % 2 ? -1 : 1;
      const p = [pos[0] + Math.cos(a) * e.r, Math.max(e.y + Math.sin(t * .4 + e.f) * .25, -24.4), pos[2] - 7 + Math.sin(a) * e.r * .6];
      fishes.push([aim(p, [-Math.sin(a) * w, .05, Math.cos(a) * .6 * w], e.k, 0), [t * 7 + e.f, -.3, 1]]);
    }
    if (fishes.length) {
      use(P.peixe);
      for (const [m, nado] of fishes) { set({ uM: m, uNado: nado }); draw(M.peixe); }
    }

    if (s < 1.03) {
      const c2 = Math.cos(tilt), s2 = Math.sin(tilt), k = 1.25;
      use(P.malha, { uM: new Float32Array([c2 * k, s2 * k, 0, 0, -s2 * k, c2 * k, 0, 0, 0, 0, k, 0, ...lure, 1]), uBrilho: 1.1 });
      draw(M.isca);
      // Linha: da ponta da vara até a isca, com barriga que some quando o peixe puxa
      const a = onBoat([-3.35, 1.91, 0]), b = [lure[0] - s2 * .2, lure[1] + c2 * .2, lure[2]], bar = .16 * (1 - ss(.77, .82, s)), N = 48, pt = [];
      for (let i = 0; i <= N; i++) { const u = i / N, g = Math.sin(u * Math.PI) * bar; pt.push([mix(a[0], b[0], u) - g * Math.sin(t * .6 + u * 2) * .5 - g * .5, mix(a[1], b[1], u), mix(a[2], b[2], u) + g * .3]); }
      for (let i = 0, o = 0; i < N; i++) for (const sd of [1, -1]) { const p1 = pt[i], p2 = pt[i + 1]; linha.d.set([...p1, sd, ...p2], o); o += 7; }
      gl.enable(gl.BLEND);
      use(P.linha);
      gl.bindVertexArray(linha.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, linha.buf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, linha.d);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, N * 2);
    }

    // Partículas em suspensão e bolhas (na travessia da superfície e na fisgada)
    if (pos[1] < .8) {
      gl.enable(gl.BLEND); gl.depthMask(false);
      gl.bindVertexArray(nada);
      use(P.ponto, { uBolha: -1, uFonte: pos });
      gl.drawArrays(gl.POINTS, 0, 420);
      const cruz = ss(.27, .33, s) * (1 - ss(.44, .60, s)), fis = ss(.765, .79, s) * (1 - ss(.90, 1, s));
      if (cruz > .01) { set({ uBolha: cruz, uFonte: [pos[0], pos[1] + .6, pos[2] - 2.1] }); gl.drawArrays(gl.POINTS, 0, 150); }
      if (fis > .01) { set({ uBolha: fis * .8, uFonte: [lure[0] + .3, lure[1] + 1.6, lure[2]] }); gl.drawArrays(gl.POINTS, 0, 70); }
      gl.depthMask(true);
    }
  }

  /* ---------- Rolagem, tamanho e ritmo ---------- */
  const hero = document.querySelector(".hero");
  let alvo = 0, s = 0, t0 = 0, last = 0, raf = 0, slow = 0, cnt = 0, acc = 0;
  function measure() {
    const y = scrollY, vh = innerHeight, hh = hero ? Math.max(hero.offsetHeight - vh, 1) : 0, max = Math.max(document.documentElement.scrollHeight - vh, 1);
    alvo = hero ? (y < hh ? y / hh : 1 + clamp((y - hh) / Math.max(max - hh, 1))) : 1.04 + .96 * clamp(y / max);
  }
  function resize() {
    // O teto de 1,6 mantém o custo por quadro baixo em telas de celular; o texto é HTML e continua nítido
    const area = canvas.clientWidth * canvas.clientHeight || 1, d = Math.min(devicePixelRatio || 1, 1.6, Math.sqrt(1.9e6 / area)) * q, w = Math.round(canvas.clientWidth * d), h = Math.round(canvas.clientHeight * d);
    if (w !== W || h !== H) { W = canvas.width = w; H = canvas.height = h; }
    measure();
  }
  function loop(now) {
    raf = requestAnimationFrame(loop);
    const dt = Math.min((now - last) / 1000, .1);
    last = now;
    if (api.coberta) return;
    t0 += dt;
    s += (alvo - s) * (1 - Math.exp(-dt * 7));
    mx += (tx - mx) * Math.min(dt * 3, 1); my += (ty - my) * Math.min(dt * 3, 1);
    ax += (lxp - ax) * Math.min(dt * 5, 1); ay += (lyp - ay) * Math.min(dt * 5, 1); lz += (lzAlvo - lz) * Math.min(dt * 2, 1);
    render(s, t0);
    // Se o aparelho não acompanha, reduz a resolução em passos
    acc += dt; cnt++;
    if (cnt === 45) { const ms = acc / cnt * 1000; slow = ms > 24 ? slow + 1 : 0; if (slow && q > .5) { q = Math.max(.5, q - .15); resize(); } acc = cnt = 0; }
  }
  function play(on) {
    cancelAnimationFrame(raf); raf = 0;
    if (on && !still) { last = performance.now(); cnt = acc = 0; raf = requestAnimationFrame(loop); }
  }

  const src = { tela: [TELA_V, TELA_F], malha: [MALHA_V, MALHA_F], peixe: [PEIXE_V, PEIXE_F], linha: [LINHA_V, LINHA_F], ponto: [PONTO_V, PONTO_F] };
  const raw = Object.entries(src).map(([k, a]) => [k, prog(...a)]);
  (async () => {
    const [, , , , , , barco, isca, peixe] = await Promise.all([
      texture(0, "ondas.webp"), texture(1, "ruido.webp"), texture(2, "peixe-cor.webp"), texture(3, "peixe-relevo.webp"),
      home ? texture(4, "foto.webp") : null, home ? texture(5, "foto-mascara.webp") : null,
      home ? mesh("barco.json", [3, 3, 3, 2]) : null, home ? mesh("isca.json", [3, 3, 3, 2]) : null, mesh("peixe.json", [3, 3, 4, 2]),
    ]);
    raw.forEach(([k, p]) => (P[k] = ready(p)));
    M = { barco, isca, peixe };
    resize();
    s = alvo;
    render(s, 0);
    canvas.classList.add("on");
    addEventListener("scroll", () => { measure(); if (still) { s = alvo; render(s, 0); } }, { passive: true });
    new ResizeObserver(() => { resize(); if (still || !raf) render(s, t0); }).observe(canvas);
    new ResizeObserver(measure).observe(document.body);
    const luz = (e) => { lxp = e.clientX / innerWidth * 2 - 1; lyp = 1 - e.clientY / innerHeight * 2; lzAlvo = 1; };
    addEventListener("pointermove", luz, { passive: true });
    addEventListener("pointerdown", luz, { passive: true });
    addEventListener("touchmove", (e) => luz(e.touches[0]), { passive: true });
    addEventListener("touchend", () => { lzAlvo = 0; }, { passive: true });
    if (matchMedia("(hover: hover)").matches) addEventListener("pointermove", (e) => { tx = e.clientX / innerWidth * 2 - 1; ty = 1 - e.clientY / innerHeight * 2; }, { passive: true });
    document.addEventListener("visibilitychange", () => play(!document.hidden));
    play(true);
  })().catch((e) => console.error(e));
  canvas.addEventListener("webglcontextlost", () => { play(false); canvas.classList.remove("on"); });

  // Para testes e para gerar a imagem de espera: congela e desenha um instante
  const api = window.CENA = {
    coberta: false, // efeitos.js liga quando a foto da escotilha tapa a tela toda
    profundidade: () => fundo, quadro(ss_, t, w, h) { play(false); if (w) { W = canvas.width = w; H = canvas.height = h; } s = ss_; render(ss_, t); return canvas.toDataURL("image/png"); } };
})();
