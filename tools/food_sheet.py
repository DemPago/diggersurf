#!/usr/bin/env python3
"""Foglio 4 colonne x 3 righe di creature (sfondo bianco) -> assets/food/<nome>.png, 1024x576 (celle 256x192, soggetto centrato).
Uso: python tools/food_sheet.py nome=file.jpeg ..."""
import sys, os
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from strip_bg import strip

CW, CH = 256, 192
def run(name, path):
    im = strip(Image.open(os.path.expanduser(path)))
    W, H = im.size; out = Image.new('RGBA', (CW * 4, CH * 3), (0, 0, 0, 0))
    cells = []
    for r in range(3):
        row = []
        for c in range(4):
            cell = im.crop((c * W // 4, r * H // 3, (c + 1) * W // 4, (r + 1) * H // 3))
            bb = cell.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox()
            row.append(cell.crop(bb) if bb else cell)
        cells.append(row)
    for r, row in enumerate(cells):
        k = min((CW - 12) / max(x.width for x in row), (CH - 12) / max(x.height for x in row))
        for c, x in enumerate(row):
            s = x.resize((max(1, int(x.width * k)), max(1, int(x.height * k))), Image.LANCZOS)
            out.alpha_composite(s, (c * CW + (CW - s.width) // 2, r * CH + (CH - s.height) // 2))
    os.makedirs(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'food'), exist_ok=True)
    out.save(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'food', name + '.png'))
for a in sys.argv[1:]:
    n, p = a.split('=', 1); run(n, p)
