# DiggerSurf — lista asset

Gioco arcade web originale. Il protagonista è **Gelo**, un velocista blu con aculei all'indietro che cambia forma in ogni mondo (personaggio originale).
Se un file manca il gioco usa il disegno procedurale su Canvas, quindi si può partire anche senza immagini.

## Stile artistico (uguale per tutti gli asset)
- Illustrazione vettoriale piatta con **contorno scuro spesso** (cel-shading), 2–3 toni per colore, una luce di bordo chiara sul lato in alto a sinistra.
- Forme morbide e arrotondate, occhi grandi, niente testo dentro le immagini.
- Sfondo **trasparente** per tutti gli sprite (PNG con alpha).
- Direzione: personaggi rivolti a **destra**.
- Palette per mondo:
  - Abisso: blu profondo `#0b2a4a`, turchese `#1fb5c9`, corallo `#ff6f61`
  - Dune: sabbia `#e8b86a`, terracotta `#b5532e`, viola crepuscolo `#4a2c5a`
  - Vulcano: nero `#1a1214`, rosso lava `#e63b1f`, arancio `#ffa534`

Prompt base per generare le immagini (da completare con il soggetto):
`flat vector game sprite, thick dark outline, cel shaded, soft rounded shapes, big eyes, rim light top-left, transparent background, facing right, [SOGGETTO], [PALETTE DEL MONDO]`

## Protagonista (cartella `assets/player/`)
| File | Dimensione | Contenuto |
|---|---|---|
| `gelo_abisso.png` | 256×256 | Gelo: pesce velocista blu con aculei all'indietro, pinne arancioni e sguardo spavaldo |
| `gelo_dune.png` | 256×256 | Gelo: talpa blu con aculei, occhialoni e artigli |
| `gelo_vulcano.png` | 256×256 | Gelo: uccello blu con aculei, coda e ala di fiamma |
| `gelo_tuffo.png` | 256×256 | posa di tuffo verso il basso (usata da tutte le forme, tinta dal gioco) |

## Barche nemiche (cartella `assets/enemies/`), sul filo dell'acqua
Disegnate di profilo con la prua a destra, appoggiate sulla linea dell'acqua (la parte sommersa si vede tenue).
Una sola immagine per tipo: il gioco la colora e la adatta al mondo solo se usi il disegno procedurale.
| File | Dimensione | Soggetto |
|---|---|---|
| `barca_piccola.png` | 384×256 | barchetta con un cacciatore che lancia arpioni |
| `barca_corazzata.png` | 448×256 | chiatta corazzata con cannone (armatura) |
| `barca_veloce.png` | 448×192 | motoscafo veloce che sfreccia sull'acqua |

## Pericolo sott'acqua, uno per mondo (`assets/enemies/`), 192×192
| File | Soggetto |
|---|---|
| `abisso_ricci.png` | riccio di mare con aculei (armatura) |
| `dune_scarabeo.png` | scarabeo corazzato (armatura) |
| `vulcano_golem.png` | golem di ossidiana (armatura) |

## Cibo
Il cibo è piccolo e viene disegnato dal gioco (pesciolini, larve, scintille), non servono immagini.

## L'unico boss (`assets/bosses/`)
| File | Dimensione | Soggetto |
|---|---|---|
| `boss_nave.png` | 768×512 | **Nave Magmatica**, grande nave da guerra con capitano e cannoni (ultimo mondo) |

## Oggetti e proiettili (cartella `assets/items/`)
| File | Dimensione | Contenuto |
|---|---|---|
| `gemma.png` | 128×128 | Gemma Magica, luminosa |
| `proiettile_bolla.png` | 64×64 | bolla nemica |
| `proiettile_spina.png` | 64×64 | spina |
| `proiettile_fuoco.png` | 64×64 | palla di fuoco |

## Sfondi con parallasse (cartella `assets/backgrounds/`)
Per ogni mondo **3 livelli**. Tutti **1920×1080**, con i bordi sinistro e destro che combaciano (si ripetono in orizzontale).
| File | Livello |
|---|---|
| `<mondo>_lontano.png` | cielo o fondale lontano, opaco, colori sfumati |
| `<mondo>_medio.png` | sagome intermedie, sfondo trasparente |
| `<mondo>_vicino.png` | primo piano (rocce, piante, ossa), sfondo trasparente, solo nella parte bassa |

`<mondo>` = `abisso`, `dune`, `vulcano` (9 file in tutto).

## Totale
Gelo 3 + barche 3 + pericoli 3 + boss 1 + gemma 1 + sfondi 9 = **20 immagini**. Gli altri mondi futuri seguiranno la stessa convenzione dei nomi.
