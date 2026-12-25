# DiggerSurf — lista asset

Gioco arcade web originale. Il protagonista è **Gelo**, una creatura mutaforma che cambia aspetto in ogni mondo.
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
| `gelo_abisso.png` | 256×256 | Gelo a forma di pesce tondo |
| `gelo_dune.png` | 256×256 | Gelo a forma di talpa scavatrice |
| `gelo_vulcano.png` | 256×256 | Gelo a forma di uccello di brace |
| `gelo_tuffo.png` | 256×256 | posa di tuffo verso il basso (usata da tutte le forme, tinta dal gioco) |

## Nemici (cartella `assets/enemies/`), 192×192 ciascuno
| File | Mondo | Soggetto |
|---|---|---|
| `abisso_medusa.png` | Abisso | medusa luminosa |
| `abisso_ricci.png` | Abisso | riccio di mare con aculei (armatura) |
| `abisso_cannone.png` | Abisso | pesce-cannone che spara bolle |
| `dune_scorpione.png` | Dune | scorpione di vetro |
| `dune_scarabeo.png` | Dune | scarabeo corazzato (armatura) |
| `dune_cactus.png` | Dune | cactus che lancia spine |
| `vulcano_salamandra.png` | Vulcano | salamandra di fuoco |
| `vulcano_golem.png` | Vulcano | golem di ossidiana (armatura) |
| `vulcano_pipistrello.png` | Vulcano | pipistrello di cenere |

## Boss (cartella `assets/bosses/`), 512×512 ciascuno
| File | Soggetto |
|---|---|
| `boss_abisso.png` | **Re Corallo**, grande creatura di corallo con corona di tentacoli |
| `boss_dune.png` | **Colosso di Sabbia**, gigante di sabbia e cristalli |
| `boss_vulcano.png` | **Wyrm di Magma**, serpente-drago di lava |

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
4 + 9 + 3 + 4 + 9 = **29 immagini**. Gli altri 4 mondi futuri seguiranno la stessa convenzione dei nomi.
