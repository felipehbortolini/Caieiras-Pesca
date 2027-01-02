# Isca artificial, argola da placa de produtos e pedras do fundo do mar, com oclusão assada por vértice.
# Uso: pip install numpy scikit-image fast-simplification trimesh embreex && python ferramentas/isca.py
import os, json, base64, struct, gzip
import numpy as np, trimesh, fast_simplification as fs
from skimage.measure import marching_cubes
from scipy.ndimage import gaussian_filter
import trimesh.ray.ray_pyembree as rp
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'cena', '')
CORPO, OLHO, METAL, ACRIL, FERRO, PEDRA, ALGA = range(7)
TAU = 2 * np.pi
parts = []

def grid(a, b, flip=False):
    i = np.arange((a - 1) * b).reshape(a - 1, b)[:, :-1].ravel()
    t = np.stack([i, i + 1, i + b, i + 1, i + b + 1, i + b], 1)
    return t[:, ::-1] if flip else t

def normais(P, I):
    f = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]); N = np.zeros_like(P)
    for q in range(3): np.add.at(N, I[:, q], f)
    return N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-12)

def add(P, I, mat, uv=None, N=None, cor=(1, 1, 1)):
    P = np.asarray(P, float); I = np.asarray(I).reshape(-1, 3)
    parts.append([P, normais(P, I) if N is None else N, np.broadcast_to(np.asarray(cor, float), P.shape).copy(), np.zeros((len(P), 2)) if uv is None else np.asarray(uv, float), np.full(len(P), mat), I])

def tube(path, r, mat, m=8, fecha=False, cor=(1, 1, 1)):
    path = np.array(path, float); r = np.broadcast_to(r, len(path)); T = np.gradient(path, axis=0)
    if fecha: T[0] = T[-1] = path[1] - path[-2]
    T /= np.linalg.norm(T, axis=1, keepdims=True); P = []; N = []; e = None
    for p, t, q in zip(path, T, r):
        if e is None: e = np.cross(t, [0, 0, 1] if abs(t[2]) < .9 else [0, 1, 0])
        e = e - t * (e @ t); e /= np.linalg.norm(e); g = np.cross(t, e) # referencial transportado: o tubo não torce
        for a in np.linspace(0, TAU, m): n = np.cos(a) * e + np.sin(a) * g; P.append(p + q * n); N.append(n)
    I = grid(len(path), m); P = np.array(P); N = np.array(N)
    if (np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]) * N[I[:, 0]]).sum() < 0: I = I[:, ::-1]
    add(P, I, mat, None, N, cor)

def toro(c, R, r, eixo, mat, n=26, m=8):
    c = np.array(c, float); k = np.array(eixo, float); k /= np.linalg.norm(k); u = np.cross(k, [0, 1, 0] if abs(k[1]) < .9 else [1, 0, 0]); u /= np.linalg.norm(u); w = np.cross(k, u)
    tube([c + R * (np.cos(a) * u + np.sin(a) * w) for a in np.linspace(0, TAU, n)], r, mat, m, True)

# ---- Isca: nariz em +y, barriga em -x, comprimento 1
def perfil(s): # s 0 cauda, 1 nariz
    return (np.clip(s, 1e-4, 1) ** .62) * (np.clip(1 - s, 0, 1) ** .40) / .497
def centro(s): return .022 * np.sin(s * np.pi) - .03 * (1 - s) ** 2 # dorso mais arqueado que a barriga
S = np.r_[0, np.sin(np.linspace(.06, np.pi / 2, 30)) ** 1.25 * .5, 1 - np.sin(np.linspace(np.pi / 2 - .05, .04, 22)) ** 1.5 * .5, 1]
S = np.unique(np.round(S, 5)); A = np.linspace(0, TAU, 33); P = []; U = []
for s in S:
    h = .158 * perfil(s) + .012 * (1 - s) ** 6; e = .70 - .10 * (1 - s)
    for a in A:
        x = np.cos(a); z = np.sin(a); z = np.sign(z) * abs(z) ** .86
        P.append((centro(s) + h * x * (1.05 if x > 0 else .95), s - .5, h * e * z)); U.append((s, a / TAU)) # v 0 dorso, .5 barriga
