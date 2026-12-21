# Pitcher trainer

Persoonlijke app voor een pitcher, op het beginscherm van je iPhone. Werkt offline.

- **Vandaag:** wat je gooit en welke workout je doet, check-in, herstel en de komende twee weken.
- **Workouts:** je workout van vandaag, eigen workouts, oefeningen en PR's.
- **Gooien:** bullpens, bullpens met counts en wedstrijden loggen (target, aankomst, pitchtype, velo, focus). Plus je gooischema en wedstrijden.
- **Progress:** snelheid naar je doel, accuratesse en strike%, kracht, verbanden tussen training en gooien, lichaamsgewicht en logboek.

Gooisessies tellen mee voor je herstel en je workouts. Sessies van de teamtablet (Twins Bullpen) kun je ophalen bij Instellingen.

## Gegevens
Alles staat op je telefoon. Met `google-backup.gs` (Apps Script, gratis) gaat elke wijziging ook naar je eigen Google Drive, plus één volledige kopie per dag. Er staat nooit trainingsdata in deze repository.

## Bestanden
- `data.js`: oefeningen en schema's
- `engine.js`: trainingslogica, herstel en verbanden
- `figure.js`: tekeningen
- `app.js`: schermen, opslag en Google-back-up
- `sw.js`: offline werking (wordt bij elke build opnieuw gemaakt)
