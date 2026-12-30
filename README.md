# Housecars

Gioca: https://mizioromano.github.io/Housecars/

Web app WebXR per Meta Quest 3. Nessuna compilazione: basta servire questa cartella in HTTPS.

## Comandi sul Quest
- Grilletto: gas (analogico)
- A: riparti, a corsie invertite. B: nuova pista
- Y: uno o due giocatori (un controller a testa). X: scansiona la stanza, se non è stata rilevata
- Stick a destra o sinistra: cambia auto
- Impugnatura tenuta premuta: sposta la pista; con lo stick su o giù la ridimensiona

Sullo schermo: cursore GAS, barra spaziatrice o grilletto destro di un gamepad.

## File
- `js/track.js` generatore casuale; `js/slotcar.js` fisica nello slot (qui stanno i valori da regolare, oggetto `CAR`)
- `js/crash.js` incidenti (Rapier); `js/trackmesh.js` grafica della pista; `js/cars.js` auto
- `js/room.js` lettura della stanza; `js/main.js` gara, comandi, sessione AR

Prove del generatore e della fisica: `npm test`. `tools/car.mjs` riduce il modello della GT.

## Crediti
- GT: "Car Concept" di Eric Chadwick / DGG e Unity Fan, dai glTF Sample Assets di Khronos, CC BY 4.0, https://creativecommons.org/licenses/by/4.0/ (semplificata, loghi rimossi, colori cambiati)
- Suoni registrati, tutti CC0: Kenney (kenney.nl), OpenGameArt e Freesound tramite `game-sound-effects`, SFX Kit di Wyzowl tramite `@fastmotion/sfx`, Benjamin Burnes (abstractionmusic.com) per ferro e ingranaggio. Montaggio in `tools/audio.py`, nessun suono sintetico
- three.js (MIT), Rapier (Apache 2.0): testi in `licenze/`