P = np.array(P); I = grid(len(S), len(A)); N = normais(P, I)
if (N * (P - [0, 0, 0]))[:, [0, 2]].sum() < 0: I = I[:, ::-1]; N = -N
G = N.reshape(len(S), len(A), 3); m_ = G[:, 0] + G[:, -1]; m_ /= np.linalg.norm(m_, axis=1, keepdims=True) + 1e-9; G[:, 0] = G[:, -1] = m_; G[0] = [0, -1, 0]; G[-1] = [0, 1, 0]
add(P, I, CORPO, U, G.reshape(-1, 3))
# olhos salientes
for sg in (1, -1):
    c = np.array([.028, .315, sg * .0]); s = .815; h = .158 * perfil(s); c[2] = sg * h * .69 * .88; R = .054; P = []; U = []
    n0 = np.array([.12, .28, sg * .95]); n0 /= np.linalg.norm(n0); u = np.cross(n0, [0, 1, 0]); u /= np.linalg.norm(u); w = np.cross(n0, u)
    for r in np.linspace(0, 1, 8):
        for a in np.linspace(0, TAU, 21): P.append(c + R * r * (np.cos(a) * u + np.sin(a) * w) + n0 * (.027 * np.sqrt(max(1 - r * r, 0)) - .004)); U.append((r, a / TAU))
    I = grid(8, 21); P = np.array(P); n = normais(P, I); add(P, I if (n @ n0).sum() > 0 else I[:, ::-1], OLHO, U)
# barbela de acrílico
d = np.array([-.72, .69, 0]); d /= np.linalg.norm(d); o = np.array([-.045, .415, 0]); up = np.array([.69, .72, 0]); w = lambda f: .055 + .062 * np.sin(min(f * 1.35, 1) * np.pi / 2); F = np.linspace(0, 1, 16); borda = []
for f in F: borda.append((f * .27, w(f) * np.sqrt(max(1 - max((f - .62) / .38, 0) ** 2, 0))))
for lado in (1, -1):
    P = []; U = []
    for l, g in borda:
        for q in np.linspace(-1, 1, 9): P.append(o + d * l + up * (lado * .008 - .020 * (l / .27) ** 2 + .010 * q * q) + np.array([0, 0, g * q])); U.append((l / .27, q))
    I = grid(16, 9); P = np.array(P); n = normais(P, I); add(P, I if (n @ (up * lado)).sum() > 0 else I[:, ::-1], ACRIL, U)
B = [(l, g) for l, g in borda] + [(l, -g) for l, g in borda[::-1]]
tube([o + d * l + up * (-.020 * (l / .27) ** 2 + .010) + np.array([0, 0, g]) for l, g in B], .0085, ACRIL, 6)
# pitões, argolas partidas e garateias
def piton(c, dr, R=.017):
    c = np.array(c, float); dr = np.array(dr, float); tube([c - dr * .03, c + dr * .004], .0062, METAL, 7); toro(c + dr * (R + .004), R, .0055, (0, 0, 1), METAL, 18, 7)
    return c + dr * (R * 2 + .002)
def garateia(topo, L=.175, R=.050, gira=.45, incl=0):
    t = np.array(topo, float); ci, si = np.cos(incl), np.sin(incl)
    def M(q): x, y, z = q; return t + np.array([x * ci - y * si, x * si + y * ci, z])
    toro(M((0, -.012, 0)), .0125, .0052, (np.sin(gira), 0, np.cos(gira)), METAL, 16, 6)
    tube([M((0, -.022, 0)), M((0, -L * .5, 0)), M((0, -L, 0))], [.0085, .0095, .0095], METAL, 9)
    for k in range(3):
        a = gira + k * TAU / 3; c, s = np.cos(a), np.sin(a); q = [(.006, -L * .55), (.007, -L * .92)] + [(.007 + R - R * np.cos(b), -L - R * np.sin(b) * 1.08) for b in np.linspace(.12, np.pi * .97, 15)] + [(.007 + 2 * R - .004, -L + .035), (.007 + 2 * R - .010, -L + .062), (.007 + 2 * R - .014, -L + .078)]
        r = np.r_[np.full(len(q) - 3, .0068), .0062, .0040, .0006]
        tube([M((x * c, y, x * s)) for x, y in q], r, METAL, 8)
        tube([M((x * c, y, x * s)) for x, y in [(.007 + 2 * R - .006, -L + .044), (.007 + 2 * R - .018, -L + .030), (.007 + 2 * R - .026, -L + .022)]], [.0042, .0030, .0006], METAL, 6) # farpa
    return M((R + .007, -L - R * 1.08, 0))
