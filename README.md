# Regalo per Arianna e Vincenzo

Sito statico di Natale che racconta il regalo in 8 schermate a tocco: hook, spedizione dal Polo Nord a Prato, tre indizi, rivelazione, rotazione del set e auguri.

Pubblicato con GitHub Pages dal branch `main`, cartella principale. Non serve alcuna build: sono file HTML, CSS e JavaScript.

## Struttura

- `index.html`: tutte le scene
- `css/style.css`: stile e animazioni
- `js/app.js`: navigazione, globo, mattoncini, mosaico, coriandoli, rotazione
- `js/vendor/`: d3-array 3.2.4, d3-geo 3.1.1, topojson-client 3.1.0 (licenza ISC)
- `data/land-110m.json`: contorni delle terre emerse (world-atlas 2.0.2, Natural Earth, pubblico dominio)
- `fonts/`: Fredoka e Pacifico (SIL Open Font License)
- `img/giro/`: 18 fotogrammi estratti dal video 360° ufficiale del set 43324; la barra va da 0 (primo fotogramma) a 100 (ultimo)
- `img/og.png`: anteprima del link, senza spoiler

## Movimento e audio

- Scala di movimento presa da transitions.dev: uscite di 200 ms, entrate del testo di 500 ms con 12 px di salita e 3 px di sfocatura, curva `cubic-bezier(.22,1,.36,1)`; nessun rimbalzo in uscita.
- Ogni animazione racconta un evento fisico: la ghirlanda si assesta, il coperchio salta, i mattoncini cadono con gravità e il contatore sale solo quando toccano la pila, i flash precedono la polaroid che esce e si sviluppa, il mosaico si costruisce dal basso.
- Con "riduci movimento" attivo sul telefono ogni scena compare già completa.
- Gli effetti sonori sono sintetizzati con Web Audio, senza file. Il pulsante in basso a sinistra li spegne e la scelta resta salvata; su iPhone l'interruttore del silenzioso li zittisce. Il carillon finale suona Jingle Bells (1857, pubblico dominio).

## Provarlo in locale

```bash
python3 -m http.server 8000
```

poi apri http://localhost:8000. Aprendo `index.html` come file il mosaico della rivelazione non funziona, perché il browser blocca la lettura dei pixel dell'immagine.
