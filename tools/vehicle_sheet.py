#!/usr/bin/env python3
"""Fogli veicolo 4x3 (12 stadi di danno) -> assets/gear/veh_<nome>.webp (2400x1350, sfondo trasparente)
e riga con i riquadri (unita 1600x900) da incollare in src/sprdata.js.
Uso: python tools/vehicle_sheet.py ape=~/Downloads/a.jpeg camion=~/Downloads/b.jpeg ..."""
import sys, os, json
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from strip_bg import strip

root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
lines = []
for it in sys.argv[1:]:
    name, path = it.split('=', 1)
    src = Image.open(os.path.expanduser(path)).convert('RGBA')
    if np.array(src.getchannel('A')).min() < 10:            # PNG con alpha vero: niente flood-fill, solo pulizia dei bordi
        from scipy import ndimage as ndi
        arr = np.array(src).astype(np.float32); al = arr[..., 3] / 255; cl = np.clip((ndi.gaussian_filter(al, 2.0) - 0.12) / 0.55, 0, 1)
        arr[..., 3] = np.where(al > 0.95, al, cl) * 255; im = Image.fromarray(arr.astype(np.uint8)).resize((2400, 1350), Image.LANCZOS)
    else:
        im = strip(src.resize((2400, 1350), Image.LANCZOS))
    # ogni pezzo (fumo, fiamme) appartiene alla cella in cui sta il suo baricentro: il resto sconfinato nelle celle vicine si cancella
    from scipy import ndimage as ndi
    arr = np.array(im); lab, n = ndi.label(ndi.binary_dilation(arr[..., 3] > 40, iterations=3))
    cy, cx = np.array(ndi.center_of_mass(arr[..., 3] > 40, lab, range(1, n + 1))).T
    owner = np.concatenate([[-1], (np.minimum(2, (cy // 450).astype(int)) * 4 + np.minimum(3, (cx // 600).astype(int)))])
    ys, xs = np.mgrid[0:1350, 0:2400]; here = np.minimum(2, ys // 450) * 4 + np.minimum(3, xs // 600)
    arr[..., 3] = np.where((lab > 0) & (owner[lab] != here), 0, arr[..., 3]); im = Image.fromarray(arr)
    im.save(os.path.join(root, 'assets', 'gear', 'veh_%s.webp' % name), quality=90, method=6)
    a = np.array(im.getchannel('A')); boxes = []
    for i in range(12):
        cx, cy = (i % 4) * 600, (i // 4) * 450
        m = a[cy:cy + 450, cx:cx + 600] > 40
        ys, xs = np.where(m)
        boxes.append([round(v * 2 / 3) for v in (xs.min(), ys.min(), xs.max(), ys.max())])
    lines.append('DS.SPR.veh_%s = %s;' % (name, json.dumps(boxes).replace(' ', '')))
    print('ok', name)
open(os.path.join(root, 'sprite-progetti', os.environ.get('VEH_OUT','veh_sprdata.txt')), 'a').write('\n'.join(lines) + '\n')
print('\n'.join(lines))