nariz = piton((.005, .497, 0), (0, 1, 0), .019)
b = piton((centro(.56) - .158 * perfil(.56) * .95, .06, 0), (-1, 0, 0), .015); toro(b + [-.012, -.016, 0], .022, .0048, (.4, .5, 1), METAL, 22, 6); garateia(b + [-.016, -.034, 0], .150, .042, .9, -.10)
c = piton((centro(0) + 0, -.495, 0), (0, -1, 0), .015); toro(c + [0, -.014, 0], .022, .0048, (1, 0, .35), METAL, 22, 6); fundo_g = garateia(c + [0, -.032, 0], .175, .050, .0)
n_isca = len(parts)
# ---- Argola de ferro presa na placa de produtos: raio 1, desenhada à parte
toro((0, 0, 0), 1, .165, (.34, 0, 1), FERRO, 44, 14)

def assa(ps, NR=72, alc=.3):
    off = 0; I = []
    for p in ps: I.append(p[5] + off); off += len(p[0])
    P, N, C, UV, MT = [np.concatenate([p[i] for p in ps]) for i in range(5)]; I = np.concatenate(I)
    ray = rp.RayMeshIntersector(trimesh.Trimesh(P, I, process=False), scale_to_box=False); g = np.random.default_rng(3); o = P + N * alc * .012; ao = np.zeros(len(P))
    for _ in range(NR):
        v = g.normal(size=P.shape); v /= np.linalg.norm(v, axis=1, keepdims=True); v = N + v * .999; v /= np.linalg.norm(v, axis=1, keepdims=True)
        t, rid, loc = ray.intersects_id(o, v, multiple_hits=False, return_locations=True); h = np.zeros(len(P)); h[rid] = 1 / (1 + (np.linalg.norm(loc - o[rid], axis=1) / alc) ** 2); ao += h
    return P, N, C, UV, MT, I, 1 - ao / NR

