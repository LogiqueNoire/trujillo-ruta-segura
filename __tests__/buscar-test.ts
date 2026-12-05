import {
  buscarLugares,
  destinosPrincipales,
  normalizar,
} from '@/utils/buscar';
import { dentroDeTrujillo } from '@/utils/geo';

describe('búsqueda de destinos', () => {
  it('normaliza mayúsculas y tildes', () => {
    expect(normalizar('Óvalo Grau')).toBe('ovalo grau');
  });

  it('encuentra lugares aunque la consulta omita tildes', () => {
    const resultados = buscarLugares('catedral de trujillo');
    expect(resultados[0]?.n).toBe('Catedral de Trujillo');
  });

  it('ignora números de dirección que no existen en el índice', () => {
    expect(buscarLugares('Catedral de Trujillo 1234')[0]?.n).toBe(
      'Catedral de Trujillo',
    );
  });

  it('devuelve una lista vacía si la consulta solo contiene números o espacios', () => {
    expect(buscarLugares(' 1234 ')).toEqual([]);
    expect(buscarLugares('   ')).toEqual([]);
  });

  it('limita las sugerencias y no devuelve ubicaciones fuera del mapa', () => {
    const resultados = buscarLugares('a', 3);
    expect(resultados).toHaveLength(3);
    expect(resultados.every(dentroDeTrujillo)).toBe(true);
  });

  it('ordena los destinos principales por prioridad', () => {
    expect(destinosPrincipales()[0]?.n).toBe('Catedral de Trujillo');
  });
});
