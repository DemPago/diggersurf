#!/usr/bin/env python3
"""Nemici per mondo: due fogli per mondo (A: 3 nemici di superficie, B: ostacolo + servitore + proiettili), ognuno 3 righe x 4 pose.
Ogni riga diventa una striscia 1600x300 (4 celle 400x300) in assets/enemies/w_<mondo>_<ruolo>.png
 A: skiff (tiratore), barge (corazzato), raider (incursore);  B: hazard, minion, proj
Uso: python tools/enemy_pack.py abisso=A.jpeg,B.jpeg dune=A.jpeg,B.jpeg ..."""
import sys, os
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from strip_bg import strip

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'enemies')
CW, CH = 400, 300

def rows_of(path):
    im = strip(Image.open(os.path.expanduser(path)).convert('RGBA').resize((2000, 1125), Image.LANCZOS))
    W, H = im.size; out = []
    for r in range(3):
        row = []
        for c in range(4):
            cell = im.crop((c * W // 4, r * H // 3, (c + 1) * W // 4, (r + 1) * H // 3))
            bb = cell.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox()
            row.append(cell.crop(bb) if bb else Image.new('RGBA', (8, 8)))
        out.append(row)
    return out

def strip_img(row, bottom=True, fit=(300, 240)):
    k = min(fit[0] / max(x.width for x in row[:3]), fit[1] / max(x.height for x in row[:3]))
    sheet = Image.new('RGBA', (CW * 4, CH), (0, 0, 0, 0))
    for i, x in enumerate(row):
        kk = min(k, (CW - 8) / x.width, (CH - 8) / x.height)
        s = x.resize((max(1, int(x.width * kk)), max(1, int(x.height * kk))), Image.LANCZOS)
        px = i * CW + (CW - s.width) // 2
        py = (CH - 14 - s.height) if bottom else (CH - s.height) // 2
        sheet.alpha_composite(s, (px, py))
    return sheet

def main():
    for a in sys.argv[1:]:
        w, files = a.split('=', 1); fa, fb = files.split(',')
        A = rows_of(fa); B = rows_of(fb)
        for name, row, bot, fit in [('skiff', A[0], True, (300, 240)), ('barge', A[1], True, (330, 250)), ('raider', A[2], True, (300, 240)),
                                    ('hazard', B[0], False, (260, 230)), ('minion', B[1], False, (330, 200)), ('proj', B[2], False, (340, 160))]:
            strip_img(row, bot, fit).save(os.path.join(ROOT, 'w_%s_%s.png' % (w, name)), optimize=True)
        print(w, 'ok', file=sys.stderr)
main()
