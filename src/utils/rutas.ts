import type { ComparacionRuta, RutaModo } from '@/api/rutasegura';

/** Criterio RF-006 para no exagerar diferencias pequeñas entre rutas. */
export function rutasSonPracticamenteIguales(
  comparacion: ComparacionRuta,
): boolean {
  if (comparacion.mismo_camino) return true;
  return (
    comparacion.desvio_m < 50 ||
    Math.abs(comparacion.reduccion_riesgo_pct) < 5
  );
}

/** La alternativa solo se ofrece si el backend devolvió una ruta distinta. */
export function hayRutaAlternativa(
  corta: RutaModo | undefined,
  mismoCamino: boolean,
): boolean {
  return Boolean(corta && !mismoCamino);
}
