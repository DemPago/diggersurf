# DiggerSurf

Gioco arcade web per browser, da giocare con la tastiera. Gelo, una creatura mutaforma, nuota, scava e vola in tre mondi:
**Abisso**, **Dune**, **Vulcano**. Ogni mondo ha tre tipi di barche nemiche, cibo da mangiare e una Gemma Magica che sblocca il mondo dopo. L'ultimo ha l'unico boss.

## Controlli (solo tastiera)
- **Frecce** o **WASD**: nuota, scava, vola. Se non premi nulla Gelo si ferma, frenato dal mezzo.
- **Spazio**: scatto. In aria, mentre scendi, **Spazio** = tuffo **DONK!**
- **M**: audio

## Come si gioca
- Sott'acqua (o nella sabbia, o nella lava) c'è il **cibo**: mangialo per **crescere**. Gelo diventa più grande a ogni boccone e sale di livello (più danno, un cuore in più).
- Sul filo dell'acqua ci sono le **barche** nemiche: lanciano arpioni (un cerchio rosso mostra dove cadranno).
- Per colpirle salta fuori dall'acqua e piomba con il DONK!, oppure spingiti da sotto con lo scatto.
- Se colpisci troppo piano un nemico corazzato senti **CLINK!** e rimbalzi.
- Affonda le barche per riempire la barra: nei primi due mondi compare la **Gemma Magica**, nell'ultimo arriva **l'unico boss** del gioco, la Nave Magmatica.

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
