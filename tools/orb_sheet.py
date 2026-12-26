#!/usr/bin/env python3
"""Foglio 'volpe + palla di energia' (PNG con alpha: 4 pose in alto, 4 frame della palla in basso)
-> assets/fx/fox_shoot.webp (4 pose, celle 1200x600, piedi a y=568) e assets/fx/orb.webp (4 frame, celle 512x256).
Uso: python tools/orb_sheet.py ~/Downloads/foglio.png"""
import sys, os
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'fx')
a = np.array(Image.open(os.path.expanduser(sys.argv[1])).convert('RGBA')).astype(np.float32)
rgb, al = a[..., :3], a[..., 3] / 255
# colore pulito: media pesata dall'alpha, cosi' il grigio dei pixel trasparenti non sporca i bordi
g = lambda x, s: ndi.gaussian_filter(x, s)
cr = np.stack([g(rgb[..., i] * al, 3) for i in range(3)], -1) / np.maximum(g(al, 3), 1e-3)[..., None]
blue = (rgb[..., 2] > rgb[..., 0] + 25) | (al < 0.99)
clean = np.clip((g(al, 3.2) - 0.18) / 0.5, 0, 1)
out_a = np.where(~blue & (al > 0.95), al, np.where(blue, clean, np.maximum(clean, al * 0.0)))
out_rgb = np.where((al > 0.95)[..., None] & ~blue[..., None], rgb, cr)
img = np.dstack([np.clip(out_rgb, 0, 255), out_a * 255]).astype(np.uint8)
lab, n = ndi.label(ndi.binary_dilation(al > 0.5, iterations=25))
comps = sorted([(s[1].start, s[0].start, s[1].stop, s[0].stop, i + 1) for i, s in enumerate(ndi.find_objects(lab))], key=lambda c: (c[1] > 760, c[0]))
tops, bots = comps[:4], comps[4:]
def crop(c):
    m = (lab == c[4]); x0, y0, x1, y1 = c[:4]
    sub = img[y0:y1, x0:x1].copy(); sub[..., 3] = np.where(m[y0:y1, x0:x1], sub[..., 3], 0)
    return Image.fromarray(sub), sub
def bbox(sub): ys, xs = np.where(sub[..., 3] > 40); return xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
# --- pose della volpe
CW, CH = 1200, 600
sheet = Image.new('RGBA', (CW * 4, CH)); s = None
for i, c in enumerate(tops):
    im, sub = crop(c); b = bbox(sub)
    if s is None: s = 2 * 251 / (b[3] - b[1])               # stessa altezza della volpe 'base' (251 unita' x2)
    nb = (sub[..., 2] <= sub[..., 0] + 25) & (sub[..., 3] > 200)
    ys, xs = np.where(nb); cxm = xs.mean(); fy = ys.max() + 1
    im2 = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
    ox = round(CW / 2 - cxm * s); oy = round(568 - fy * s)
    sheet.alpha_composite(im2, (i * CW + ox, oy)) if ox >= 0 and oy >= 0 and ox + im2.width <= CW else sheet.alpha_composite(im2.crop((max(0, -ox), max(0, -oy), min(im2.width, CW - ox), min(im2.height, CH - oy))), (i * CW + max(0, ox), max(0, oy)))
    print('pose', i, 'x', ox, ox + im2.width, 'y', oy, oy + im2.height)
sheet.save(os.path.join(root, 'fox_shoot.webp'), quality=90, method=6)
# --- frame della palla: la testa (altezza del riquadro = 200) sta al centro della cella
OW, OH = 512, 256; osh = Image.new('RGBA', (OW * 4, OH))
for i, c in enumerate(bots):
    im, sub = crop(c); b = bbox(sub); h = b[3] - b[1]; k = 200 / h
    im = im.crop(b).resize((round((b[2] - b[0]) * k), 200), Image.LANCZOS)
    hx = im.width - 100 if i in (1, 2) else im.width / 2        # frame con scia: la testa e' a destra
    osh.alpha_composite(im, (i * OW + round(OW / 2 - hx), 28)) if OW / 2 - hx >= 0 else osh.alpha_composite(im.crop((round(hx - OW / 2), 0, im.width, 200)), (i * OW, 28))
osh.save(os.path.join(root, 'orb.webp'), quality=90, method=6)
print('ok')
