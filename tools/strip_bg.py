#!/usr/bin/env python3
"""Toglie lo sfondo bianco da immagini generate (JPEG/PNG) e le salva come sprite del gioco.

Uso (serve: pip install pillow numpy scipy, meglio in un virtualenv):
  python tools/strip_bg.py skiff=~/Downloads/a.jpeg barge=~/Downloads/b.jpeg
    -> assets/enemies/e_skiff.png, assets/enemies/e_barge.png   (una posa, rivolta a destra, ritagliata)
  python tools/strip_bg.py --sheet fish_m=~/Downloads/foglio.jpeg
    -> assets/player/gelo_fish_m.png  (foglio 4x3 di pose, ridimensionato a 1600x900)
"""
import sys, os
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

def strip(im):
    a = np.array(im.convert('RGBA'))
    mn = a[..., :3].astype(int).min(axis=2)
    lab, _ = ndi.label(mn >= 225)
    edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    bg = np.isin(lab, list(edge))
    near = ndi.binary_dilation(bg, iterations=2) & ~bg
    alpha = np.full(mn.shape, 255, np.uint8); alpha[bg] = 0
    alpha[near] = (np.clip((255 - mn) / 105, 0, 1)[near] * 255).astype(np.uint8)
    a[..., 3] = alpha
    a[near, :3] = (a[near, :3] * 0.85).astype(np.uint8)
    return Image.fromarray(a)

def main():
    args = sys.argv[1:]; sheet = '--sheet' in args
    root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets')
    for it in [x for x in args if x != '--sheet']:
        name, path = it.split('=', 1); im = Image.open(os.path.expanduser(path))
        if sheet:
            out = strip(im.convert('RGBA').resize((1600, 900), Image.LANCZOS)); dest = os.path.join(root, 'gear', name[5:] + '.png') if name.startswith('gear/') else os.path.join(root, 'player', 'gelo_%s.png' % name)
        else:
            im = im.convert('RGBA'); im.thumbnail((900, 900), Image.LANCZOS); out = strip(im)
            bb = out.getchannel('A').point(lambda v: 255 if v > 40 else 0).getbbox()
            if bb: out = out.crop(bb)
            dest = os.path.join(root, 'enemies', 'e_%s.png' % name)
        out.save(dest, optimize=True); print('ok', dest)

if __name__ == '__main__':
    main()
