const CACHE_NAME = 'etrex10-cache-v1';
const urlsToCache = [
    '/',
    'index.html',
    // URLs de bibliotecas e ícones
    'https://cdn.tailwindcss.com',
    'https://unpkg.com/leaflet@1.7.1/dist/leaflet.css',
    'https://unpkg.com/leaflet@1.7.1/dist/leaflet.js',
    'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/5.15.3/css/all.min.css',
    // Ícones dos marcadores do Leaflet
    'https://cdn.rawgit.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-blue.png',
    'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
    'https://cdn.rawgit.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-red.png',
    'https://cdn.rawgit.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-green.png',
    'https://cdn.rawgit.com/pointhi/leaflet-color-markers/master/img/marker-icon.png',
    'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-icon.png',
    'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png'
];

self.addEventListener('install', event => {
    console.log('Service Worker: Instalando e cacheando shell...');
    event.waitUntil(
        caches.open(CACHE_NAME).then(cache => {
            return cache.addAll(urlsToCache);
        }).catch(err => {
            console.error("Falha ao abrir cache ou adicionar URLs:", err);
        })
    );
});

self.addEventListener('activate', event => {
    console.log('Service Worker: Ativado. Removendo caches antigos.');
    event.waitUntil(
        caches.keys().then(cacheNames => {
            return Promise.all(
                cacheNames.map(cache => {
                    if (cache !== CACHE_NAME) {
                        console.log('Service Worker: Deletando cache antigo', cache);
                        return caches.delete(cache);
                    }
                })
            );
        })
    );
});

self.addEventListener('fetch', event => {
    // Estratégia de cache: "cache-first with network fallback" para o app shell
    // e "network-first with cache fallback" para os tiles do mapa.
    
    const isMapTile = event.request.url.includes('tile.openstreetmap.org');
    const isMarker = event.request.url.includes('leaflet-color-markers');

    // Para tiles de mapa, sempre tenta a rede primeiro para ter os tiles mais atualizados.
    if (isMapTile || isMarker) {
        event.respondWith(
            fetch(event.request).then(response => {
                // Se a requisição for bem-sucedida, clone e armazene no cache
                const resClone = response.clone();
                caches.open(CACHE_NAME).then(cache => {
                    cache.put(event.request, resClone);
                });
                return response;
            }).catch(() => {
                // Se a rede falhar, busca no cache
                return caches.match(event.request);
            })
        );
    } else {
        // Para o resto dos arquivos do app (HTML, CSS, JS), usa o cache primeiro.
        event.respondWith(
            caches.match(event.request).then(response => {
                if (response) {
                    return response;
                }
                // Se não encontrar no cache, faz a requisição de rede
                return fetch(event.request);
            })
        );
    }
});