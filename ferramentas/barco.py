# Barco da logo: casco trincado, pescador, vara e tralha, com oclusão e sombra do sol assadas por vértice.
# Uso: pip install numpy scikit-image fast-simplification trimesh embreex && python ferramentas/barco.py
import os,numpy as np,struct,json,base64,sys
from skimage.measure import marching_cubes
import fast_simplification as fs, trimesh
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','assets','cena','')
parts=[];leve=[] # P,N,cor,uv,material,osso; leve = versão simples, usada só no reflexo
def add(P,I,col,mat,osso=0,uv=None,N=None,alvo=None):
    P=np.asarray(P,float);I=np.asarray(I).reshape(-1,3)
    if N is None:
        fn=np.cross(P[I[:,1]]-P[I[:,0]],P[I[:,2]]-P[I[:,0]]);N=np.zeros_like(P)
        for q in range(3):np.add.at(N,I[:,q],fn)
    N=N/(np.linalg.norm(N,axis=1,keepdims=True)+1e-9)
    uv=np.zeros((len(P),2)) if uv is None else np.asarray(uv,float)
    (parts if alvo is None else alvo).append((P,N,np.broadcast_to(np.asarray(col,float),P.shape).copy(),uv,np.full(len(P),mat),np.full(len(P),osso),I))
def grid(a,b,flip=False):
    i=np.arange((a-1)*b).reshape(a-1,b)[:,:-1].ravel();t=np.stack([i,i+1,i+b,i+1,i+b+1,i+b],1);return t[:,::-1] if flip else t
WOOD,TRIM,CLOTH,SKIN,STRAW,METAL,PAINT=range(7)
BR=(.155,.078,.027);IN=(.30,.19,.095);VZ=(.40,.20,.060)
def sec(a,q,off=0):
    w=(.78-off)*(1-abs(a)**2.6)**.75+.014;top=.50+.44*abs(a)**2.3;bot=-.2+off+.34*abs(a)**3.2;th=q*np.pi/2
    L=2.6-off*.9*(abs(a)>.9)
    return np.array([a*(L-.40*q**1.5*abs(a)**2),top+(bot-top)*np.sin(th)**1.15,w*max(np.cos(th),0)**.62])
S=np.linspace(-1,1,43)
NS=7;ed=np.linspace(0,1,NS+1)**.92
for sg in(1,-1):
    for k in range(NS):
        qs=np.linspace(ed[k],min(ed[k+1]+.012,1),4);P=[];U=[]
        for a in S:
            for j,q in enumerate(qs):
                e=1e-3;d=sec(a,min(q+e,1))-sec(a,max(q-e,0));n=np.array([0,-d[2],d[1]]);n/=np.linalg.norm(n)+1e-9
                if n[2]<0:n=-n
                p=sec(a,q)+n*(.004+.024*j/3)*(1-abs(a)**12*.8);P.append(p*[1,1,sg]);U.append((a*2.6+2.6+k*.7,k+j/3))
        P=np.array(P);add(P,grid(len(S),4,sg<0),BR if k else (.60,.19,.030),WOOD if k else PAINT,0,U)
        lo=P.reshape(-1,4,3)[:,3];bk=lo-np.array([0,.0,.03*sg])+[0,.004,0] # quina de baixo da tábua
        add(np.stack([lo,bk],1).reshape(-1,3),grid(len(S),2,sg<0),np.array(BR)*.5,WOOD)
    P=np.array([sec(a,q,.05)*[1,1,sg] for a in S for q in np.linspace(0,1,9)]);add(P,grid(len(S),9,sg>0),IN,WOOD,0,[(a*2.6,q*7) for a in S for q in np.linspace(0,1,9)])
    o=np.array([sec(a,0,-.055) for a in S])*[1,1,sg];i_=np.array([sec(a,0,.075) for a in S])*[1,1,sg];u=np.array([0,.045,0]);dn=np.array([0,-.035,0])
    for A,B in((o+dn,o+u),(o+u,i_+u),(i_+u,i_+dn),(o+dn,i_+dn)):add(np.stack([A,B],1).reshape(-1,3),grid(len(S),2,(sg>0)),VZ,TRIM,0,[(a*2.6,v*.4) for a in S for v in(0,1)])
