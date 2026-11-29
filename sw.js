/* Hours & Pay – keeps the app's files on the phone so it opens with no signal. Saving still goes to Google
   (the app keeps unsent changes locked on the phone and sends them when there's signal). Built by tools/build.py. */
const CACHE = 'hours-pay-e69fbd67f774';
const FILES = ['./', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', 'icons/favicon-32.png'];
const SHARE = 'hp-share';   // files shared into the app (Android: Share › Hours & Pay) – kept on the phone until the app opens them
const LIBS = 'hp-libs', LIB_RX = new RegExp('^https://(cdnjs[.]cloudflare[.]com|cdn[.]jsdelivr[.]net|tessdata[.]projectnaptha[.]com)/');   // the PDF / screenshot readers – kept after the first use so importing works with no signal
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache:'reload' })))).then(() => self.skipWaiting())) });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('hours-pay-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())) });
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method === 'POST' && u.origin === location.origin && u.pathname.endsWith('/share-target')){ e.respondWith(shared(r)); return }
  if (r.method === 'GET' && LIB_RX.test(r.url)){   // version-numbered reader files: keep them, they never change
    e.respondWith(caches.open(LIBS).then(c => c.match(r).then(x => x || fetch(r).then(res => { if (res.ok || res.type === 'opaque') c.put(r, res.clone()); return res })))); return }
  if (r.method !== 'GET' || u.origin !== location.origin) return;   // saving to Google and anything else: straight to the internet
  if (r.mode === 'navigate'){   // the app itself: the newest copy when there's signal, the saved one when not (or after 4 s of bad signal)
    const net = fetch(r, { cache:'no-cache' }).then(res => { if (res.ok && !res.redirected){ const c = res.clone(); caches.open(CACHE).then(ca => ca.put('./', c)) } return res });
    const saved = () => caches.match('./');
    e.respondWith(Promise.race([net.catch(saved), new Promise(ok => setTimeout(() => saved().then(x => x && ok(x)), 4000))]).then(x => x || net));
    return;
  }
  e.respondWith(caches.match(r).then(x => x || fetch(r)));
});
async function shared(r){   // keep the shared files, then open the app – it imports them once you're signed in
  try { const fd = await r.formData(), c = await caches.open(SHARE); let i = 0;
    for (const f of fd.getAll('files')) if (f && typeof f === 'object' && f.size && i < 10)
      await c.put('shared-' + Date.now() + '-' + (i++), new Response(f, { headers:{ 'Content-Type':f.type || 'application/octet-stream', 'X-Name':encodeURIComponent(f.name || 'Shared file') } }));
  } catch(e){}
  return Response.redirect(new URL('./?shared=1', self.registration.scope).href, 303);
}
