// Service worker: dopo la prima apertura online, l'app installata funziona anche senza rete.
// stessa versione di package.json: cambiandola, i telefoni scaricano l'app nuova (lo controlla src/versione.test.ts)
const CACHE = 'amps-1.15.0'
// modello del controllo tecnica: si salva al primo uso, poi funziona offline
const VISIONE = 'amps-visione-1'
// frasi registrate della voce guida: si salvano man mano che servono. Cambiare numero se si registra di nuovo con un'altra voce
const VOCE = 'amps-voce-2'
const FILE = ['./', './index.html', './manifest.webmanifest', './apple-touch-icon.png', './icona-192.png', './icona-512.png', './icona-maskable-512.png', './voce/indice.json']

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILE.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()))
})
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n !== CACHE && n !== VISIONE && n !== VOCE).map((n) => caches.delete(n)))).then(() => self.clients.claim()))
})
self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return
  // pagina: prima la rete (per ricevere gli aggiornamenti), poi la copia salvata
  if (req.mode === 'navigate') {
    const rete = fetch(req)
        .then((r) => {
          // una pagina d'errore del sito non deve prendere il posto dell'app salvata
          if (!r.ok) return caches.match('./index.html').then((salvata) => salvata || r)
          const copia = r.clone()
          e.waitUntil(caches.open(CACHE).then((c) => c.put('./index.html', copia)))
          return r
        })
        .catch(() => caches.match('./index.html'))
    // rete che non risponde: dopo tre secondi si apre la copia salvata, se c'è
    const attesa = new Promise((ok) => setTimeout(ok, 3000)).then(() => caches.match('./index.html')).then((salvata) => salvata || rete)
    e.respondWith(Promise.race([rete, attesa]))
    e.waitUntil(rete.catch(() => undefined))
    return
  }
  const cartella = new URL(req.url).pathname.includes('/visione/') ? VISIONE : new URL(req.url).pathname.includes('/voce/') && !req.url.endsWith('indice.json') ? VOCE : null
  if (cartella) {
    e.respondWith(
      caches.open(cartella).then((c) =>
        c.match(req).then(
          (r) =>
            r ||
            fetch(req).then((res) => {
              if (res.ok) c.put(req, res.clone())
              return res
            }),
        ),
      ),
    )
    return
  }
  e.respondWith(caches.match(req).then((r) => r || fetch(req)))
})