def tube(path,r,col,mat,m=8,osso=0,uv=None):
    path=np.array(path,float);r=np.broadcast_to(r,len(path));T=np.gradient(path,axis=0);T/=np.linalg.norm(T,axis=1,keepdims=True);P=[];N=[];U=[]
    for j,(p,t,q) in enumerate(zip(path,T,r)):
        e=np.cross(t,[0,0,1] if abs(t[2])<.9 else [0,1,0]);e/=np.linalg.norm(e);g=np.cross(t,e)
        for a in np.linspace(0,2*np.pi,m):n=np.cos(a)*e+np.sin(a)*g;P.append(p+q*n);N.append(n);U.append((j/(len(path)-1),0) if uv is None else uv[j])
    add(P,grid(len(path),m),col,mat,osso,U,np.array(N))
def box(c,s,col,mat,ry=0):
    c=np.array(c);s=np.array(s)/2;R=np.array([[np.cos(ry),0,np.sin(ry)],[0,1,0],[-np.sin(ry),0,np.cos(ry)]])
    for ax in range(3):
        for sg in(1,-1):
            u=np.zeros(3);u[ax]=sg;e=np.roll(u,1)*sg;g=np.cross(u,e)
            add([c+R@((u+x*e+y*g)*s) for x,y in((-1,-1),(1,-1),(1,1),(-1,1))],[[0,1,2],[0,2,3]],col,mat,0,[(x*2,y*.4) for x,y in((0,0),(1,0),(1,1),(0,1))])
L=np.linspace(-1,1,17)
for sg in(1,-1):
    add(np.array([sec(a,q)*[1,1,sg] for a in L for q in(.2,.45,.75,1)]),grid(17,4,sg<0),BR,WOOD,alvo=leve);add(np.array([sec(a,q,-.03)*[1,1,sg] for a in L for q in(0,.2)]),grid(17,2,sg<0),(.60,.19,.030),PAINT,alvo=leve)
# roda de proa e de popa, cavernas, bancos, estrado
for sg in(-1,1):tube([sec(sg,q)*[1,1,0]+[sg*.018,.06*(q==0),0] for q in np.linspace(0,1,9)],.040,VZ,TRIM,8)
for a in np.linspace(-.8,.8,11):
    for sg in(1,-1):tube([sec(a,q,.065)*[1,1,sg] for q in np.linspace(.02,.95,5)],.018,IN,TRIM,5)
for x in(-1.35,.42,1.5):
    w=sec(x/2.6,.25,.06)[2]*2;box((x,.30,0),(.27,.035,w),VZ,TRIM)
for z in np.linspace(-.36,.36,6):box((0,-.03,z),(3.2,.02,.12),IN,TRIM)
# remo apoiado na borda, caixa térmica, puçá, cabo na proa
tube([(2.15,.90,.50),(.55,.60,.80),(-.55,.555,.86)],[.019,.021,.021],VZ,TRIM,8);
Q=[];
for i in range(9):
    f=i/8;x=-.55-.62*f;w=.018+.075*np.sin(min(f*1.25,1)*np.pi/2)*(1 if f<.95 else .8)
    Q+=[(x,.555-.045*f+w,.865),(x,.555-.045*f+w*.0,.882),(x,.555-.045*f-w,.865)]
