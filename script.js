// =================================================================================================
//                                      Lógica JavaScript
// =================================================================================================

document.addEventListener('DOMContentLoaded', function() {
    // Verifica se o navegador suporta a API de Geolocation e localStorage
    if (!navigator.geolocation || typeof(localStorage) === 'undefined') {
        console.error("Seu navegador não suporta a API de Geolocation ou localStorage. O aplicativo não funcionará.");
        // Utilizando um modal simples em vez de alert()
        showModal("Erro de Compatibilidade", "Seu navegador não suporta as funcionalidades necessárias. Por favor, use um navegador moderno.", "error");
        return;
    }

    // =================================================================================================
    //                                      Variáveis Globais e Inicialização
    // =================================================================================================

    // Inicializa o mapa com Leaflet
    let map = L.map('map').setView([0, 0], 13);
    let currentMarker = L.marker([0, 0]).addTo(map);
    let trackPolyline = L.polyline([], {color: 'red'}).addTo(map);
    let savedPointsLayer = L.layerGroup().addTo(map); // Nova camada para os pontos salvos
    let destinationMarker = null; // Marcador para o ponto de destino

    // Adiciona a camada de mapa (OpenStreetMap)
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).addTo(map);
    
    // Variáveis para rastreamento e navegação
    let watchID = null;
    let isTracking = false;
    let currentTrack = [];
    let totalDistance = 0;
    let startTime = null;
    let trackingTimer = null;
    let destinationPoint = null; // O ponto de destino para navegação
    let lastPosition = null; // Armazena a última posição válida do GPS

    // Referências aos elementos HTML
    const latDisplay = document.getElementById('lat-display');
    const lonDisplay = document.getElementById('lon-display');
    const accuracyDisplay = document.getElementById('accuracy-display');
    const utmDisplay = document.getElementById('utm-display');
    const savePointBtn = document.getElementById('save-point');
    const startTrackingBtn = document.getElementById('start-tracking');
    const stopTrackingBtn = document.getElementById('stop-tracking');
    const savedPointsList = document.getElementById('saved-points-list');
    const distanceDisplay = document.getElementById('distance-display');
    const timeDisplay = document.getElementById('time-display');
    const trackingDataPanel = document.getElementById('tracking-data-panel');
    const exportGpxBtn = document.getElementById('export-gpx');
    
    // Novas referências para os campos e botões de busca dinâmicos
    const coordTypeSelect = document.getElementById('coord-type-select');
    const latlonFields = document.getElementById('latlon-fields');
    const utmFields = document.getElementById('utm-fields');
    const latInput = document.getElementById('lat-input');
    const lonInput = document.getElementById('lon-input');
    const utmZoneInput = document.getElementById('utm-zone');
    const utmHemisphereSelect = document.getElementById('utm-hemisphere');
    const utmEastingInput = document.getElementById('utm-easting');
    const utmNorthingInput = document.getElementById('utm-northing');
    const searchBtn = document.getElementById('search-btn');
    
    const navigationPanel = document.getElementById('navigation-panel');
    const navDistanceDisplay = document.getElementById('nav-distance-display');
    const directionArrow = document.getElementById('direction-arrow');
    const stopNavigationBtn = document.getElementById('stop-navigation-btn');

    // Carrega os pontos salvos do localStorage ao iniciar
    loadSavedPoints();

    // =================================================================================================
    //                                      Funções Principais
    // =================================================================================================

    /**
     * Exibe um modal personalizado na tela.
     * @param {string} title - Título do modal.
     * @param {string} message - Mensagem do modal.
     * @param {string} type - Tipo de modal ('success', 'error', 'info').
     */
    function showModal(title, message, type) {
        const modal = document.createElement('div');
        modal.className = "fixed inset-0 bg-gray-600 bg-opacity-50 flex items-center justify-center z-50";

        let titleColorClass = '';
        if (type === 'success') {
            titleColorClass = 'text-green-600';
        } else if (type === 'error') {
            titleColorClass = 'text-red-600';
        } else {
            titleColorClass = 'text-blue-600';
        }

        modal.innerHTML = `
            <div class="bg-white p-6 rounded-lg shadow-lg max-w-sm w-full mx-4">
                <h3 class="text-xl font-semibold mb-4 ${titleColorClass}">${title}</h3>
                <p>${message}</p>
                <button onclick="this.closest('.fixed').remove()" class="mt-4 bg-blue-500 text-white px-4 py-2 rounded-lg hover:bg-blue-600">Fechar</button>
            </div>
        `;
        document.body.appendChild(modal);
    }
    
    /**
     * Converte coordenadas Lat/Lon para UTM.
     * @param {number} lat - Latitude
     * @param {number} lon - Longitude
     * @returns {string} - A string de coordenadas UTM formatada.
     */
    function toUTM(lat, lon) {
        // Constants (simplified for WGS84)
        const k0 = 0.9996;
        const a = 6378137.0; 
        const e = 0.081819191;
        
        let zoneNum = Math.floor((lon + 180) / 6) + 1;
        let lonOrigin = (zoneNum - 1) * 6 - 180 + 3;

        let lonRad = (lonOrigin * Math.PI) / 180;
        let latRad = (lat * Math.PI) / 180;
        let lonD = (lon - lonOrigin) * (Math.PI / 180);

        let n = a / Math.sqrt(1 - e * e * Math.sin(latRad) * Math.sin(latRad));
        let t = Math.tan(latRad) * Math.tan(latRad);
        let c = (e * e) / (1 - e * e) * Math.cos(latRad) * Math.cos(latRad);
        let s = Math.sin(latRad);

        let a1 = lonD * Math.cos(latRad);
        let a2 = a1 * a1;
        let a3 = a2 * a1;
        let a4 = a3 * a1;
        let a5 = a4 * a1;
        let a6 = a5 * a1;

        let m = a * ((1 - e*e/4 - 3*e*e*e*e/64 - 5*e*e*e*e*e*e/256) * latRad -
                        (3*e*e/8 + 3*e*e*e*e/32 + 45*e*e*e*e*e*e/1024) * Math.sin(2 * latRad) +
                        (15*e*e*e*e/256 + 45*e*e*e*e*e*e/1024) * Math.sin(4 * latRad) -
                        (35*e*e*e*e*e*e/3072) * Math.sin(6 * latRad));
        
        let easting = 500000 + k0 * n * (a1 + (t+c)/6 * a3 + (5-18*t+t*t+72*c-58*e*e*e*e*e*e)/120 * a5);
        let northing = k0 * (m + n * Math.tan(latRad) * (a2/2 + (5-t+9*c+4*c*c)/24 * a4 + (61-58*t+t*t+600*c-330*e*e*e*e*e*e)/720 * a6));
        
        let hemisphere = (lat >= 0) ? 'N' : 'S';

        // Para a exibição, arredonda para o número inteiro, mas a precisão interna é maior.
        return `${zoneNum}${hemisphere} ${easting.toFixed(0)}m E ${northing.toFixed(0)}m N`;
    }
    
    /**
     * Converte UTM para Lat/Lon.
     * @param {number} zoneNum - Número da zona UTM.
     * @param {string} hemisphere - Hemisfério ('N' ou 'S').
     * @param {number} easting - Valor de Leste (Easting).
     * @param {number} northing - Valor de Norte (Northing).
     * @returns {object|null} - Objeto {lat, lon} ou null se a conversão falhar.
     */
    function toLatLng(zoneNum, hemisphere, easting, northing) {
        // Correção para o Hemisfério Sul: subtrai 10.000.000m do Northing
        if (hemisphere === 'S') {
            northing -= 10000000;
        }
        
        const k0 = 0.9996;
        const a = 6378137.0;
        const e = 0.081819191;
        const e_prime_sq = e*e / (1-e*e);
        const m = northing / k0;
        const mu = m / (a * (1 - e*e/4 - 3*e*e*e*e/64 - 5*e*e*e*e*e*e/256));
        const e1 = (1 - Math.sqrt(1 - e*e)) / (1 + Math.sqrt(1 - e*e));

        const phi1Rad = mu + (3*e1/2 - 27*e1*e1*e1/32) * Math.sin(2*mu)
            + (21*e1*e1/16 - 55*e1*e1*e1*e1/32) * Math.sin(4*mu)
            + (151*e1*e1*e1/96) * Math.sin(6*mu);
        
        const c1 = e_prime_sq * Math.cos(phi1Rad) * Math.cos(phi1Rad);
        const t1 = Math.tan(phi1Rad) * Math.tan(phi1Rad);
        const n1 = a / Math.sqrt(1 - e*e * Math.sin(phi1Rad) * Math.sin(phi1Rad));
        const r1 = a * (1 - e*e) / Math.pow(1 - e*e * Math.sin(phi1Rad) * Math.sin(phi1Rad), 1.5);
        const d = (easting - 500000) / (n1 * k0);

        const latRad = phi1Rad - (n1*Math.tan(phi1Rad)/r1) * (d*d/2 - (5 + 3*t1 + 10*c1 - 4*c1*c1 - 9*e_prime_sq) * d*d*d*d/24
            + (61 + 90*t1 + 298*c1 + 45*t1*t1 - 252*e_prime_sq - 3*c1*c1) * d*d*d*d*d*d/720);
        
        const lonRad = (d - (1 + 2*t1 + c1) * d*d*d/6 + (5 - 2*c1 + 28*t1 - 3*c1*c1 + 8*e_prime_sq + 24*t1*t1) * d*d*d*d*d/120) / Math.cos(phi1Rad);

        const lonOrigin = (zoneNum - 1) * 6 - 180 + 3;
        const lat = (latRad * 180 / Math.PI);
        const lon = (lonRad * 180 / Math.PI) + lonOrigin;

        // Se o hemisfério era 'S', o valor de 'lat' já será negativo devido à subtração de northing.
        // A lógica de `(hemisphere === 'S' ? -1 : 1) * (latRad * 180 / Math.PI)` estava incorreta.
        // O valor de northing já define o hemisfério.
        
        return { lat, lon };
    }

    /**
     * Calcula a distância em km entre dois pontos de Lat/Lon usando a fórmula de Haversine.
     * @param {object} latlng1 - {lat, lon} do primeiro ponto.
     * @param {object} latlng2 - {lat, lon} do segundo ponto.
     * @returns {number} Distância em km.
     */
    function haversineDistance(latlng1, latlng2) {
        if (!latlng1 || !latlng2 || isNaN(latlng1.lat) || isNaN(latlng1.lon) || isNaN(latlng2.lat) || isNaN(latlng2.lon)) {
            return 0; // Retorna 0 se algum dado for inválido
        }
        const R = 6371e3; // Raio da Terra em metros
        const φ1 = latlng1.lat * Math.PI / 180; // φ, λ em radianos
        const φ2 = latlng2.lat * Math.PI / 180;
        const Δφ = (latlng2.lat - latlng1.lat) * Math.PI / 180;
        // CORREÇÃO: A longitude deve ser a propriedade 'lon', não 'lng'
        const Δλ = (latlng2.lon - latlng1.lon) * Math.PI / 180; 

        const a = Math.sin(Δφ/2) * Math.sin(Δφ/2) +
                  Math.cos(φ1) * Math.cos(φ2) *
                  Math.sin(Δλ/2) * Math.sin(Δλ/2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));

        return (R * c) / 1000; // Distância em km
    }
    
    /**
     * Calcula a direção (bearing) de um ponto para outro em graus.
     * @param {object} start - Ponto de início {lat, lon}.
     * @param {object} end - Ponto de destino {lat, lon}.
     * @returns {number} Direção em graus (0-360).
     */
    function calculateBearing(start, end) {
        if (!start || !end || isNaN(start.lat) || isNaN(start.lon) || isNaN(end.lat) || isNaN(end.lon)) {
            return 0; // Retorna 0 se algum dado for inválido
        }
        const toRadians = deg => deg * Math.PI / 180;
        const toDegrees = rad => rad * 180 / Math.PI;

        const lat1 = toRadians(start.lat);
        const lon1 = toRadians(start.lon);
        const lat2 = toRadians(end.lat);
        const lon2 = toRadians(end.lon);

        const y = Math.sin(lon2 - lon1) * Math.cos(lat2);
        const x = Math.cos(lat1) * Math.sin(lat2) -
                  Math.sin(lat1) * Math.cos(lat2) * Math.cos(lon2 - lon1);
        
        let bearing = toDegrees(Math.atan2(y, x));
        
        // Normaliza para 0-360 graus
        return (bearing + 360) % 360;
    }

    /**
     * Lida com a atualização de posição do GPS
     * @param {GeolocationPosition} position - O objeto de posição do GPS.
     */
    function handlePositionUpdate(position) {
        const { latitude, longitude, accuracy } = position.coords;
        // Armazena a última posição válida
        lastPosition = position; 

        // Atualiza os elementos HTML com os dados de localização
        latDisplay.textContent = latitude.toFixed(6);
        lonDisplay.textContent = longitude.toFixed(6);
        accuracyDisplay.textContent = accuracy.toFixed(2);
        
        // Converte e exibe as coordenadas UTM
        utmDisplay.textContent = toUTM(latitude, longitude);

        // Atualiza a posição do marcador no mapa
        const newLatLng = [latitude, longitude];
        currentMarker.setLatLng(newLatLng);
        map.setView(newLatLng);

        // Se o rastreamento estiver ativo, adiciona o novo ponto ao trajeto
        if (isTracking) {
            const currentLatLng = { lat: latitude, lon: longitude };
            if (currentTrack.length > 0) {
                const lastLatLng = currentTrack[currentTrack.length - 1];
                totalDistance += haversineDistance(lastLatLng, currentLatLng);
            }
            currentTrack.push(currentLatLng);
            trackPolyline.setLatLngs(currentTrack.map(p => [p.lat, p.lon]));
            distanceDisplay.textContent = `${totalDistance.toFixed(2)} km`;
        }

        // Se houver um ponto de destino, atualiza a navegação
        if (destinationPoint) {
            const currentPosition = { lat: latitude, lon: longitude };
            const distance = haversineDistance(currentPosition, destinationPoint);
            const bearing = calculateBearing(currentPosition, destinationPoint);
            
            navDistanceDisplay.textContent = `${distance.toFixed(2)} km`;
            directionArrow.style.transform = `rotate(${bearing}deg)`;

            // Lógica para a seta ficar verde quando estiver próximo do ponto
            if (distance * 1000 < accuracy) { 
                directionArrow.classList.add('text-green-500');
                directionArrow.classList.remove('text-blue-500');
            } else {
                directionArrow.classList.add('text-blue-500');
                directionArrow.classList.remove('text-green-500');
            }
        }
    }

    /**
     * Lida com erros da API de Geolocation
     * @param {GeolocationPositionError} error - O objeto de erro.
     */
    function handlePositionError(error) {
        let errorMessage;
        switch(error.code) {
            case error.PERMISSION_DENIED:
                errorMessage = "Permissão de localização negada.";
                break;
            case error.POSITION_UNAVAILABLE:
                errorMessage = "Informações de localização indisponíveis.";
                break;
            case error.TIMEOUT:
                errorMessage = "Tempo de espera da solicitação de localização esgotado.";
                break;
            default:
                errorMessage = "Ocorreu um erro desconhecido.";
        }
        console.error("Erro na Geolocation: " + errorMessage);
        showModal("Erro de GPS", errorMessage, "error");
    }
    
    // =================================================================================================
    //                                      Lógica de Armazenamento Local
    // =================================================================================================

    /**
     * Carrega os pontos salvos do localStorage e os exibe na lista e no mapa.
     */
    function loadSavedPoints() {
        const savedPoints = JSON.parse(localStorage.getItem('savedPoints')) || [];
        savedPointsList.innerHTML = ''; // Limpa a lista
        savedPointsLayer.clearLayers(); // Limpa a camada de marcadores

        savedPoints.forEach((point, index) => {
            // Adiciona à lista na UI, incluindo a coordenada UTM
            const li = document.createElement('li');
            li.className = "bg-gray-50 p-4 rounded-lg shadow-sm flex items-center justify-between";
            li.innerHTML = `
                <div>
                    <p class="font-bold">Ponto ${index + 1}</p>
                    <p>Lat/Lon: ${point.lat.toFixed(6)}, ${point.lon.toFixed(6)}</p>
                    <p>UTM: ${point.utm}</p>
                </div>
                <button class="delete-point-btn text-red-600 hover:text-red-800 transition-colors" data-index="${index}">
                    <i class="fas fa-trash-alt"></i>
                </button>
            `;
            savedPointsList.appendChild(li);

            // Adiciona um marcador no mapa
            const marker = L.marker([point.lat, point.lon]);
            marker.bindPopup(`
                <b>Ponto Salvo ${index + 1}</b><br>
                Lat: ${point.lat.toFixed(6)}<br>
                Lon: ${point.lon.toFixed(6)}<br>
                UTM: ${point.utm}
            `);
            savedPointsLayer.addLayer(marker);
        });
    }

    /**
     * Salva o ponto atual no localStorage.
     */
    function saveCurrentPoint() {
        if (latDisplay.textContent === '...') {
            showModal("Aguardando dados", "Aguardando dados de localização...", "info");
            return;
        }
        const savedPoints = JSON.parse(localStorage.getItem('savedPoints')) || [];
        savedPoints.push({
            lat: parseFloat(latDisplay.textContent),
            lon: parseFloat(lonDisplay.textContent),
            utm: utmDisplay.textContent, // Salva a coordenada UTM
            timestamp: new Date().toISOString()
        });
        localStorage.setItem('savedPoints', JSON.stringify(savedPoints));
        loadSavedPoints(); // Atualiza a lista e o mapa
        showModal("Ponto Salvo", "Ponto salvo com sucesso!", "success");
    }

    /**
     * Deleta um ponto salvo do localStorage pelo seu índice.
     * @param {number} index - O índice do ponto a ser removido.
     */
    function deletePoint(index) {
        const savedPoints = JSON.parse(localStorage.getItem('savedPoints')) || [];
        if (index > -1 && index < savedPoints.length) {
            savedPoints.splice(index, 1);
            localStorage.setItem('savedPoints', JSON.stringify(savedPoints));
            loadSavedPoints();
            showModal("Ponto Excluído", "O ponto foi removido com sucesso!", "success");
        }
    }

    // =================================================================================================
    //                                      Lógica de Rastreamento
    // =================================================================================================

    /**
     * Inicia o rastreamento do trajeto.
     */
    function startTracking() {
        if (isTracking) return;
        
        isTracking = true;
        currentTrack = [];
        totalDistance = 0;
        trackPolyline.setLatLngs([]);

        // Inicia o timer
        startTime = new Date();
        trackingTimer = setInterval(updateTimer, 1000);

        startTrackingBtn.classList.add('hidden');
        stopTrackingBtn.classList.remove('hidden');
        trackingDataPanel.classList.remove('hidden');
        showModal("Rastreamento", "Rastreamento iniciado!", "success");
    }

    /**
     * Atualiza o timer do trajeto.
     */
    function updateTimer() {
        const elapsedTime = new Date() - startTime;
        const seconds = Math.floor((elapsedTime / 1000) % 60);
        const minutes = Math.floor((elapsedTime / (1000 * 60)) % 60);
        const hours = Math.floor((elapsedTime / (1000 * 60 * 60)));
        timeDisplay.textContent = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    }
    
    /**
     * Para o rastreamento do trajeto.
     */
    function stopTracking() {
        if (!isTracking) return;

        isTracking = false;
        clearInterval(trackingTimer);
        
        startTrackingBtn.classList.remove('hidden');
        stopTrackingBtn.classList.add('hidden');
        trackingDataPanel.classList.add('hidden');

        // Salva o trajeto no localStorage
        const savedTracks = JSON.parse(localStorage.getItem('savedTracks')) || [];
        savedTracks.push({
            track: currentTrack,
            distance: totalDistance,
            duration: new Date() - startTime
        });
        localStorage.setItem('savedTracks', JSON.stringify(savedTracks));

        showModal("Rastreamento", `Rastreamento parado! Distância: ${totalDistance.toFixed(2)} km`, "success");
    }

    // =================================================================================================
    //                                      Lógica de Navegação
    // =================================================================================================
    
    /**
     * Inicia a navegação para um ponto de destino.
     * @param {object} latlng - O objeto de coordenadas {lat, lon}.
     */
    function startNavigation(latlng) {
        destinationPoint = latlng;

        // Adiciona um marcador para o destino
        if (destinationMarker) {
            map.removeLayer(destinationMarker);
        }
        destinationMarker = L.marker([latlng.lat, latlng.lon], {
            icon: L.icon({
                iconUrl: 'https://cdn.rawgit.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-blue.png',
                shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
                iconSize: [25, 41],
                iconAnchor: [12, 41],
                popupAnchor: [1, -34],
                shadowSize: [41, 41]
            })
        }).addTo(map);

        // Atualiza a visualização do mapa para mostrar ambos os pontos
        if (currentMarker.getLatLng().lat !== 0 || currentMarker.getLatLng().lng !== 0) {
            const bounds = L.latLngBounds(currentMarker.getLatLng(), destinationMarker.getLatLng());
            map.fitBounds(bounds, { padding: [50, 50] });
        } else {
            map.setView([latlng.lat, latlng.lon], 13);
        }

        navigationPanel.classList.remove('hidden');
        showModal("Navegação Iniciada", `Navegando para o ponto...`, "info");
        
        // Chamada imediata para atualizar a UI com a nova distância
        if (lastPosition) {
            handlePositionUpdate(lastPosition);
        }
    }

    /**
     * Para a navegação e limpa os elementos da UI.
     */
    function stopNavigation() {
        destinationPoint = null;
        if (destinationMarker) {
            map.removeLayer(destinationMarker);
            destinationMarker = null;
        }
        navigationPanel.classList.add('hidden');
        directionArrow.style.transform = `rotate(0deg)`;
        navDistanceDisplay.textContent = '0.00 km';
    }

    /**
     * Lida com a busca de coordenadas Lat/Lon.
     */
    function handleLatLonSearch() {
        const latString = latInput.value.trim();
        const lonString = lonInput.value.trim();

        if (!latString || !lonString) {
            showModal("Campos Vazios", "Por favor, insira as coordenadas de Latitude e Longitude.", "info");
            return;
        }

        const lat = parseFloat(latString);
        const lon = parseFloat(lonString);

        if (!isNaN(lat) && !isNaN(lon)) {
            const latlng = { lat: lat, lon: lon };
            startNavigation(latlng);
        } else {
            showModal("Coordenada Inválida", "Formato de Lat/Lon incorreto. Por favor, use valores numéricos.", "error");
        }
    }

    /**
     * Lida com a busca de coordenadas UTM.
     */
    function handleUtmSearch() {
        const zoneStr = utmZoneInput.value.trim();
        const hemisphere = utmHemisphereSelect.value.trim();
        const eastingStr = utmEastingInput.value.trim();
        const northingStr = utmNorthingInput.value.trim();

        if (!zoneStr || !eastingStr || !northingStr) {
            showModal("Campos Vazios", "Por favor, preencha todos os campos da coordenada UTM.", "info");
            return;
        }

        // Usa parseFloat para permitir valores decimais
        const zone = parseInt(zoneStr);
        const easting = parseFloat(eastingStr);
        const northing = parseFloat(northingStr);
        
        // Adiciona validação para garantir que os valores são numéricos após o parse
        if (isNaN(zone) || isNaN(easting) || isNaN(northing)) {
            showModal("Coordenada Inválida", "Formato de UTM incorreto. Verifique se os valores são numéricos.", "error");
            return;
        }

        // Chama a função de conversão com os valores numéricos
        const latlng = toLatLng(zone, hemisphere, easting, northing);
        if (latlng) {
            startNavigation(latlng);
        } else {
            showModal("Coordenada Inválida", "Formato de UTM incorreto. Verifique os valores inseridos.", "error");
        }
    }

    // =================================================================================================
    //                                      Lógica de Exportação
    // =================================================================================================

    /**
     * Gera um arquivo GPX com os pontos salvos e o trajeto.
     */
    function generateGpx() {
        const savedPoints = JSON.parse(localStorage.getItem('savedPoints')) || [];
        const savedTracks = JSON.parse(localStorage.getItem('savedTracks')) || [];
        
        let gpx = `<?xml version="1.0" encoding="UTF-8" standalone="no" ?>
<gpx xmlns="http://www.topografix.com/GPX/1/1" version="1.1" creator="eTrex 10 - WebApp">
<metadata>
  <name>Dados de Rastreamento</name>
  <time>${new Date().toISOString()}</time>
</metadata>
`;

        // Adiciona os pontos salvos como "waypoints" (wpt)
        savedPoints.forEach((point, index) => {
            gpx += `
<wpt lat="${point.lat}" lon="${point.lon}">
  <name>Ponto ${index + 1}</name>
  <time>${point.timestamp}</time>
  <desc>UTM: ${point.utm}</desc>
</wpt>`;
        });

        // Adiciona o trajeto como "track" (trk)
        savedTracks.forEach((track, trackIndex) => {
            gpx += `
<trk>
  <name>Trajeto ${trackIndex + 1}</name>
  <trkseg>`;
            track.track.forEach((point) => {
                gpx += `
    <trkpt lat="${point.lat}" lon="${point.lon}">
      <time>${new Date().toISOString()}</time>
    </trkpt>`;
            });
            gpx += `
  </trkseg>
</trk>`;
        });

        gpx += `
</gpx>`;

        // Cria um link de download para o arquivo GPX
        const blob = new Blob([gpx], { type: 'application/gpx+xml' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `etrex10_data_${new Date().toISOString()}.gpx`;
        a.click();
        URL.revokeObjectURL(a.href);
    }

    // =================================================================================================
    //                                      Event Listeners
    // =================================================================================================

    // Inicializa a escuta de posição contínua
    watchID = navigator.geolocation.watchPosition(
        handlePositionUpdate,
        handlePositionError,
        { enableHighAccuracy: true, timeout: 5000, maximumAge: 0 }
    );

    // Adiciona os event listeners para os botões
    savePointBtn.addEventListener('click', saveCurrentPoint);
    startTrackingBtn.addEventListener('click', startTracking);
    stopTrackingBtn.addEventListener('click', stopTracking);
    exportGpxBtn.addEventListener('click', generateGpx);
    stopNavigationBtn.addEventListener('click', stopNavigation);

    // Listener para o seletor de tipo de coordenada
    coordTypeSelect.addEventListener('change', function() {
        if (coordTypeSelect.value === 'latlon') {
            latlonFields.classList.remove('hidden');
            utmFields.classList.add('hidden');
        } else {
            latlonFields.classList.add('hidden');
            utmFields.classList.remove('hidden');
        }
    });

    // Listener para o botão de busca principal
    searchBtn.addEventListener('click', function() {
        const selectedType = coordTypeSelect.value;
        if (selectedType === 'latlon') {
            handleLatLonSearch();
        } else if (selectedType === 'utm') {
            handleUtmSearch();
        }
    });

    // Adiciona um listener de evento para os botões de exclusão de pontos
    // Usando delegação de eventos para lidar com botões criados dinamicamente
    savedPointsList.addEventListener('click', function(event) {
        const deleteButton = event.target.closest('.delete-point-btn');
        if (deleteButton) {
            const index = parseInt(deleteButton.dataset.index);
            deletePoint(index);
        }
    });
});