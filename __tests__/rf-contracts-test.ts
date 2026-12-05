import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

import type { ComparacionRuta, RutaModo } from '@/api/rutasegura';
import { fechaDelito, textoDelito } from '@/utils/delitos';
import { LIMITES_MAPA, dentroDeTrujillo } from '@/utils/geo';
import { hayRutaAlternativa, rutasSonPracticamenteIguales } from '@/utils/rutas';

const estilo = JSON.parse(
  readFileSync(join(process.cwd(), 'assets/maps/trujillo-style.json'), 'utf8'),
) as {
  glyphs: string;
  sources: Record<string, { tiles: string[] }>;
  layers: { id: string; layout?: Record<string, unknown>; paint?: Record<string, unknown> }[];
};

const comparacion = (
  cambios: Partial<ComparacionRuta> = {},
): ComparacionRuta => ({
  desvio_m: 100,
  desvio_pct: 8,
  desvio_texto: '8 %',
  riesgo_corta: 10,
  riesgo_segura: 8,
  reduccion_riesgo_pct: 20,
  reduccion_texto: '20 %',
  tiempo_corta_min: 10,
  tiempo_segura_min: 11,
  mismo_camino: false,
  resumen: '',
  ...cambios,
});

const rutaAlternativa: RutaModo = {
  modo: 'corta',
  nodos: 2,
  distancia_m: 100,
  distancia_km: 0.1,
  distancia_texto: '100 m',
  tiempo_min: 1,
  tiempo_texto: '1 min',
  riesgo_acumulado: 1,
  riesgo_max_arista: 1,
  costo_total: 1,
  ms: 1,
  coordenadas: [[-79.03, -8.11], [-79.02, -8.1]],
  geometry: { type: 'LineString', coordinates: [[-79.03, -8.11], [-79.02, -8.1]] },
};

describe('RF-001 mapa de Trujillo sin conexión', () => {
  it('usa tiles vectoriales y glifos locales, no URLs de mapas remotos', () => {
    expect(estilo.glyphs).toMatch(/^asset:\/\//);
    expect(estilo.sources.trujillo.tiles[0]).toMatch(/^asset:\/\//);
    expect(existsSync(join(process.cwd(), 'assets/maps/trujillo.mbtiles'))).toBe(true);
    expect(existsSync(join(process.cwd(), 'assets/maps/glyphs/NotoSansRegular/0-255.pbf'))).toBe(true);
  });

  it('incluye vías principales, vías locales y etiquetas de calles', () => {
    const ids = estilo.layers.map((layer) => layer.id);
    expect(ids).toContain('roads');
    expect(ids).toContain('roads-major');
    expect(ids).toContain('road-label-minor');
    expect(ids).toContain('road-label-major');
  });

  it('contiene contraste para las etiquetas de calles', () => {
    for (const id of ['road-label-minor', 'road-label-major']) {
      const capa = estilo.layers.find((layer) => layer.id === id);
      expect(capa?.paint?.['text-color']).toBeTruthy();
      expect(capa?.paint?.['text-halo-color']).toBe('#ffffff');
    }
  });
});

describe('RF-003 y RF-004 límites de selección', () => {
  it('mantiene los puntos del mapa dentro del rectángulo de Trujillo', () => {
    expect(dentroDeTrujillo({ lat: -8.1116, lon: -79.0288 })).toBe(true);
    expect(dentroDeTrujillo({ lat: LIMITES_MAPA[1] - 0.01, lon: -79.0288 })).toBe(false);
  });
});

describe('RF-006 comparación de alternativas', () => {
  it('dice “Prácticamente igual” si la diferencia de riesgo es menor al 5 %', () => {
    expect(rutasSonPracticamenteIguales(comparacion({ reduccion_riesgo_pct: 4.9 }))).toBe(true);
    expect(rutasSonPracticamenteIguales(comparacion({ reduccion_riesgo_pct: 5 }))).toBe(false);
  });

  it('dice “Prácticamente igual” si la diferencia de distancia es menor a 50 m', () => {
    expect(rutasSonPracticamenteIguales(comparacion({ desvio_m: 49.9 }))).toBe(true);
    expect(rutasSonPracticamenteIguales(comparacion({ desvio_m: 50 }))).toBe(false);
  });

  it('oculta la alternativa si el backend no la devuelve o si es el mismo camino', () => {
    expect(hayRutaAlternativa(undefined, false)).toBe(false);
    expect(hayRutaAlternativa(rutaAlternativa, true)).toBe(false);
    expect(hayRutaAlternativa(rutaAlternativa, false)).toBe(true);
  });
});

describe('RF-007 datos locales del mapa de delitos', () => {
  it('registra que el GeoJSON actual supera el límite funcional de 1 MB', () => {
    const archivo = join(process.cwd(), 'src/data/delitos.json');
    expect(existsSync(archivo)).toBe(true);
    expect(statSync(archivo).size).toBeGreaterThan(1_000_000);
  });
});

describe('RF-009 detalle legible del delito', () => {
  it('normaliza el tipo y omite valores vacíos o técnicos', () => {
    expect(textoDelito('  ROBO   AGRAVADO ')).toBe('Robo agravado');
    expect(textoDelito('null')).toBeUndefined();
    expect(textoDelito('—')).toBeUndefined();
    expect(textoDelito(undefined)).toBeUndefined();
  });

  it('muestra la fecha en español con el turno y rechaza fechas inválidas', () => {
    expect(fechaDelito('2024-03-12', 'TARDE')).toBe('12 de marzo de 2024, tarde');
    expect(fechaDelito('2024-02-31', 'tarde')).toBeUndefined();
    expect(fechaDelito(undefined, 'tarde')).toBeUndefined();
  });
});