def grava(nome, P, N, C, UV, MT, I, ao, extra, principal):
    assert len(P) < 65536 and np.abs(P).max() < 4 + 1e-6 or nome == 'fundo'; E = 4 if nome != 'fundo' else 16
    V = np.zeros(len(P), np.dtype([('p', '<i2', 4), ('n', 'i1', 4), ('c', 'u1', 4), ('u', '<f2', 2)]))
    V['p'][:, :3] = np.round(P / E * 32767); V['p'][:, 3] = np.round(extra * 32767); V['n'][:, :3] = np.round(N * 127); V['n'][:, 3] = MT
    V['c'][:, :3] = np.round(np.clip(C, 0, 1) ** .5 * 255); V['c'][:, 3] = np.round(ao * 255); V['u'] = UV
    b = struct.pack('<2I', len(V), I.size) + V.tobytes() + I.astype('<u2').tobytes(); s = json.dumps({'principal': int(principal), 'b64': base64.b64encode(b).decode()})
    open(OUT + nome + '.json', 'w').write(s); print(nome, len(V), 'vértices', len(I), 'faces', len(s) // 1024, 'KB, gzip', len(gzip.compress(s.encode())) // 1024)

P, N, C, UV, MT, I, ao = assa(parts)
grava('isca', P, N, C, UV, MT, I, ao, np.zeros(len(P)), sum(len(p[5]) for p in parts[:n_isca]) * 3)
print('nariz', nariz.round(3), 'curva da garateia', fundo_g.round(3))

# ---- Fundo do mar: pedras e algas em volta da placa (x 0 no centro, y 0 na areia)
parts = []; g = np.random.default_rng(11)
def ruido(n, sig): r = gaussian_filter(g.normal(size=(n,) * 3), sig, mode='wrap'); return r / r.std()
def pedra(c, r, tris, gira=0):
    n = 46; X = np.stack(np.meshgrid(*[np.linspace(-1.35, 1.35, n)] * 3, indexing='ij'), -1); D = np.linalg.norm(X, axis=-1) - 1
    for _ in range(9): # faces de quebra
        v = g.normal(size=3); v /= np.linalg.norm(v); D = np.maximum(D, X @ v - g.uniform(.62, .9))
    D = gaussian_filter(D, .8) + ruido(n, 4.5) * .060 + ruido(n, 1.8) * .020; D = np.maximum(D, -1e9); v, f, _, _ = marching_cubes(D, 0, spacing=(2.7 / (n - 1),) * 3); v -= 1.35
    v, f = fs.simplify(v.astype('f4'), f.astype('i4'), target_count=tris)
    if trimesh.Trimesh(v, f, process=False).volume < 0: f = f[:, ::-1]
    co, si = np.cos(gira), np.sin(gira); v = v * r; v = np.stack([v[:, 0] * co + v[:, 2] * si, v[:, 1], -v[:, 0] * si + v[:, 2] * co], 1) + c; k = g.uniform(.8, 1.15)
    add(v, f, PEDRA, None, None, np.array([.20, .185, .16]) * k)
for c, r, tr, gi in [((-3.3, .18, -1.9), (1.15, .80, .85), 900, .3), ((-4.3, .1, -.6), (.8, .55, .7), 600, 1.1), ((-2.35, .0, -1.0), (.42, .28, .36), 320, .5), ((3.5, .22, -2.3), (1.25, 1.0, .9), 900, -.5), ((4.5, .1, -.9), (.9, .62, .75), 600, .2), ((2.55, .0, -1.5), (.45, .30, .38), 320, 2), ((1.3, .05, -4.6), (1.1, .7, .8), 500, .9), ((-1.1, .0, -5.4), (1.4, .9, 1), 500, 1.6), ((-.95, -.02, -2.2), (.26, .16, .22), 200, .4), ((1.05, -.02, -2.6), (.30, .17, .24), 200, 1.4)]: pedra(np.array(c), np.array(r), tr, gi)
def alga(c, h, l, az, curva):
    n = 9; P = []; U = []; dx = np.array([np.cos(az), 0, np.sin(az)]); dz = np.array([-np.sin(az), 0, np.cos(az)])
    for i in range(n):
        f = i / (n - 1); m = np.array(c) + [0, h * f, 0] + dz * curva * f * f
        for s in (-1, 1): P.append(m + dx * s * l * (1 - f ** 2.2) * (.55 + .45 * np.sin(f * np.pi) + .2)); U.append((f, h))
    add(P, grid(n, 2), ALGA, U, None, np.array([.055, .115, .030]) * g.uniform(.7, 1.3) + np.array([.03, .02, 0]) * g.uniform(0, 1))
for cx, cz, q, h0 in [(-3.0, -.75, 12, .95), (-4.2, -1.5, 12, 1.25), (-2.0, -2.4, 7, .7), (3.1, -1.1, 11, .9), (4.1, -1.9, 13, 1.3), (2.1, -2.9, 7, .75), (.3, -4.4, 7, .8), (-.4, -3.3, 5, .5)]:
    for _ in range(q): alga((cx + g.normal() * .17, -.03, cz + g.normal() * .15), h0 * g.uniform(.55, 1.15), g.uniform(.016, .028), g.uniform(0, 3.14), g.normal() * .14)
add([(-9, 0, -9), (9, 0, -9), (9, 0, 9), (-9, 0, 9)], [[0, 2, 1], [0, 3, 2]], PEDRA) # chão só para a oclusão
P, N, C, UV, MT, I, ao = assa(parts, 48, .6); nv = len(P) - 4; I = I[:-2]
fora = P[:nv, 1] < -.35; keep = ~(fora[I].all(1)); I = I[keep]
grava('fundo', P[:nv], N[:nv], C[:nv], UV[:nv], MT[:nv], I, ao[:nv], np.zeros(nv), I.size)

# ---- Areia: textura que se repete a cada 3 m. R e G inclinação das ondulações, B grão
from PIL import Image
n = 512; g = np.random.default_rng(5)
def per(sig): r = gaussian_filter(g.normal(size=(n, n)), sig, mode='wrap'); return r / r.std()
y, x = np.mgrid[0:n, 0:n] / n; a = per(46); b = per(26); fase = TAU * (3 * y + 0 * x) * 1.0 + a * 1.15 + b * .35
d = .5 + .5 * np.sin(fase); h = (d * d * (3 - 2 * d)) ** .8 * (.55 + .18 * per(40)) * .060; h += .5 * (.5 + .5 * np.sin(TAU * (7 * y + x) + a * 2.3 + b)) * .012 + per(1.1) * .0011 + per(3.5) * .0016
px = 3 / n; sx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * px); sy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / (2 * px); gr = .5 + .13 * per(.9) + .10 * per(3) + (h - h.mean()) * 2.2
Image.fromarray((np.clip(np.stack([.5 + sx * .5, .5 + sy * .5, gr], -1), 0, 1) * 255).round().astype('uint8')).save(OUT + 'areia.webp', quality=82, method=6)
print('areia', os.path.getsize(OUT + 'areia.webp') // 1024, 'KB, inclinação', np.abs(sx).max().round(2), np.abs(sy).max().round(2))
