# Housecars

Gioca: https://mizioromano.github.io/Housecars/

Web app WebXR per Meta Quest 3. Nessuna compilazione: basta servire questa cartella in HTTPS.

Le regole decise per il gioco sono in [DIRETTIVE.md](DIRETTIVE.md).

## Come comincia
0. Il titolo dura sei secondi e si salta con il grilletto (sulla pagina con un clic o un tasto). Poi si sceglie l'auto, che gira su un piatto davanti a te: in AR stick a destra o sinistra per cambiarla, grilletto per confermarla.
1. Scegli la difficoltà del rivale (Facile, Media, Difficile) ed entra in AR.
2. La prima volta il gioco prende la mappa della casa dal Quest e la conserva nel browser; dalle volte dopo parte subito da quella (`js/map.js`) e capisce da solo in che stanza ti trovi (`js/align.js`). Se non ne conosce nessuna, apre da solo la scansione del visore. Per far passare la pista in più stanze, ogni stanza va scansionata nelle impostazioni del Quest; se una manca all'appello, entraci e premi X.
3. Raggiungi il cerchio giallo a terra, il posto pilota: la gara parte da sola.

## Comandi sul Quest
- Grilletto: gas (analogico)
- A: riparti, a corsie invertite. B: nuova pista
- X: butta la mappa salvata e riprendila dal Quest. Y: uno o due giocatori (un controller a testa)
- Tieni premuto Y: salva la pista tra le preferite di questa casa, o la toglie. Tieni premuto B: la prossima preferita. Sulla pagina: Salva e Preferite, o i tasti P e F
- Stick a destra o sinistra: cambia auto (fuori dalla gara riapre la scelta). Stick su o giù, prima della gara: difficoltà
- Impugnatura tenuta premuta: sposta la pista a mano; con lo stick su o giù la ridimensiona

Sullo schermo: cursore GAS, barra spaziatrice o grilletto destro di un gamepad. Il tasto Visuale passa per il posto pilota.

## File
- `js/track.js` generatore casuale; `js/slotcar.js` fisica nello slot (qui stanno i valori da regolare: `CAR` per l'auto, `LEVELS` per il rivale)
- `js/crash.js` incidenti (Rapier); `js/trackmesh.js` grafica della pista; `js/cars.js` auto; `js/arte.js` carica modelli e texture
- `js/vetrina.js` titolo e scelta dell'auto. In `js/cars.js` le dodici livree (`GARAGE`) e le misure dei sei modelli (`SPEC`); in memoria restano solo le auto in uso
- `js/nuvola.js` nuvole morbide, usate da `js/storm.js` (fulmini) e `js/rain.js` (pioggia)
- `js/vein.js` percorsi che raggiungono tutta la casa, corridoi compresi
- `js/space.js` spazio libero, porte e posto pilota; `js/spot.js` cerchio a terra e freccia sull'auto
- `js/scan.js` lettura della casa; `js/room.js` occlusioni e salotto finto; `js/main.js` gara, comandi, sessione AR

Prove del generatore e della fisica: `npm test` (`tools/case.mjs`: case piccole, piene di mobili e scansionate male). A ogni modifica: `node tools/versione.mjs N`. 

Auto, pista, struttura in tubolari e comandi sono modellati da zero con Blender 5.2 (`tools/blender`): `blender -b --factory-startup -P tools/blender/gt.py -- cuoci` rifà modello e texture in `assets/`; con `-- foto` fa solo le immagini di prova in `tools/blender/render`. Lo stesso vale per `monoposto.py`, `pista.py`, `ferro.py`, `comando.py`; dopo le auto va rifatto `ombre.py`, le sagome leggere che fanno ombra. Barchetta, rally, prototipo e coupé (`muscolo.py`) nascono da un telaio comune, `telaio.py`; `titolo.py` fa l'insegna. `tutto.ps1` rifà ogni auto e alla fine passa `stringi.py`, che dimezza i GLB: va sempre eseguito per ultimo.

## Crediti
- Modelli e texture originali, nessun marchio vero: l'unica scritta è HOUSECARS
- Musiche dell'autore del gioco, create con Lyria di Gemini; cicli preparati da `tools/musica.py`
- Suoni registrati, tutti CC0: Kenney (kenney.nl), OpenGameArt e Freesound tramite `game-sound-effects`, SFX Kit di Wyzowl tramite `@fastmotion/sfx`, Benjamin Burnes (abstractionmusic.com) per ferro e ingranaggio. Montaggio in `tools/audio.py`, nessun suono sintetico
- three.js (MIT), Rapier (Apache 2.0): testi in `licenze/`
