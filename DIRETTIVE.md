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
Gira sopra la pista e prima di colpire segna in giallo il tratto: frenando o accelerando si evita. Chi è nel tratto resta senza corrente 0,9 s, rivale compreso. Frequenza e preavviso seguono la difficoltà (`STORM` in `js/storm.js`). Niente lampi a tutto campo né lampeggi rapidi: la luce cresce piano dentro la nuvola, culmina nel colpo e si spegne una volta sola. La nuvola (`js/nuvola.js`) è un volume che ribolle, ha un peso quando si sposta, si scurisce prima del colpo e svanisce se è vicinissima al viso. Ogni saetta è diversa e comincia a scendere nell'ultimo quarto di secondo del preavviso. Non colpisce nel giro della morte né subito prima.

## Tratti con la pioggia
Alcune curve sono bagnate: la tenuta laterale e la frenata calano nella fisica vera (`track.wet`), chi non rallenta scivola fuori in testacoda, rivale compreso. Numero di zone e scivolosità seguono la difficoltà (`RAIN` in `js/rain.js`). Mai prima di un giro della morte. Asfalto lucido, nuvole e pioggia si vedono da lontano e non coprono la pista. Il vento a raffiche piega le gocce e sposta le nuvole; ogni goccia fa il suo schizzo e increspa l'acqua. Suono: registrazione vera, un fruscio continuo. Prove: `node tools/pioggia.mjs`.

## Musiche
Tre brani dell'utente, fatti con Lyria: titolo, menu e gara (`js/musica.js`, montaggio in `tools/musica.py`). La regola dei soli suoni registrati vale per l'auto, non per le musiche. In gara la musica sta sotto il rumore delle auto. Si spegne dalla pagina, sotto "Suoni", o premendo lo stick in AR. La musica segue `G.schermo`: 'titolo' o 'menu' quando è aperto uno di quei due schermi, null altrimenti.

## Mappa, porte, grandezza e rivale (2027-01-02, dopo la versione 20)
- La pista attraversa le porte della mappa anche se sono chiuse: niente rilevazione della porta e niente domande al giocatore. Conta solo la mappa della casa, mai muri e mobili.
- Il visore può dare alle stanze quote diverse (anche 40 cm): fino a 60 cm è lo stesso piano, e si usano tutte le stanze.
- Pista e auto il 15% più grandi del vero (scala 1,15), più piccole solo se serve per raggiungere altre stanze. I tracciati non si accorciano apposta.
- A Facile il rivale è lento ed esce quasi a ogni giro: un giocatore normale deve vincere quasi sempre (`node tools/rivale.mjs`).

## Piste preferite (2027-01-02, dalla versione 22)
- L'utente vuole salvare le piste preferite, legate alla casa in cui si gioca: ogni casa ha le sue e non si mescolano.
- La pista si salva nelle coordinate della casa (js/preferite.js) e torna nello stesso punto. Se ora c'è un mobile sul percorso si salta e si dice.
- Comandi: tenere premuto Y salva o toglie, tenere premuto B passa alla prossima preferita. Prova: node tools/preferite.mjs.
