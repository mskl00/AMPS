// Service worker: dopo la prima apertura online, l'app installata funziona anche senza rete.
const CACHE = 'amps-v7'
// modello del controllo tecnica: si salva al primo uso, poi funziona offline
const VISIONE = 'amps-visione-1'
// frasi registrate della voce guida: si salvano man mano che servono
const VOCE = 'amps-voce-1'
const FILE = ['./', './index.html', './manifest.webmanifest', './apple-touch-icon.png', './icona-192.png', './icona-512.png', './icona-maskable-512.png']

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILE)).then(() => self.skipWaiting()))
})
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n !== CACHE && n !== VISIONE && n !== VOCE).map((n) => caches.delete(n)))).then(() => self.clients.claim()))
})
self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return
  // pagina: prima la rete (per ricevere gli aggiornamenti), poi la copia salvata
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((r) => {
          const copia = r.clone()
          caches.open(CACHE).then((c) => c.put('./index.html', copia))
          return r
        })
        .catch(() => caches.match('./index.html')),
    )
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
