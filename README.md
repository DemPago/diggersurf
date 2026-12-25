# DiggerSurf

Gioco arcade web per browser (desktop e telefono). Gelo, una creatura mutaforma, nuota, scava e vola in tre mondi:
**Abisso**, **Dune**, **Vulcano**. Ogni mondo ha tre nemici, un boss a fasi e una Gemma Magica che sblocca il mondo dopo.

## Controlli
- Mouse (o dito trascinato): guida Gelo
- **Click / Spazio / tocco**: scatto
- In aria, mentre scendi: **tuffo DONK!**
- Tastiera: WASD o frecce · **M** audio

## Come si gioca
- Lo scatto e il tuffo ti danno la velocità che serve per rompere i nemici corazzati.
- Se li colpisci troppo piano senti **CLINK!** e rimbalzi.
- Un cerchio rosso con "!" avverte che il nemico sta per attaccare: hai un istante per schivare.
- Ogni 5 nemici sconfitti recuperi un cuore. Dopo 10 compare il boss.

## Aprirlo in locale
Basta aprire `index.html` nel browser. Oppure, dalla cartella del gioco:

```
python3 -m http.server 8000
```

e vai su `http://localhost:8000`.

## Pubblicarlo su GitHub Pages
1. Crea un repository (per esempio `diggersurf`) e carica questa cartella.
2. Su GitHub: **Settings → Pages → Build and deployment → Deploy from a branch → `main` / `(root)`**.
3. Dopo un minuto il gioco è su `https://<tuo-utente>.github.io/diggersurf/`.

## Immagini
Il gioco funziona senza immagini: disegna tutto su Canvas.
Se vuoi una grafica ancora più ricca, genera gli sprite della lista in `ASSETS.md`,
mettili nelle cartelle `assets/player`, `assets/enemies`, `assets/bosses`, `assets/items` con gli stessi nomi, e verranno usati al posto dei disegni procedurali.

## Struttura
| File | Cosa fa |
|---|---|
| `index.html`, `css/style.css` | pagina, HUD, menu |
| `src/worlds.js` | dati dei mondi (colori, fisica, nemici, boss) |
| `src/assets.js` | caricatore degli sprite e texture procedurali |
| `src/audio.js` | Web Audio: drone per mondo ed effetti |
| `src/renderer.js` | disegno: cielo, parallasse, superficie, creature, particelle |
| `src/game.js` | fisica, danni, nemici, boss, salvataggio |

Test automatico: `index.html?world=0&auto=1&god=1&sim=10` fa giocare un bot per 10 secondi prima del primo frame.
