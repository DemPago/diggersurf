#!/usr/bin/env python3
"""Foglio soldati (PNG con alpha): 3 righe (mitragliere, bazookista, cecchino) x 4 pose (base, mira, sparo, KO)
-> assets/enemies/sol_<tipo>.webp, celle 1400x600 (scala 2x), piedi a y=568, centro sulle gambe.
Uso: python tools/soldier_sheet.py ~/Downloads/foglio.png"""
import sys, os
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'enemies')
img = Image.open(os.path.expanduser(sys.argv[1])).convert('RGBA'); a = np.array(img)
al = a[..., 3] / 255.0
lab, n = ndi.label(ndi.binary_dilation(al > 0.5, iterations=30))
comps = [(s[1].start, s[0].start, s[1].stop, s[0].stop, i + 1) for i, s in enumerate(ndi.find_objects(lab))]
print('componenti', len(comps))
rows = [[], [], []]
for c in comps: rows[min(2, int((c[1] + c[3]) / 2 / (img.height / 3)))].append(c)
CW, CH = 1400, 600
for name, row in zip(['gunner', 'bazooka', 'sniper'], rows):
    row.sort(key=lambda c: c[0]); assert len(row) == 4, (name, len(row))
    sheet = Image.new('RGBA', (CW * 4, CH)); s = None
    for i, c in enumerate(row):
        x0, y0, x1, y1, L = c; sub = a[y0:y1, x0:x1].copy(); sub[..., 3] = np.where(lab[y0:y1, x0:x1] == L, sub[..., 3], 0)
        ys, xs = np.where(sub[..., 3] > 40); b = (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)
        if s is None: s = 2 * 256 / (b[3] - b[1])
        if i == 3: cx = xs.mean()
        else:                                              # centro sulle gambe (ultimo quarto in basso)
            low = ys > ys.max() - (ys.max() - ys.min()) * 0.22; cx = xs[low].mean()
        im = Image.fromarray(sub).resize((round(sub.shape[1] * s), round(sub.shape[0] * s)), Image.LANCZOS)
        ox = round(CW / 2 - cx * s); oy = round(568 - (ys.max() + 1) * s)
        crop = im.crop((max(0, -ox), max(0, -oy), min(im.width, CW - ox), min(im.height, CH - oy)))
        sheet.alpha_composite(crop, (i * CW + max(0, ox), max(0, oy)))
        print(name, i, 'x', ox, ox + im.width, 'y', oy, oy + im.height)
    sheet.save(os.path.join(root, 'sol_%s.webp' % name), quality=90, method=6)
print('ok')
