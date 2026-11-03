import datos from '@/data/lugares.json';
import { dentroDeTrujillo } from '@/utils/geo';

// Entrada del indice generado por scripts/generar-lugares.py a partir del mismo
// mbtiles que dibuja el mapa.
export type Lugar = {
  /** Nombre */
  n: string;
  /** Tipo: calle o avenida, lugar (punto de interes) o zona (barrio, distrito) */
  t: 'calle' | 'lugar' | 'zona';
  lat: number;
  lon: number;
  /** Subclase de OpenMapTiles, solo informativa */
  s: string;
  /** Posicion entre los destinos principales (1 es el primero); 0 si no lo es */
  p: number;
};

export const ETIQUETA_TIPO: Record<Lugar['t'], string> = {
  calle: 'Calle',
  lugar: 'Lugar',
  zona: 'Zona',
};

export function normalizar(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
}

// Abreviaturas de direccion habituales, para que "Av. Larco" encuentre
// "Avenida Larco".
const ABREVIATURAS: Record<string, string> = {
  av: 'avenida',
  avda: 'avenida',
  jr: 'jiron',
  psje: 'pasaje',
  psj: 'pasaje',
  urb: 'urbanizacion',
};

function palabras(texto: string): string[] {
  return normalizar(texto)
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

type Indexado = { lugar: Lugar; palabras: string[]; texto: string };

// Solo se indexa lo que cae dentro del mapa de Trujillo: no se puede elegir un
// destino fuera de la ciudad (RF-004).
const INDICE: Indexado[] = (datos as Lugar[])
  .filter(dentroDeTrujillo)
  .map((lugar) => {
    const ps = palabras(lugar.n);
    return { lugar, palabras: ps, texto: ps.join(' ') };
  });

const PRINCIPALES: Lugar[] = INDICE.map((i) => i.lugar)
  .filter((l) => l.p > 0)
  .sort((a, b) => a.p - b.p);

/** Destinos principales de la ciudad, en orden. */
export function destinosPrincipales(): Lugar[] {
  return PRINCIPALES;
}

// Orden de los tipos cuando dos resultados puntuan igual: primero los destinos
// y las calles, que es lo que mas se busca, y al final las zonas.
const PESO_TIPO: Record<Lugar['t'], number> = { lugar: 0, calle: 1, zona: 2 };

/**
 * Sugerencias para lo que el usuario lleva escrito. Cada palabra escrita debe
 * ser el comienzo de una palabra del nombre (o aparecer dentro de el, si tiene
 * 3 letras o mas). Los numeros se ignoran: no hay numeracion de predios en el
 * mapa, asi que "Avenida Espana 1234" encuentra la avenida.
 */
export function buscarLugares(texto: string, max = 8): Lugar[] {
  let tokens = palabras(texto).map((t) => ABREVIATURAS[t] ?? t);
  const sinNumeros = tokens.filter((t) => !/^\d+$/.test(t));
  if (sinNumeros.length) tokens = sinNumeros;
  if (!tokens.length) return [];

  const encontrados: { lugar: Lugar; puntaje: number }[] = [];
  for (const item of INDICE) {
    let puntaje = 0;
    let coincide = true;
    for (const token of tokens) {
      if (item.palabras.some((p) => p.startsWith(token))) {
        // Mejor si es la primera palabra del nombre.
        puntaje += item.palabras[0].startsWith(token) ? 0 : 1;
      } else if (token.length >= 3 && item.texto.includes(token)) {
        puntaje += 3;
      } else {
        coincide = false;
        break;
      }
    }
    if (!coincide) continue;
    // Un nombre que empieza exactamente por lo escrito va primero.
    if (item.texto.startsWith(tokens.join(' '))) puntaje -= 2;
    // Entre iguales, los principales y los nombres mas cortos.
    puntaje += (item.lugar.p > 0 ? 0 : 0.5) + item.texto.length / 1000;
    encontrados.push({ lugar: item.lugar, puntaje });
  }

  encontrados.sort(
    (a, b) =>
      a.puntaje - b.puntaje ||
      PESO_TIPO[a.lugar.t] - PESO_TIPO[b.lugar.t] ||
      a.lugar.n.localeCompare(b.lugar.n),
  );
  return encontrados.slice(0, max).map((e) => e.lugar);
}