add(Q,grid(9,3),VZ,TRIM,0,[(p[0]*2,p[1]*3) for p in Q]);add(Q,grid(9,3,True),VZ,TRIM,0,[(p[0]*2,p[1]*3) for p in Q])
tube([(.30,.50,.80),(.30,.60,.83),(.34,.64,.84)],.012,(.35,.36,.38),METAL,6)
box((1.52,.49,-.02),(.40,.33,.34),(.62,.17,.022),PAINT,.12);box((1.52,.675,-.02),(.43,.05,.37),(.80,.78,.70),PAINT,.12)
tube([(1.44,.70,.13),(1.44,.755,.12),(1.60,.755,.10),(1.60,.70,.11)],.008,(.5,.5,.5),METAL,6)
tube([(1.9,.10,-.2),(2.28,1.22,-.34)],.013,VZ,TRIM,7)
th=np.linspace(0,2*np.pi,25);C=np.array([2.36,1.44,-.37]);tube([C+[.20*np.cos(a),.24*np.sin(a),.02*np.cos(a)] for a in th],.008,(.45,.46,.48),METAL,6)
for k in range(1,10):
    x=-.2+.04*k;h=.24*np.sqrt(max(1-(x/.20)**2,0));tube([C+[x,h,0],C+[x*.8,0,-.05],C+[x,-h,0]],.0022,(.10,.22,.16),CLOTH,4)
    y=-.24+.048*k;h=.20*np.sqrt(max(1-(y/.24)**2,0));tube([C+[h,y,0],C+[0,y*.8,-.05],C+[-h,y,0]],.0022,(.10,.22,.16),CLOTH,4)
def coil(c,R,n,r):
    a=np.linspace(0,n*2*np.pi,n*14);return [(c[0]+(R-.008*(t/6.28))*np.cos(t),c[1]+.012*t/6.28*1.4,c[2]+(R-.008*(t/6.28))*np.sin(t)) for t in a]
tube(coil((-1.86,.69,.02),.17,3,.02),.022,(.55,.43,.25),CLOTH,5)
box((-1.9,.66,0),(.50,.03,.62),VZ,TRIM)
tube([(-1.95,.74,.14),(-2.10,.77,.25),(-2.22,.79,.335),(-2.25,.70,.37),(-2.24,.52,.375),(-2.20,.40,.37),(-2.16,.46,.40),(-2.12,.60,.43),(-2.08,.74,.40)],.014,(.55,.43,.25),CLOTH,7)
# ---- pescador (campos de distância por material: bordas limpas entre roupa e pele)
def cap(a,b,r,r2=None):
    a,b=np.array(a,float),np.array(b,float);r2=r if r2 is None else r2
    def g(X):
        ba=b-a;h=np.clip(((X-a)@ba)/(ba@ba),0,1);return np.linalg.norm(X-a-h[...,None]*ba,axis=-1)-(r+(r2-r)*h)
    return g
def ell(c,r,rot=0):
    c,r=np.array(c,float),np.array(r,float);co,si=np.cos(rot),np.sin(rot)
    def g(X):
        Y=X-c;Y=np.stack([Y[...,0]*co+Y[...,1]*si,-Y[...,0]*si+Y[...,1]*co,Y[...,2]],-1);k0=np.linalg.norm(Y/r,axis=-1);k1=np.linalg.norm(Y/r**2,axis=-1)+1e-9;return k0*(k0-1)/k1
    return g
