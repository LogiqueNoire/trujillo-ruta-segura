/** Cliente HTTP de RutaSegura (backRutaSegura). */

export type Punto = { lat: number; lon: number };

export type GeometryLineString = {
  type: 'LineString';
  /** Orden GeoJSON: [lon, lat] */
  coordinates: [number, number][];
};

export type GeoJSONDelitos = {
  type: 'FeatureCollection';
  features: {
    type: 'Feature';
    properties: {
      tipo?: string;
      fecha?: string;
      anio: number;
      mes: number;
      distrito?: string;
      turno?: string;
      modalidad?: string;
      tipo_via?: string;
    };
    geometry: { type: 'Point'; coordinates: [number, number] };
  }[];
};

export type RutaModo = {
  modo: string;
  nodos: number;
  distancia_m: number;
  distancia_km: number;
  distancia_texto: string;
  tiempo_min: number;
  tiempo_texto: string;
  riesgo_acumulado: number;
  riesgo_max_arista: number;
  costo_total: number;
  ms: number;
  coordenadas: [number, number][];
  geometry: GeometryLineString;
};

export type ComparacionRuta = {
  desvio_m: number;
  desvio_pct: number;
  desvio_texto: string;
  riesgo_corta: number;
  riesgo_segura: number;
  reduccion_riesgo_pct: number;
  reduccion_texto: string;
  tiempo_corta_min: number;
  tiempo_segura_min: number;
  mismo_camino: boolean;
  resumen: string;
};

export type RespuestaRuta = {
  ok: boolean;
  fecha: string;
  hora: number;
  turno: string;
  turno_texto: string;
  origen: Punto;
  destino: Punto;
  rutas: {
    segura?: RutaModo;
    corta?: RutaModo;
  };
  comparacion: ComparacionRuta;
  resumen: string;
  ms_total: number;
  error?: string;
};

export type RespuestaSalud = {
  ok: boolean;
  estado: string;
  error?: string;
};

function baseUrl(): string {
  const raw = process.env.EXPO_PUBLIC_API_URL?.trim() || 'http://10.0.2.2:5000';
  return raw.replace(/\/$/, '');
}

async function parseJson<T>(res: Response): Promise<T & { error?: string }> {
  const texto = await res.text();
  try {
    return JSON.parse(texto) as T & { error?: string };
  } catch {
    throw new Error(
      texto?.trim()
        ? `Respuesta no JSON (${res.status}): ${texto.slice(0, 120)}`
        : `Sin respuesta del servidor (${res.status})`,
    );
  }
}

export async function saludApi(signal?: AbortSignal): Promise<RespuestaSalud> {
  const res = await fetch(`${baseUrl()}/api/salud`, { signal });
  const data = await parseJson<RespuestaSalud>(res);
  if (!res.ok) {
    throw new Error(data.error || `Salud falló (${res.status})`);
  }
  return data;
}

export async function calcularRuta(
  origen: Punto,
  destino: Punto,
  opts?: { hora?: number; turno?: string; fecha?: string; signal?: AbortSignal },
): Promise<RespuestaRuta> {
  const cuerpo: Record<string, unknown> = {
    origen: { lat: origen.lat, lon: origen.lon },
    destino: { lat: destino.lat, lon: destino.lon },
    modos: ['segura', 'corta'],
  };
  if (opts?.fecha) cuerpo.fecha = opts.fecha;
  if (opts?.turno) cuerpo.turno = opts.turno;
  else if (opts?.hora != null) cuerpo.hora = opts.hora;
  else cuerpo.hora = new Date().getHours();

  const res = await fetch(`${baseUrl()}/api/ruta`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(cuerpo),
    signal: opts?.signal,
  });
  const data = await parseJson<RespuestaRuta>(res);
  if (!res.ok || data.ok === false) {
    throw new Error(data.error || `No se pudo calcular la ruta (${res.status})`);
  }
  return data;
}

export async function obtenerDelitos(signal?: AbortSignal): Promise<GeoJSONDelitos> {
  const res = await fetch(`${baseUrl()}/api/delitos`, { signal });
  const data = await parseJson<GeoJSONDelitos>(res);
  if (!res.ok) {
    throw new Error(data.error || `No se pudo cargar el mapa de delitos (${res.status})`);
  }
  return data;
}

export async function enviarRespuestasUsabilidad(
  nombre: string,
  respuestas: number[],
  versionConsentimiento: string,
): Promise<void> {
  const res = await fetch(`${baseUrl()}/api/cuestionarios/usabilidad`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      cuestionario: 'sus-v1',
      nombre,
      respuestas,
      consentimiento: {
        aceptado: true,
        version: versionConsentimiento,
      },
    }),
  });
  const data = await parseJson<{ ok: boolean }>(res);
  if (!res.ok || data.ok !== true) {
    throw new Error(data.error || `No se pudieron enviar las respuestas (${res.status})`);
  }
}

export function apiBaseUrl(): string {
  return baseUrl();
}
