#!/usr/bin/env python3
"""Fogli "super" di Gelo (4x3 pose con alone luminoso su fondo bianco) -> assets/player/gelo_<forma>_<g>_super.png (1600x900, alpha morbida)
e righe da aggiungere a src/sprdata.js (riquadri delle pose + scala).
Uso: python tools/super_sheet.py fish_m=file.jpeg fish_f=... mole_m=... [--spr]   (--spr stampa le righe per sprdata.js)"""
import sys, os, json, re
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')

def process(path):
    im = Image.open(os.path.expanduser(path)).convert('RGB').resize((1600, 900), Image.LANCZOS)
    a = np.asarray(im).astype(np.float32)
    mn = a.min(axis=2)
    outline = ndi.binary_dilation(mn < 110, iterations=1)
    lab, n = ndi.label(~outline)
    border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    outside = np.isin(lab, list(border)) | outline & ndi.binary_dilation(np.isin(lab, list(border)), iterations=2)
    inside = ~outside
    # fuori dalla sagoma: "colore su alpha" (l'alone dorato diventa trasparenza morbida)
    al = np.clip((255 - mn) / 255.0, 0, 1)
    safe = np.maximum(al, 1e-3)[..., None]
    col = np.clip((a - 255 * (1 - al[..., None])) / safe, 0, 255)
    alpha = np.where(inside, 1.0, np.clip(al * 1.6, 0, 1))
    alpha[(~inside) & (mn > 247)] = 0
    rgb = np.where(inside[..., None], a, col)
    out = np.dstack([rgb, alpha * 255]).astype(np.uint8)
    return Image.fromarray(out, 'RGBA')

def boxes(img):
    A = np.asarray(img)[..., 3]; res = []
    for r in range(3):
        for c in range(4):
            cell = A[r * 300:(r + 1) * 300, c * 400:(c + 1) * 400] > 200
            ys, xs = np.where(cell)
            if len(xs) < 50: res.append([100, 80, 300, 220, 260, 110]); continue
            l, rr, t, b = int(xs.min()), int(xs.max()), int(ys.min()), int(ys.max())
            res.append([l, t, rr, b, int(l + 0.78 * (rr - l)), int(t + 0.3 * (b - t))])
    return res

def main():
    spr = '--spr' in sys.argv; out = []
    for a in sys.argv[1:]:
        if a.startswith('--'): continue
        name, path = a.split('=', 1)
        img = process(path); dest = os.path.join(ROOT, 'assets', 'player', 'gelo_%s_super.png' % name)
        img.save(dest, optimize=True); bx = boxes(img)
        out.append((name, bx)); print(name, os.path.getsize(dest) // 1024, 'KB', file=sys.stderr)
    if spr:
        for name, bx in out: print('DS.SPR.%s_super = %s;' % (name, json.dumps(bx, separators=(',', ':'))))
main()
