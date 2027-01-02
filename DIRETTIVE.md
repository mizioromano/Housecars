# Direttive di Housecars

Regole decise da chi ha voluto il gioco. Valgono per ogni modifica futura.

## Spazio
- **Niente confini in AR.** Il confine di sicurezza del Quest (boundary, Guardian) non serve: non deve comparire né limitare chi si muove per la casa. Il gioco chiede lo spazio `unbounded` di WebXR e non usa mai `bounded-floor`.
- **La pista sta dentro la casa, non dentro una stanza.** Può estendersi su più stanze.
- **La pista può attraversare le porte, mai i muri né i mobili.** Non passa nemmeno sopra i mobili.
- **Si lavora sulla mappa della casa**, non stanza per stanza: il gioco la conserva e parte subito da quella, senza chiedere di visitare o rileggere le stanze.
- **Tutte le stanze lette vanno usate**, corridoi e disimpegni aperti compresi: ogni nuova pista preferisce le zone non ancora usate.
- **La pista sta ad altezza bacino** di chi gioca: a terra era troppo bassa, al petto troppo alta.
- **Il tabellone sta appena sopra la pista**, né troppo in alto né davanti: non copre mai la vista.
- Il posto pilota non va messo nei corridoi e nei disimpegni: lì deve passare la pista.
- I controller mostrati in AR hanno forme morbide e armoniche, senza spigoli.

## Gioco
- La pista è casuale e spettacolare, ogni volta diversa.
- **Posto pilota**: a ogni pista c'è un punto indicato a terra, che può cambiare di volta in volta, da cui guidare osservando la pista.
- **Il rivale sbaglia**, secondo la difficoltà scelta all'inizio (Facile, Media, Difficile).
- Gas con il grilletto analogico, fisica reale: chi non rallenta in curva si accappotta.

## Suoni
- Solo registrazioni vere: ferro che striscia e un ingranaggio leggero di sottofondo. Niente suoni sintetici, niente ticchettii.

## Nota tecnica sul confine
Una pagina web non ha un comando per spegnere il confine. Può chiedere una sessione nello spazio `unbounded` e basta: il gioco lo chiede come requisito e non apre `local-floor`, che resta solo come ripiego se il visore rifiuta. Anche il pavimento si ricava dalla mappa, non da `local-floor`. Nella pagina iniziale, sotto "Suoni", si legge se l'ultima volta lo spazio è stato concesso.

## App per Quest
Lo stesso gioco diventa un APK con `node tools/apk.mjs`. Il confine lo toglie il manifesto (`com.oculus.feature.BOUNDARYLESS_APP`), non il codice. L'app entra subito in casa, senza pagina iniziale. La chiave di firma non va mai nel repo.

## Nuvoletta con i fulmini
Gira sopra la pista e prima di colpire segna in giallo il tratto: frenando o accelerando si evita. Chi è nel tratto resta senza corrente 0,9 s, rivale compreso. Frequenza e preavviso seguono la difficoltà (`STORM` in `js/storm.js`). Niente lampi a tutto campo. Non colpisce nel giro della morte né subito prima.