OM=np.array([.27,1.00,0]) # ombro: eixo dos braços
def sdf(prims,K,tris,col,mat,osso,step=.009,ruga=None,braco=False):
    lo=[9]*3
    G=np.stack(np.meshgrid(np.arange(-.48,.66,.03),np.arange(.15,1.66,.03),np.arange(-.45,.45,.03),indexing='ij'),-1);D=np.min([p(G) for p in prims],0);b=G[D<.05];lo,hi=b.min(0)-.03,b.max(0)+.03
    X=np.stack(np.meshgrid(*[np.arange(a,c,step) for a,c in zip(lo,hi)],indexing='ij'),-1);D=None
    for p in prims:
        q=p(X)
        if D is None:D=q
        else:h=np.clip(.5+.5*(D-q)/K,0,1);D=D*(1-h)+q*h-K*h*(1-h)
    if ruga is not None:D=D+ruga(X)
    v,f,_,_=marching_cubes(D,0,spacing=(step,)*3);v=v+lo
    v,f=fs.simplify(v.astype('f4'),f.astype('i4'),target_count=tris)
    if trimesh.Trimesh(v,f,process=False).volume<0:f=f[:,::-1]
    def peso(v):
        t=np.clip((.20-v[:,0])/.16,0,1) if braco is True else np.full(len(v),float(braco=='mao'));return np.stack([t*t*(3-2*t),t*0],1)
    a,b=fs.simplify(v.astype('f4'),f.astype('i4'),target_count=max(tris//14,40));add(a,b,col,mat,osso,peso(a),alvo=leve)
    w=np.zeros(len(v))
    if braco is True: # quanto o vértice acompanha o braço: cresce do ombro para a frente
        t=np.clip((.20-v[:,0])/.16,0,1);w=t*t*(3-2*t)
    add(v,f,col,mat,osso,np.stack([w,w*0],1));print('  malha',mat,len(v))
def folds(X):
    x,y,z=X[...,0],X[...,1],X[...,2]
    return .0045*np.sin(y*46+9*np.sin(x*11+z*7)+z*12)*np.sin(x*23+5*np.sin(y*13)+z*17)+.003*np.sin(x*60+y*35+4*np.sin(z*22))
M1=(-.245,.800,.03);M2=(-.03,.735,-.03) # mão da frente e de trás
# camisa
sh=[ell((.33,.50,0),(.135,.16,.185)),ell((.31,.70,0),(.130,.22,.190),.1),ell((.275,.91,0),(.125,.150,.205),.18),cap((.27,1.00,-.17),(.27,1.00,.17),.070),
    cap((.265,.985,.215),(.17,.745,.285),.064,.052),cap((.17,.745,.285),(-.15,.790,.075),.052,.038),
    cap((.265,.995,-.205),(.26,.735,-.27),.066,.054),cap((.26,.735,-.27),(.04,.735,-.08),.052,.038)]
sdf(sh,.045,3600,(.60,.66,.72),CLOTH,1,ruga=folds,braco=True)
# colete aberto na frente, na cor da marca
ve=[ell((.322,.66,0),(.172,.205,.230),.08),ell((.282,.865,0),(.166,.165,.204),.18),cap((.27,1.01,-.125),(.27,1.01,.125),.078)]
sdf(ve,.04,1500,(.64,.17,.022),CLOTH,1,ruga=lambda X:.005*np.abs(np.sin(X[...,1]*34))**.35*-1+.004+.02*np.exp(-(X[...,1]-.72)**2/.0004)) # colete salva-vidas laranja, com gomos e cinta
sdf([ell((.255,1.055,0),(.082,.040,.092),.35)],.02,500,(.45,.52,.60),CLOTH,1)
# calça e botas
tr=[ell((.34,.42,0),(.15,.11,.185))]+[c for s in(1,-1) for c in(cap((.30,.42,.10*s),(-.10,.42,.135*s),.085,.066),cap((-.10,.42,.135*s),(-.16,.06,.13*s),.064,.050))]
sdf(tr,.04,500,(.145,.115,.075),CLOTH,0,ruga=folds)
# cabeça
hd=[ell((.185,1.245,0),(.098,.112,.078)),ell((.150,1.185,0),(.072,.072,.058),.25),cap((.235,1.02,0),(.20,1.17,0),.056,.053),ell((.074,1.212,0),(.036,.021,.017),-.5),cap((.100,1.245,0),(.085,1.215,0),.012,.015),
    ell((.105,1.258,0),(.024,.014,.052)),ell((.095,1.172,0),(.016,.011,.026)),ell((.195,1.225,.080),(.020,.032,.010),.2),ell((.195,1.225,-.080),(.020,.032,.010),.2)]
sdf(hd,.018,2200,(.50,.27,.16),SKIN,2,step=.006)
bd=[ell((.135,1.155,0),(.062,.052,.060),.3),ell((.170,1.195,.045),(.026,.055,.030),.3),ell((.170,1.195,-.045),(.026,.055,.030),.3),ell((.094,1.190,0),(.017,.008,.032))]
sdf(bd,.015,1100,(.20,.185,.165),STRAW,2,step=.006,ruga=lambda X:.0022*np.sin(X[...,0]*260+X[...,1]*90)*np.sin(X[...,2]*240+X[...,1]*70))
sdf([ell((.235,1.235,0),(.060,.060,.074))],.01,300,(.13,.115,.10),STRAW,2)
# mãos fechadas na vara, com dedos
for M,s,ang in((M1,1,0),(M2,-1,0)):
    M=np.array(M);hn=[ell(M+[.02,0,.018*s],(.046,.036,.026),.2),cap(M+[.10,-.005,.045*s],M+[.03,0,.02*s],.026,.029)]+[cap(M+[-.030+.021*i,-.020,.030*s],M+[-.030+.021*i,.012,-.020*s],.0115) for i in range(4)]+[cap(M+[.02,.024,.02*s],M+[-.025,.030,0],.0115,.010)]
    sdf(hn,.008,640,(.50,.27,.16),SKIN,1,step=.005,braco='mao');p=parts[-1];p[3][:,0]=1
# chapéu de palha: perfil girado, aba com queda e leve torção
hc=np.array([.185,1.300,0]);pr=[(.262,-.030),(.266,-.024),(.20,-.004),(.140,.008),(.112,.014),(.110,.030),(.106,.085),(.094,.122),(.070,.138),(.035,.132),(0,.126)];P=[];U=[]
A=np.linspace(0,2*np.pi,33)
for a in A:
    for j,(r,y) in enumerate(pr):
        x=r*np.cos(a);z=r*.90*np.sin(a);d=max(r-.11,0);yy=y+.22*d*np.sin(a)**2*1.6-.20*d*max(-np.cos(a),0)
        P.append((x,yy,z));U.append((a*4,r*22+y*18))
rt=-.10;P=np.array(P);P=np.stack([P[:,0]*np.cos(rt)-P[:,1]*np.sin(rt),P[:,0]*np.sin(rt)+P[:,1]*np.cos(rt),P[:,2]],1)+hc
add(P,grid(33,11),(.66,.46,.20),STRAW,2,U);add(P-[0,.006,0],grid(33,11,True),(.36,.24,.10),STRAW,2,U)
tb=[np.array([.1135*np.cos(a),.032,.102*np.sin(a)]) for a in A];tb=[np.array([p[0]*np.cos(rt)-p[1]*np.sin(rt),p[0]*np.sin(rt)+p[1]*np.cos(rt),p[2]])+hc for p in tb]
Pb=[p+[0,d,0] for p in tb for d in(-.016,.018)];add(Pb,grid(33,2),(.075,.035,.014),CLOTH,2);add(Pb,grid(33,2,True),(.075,.035,.014),CLOTH,2)
# vara: cabo de cortiça, blank, passadores e molinete
a0=np.array([.20,.668,-.06]);d=np.array([-.955,.285,.035]);d/=np.linalg.norm(d);LV=3.35
pt=lambda s:a0+d*s*LV
R=lambda u:np.interp(u,[0,.16,.165,.5,1],[.0165,.0165,.0115,.0085,.0055])
us=np.r_[np.linspace(0,.16,5),np.linspace(.165,1,26)]
tube([pt(u) for u in us[:5]],.0175,(.50,.33,.17),STRAW,8,3,[(u,0) for u in us[:5]]);tube([pt(u) for u in us[5:]],[R(u) for u in us[5:]],(.045,.020,.012),PAINT,8,3,[(u,0) for u in us[5:]])
tube([pt(u) for u in np.linspace(0,1,9)],.012,(.06,.03,.015),PAINT,4,3,[(u,0) for u in np.linspace(0,1,9)]);leve.append(parts.pop())
add(np.r_[[hc+[0,.13,0]],[hc+[.25*np.cos(a),-.01,.23*np.sin(a)] for a in np.linspace(0,2*np.pi,11)]],[[0,i+1,i] for i in range(1,11)],(.60,.42,.18),STRAW,2,alvo=leve)
for u in(.3,.43,.55,.66,.76,.85,.93,1):
    c=pt(u)-[0,.022-.012*u,0];r=.020*(1.25-u);tube([c+[0,r*np.sin(a),r*np.cos(a)] for a in np.linspace(0,6.283,13)],.0024,(.6,.6,.62),METAL,5,3,[(u,0)]*13);tube([pt(u-.006),pt(u+.006)],.0085-.005*u,(.75,.45,.02),PAINT,6,3,[(u,0)]*2)
k=.115;c=pt(k)
tube([c,c-[0,.05,0]],.008,(.06,.06,.065),METAL,6,3,[(k,0)]*2)
cc=c-[0,.085,0];tube([cc+d*x for x in(-.055,-.05,.0,.02)],[.004,.030,.034,.020],(.05,.055,.06),METAL,12,3,[(k,0)]*4)
tube([cc+d*x for x in(.02,.026,.032,.07,.076,.082)],[.02,.040,.030,.030,.038,.004],(.78,.60,.16),METAL,14,3,[(k,0)]*6)
tube([cc+[0,0,.03],cc+[.0,0,.075],cc+[.045,-.03,.080],cc+[.045,-.03,.11]],.006,(.55,.55,.57),METAL,6,3,[(k,0)]*4)
# ---- oclusão e sombra do sol
def junta(ps):
    o=0;I=[]
    for p in ps:I.append(p[6]+o);o+=len(p[0])
    return [np.concatenate([p[i] for p in ps]) for i in range(6)]+[np.concatenate(I)]
off=0;I=[]
for p in parts:I.append(p[6]+off);off+=len(p[0])
P,N,C,UV,MT,OS=[np.concatenate([p[i] for p in parts]) for i in range(6)];I=np.concatenate(I)
import trimesh.ray.ray_pyembree as rp
ray=rp.RayMeshIntersector(trimesh.Trimesh(P,I,process=False),scale_to_box=False);rng=np.random.default_rng(3)
o=P+N*.006;ao=np.zeros(len(P));NR=72
for i in range(NR):
    v=rng.normal(size=P.shape);v/=np.linalg.norm(v,axis=1,keepdims=True);v=N+v*.999;v/=np.linalg.norm(v,axis=1,keepdims=True)
    t,rid,loc=ray.intersects_id(o,v,multiple_hits=False,return_locations=True);h=np.zeros(len(P));h[rid]=1/(1+(np.linalg.norm(loc-o[rid],axis=1)/.45)**2);ao+=h
ao=1-ao/NR
SOL=np.array([-.50,.66,.56]);sm=np.zeros(len(P))
for i in range(24):
    v=SOL/np.linalg.norm(SOL)+rng.normal(size=3)*.06;sm+=~ray.intersects_any(o,np.broadcast_to(v/np.linalg.norm(v),P.shape))
sm/=24
print(len(P),'vertices',len(I),'faces; ao',ao.mean(),'sol',sm.mean());
Rf=junta(leve);n0=I.size;I=np.concatenate([I,Rf[6]+len(P)]);ao=np.r_[ao,np.full(len(Rf[0]),.7)];sm=np.r_[sm,np.full(len(Rf[0]),.6)];P,N,C,UV,MT,OS=[np.concatenate([a,b]) for a,b in zip((P,N,C,UV,MT,OS),Rf)]
print('reflexo',len(Rf[0]));assert len(P)<65536
dt=np.dtype([('p','<i2',4),('n','i1',4),('c','u1',4),('u','<f2',2)]);V=np.zeros(len(P),dt)
V['p'][:,:3]=np.round(P/4*32767);V['p'][:,3]=np.round(sm*32767);V['n'][:,:3]=np.round(N*127);V['n'][:,3]=OS*10+MT
V['c'][:,:3]=np.round(np.clip(C,0,1)**.5*255);V['c'][:,3]=np.round(ao*255);V['u']=UV
b=struct.pack('<2I',len(V),I.size)+V.tobytes()+I.astype('<u2').tobytes()
json.dump({'principal':int(n0),'b64':base64.b64encode(b).decode()},open(OUT+'barco.json','w'));import gzip;s=open(OUT+'barco.json','rb').read();print(len(s)//1024,'KB, gzip',len(gzip.compress(s))//1024)
tip=pt(1);print('ponta',tip,'mao',M1)
