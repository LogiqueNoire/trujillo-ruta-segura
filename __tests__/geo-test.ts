import {
  ajustarALimites,
  CENTRO_CIUDAD,
  distanciaM,
  dentroDeTrujillo,
  formatearDistancia,
  LIMITES_MAPA,
} from '@/utils/geo';

describe('utilidades geográficas', () => {
  it('reconoce el centro y los bordes del mapa como puntos válidos', () => {
    expect(dentroDeTrujillo(CENTRO_CIUDAD)).toBe(true);
    expect(dentroDeTrujillo({ lat: LIMITES_MAPA[1], lon: LIMITES_MAPA[0] })).toBe(true);
  });

  it('rechaza un punto fuera del área de Trujillo', () => {
    expect(dentroDeTrujillo({ lat: -8.3, lon: -79.03 })).toBe(false);
  });

  it('ajusta cada coordenada al borde más cercano del mapa', () => {
    expect(ajustarALimites({ lat: -8.3, lon: -79.2 })).toEqual({
      lat: LIMITES_MAPA[1],
      lon: LIMITES_MAPA[0],
    });
  });

  it('calcula cero para un punto consigo mismo y una distancia positiva entre puntos', () => {
    expect(distanciaM(CENTRO_CIUDAD, CENTRO_CIUDAD)).toBe(0);
    expect(distanciaM(CENTRO_CIUDAD, { lat: -8.1106, lon: -79.0288 })).toBeGreaterThan(100);
  });

  it('formatea metros y kilómetros con coma decimal', () => {
    expect(formatearDistancia(0)).toBe('10 m');
    expect(formatearDistancia(850)).toBe('850 m');
    expect(formatearDistancia(2400)).toBe('2,4 km');
  });
});
