# Recorta produtos das fotos para a pescaria da abertura: assets/cena/recortes/<id>.webp
# Uso: pip install numpy pillow scipy rembg onnxruntime && python ferramentas/recortar.py
# Metade esquerda = produto sem fundo; metade direita = volume (cinza), que dá relevo ao recorte em 3D.
# Produto novo: inclua a foto em ITENS e rode gerar_dados.py, que liga o recorte ao produto.
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageOps
from scipy.ndimage import distance_transform_edt, gaussian_filter, label
from rembg import new_session, remove

RAIZ = Path(__file__).resolve().parent.parent
FOTOS, SAIDA = RAIZ / "imagens", RAIZ / "assets/cena/recortes"
L = 512


def poligono(tam, *formas):
    m = Image.new("L", (tam[0] * 2, tam[1] * 2))
    d = ImageDraw.Draw(m)
    for tipo, pts, v in formas:
        pts = [(x * 2, y * 2) for x, y in pts]
        if tipo == "area":
            d.polygon(pts, fill=255)
        elif tipo == "fio":
            d.line(pts, fill=255, width=v * 2, joint="curve")
        elif tipo == "furo":
            d.rounded_rectangle([pts[0], pts[1]], radius=v * 2, fill=0)
    return m.resize(tam, Image.LANCZOS).filter(ImageFilter.GaussianBlur(1.1))


def campbag(im):
    a = np.asarray(remove(im, session=new_session("isnet-general-use")))[..., 3]
    a = np.where(np.add.outer(np.arange(a.shape[0]) * 0, np.arange(a.shape[1])) < 432, a, 0)
    a[:440] = a[790:] = 0
    n, _ = label(a > 40)
    maior = np.bincount(n.ravel())[1:].argmax() + 1
    return Image.fromarray(np.where(gaussian_filter((n == maior).astype(float), 1.5) > .05, a, 0).astype("u1"))


def alicate(im):
    return poligono(im.size, ("area", [(60, 347), (350, 352), (355, 358), (362, 1150), (356, 1156), (56, 1166), (50, 1160), (54, 352)], 0), ("furo", [(167, 363), (241, 384)], 9))


def molinete(im):
    def c(s):  # coordenadas lidas em uma ampliação de 1,25 a partir de (180, 120)
        return [(x / 1.25 + 180, y / 1.25 + 120) for x, y in s]
    corpo = [(265, 74), (340, 77), (368, 110), (348, 170), (335, 205), (355, 212), (375, 185), (380, 132), (410, 92), (470, 77), (545, 90), (650, 147), (760, 232), (848, 330), (891, 440), (888, 500), (858, 558), (810, 580), (760, 590), (715, 628), (690, 665), (660, 695), (625, 730), (640, 737), (738, 672), (750, 690), (740, 725), (768, 778), (850, 722), (880, 674), (925, 662), (974, 670), (974, 745), (930, 775), (850, 800), (700, 850), (650, 838), (560, 885), (440, 888), (330, 880), (220, 840), (150, 770), (110, 680), (105, 600), (122, 520), (152, 430), (217, 330), (260, 282), (270, 242), (217, 255), (232, 190), (257, 130), (252, 95)]
    braco = [(342, 870), (435, 895), (440, 968), (540, 1058), (640, 1093), (760, 1078), (940, 1008), (974, 998), (974, 1040), (760, 1113), (640, 1130), (560, 1113), (450, 1048), (385, 1043), (357, 980)]
    pe = [(716, 630), (920, 464), (950, 462), (974, 490), (974, 540), (740, 660), (714, 655)]
    alca = [(262, 108), (190, 94), (100, 101), (45, 137), (13, 192), (21, 270), (51, 370), (101, 470), (181, 590), (281, 710), (381, 822), (480, 896), (560, 931), (650, 944), (730, 900), (800, 830), (850, 782)]
    return poligono(im.size, ("area", c(corpo), 0), ("area", c(braco), 0), ("area", c(pe), 0), ("fio", c(alca), 16))


# id do produto: (foto, máscara, volume)
ITENS = {
    "campbag": ("ACESSORIOS DE PESCA/CAMPBAG/CAMPBAG.jpeg", campbag, 1.0),
    "alicate-pega-peixe-flutuante": ("ACESSORIOS DE PESCA/ALICATE_PEGA_PEIXE_FLUTUANTE/ALICATE_PEGA_PEIXE_FLUTUANTE.jpeg", alicate, .25),
    "molinete-shimano": ("MOLINETES/SHIMANO1/SHIMANO.jpeg", molinete, 1.0),
}
SAIDA.mkdir(parents=True, exist_ok=True)
for pid, (foto, mascara, vol) in ITENS.items():
    im = ImageOps.exif_transpose(Image.open(FOTOS / foto)).convert("RGB")
    a = mascara(im)
    x0, y0, x1, y1 = a.point(lambda v: 255 * (v > 30)).getbbox()
    k = (L - 24) / max(x1 - x0, y1 - y0)
    t = (round((x1 - x0) * k), round((y1 - y0) * k))
    cor, al = im.crop((x0, y0, x1, y1)).resize(t, Image.LANCZOS), a.crop((x0, y0, x1, y1)).resize(t, Image.LANCZOS)
    C, A = np.zeros((L, L, 3)), np.zeros((L, L))
    px = (L - t[0]) // 2
    C[12:12 + t[1], px:px + t[0]], A[12:12 + t[1], px:px + t[0]] = np.asarray(cor), np.asarray(al) / 255
    i = distance_transform_edt(A < .9, return_distances=False, return_indices=True)
    C = C[i[0], i[1]]  # cor da borda estendida: sem halo no contorno
    d = distance_transform_edt(A > .5)
    d = gaussian_filter(np.sqrt(np.clip(d / 62, 0, 1)) * vol, 5) * 255
    f = np.zeros((L, L * 2, 4), "u1")
    f[:, :L, :3], f[:, :L, 3], f[:, L:, :3], f[:, L:, 3] = C, A * 255, d[..., None], 255
    Image.fromarray(f).save(SAIDA / f"{pid}.webp", quality=86, method=6, exact=True)
    print(pid, t, (SAIDA / f"{pid}.webp").stat().st_size // 1024, "KB")
