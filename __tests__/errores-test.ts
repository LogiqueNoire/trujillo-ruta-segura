import {
  AVISO_DESTINO_CERCA,
  describirErrorRuta,
} from '@/utils/errores';

describe('mensajes de error de ruta', () => {
  it('identifica si el origen o destino está fuera del área', () => {
    expect(describirErrorRuta(new Error('Destino fuera del area permitida'))).toEqual({
      titulo: 'Tu destino está fuera de la zona de rutas',
      detalle: 'Mueve el destino dentro de Trujillo e inténtalo de nuevo',
    });
    expect(describirErrorRuta('Salida fuera del area')).toEqual({
      titulo: 'Tu salida está fuera de la zona de rutas',
      detalle: 'Mueve la salida dentro de Trujillo e inténtalo de nuevo',
    });
  });

  it('presenta un aviso de conexión ante errores de red', () => {
    expect(describirErrorRuta(new Error('Failed to fetch'))).toEqual({
      titulo: 'No pudimos conectarnos',
      detalle: 'Revisa tu conexión a internet e inténtalo otra vez',
    });
  });

  it('usa un mensaje genérico para errores desconocidos', () => {
    expect(describirErrorRuta({ codigo: 500 })).toEqual({
      titulo: 'No pudimos calcular la ruta',
      detalle: 'Inténtalo otra vez en unos segundos',
    });
  });

  it('define el aviso para un destino demasiado cercano', () => {
    expect(AVISO_DESTINO_CERCA.titulo).toBe('El destino está muy cerca');
    expect(AVISO_DESTINO_CERCA.detalle).toContain('más lejos');
  });
});
