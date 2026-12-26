#!/usr/bin/env python3
"""Nemici del sottosuolo (PNG con alpha, righe da 4 pose: base, movimento, attacco, KO).
-> assets/enemies/w_<mondo>_deep.webp (4 celle 800x600, veicolo centrato) e assets/fx/torp.webp (4 siluri, celle 512x256).
Uso: python tools/deep_pack.py sprite-progetti/deep_a.png sprite-progetti/deep_b.png sprite-progetti/deep_c.png"""
import sys, os
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets')
LAYOUT = [(['abisso', 'cristalli', 'nucleo'], 3), (['dune', 'vulcano', 'foresta'], 3), (['cielo', 'TORP'], 2)]
g = lambda x, s: ndi.gaussian_filter(x, s)

def load(path):
    a = np.array(Image.open(os.path.expanduser(path)).convert('RGBA')).astype(np.float32)
    al = a[..., 3] / 255
    clean = np.clip((g(al, 2.2) - 0.12) / 0.55, 0, 1)
    out_a = np.where(al > 0.95, al, clean)
    cr = np.stack([g(a[..., i] * al, 2.2) for i in range(3)], -1) / np.maximum(g(al, 2.2), 1e-3)[..., None]
    rgb = np.where((al > 0.95)[..., None], a[..., :3], cr)
    return np.dstack([np.clip(rgb, 0, 255), out_a * 255]).astype(np.uint8), al

def poses(img, al, nrows, split=False):
    H, W = al.shape
    if split:                                   # riga di siluri vicini: una colonna alla volta
        out = {}
        for c in range(4):
            x0, x1 = c * W // 4, (c + 1) * W // 4; sub = img.copy(); sub[..., 3] = 0; sub[:, x0:x1, 3] = img[:, x0:x1, 3]; sub[H // 2:, :, 3] = sub[H // 2:, :, 3]
            ys, xs = np.where(sub[..., 3] > 40)
            sel = ys > H // 2
            m = np.zeros((H, W), bool); m[ys[sel], xs[sel]] = True; sub[..., 3] = np.where(m, sub[..., 3], 0)
            ys, xs = np.where(sub[..., 3] > 40)
            out[(1, c)] = (Image.fromarray(sub), (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1), (xs.mean(), ys.mean()))
        return out
    lab, n = ndi.label(ndi.binary_dilation(al > 0.5, iterations=25))
    groups = {}
    for i, s in enumerate(ndi.find_objects(lab)):
        cy = (s[0].start + s[0].stop) / 2; cx = (s[1].start + s[1].stop) / 2
        groups.setdefault((min(nrows - 1, int(cy / (H / nrows))), min(3, int(cx / (W / 4)))), []).append(i + 1)
    out = {}
    for key, ids in groups.items():
        m = np.isin(lab, ids); sub = img.copy(); sub[..., 3] = np.where(m, sub[..., 3], 0)
        ys, xs = np.where(sub[..., 3] > 40)
        out[key] = (Image.fromarray(sub), (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1), (xs.mean(), ys.mean()))
    return out

for names, nrows in LAYOUT:
    path = sys.argv[1 + LAYOUT.index((names, nrows))]
    img, al = load(path); P = poses(img, al, nrows)
    if 'TORP' in names: P.update(poses(img, al, nrows, split=True))
    for r, name in enumerate(names):
        if name == 'TORP':
            sheet = Image.new('RGBA', (512 * 4, 256))
            for c in range(4):
                im, b, cen = P[(r, c)]; w = b[2] - b[0]; h = b[3] - b[1]; s = min(480 / w, 220 / h)
                tile = im.crop(b).resize((round(w * s), round(h * s)), Image.LANCZOS)
                sheet.alpha_composite(tile, (c * 512 + (512 - tile.width) // 2, (256 - tile.height) // 2))
            sheet.save(os.path.join(root, 'fx', 'torp.webp'), quality=90, method=6); print('torp ok'); continue
        sheet = Image.new('RGBA', (800 * 4, 600)); s = None
        for c in range(4):
            im, b, cen = P[(r, c)]
            if s is None: s = min(480 / (b[2] - b[0]), 400 / (b[3] - b[1]))
            rs = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
            ox = round(400 - cen[0] * s); oy = round(300 - cen[1] * s)
            crop = rs.crop((max(0, -ox), max(0, -oy), min(rs.width, 800 - ox), min(rs.height, 600 - oy)))
            sheet.alpha_composite(crop, (c * 800 + max(0, ox), max(0, oy)))
        sheet.save(os.path.join(root, 'enemies', 'w_%s_deep.webp' % name), quality=90, method=6); print(name, 'ok')
