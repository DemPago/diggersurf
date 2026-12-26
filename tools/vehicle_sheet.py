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
    im = strip(Image.open(os.path.expanduser(path)).convert('RGBA').resize((2400, 1350), Image.LANCZOS))
    im.save(os.path.join(root, 'assets', 'gear', 'veh_%s.webp' % name), quality=90, method=6)
    a = np.array(im.getchannel('A')); boxes = []
    for i in range(12):
        cx, cy = (i % 4) * 600, (i // 4) * 450
        m = a[cy:cy + 450, cx:cx + 600] > 40
        ys, xs = np.where(m)
        boxes.append([round(v * 2 / 3) for v in (xs.min(), ys.min(), xs.max(), ys.max())])
    lines.append('DS.SPR.veh_%s = %s;' % (name, json.dumps(boxes).replace(' ', '')))
    print('ok', name)
open(os.path.join(root, 'sprite-progetti', 'veh_sprdata.txt'), 'a').write('\n'.join(lines) + '\n')
print('\n'.join(lines))
