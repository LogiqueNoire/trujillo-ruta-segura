export type Punto = { lat: number; lon: number };

// Plaza de Armas de Trujillo. Punto de salida por defecto cuando no hay
// ubicacion utilizable (RF-003).
export const CENTRO_CIUDAD: Punto = { lat: -8.1116, lon: -79.0288 };

// Zona de Trujillo donde se puede mover el mapa y elegir puntos, en el orden
// [oeste, sur, este, norte] que usa MapLibre. Cubre la ciudad y su entorno
// inmediato (de Huanchaco a Moche y Laredo); el mbtiles trae un area mucho mayor
// (-79.1233, -8.224, -78.685, -7.8528) que fuera de aqui es casi todo campo y
// cerro. Fuera de esta zona ni se muestra la ubicacion ni se puede elegir una
// salida o un destino.
export const LIMITES_MAPA: [number, number, number, number] = [
  -79.1233, -8.2, -78.93, -8.0,
];

// Exploración de denuncias de los diez distritos urbanos. La zona de rutas
// conserva LIMITES_MAPA porque su grafo vial cubre un área menor.
export const LIMITES_DELITOS: [number, number, number, number] = [
  -79.20, -8.30, -78.85, -7.95,
];

export function dentroDeTrujillo(p: Punto): boolean {
  const [oeste, sur, este, norte] = LIMITES_MAPA;
  return p.lon >= oeste && p.lon <= este && p.lat >= sur && p.lat <= norte;
}

// Lleva un punto al borde del mapa si se salio.
export function ajustarALimites(p: Punto): Punto {
  const [oeste, sur, este, norte] = LIMITES_MAPA;
  return {
    lat: Math.min(norte, Math.max(sur, p.lat)),
    lon: Math.min(este, Math.max(oeste, p.lon)),
  };
}

// Distancia en metros (haversine). Alcanza de sobra para distancias cortas.
export function distanciaM(a: Punto, b: Punto): number {
  const R = 6371000;
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLon = (b.lon - a.lon) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

// "850 m" por debajo del kilometro, "2,4 km" por encima.
export function formatearDistancia(metros: number): string {
  if (metros < 1000) return `${Math.max(10, Math.round(metros / 10) * 10)} m`;
  return `${(metros / 1000).toFixed(1).replace('.', ',')} km`;
}
