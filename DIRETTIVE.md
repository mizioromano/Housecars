# Direttive di Housecars

Regole decise da chi ha voluto il gioco. Valgono per ogni modifica futura.

## Spazio
- **Niente confini in AR.** Il confine di sicurezza del Quest (boundary, Guardian) non serve: non deve comparire né limitare chi si muove per la casa. Il gioco chiede lo spazio `unbounded` di WebXR e non usa mai `bounded-floor`.
- **La pista sta dentro la casa, non dentro una stanza.** Può estendersi su più stanze.
- **La pista può attraversare le porte, mai i muri né i mobili.** Non passa nemmeno sopra i mobili.
- **Tutta la casa va sfruttata**, corridoi compresi: ogni nuova pista preferisce le zone non ancora usate.
- **Il tabellone sta in alto** e non copre mai la vista della pista.
- I controller mostrati in AR hanno forme morbide e armoniche, senza spigoli.

## Gioco
- La pista è casuale e spettacolare, ogni volta diversa.
- **Posto pilota**: a ogni pista c'è un punto indicato a terra, che può cambiare di volta in volta, da cui guidare osservando la pista.
- **Il rivale sbaglia**, secondo la difficoltà scelta all'inizio (Facile, Media, Difficile).
- Gas con il grilletto analogico, fisica reale: chi non rallenta in curva si accappotta.

## Suoni
- Solo registrazioni vere: ferro che striscia e un ingranaggio leggero di sottofondo. Niente suoni sintetici, niente ticchettii.

## Nota tecnica sul confine
Una pagina web non ha un comando per spegnere il confine: può solo chiedere lo spazio `unbounded`, e sul Quest 3 chi lo ha provato riferisce che il confine sparisce. Se il visore non lo concede, il gioco ripiega su `local-floor` e il confine resta quello delle impostazioni del Quest.
