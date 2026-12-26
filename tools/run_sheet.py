#!/usr/bin/env python3
"""Taglia un'immagine con le animazioni di corsa (una riga per personaggio, 6 frame) e crea i fogli assets/player/gelo_<chiave>_run.png
(griglia 4x3, i frame 0-5 usati) più i riquadri in src/sprdata.js.  Uso: python tools/run_sheet.py immagine.jpeg
Righe, dall'alto: bird_f bird_m fish_m fish_f dragon_m dragon_f mole_m mole_f fox soldier."""
import sys, os, json, re
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib.util
spec = importlib.util.spec_from_file_location('sb', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'strip_bg.py')); sb = importlib.util.module_from_spec(spec); spec.loader.exec_module(sb)
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
ROWS = ['bird_f', 'bird_m', 'fish_m', 'fish_f', 'dragon_m', 'dragon_f', 'mole_m', 'mole_f', 'fox', 'soldier']
GROUND = {'mole_m', 'mole_f', 'fox', 'soldier'}

def bands(mask, axis, gap, minsz):
    prof = mask.any(axis=axis); idx = np.where(prof)[0]; out = []; s = p = None
    for i in idx:
        if s is None: s = p = i
        elif i - p > gap: out.append((s, p)); s = p = i
        else: p = i
    if s is not None: out.append((s, p))
    return [b for b in out if b[1] - b[0] >= minsz]

def main():
    im = sb.strip(Image.open(os.path.expanduser(sys.argv[1])).convert('RGBA')); a = np.array(im); m = a[..., 3] > 40
    spr = open(os.path.join(ROOT, 'src/sprdata.js')).read(); spr = re.sub(r' DS\.SPR\.[a-z_]+_run = .*?;(?= DS|\n|$)', '', spr)
    # componenti connesse → assegnate alla riga (10 centri verticali) e alla colonna (6 centri orizzontali) più vicine
    F = 2720 / 1400.0; RY = [60, 150, 215, 285, 355, 430, 515, 580, 645, 730]; CX = [210, 400, 600, 800, 990, 1190]
    lab, n = ndi.label(ndi.binary_dilation(m, iterations=1)); objs = ndi.find_objects(lab); out = {}
    comps = []; cell = {}
    for i, sl in enumerate(objs):
        if ((lab[sl] == i + 1) & m[sl]).sum() < 150: continue
        comps.append((sl[1].start, sl[1].stop - 1, sl[0].start, sl[0].stop - 1))
    def kmeans(vals, init):                                   # 1D, centri iniziali = stime
        c = np.array(init, float)
        for _ in range(30):
            lbl = np.argmin(np.abs(np.array(vals)[:, None] - c[None, :]), axis=1)
            for j in range(len(c)):
                if (lbl == j).any(): c[j] = np.array(vals)[lbl == j].mean()
        return c
    ys = [(c[2] + c[3]) / 2 / F for c in comps]; xs = [(c[0] + c[1]) / 2 / F for c in comps]
    RY = kmeans(ys, RY); CX = kmeans(xs, CX); print('righe y', [round(v) for v in RY], 'colonne x', [round(v) for v in CX])
    for box in comps:
        cy_, cx_ = (box[2] + box[3]) / 2 / F, (box[0] + box[1]) / 2 / F
        r = int(np.argmin(np.abs(RY - cy_))); c_ = int(np.argmin(np.abs(CX - cx_)))
        o = cell.get((r, c_)); cell[(r, c_)] = box if o is None else (min(o[0], box[0]), max(o[1], box[1]), min(o[2], box[2]), max(o[3], box[3]))
    for r, name in enumerate(ROWS):
        key = name
        crops = [cell[(r, c_)] for c_ in range(6) if (r, c_) in cell]; print(name, len(crops), [c_ for c_ in range(6) if (r, c_) not in cell])
        # scala: stessa dimensione del personaggio nelle pose ferme
        idle_key = 'fox' if name == 'fox' else name
        sp = json.loads(re.search(r'"%s":(\[\[.*?\]\])' % idle_key, spr).group(1)) if name != 'fox' and name != 'soldier' else None
        if name == 'fox': sp = json.loads(re.search(r'DS\.SPR\.fox = (\[\[.*?\]\]);', spr).group(1))
        if name == 'soldier': sp = json.loads(re.search(r'DS\.SPR\.soldier = (\[\[.*?\]\]);', spr).group(1))
        ref = sp[0]; rw, rh = ref[2] - ref[0], ref[3] - ref[1]
        mw = np.mean([c[1] - c[0] for c in crops]); mh = np.mean([c[3] - c[2] for c in crops])
        k = (rh / mh) if name == 'soldier' else (rw / mw)
        k = min(k, 380 / max(c[1] - c[0] for c in crops), 280 / max(c[3] - c[2] for c in crops))
        sheet = Image.new('RGBA', (1600, 900), (0, 0, 0, 0)); boxes = []
        for i, (x0, x1, t0, t1) in enumerate(crops[:6]):
            cr = im.crop((x0, t0, x1 + 1, t1 + 1)); w, h = max(1, round(cr.width * k)), max(1, round(cr.height * k)); cr = cr.resize((w, h), Image.LANCZOS)
            cx, cy = (i % 4) * 400, (i // 4) * 300; px = cx + (400 - w) // 2
            py = cy + (300 - 20 - h) if name in GROUND else cy + (300 - h) // 2
            sheet.alpha_composite(cr, (px, py)); boxes.append([px - cx, py - cy, px - cx + w, py - cy + h, px - cx + int(w * 0.84), py - cy + int(h * 0.55)])
        while len(boxes) < 12: boxes.append(boxes[0])
        sheet.save(os.path.join(ROOT, 'assets/player/gelo_%s_run.png' % key), optimize=True); out[key + '_run'] = boxes
    spr = spr.rstrip() + ''.join(' DS.SPR.%s = %s;' % (k, json.dumps(v)) for k, v in out.items()) + '\n'
    open(os.path.join(ROOT, 'src/sprdata.js'), 'w').write(spr); print('ok', list(out))
main()
