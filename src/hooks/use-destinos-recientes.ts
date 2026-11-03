import { File, Paths } from 'expo-file-system';
import { useCallback, useEffect, useRef, useState } from 'react';

import { type Lugar } from '@/utils/buscar';
import { dentroDeTrujillo } from '@/utils/geo';

// RF-004: los destinos elegidos con el buscador se guardan en el telefono y
// vuelven a ofrecerse al abrir el buscador.
const MAX_RECIENTES = 5;

function archivo() {
  return new File(Paths.document, 'destinos-recientes.json');
}

function esLugar(x: unknown): x is Lugar {
  if (typeof x !== 'object' || x === null) return false;
  const l = x as Record<string, unknown>;
  return (
    typeof l.n === 'string' &&
    (l.t === 'calle' || l.t === 'lugar' || l.t === 'zona') &&
    typeof l.lat === 'number' &&
    typeof l.lon === 'number' &&
    dentroDeTrujillo({ lat: l.lat, lon: l.lon })
  );
}

export function useDestinosRecientes() {
  const [recientes, setRecientes] = useState<Lugar[]>([]);
  // Ultima lista conocida; guardar() la usa para no depender del cierre.
  const actual = useRef<Lugar[]>([]);

  useEffect(() => {
    (async () => {
      const f = archivo();
      if (!f.exists) return;
      const datos: unknown = JSON.parse(await f.text());
      if (!Array.isArray(datos)) return;
      // Si el usuario ya eligio algo mientras leiamos, esa eleccion manda.
      if (actual.current.length) return;
      actual.current = datos.filter(esLugar).slice(0, MAX_RECIENTES);
      setRecientes(actual.current);
    })().catch((e) => console.log('[recientes] no se pudo leer', e));
  }, []);

  const guardar = useCallback((lugar: Lugar) => {
    const siguiente = [
      lugar,
      ...actual.current.filter((l) => !(l.n === lugar.n && l.t === lugar.t)),
    ].slice(0, MAX_RECIENTES);
    actual.current = siguiente;
    setRecientes(siguiente);

    try {
      const f = archivo();
      if (!f.exists) f.create();
      f.write(JSON.stringify(siguiente));
    } catch (e) {
      console.log('[recientes] no se pudo guardar', e);
    }
  }, []);

  return { recientes, guardar };
}
