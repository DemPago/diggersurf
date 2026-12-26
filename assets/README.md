# Sprite

Se un file manca, il gioco disegna da solo la versione procedurale su Canvas.

## Gelo (fogli 4x3 di pose, 1600x900, sfondo trasparente) — `assets/player/gelo_<forma>_<f|m>.png`
Forme: `fish`, `mole`, `bird`, `dragon`. `f` = Lei, `m` = Lui/Neutro. Pose (riga per riga):
0 base · 1 azione · 2 planata/nuoto · 3 stordito · 4 scatto · 5 attacco · 6 colpito · 7 ko · 8 energia · 9 furioso · 10 canta · 11 stanco.
Elmo e armatura sono disegnati dal gioco sopra lo sprite. Dopo aver cambiato un foglio, rigenera `src/sprdata.js` (riquadri e teste delle pose).

## Nemici (una posa, rivolta a DESTRA, sfondo trasparente, ritagliata) — `assets/enemies/e_<tipo>.png`
Barche: `skiff`, `barge`, `raider` · fondali: `urchin`, `scarab`, `golem` ·
boss: `icebreaker`, `sandskiff`, `galleon`, `logger`, `driller`, `airship`, `mothership` ·
servitori dei boss: `shark`, `mole`, `missile`, `saw`.
Per togliere lo sfondo bianco: `python tools/strip_bg.py skiff=~/Downloads/file.jpeg ...` (vedi l'intestazione dello script).
I prompt pronti sono in `assets/PROMPTS.md`.
