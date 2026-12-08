/* Endodirect Service Worker — estratégia network-first conservadora.
   Objetivo: habilitar instalação como PWA e funcionar offline básico SEM
   nunca servir HTML/app desatualizado (a plataforma muda com frequência e o
   index.html é sempre revalidado na borda). Por isso:
   - Navegações (HTML): NETWORK-FIRST (online sempre pega o app fresco; offline
     cai no último index.html cacheado).
   - /api/*: NUNCA cacheado (sempre rede).
   - Cross-origin (Supabase, jsDelivr, Vimeo, etc.): passa direto, sem interceptar — menos a
     biblioteca supabase-js (rede primeiro, cópia sem rede), para os Resumos baixados abrirem offline.
   - Estáticos do próprio domínio: stale-while-revalidate. */
var CACHE = 'endodirect-v599';
var ASSETS = [
  '/icons/favicon-192.png',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-maskable-512.png',
  '/icons/apple-touch-icon.png',
  '/manifest.webmanifest'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) { return c.addAll(ASSETS); }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.origin !== self.location.origin) {
    // Exceção única (17/11/2026, Resumos sem internet): a biblioteca de login do Supabase, para o app
    // abrir sem rede e mostrar as áreas baixadas. Rede primeiro (online vem sempre a atual); sem rede,
    // a última cópia. A resposta é opaca (script sem CORS): o cache aceita e o <script> a executa.
    if (url.hostname === 'cdn.jsdelivr.net' && url.pathname.indexOf('/npm/@supabase/supabase-js') === 0) {
      e.respondWith(
        fetch(req).then(function (r) {
          if (r && (r.ok || r.type === 'opaque')) {
            var copy = r.clone();
            caches.open(CACHE).then(function (c) { c.put(req, copy); });
          }
          return r;
        }).catch(function () {
          return caches.match(req).then(function (c) { return c || Response.error(); });
        })
      );
    }
    return;                                               // demais cross-origin: não intercepta
  }
  if (url.pathname.indexOf('/api/') === 0) return;       // API: sempre rede

  // Paginas publicas (SEO), servidas pelo servidor: sempre rede, nunca cache.
  // ⚠️ E o motivo de nao caber no ramo de navegacao abaixo: aquele ramo grava
  // TODA resposta de navegacao como '/index.html'. Sem esta saida, um aluno que
  // abrisse /resumo/<slug> substituiria a casca do app pela pagina do capitulo,
  // e no proximo acesso offline o app abriria mostrando um resumo em vez do app.
  if (/^\/(resumos|resumo\/|sitemap\.xml|robots\.txt)/.test(url.pathname)) return;

  if (req.mode === 'navigate') {
    // HTML: rede primeiro; offline cai no index cacheado.
    e.respondWith(
      fetch(req).then(function (r) {
        // So a casca do app vira '/index.html' no cache.
        if (url.pathname === '/' || url.pathname === '/index.html') {
          var copy = r.clone();
          caches.open(CACHE).then(function (c) { c.put('/index.html', copy); });
        }
        return r;
      }).catch(function () {
        return caches.match('/index.html');
      })
    );
    return;
  }

  // Estáticos: stale-while-revalidate.
  e.respondWith(
    caches.match(req).then(function (cached) {
      var net = fetch(req).then(function (r) {
        if (r && r.status === 200) {
          var copy = r.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); });
        }
        return r;
      }).catch(function () { return cached; });
      return cached || net;
    })
  );
});

/* ── Web Push (avisos/breaking news do mural no celular) ──
   O servidor (lib/push.js) envia um payload JSON {title, body, url}. Mostramos a
   notificação; ao tocar, focamos uma aba aberta do app (ou abrimos uma nova) na url. */
self.addEventListener('push', function (e) {
  var data = {};
  try { data = e.data ? e.data.json() : {}; }
  catch (err) { try { data = { body: e.data && e.data.text() }; } catch (e2) { data = {}; } }
  var title = data.title || 'Endodirect';
  var opts = {
    body: data.body || '',
    icon: data.icon || '/icons/icon-192.png',
    badge: data.badge || '/icons/icon-192.png',
    tag: data.tag || 'endodirect-aviso',
    renotify: true,
    data: { url: data.url || '/' }
  };
  e.waitUntil(self.registration.showNotification(title, opts));
});

self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var target = (e.notification.data && e.notification.data.url) || '/';
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
      for (var i = 0; i < list.length; i++) {
        var c = list[i];
        if (c && 'focus' in c) {
          try { if (c.navigate && target) c.navigate(target); } catch (err) {}
          return c.focus();
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow(target);
    })
  );
});
