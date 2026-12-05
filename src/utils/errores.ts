// Aviso para el usuario: un titulo corto y una linea que dice que hacer. Nunca
// se muestra el mensaje tecnico del servidor.
export type AvisoError = { titulo: string; detalle: string };

export const AVISO_DESTINO_CERCA: AvisoError = {
  titulo: 'El destino está muy cerca',
  detalle: 'Elige un destino más lejos de la salida',
};

/**
 * Convierte el error de calcularRuta en un aviso entendible. El servidor
 * responde con textos tecnicos (coordenadas, codigos HTTP), que se registran en
 * la consola pero no se le muestran a nadie.
 */
export function describirErrorRuta(e: unknown): AvisoError {
  const mensaje = e instanceof Error ? e.message : String(e);

  if (/fuera del area/i.test(mensaje)) {
    const punto = /^destino/i.test(mensaje) ? 'destino' : 'salida';
    const articulo = punto === 'destino' ? 'el' : 'la';
    return {
      titulo: `Tu ${punto} está fuera de la zona de rutas`,
      detalle: `Mueve ${articulo} ${punto} dentro de Trujillo e inténtalo de nuevo`,
    };
  }

  if (/network|failed to fetch|timed? ?out|abort|sin respuesta|no json/i.test(mensaje)) {
    return {
      titulo: 'No pudimos conectarnos',
      detalle: 'Revisa tu conexión a internet e inténtalo otra vez',
    };
  }

  return {
    titulo: 'No pudimos calcular la ruta',
    detalle: 'Inténtalo otra vez en unos segundos',
  };
}
