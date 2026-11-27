# Serie A Live

Progressive Web App in italiano per seguire la Serie A: risultati, gol, assist, cartellini, espulsioni e notifiche.

## Stato
Prima struttura della PWA: interfaccia responsive, manifest, service worker e richiesta del permesso notifiche. **I dati in diretta e le notifiche push non sono ancora collegati.**

L'interfaccia interroga `/api/fixtures`, che dovrà essere fornito da un backend sicuro.

## File
- `index.html` — pagina principale
- `styles.css` — grafica responsive
- `app.js` — caricamento dati e service worker
- `manifest.webmanifest` — installazione PWA
- `sw.js` — cache offline di base
- `icons/icon.svg` — icona

## Prossimi passaggi
1. Configurare hosting HTTPS.
2. Collegare API-Football tramite backend, conservando la chiave API in un secret server-side.
3. Verificare disponibilità e dettaglio degli eventi della Serie A (inclusi gli assist) nel piano API scelto.
4. Integrare Firebase Cloud Messaging.
5. Aggiungere un processo server-side che controlli gli eventi e invii le push.

Non inserire mai chiavi API, private key VAPID o credenziali Firebase Admin nel codice client o nel repository.