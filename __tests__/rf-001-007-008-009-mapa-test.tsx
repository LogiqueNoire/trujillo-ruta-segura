import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Text, View } from 'react-native';

import { calcularRuta, type RespuestaRuta, type RutaModo } from '@/api/rutasegura';
import MapaScreen from '@/app/MapaScreen/MapaScreen';

type EstadoPrueba = typeof globalThis & {
  __mapProps?: Record<string, unknown>;
  __cameraProps?: Record<string, unknown>;
  __layers?: Record<string, Record<string, unknown>>;
  __sourceProps?: Record<string, Record<string, unknown>>;
  __annotations?: Record<string, Record<string, unknown>>;
  __gpsState?: { estado: string; ubicacion: { lat: number; lon: number } | null; precision: number | null; reintentar: jest.Mock };
  __cameraMethods?: { easeTo: jest.Mock; fitBounds: jest.Mock };
  __guardarDestino?: jest.Mock;
};

jest.mock('@maplibre/maplibre-react-native', () => {
  const ReactNative = require('react-native');
  const ReactActual = require('react');
  const LayerAnnotation = (props: { children?: React.ReactNode; id?: string }) => {
    const estado = globalThis as EstadoPrueba;
    estado.__annotations = { ...estado.__annotations, [String(props.id)]: props };
    return ReactActual.createElement(ReactNative.View, { testID: `annotation-${props.id}` }, props.children);
  };
  const Layer = (props: Record<string, unknown>) => {
    const estado = globalThis as EstadoPrueba;
    const id = String(props.id);
    estado.__layers = { ...estado.__layers, [id]: props };
    return ReactActual.createElement(ReactNative.View, { testID: `layer-${id}` });
  };
  const GeoJSONSource = (props: Record<string, unknown>) => {
    const estado = globalThis as EstadoPrueba;
    const id = String(props.id);
    estado.__sourceProps = { ...estado.__sourceProps, [id]: props };
    return ReactActual.createElement(ReactNative.View, { testID: `source-${id}` }, props.children);
  };
  const Map = ReactActual.forwardRef((props: Record<string, unknown>, ref: React.Ref<unknown>) => {
    (globalThis as EstadoPrueba).__mapProps = props;
    ReactActual.useImperativeHandle(ref, () => ({
      project: jest.fn(() => new Promise(() => {})),
      queryRenderedFeatures: jest.fn().mockResolvedValue([]),
    }));
    return ReactActual.createElement(ReactNative.View, { testID: 'native-map-mock' }, props.children);
  });
  const Camera = ReactActual.forwardRef((props: Record<string, unknown>, ref: React.Ref<unknown>) => {
    (globalThis as EstadoPrueba).__cameraProps = props;
    const easeTo = jest.fn();
    const fitBounds = jest.fn();
    (globalThis as EstadoPrueba).__cameraMethods = { easeTo, fitBounds };
    ReactActual.useImperativeHandle(ref, () => ({ easeTo, fitBounds }));
    return null;
  });
  return {
    Map,
    Camera,
    Layer,
    GeoJSONSource,
    LayerAnnotation,
  };
});

jest.mock('@/api/rutasegura', () => ({ calcularRuta: jest.fn() }));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

jest.mock('@/hooks/use-ubicacion', () => ({
  useUbicacion: () => (globalThis as EstadoPrueba).__gpsState ?? {
    estado: 'sin-permiso', ubicacion: null, precision: null, reintentar: jest.fn(),
  },
}));

jest.mock('@/hooks/use-destinos-recientes', () => ({
  useDestinosRecientes: () => ({
    recientes: [],
    guardar: (globalThis as EstadoPrueba).__guardarDestino ?? jest.fn(),
  }),
}));

jest.mock('@/app/MapaScreen/Iconos', () => {
  const ReactActual = require('react');
  const ReactNative = require('react-native');
  const icono = () => ReactActual.createElement(ReactNative.View);
  return {
    IconoLupa: icono,
    IconoAtras: icono,
    IconoLugar: icono,
    IconoMenu: icono,
    IconoNavegar: icono,
    IconoOpcionMenu: icono,
    PinMini: icono,
    PinSvg: icono,
  };
});

jest.mock('@/app/MapaScreen/Pin', () => {
  const ReactActual = require('react');
  const ReactNative = require('react-native');
  return {
    PinCentrado: ({ tipo, etiqueta }: { tipo: string; etiqueta?: string }) =>
      ReactActual.createElement(ReactNative.Text, { testID: `pin-${tipo}` }, etiqueta),
    PinAnclado: ({ tipo }: { tipo: string }) =>
      ReactActual.createElement(ReactNative.Text, { testID: `pin-fijo-${tipo}` }),
  };
});

function leerEstado() {
  return globalThis as EstadoPrueba;
}

describe('RF-001 mapa, límites y orientación visual', () => {
  beforeEach(() => {
    leerEstado().__mapProps = undefined;
    leerEstado().__cameraProps = undefined;
    leerEstado().__layers = {};
    leerEstado().__sourceProps = {};
    leerEstado().__annotations = {};
    leerEstado().__gpsState = undefined;
  });

  it('abre centrado en Trujillo y restringe el zoom y el área de cámara', () => {
    render(<MapaScreen />);
    expect(screen.getByTestId('native-map-mock')).toBeTruthy();
    expect(leerEstado().__cameraProps).toMatchObject({
      minZoom: 11.75,
      maxBounds: [-79.1233, -8.2, -78.93, -8.0],
      initialViewState: { center: [-79.0288, -8.1116], zoom: 15 },
    });
  });

  it('permite cambiar entre los dos estilos claro y oscuro', () => {
    render(<MapaScreen />);
    const estiloClaro = leerEstado().__mapProps?.mapStyle as { sources: unknown; glyphs: string };
    fireEvent.press(screen.getByLabelText('Abrir menú'));
    expect(screen.getByLabelText('Mapa claro').props.accessibilityState.checked).toBe(true);
    fireEvent.press(screen.getByLabelText('Mapa oscuro'));
    expect(screen.getByLabelText('Mapa oscuro').props.accessibilityState.checked).toBe(true);
    const estiloOscuro = leerEstado().__mapProps?.mapStyle as {
      sources: unknown;
      glyphs: string;
      layers: { id: string; paint?: Record<string, unknown> }[];
    };
    expect(estiloOscuro).not.toBe(estiloClaro);
    expect(estiloOscuro.sources).toEqual(estiloClaro.sources);
    expect(estiloOscuro.glyphs).toBe(estiloClaro.glyphs);
    expect(estiloOscuro.layers.find((layer) => layer.id === 'road-label-major')?.paint?.['text-color']).toBe('#f5f7fa');
  });
});

describe('RF-007 mapa de calor y filtro por turno', () => {
  beforeEach(() => {
    leerEstado().__layers = {};
    leerEstado().__sourceProps = {};
    leerEstado().__annotations = {};
  });

  it('activa la capa de calor y aplica el filtro de turno al mapa', () => {
    render(<MapaScreen />);
    fireEvent.press(screen.getByLabelText('Abrir menú'));
    fireEvent.press(screen.getByLabelText('Activar mapa de delitos'));
    fireEvent.press(screen.getByLabelText('Vista Calor'));
    fireEvent.press(screen.getByLabelText('Tarde, 12–17 h'));
    expect(screen.getByTestId('source-delitos')).toBeTruthy();
    expect(leerEstado().__layers?.['delitos-calor']).toMatchObject({
      filter: ['all', ['==', ['get', 'anio'], 2026], ['==', ['get', 'turno'], 'tarde']],
      layout: { visibility: 'visible' },
    });
  });

  it('abre en todo 2026 y permite elegir mes y año disponibles', () => {
    render(<MapaScreen />);
    fireEvent.press(screen.getByLabelText('Abrir menú'));
    fireEvent.press(screen.getByLabelText('Activar mapa de delitos'));
    expect(leerEstado().__layers?.['delitos-puntos']?.filter).toEqual([
      'all', ['==', ['get', 'anio'], 2026],
    ]);
    expect(screen.getByLabelText('Nov 2026').props.accessibilityState.disabled).toBe(true);
    fireEvent.press(screen.getByLabelText('Oct 2026'));
    expect(leerEstado().__layers?.['delitos-puntos']?.filter).toEqual([
      'all', ['==', ['get', 'anio'], 2026], ['==', ['get', 'mes'], 10],
    ]);
    fireEvent.press(screen.getByLabelText('Año anterior'));
    expect(leerEstado().__layers?.['delitos-puntos']?.filter).toEqual([
      'all', ['==', ['get', 'anio'], 2025],
    ]);
    expect(screen.getByLabelText('Nov 2025').props.accessibilityState.disabled).toBe(true);
  });

  it('amplía la exploración de delitos sin ampliar la zona de rutas', () => {
    render(<MapaScreen />);
    const limitesRutas = leerEstado().__cameraProps?.maxBounds;
    fireEvent.press(screen.getByLabelText('Abrir menú'));
    fireEvent.press(screen.getByLabelText('Activar mapa de delitos'));
    expect(leerEstado().__cameraProps?.maxBounds).not.toEqual(limitesRutas);
    expect(screen.queryByLabelText('Buscar destino')).toBeNull();
    fireEvent.press(screen.getByLabelText('Activar mapa de delitos'));
    expect(leerEstado().__cameraProps?.maxBounds).toEqual(limitesRutas);
    expect(screen.getByLabelText('Buscar destino')).toBeTruthy();
  });

  it('mantiene la capa de delitos en datos locales para funcionar sin red', () => {
    render(<MapaScreen />);
    fireEvent.press(screen.getByLabelText('Abrir menú'));
    fireEvent.press(screen.getByLabelText('Activar mapa de delitos'));
    const fuente = leerEstado().__sourceProps?.delitos?.data as { features?: unknown[] };
    expect(fuente.features?.length).toBeGreaterThan(0);
  });
});

describe('RF-002 y RF-003 ubicación y salida predeterminada', () => {
  beforeEach(() => {
    leerEstado().__annotations = {};
    leerEstado().__layers = {};
    leerEstado().__gpsState = undefined;
  });

  it('dibuja el punto GPS celeste y centra la cámara en una ubicación válida', () => {
    leerEstado().__gpsState = {
      estado: 'activa',
      ubicacion: { lat: -8.11, lon: -79.02 },
      precision: 8,
      reintentar: jest.fn(),
    };
    render(<MapaScreen />);
    expect(screen.getByTestId('annotation-ubicacion-usuario')).toBeTruthy();
    expect(leerEstado().__annotations?.['ubicacion-usuario']?.lngLat).toEqual([-79.02, -8.11]);
    expect(leerEstado().__layers?.['ubicacion-punto']?.paint).toMatchObject({ 'circle-color': '#33B5E5' });
    expect(leerEstado().__cameraMethods?.easeTo).toHaveBeenCalledWith(
      expect.objectContaining({ center: [-79.02, -8.11], zoom: 15 }),
    );
  });

  it('ignora un GPS fuera de Trujillo y deja el pin en el centro predeterminado', () => {
    leerEstado().__gpsState = {
      estado: 'activa',
      ubicacion: { lat: -12.04, lon: -77.03 },
      precision: 10,
      reintentar: jest.fn(),
    };
    render(<MapaScreen />);
    expect(screen.queryByTestId('annotation-ubicacion-usuario')).toBeNull();
    expect(screen.getByTestId('pin-salida').props.children).toBe('Punto en el mapa');
    expect(leerEstado().__cameraMethods?.easeTo).not.toHaveBeenCalled();
  });
});

describe('RF-004 sugerencias y registro del destino elegido', () => {
  beforeEach(() => {
    leerEstado().__guardarDestino = jest.fn();
  });

  it('busca un destino desde el mapa y guarda la sugerencia seleccionada', async () => {
    render(<MapaScreen />);
    fireEvent.press(screen.getByLabelText('Buscar destino'));
    fireEvent.changeText(screen.getByLabelText('Punto de destino'), 'catedral de trujillo');
    await act(async () => {
      fireEvent.press(await screen.findByText('Catedral de Trujillo'));
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(leerEstado().__guardarDestino).toHaveBeenCalledWith(
      expect.objectContaining({ n: 'Catedral de Trujillo' }),
    );
  });
});

describe('RF-009 interacción con detalles del delito', () => {
  it('abre detalles al tocar un delito y omite campos ausentes', () => {
    render(<MapaScreen />);
    fireEvent.press(screen.getByLabelText('Abrir menú'));
    fireEvent.press(screen.getByLabelText('Activar mapa de delitos'));
    const abrir = leerEstado().__sourceProps?.delitos?.onPress as (evento: unknown) => void;
    act(() => abrir({
      nativeEvent: {
        features: [{ properties: {
          tipo: 'HURTO', fecha: '2024-03-12', turno: 'TARDE', modalidad: 'null', tipo_via: undefined,
        } }],
      },
    }));
    expect(screen.getByText('Hurto')).toBeTruthy();
    expect(screen.getByText('12 de marzo de 2024, tarde')).toBeTruthy();
    expect(screen.queryByText('Modalidad')).toBeNull();
    expect(screen.queryByText('Vía')).toBeNull();
  });
});

const modoRuta: RutaModo = {
  modo: 'segura',
  nodos: 2,
  distancia_m: 1200,
  distancia_km: 1.2,
  distancia_texto: '1,2 km',
  tiempo_min: 15,
  tiempo_texto: '15 min',
  riesgo_acumulado: 0.2,
  riesgo_max_arista: 0.1,
  costo_total: 1400,
  ms: 10,
  coordenadas: [[-79.0288, -8.1116], [-79.02, -8.12]],
  geometry: { type: 'LineString', coordinates: [[-79.0288, -8.1116], [-79.02, -8.12]] },
};

const rutaCorta: RutaModo = {
  ...modoRuta,
  modo: 'corta',
  distancia_m: 100,
  distancia_km: 0.1,
  distancia_texto: '100 m',
  tiempo_min: 1,
  tiempo_texto: '1 min',
};

function respuestaRuta(corta?: RutaModo): RespuestaRuta {
  return {
    ok: true,
    fecha: '2026-12-05',
    hora: 15,
    turno: 'tarde',
    turno_texto: 'Tarde',
    origen: { lat: -8.1116, lon: -79.0288 },
    destino: { lat: -8.12, lon: -79.02 },
    rutas: { segura: modoRuta, ...(corta ? { corta } : {}) },
    comparacion: {
      desvio_m: 100,
      desvio_pct: 8,
      desvio_texto: '8 %',
      riesgo_corta: 0.3,
      riesgo_segura: 0.2,
      reduccion_riesgo_pct: 33,
      reduccion_texto: '33 %',
      tiempo_corta_min: 14,
      tiempo_segura_min: 15,
      mismo_camino: false,
      resumen: '',
    },
    resumen: '',
    ms_total: 10,
  };
}

async function prepararDestino() {
  await act(async () => {
    fireEvent.press(screen.getByLabelText('Confirmar punto de salida'));
    await Promise.resolve();
    await Promise.resolve();
  });
  const props = leerEstado().__mapProps as {
    onRegionIsChanging: (e: unknown) => void;
    onRegionDidChange: () => void;
  };
  await act(async () => {
    props.onRegionIsChanging({
      nativeEvent: { center: [-79.02, -8.12], userInteraction: true },
    });
    props.onRegionDidChange();
    await Promise.resolve();
    await Promise.resolve();
  });
  fireEvent.press(screen.getByLabelText('Confirmar punto de llegada'));
}

describe('RF-005 y RF-006 flujo de cálculo y comparación de rutas', () => {
  beforeEach(() => jest.clearAllMocks());

  it('envía un solo cálculo aunque se pulse dos veces y presenta el turno devuelto', async () => {
    let resolver: ((respuesta: RespuestaRuta) => void) | undefined;
    jest.mocked(calcularRuta).mockReturnValue(new Promise((resolve) => { resolver = resolve; }));
    render(<MapaScreen />);
    await prepararDestino();
    fireEvent.press(screen.getByLabelText('Calcular ruta segura'));
    const boton = screen.getByLabelText('Calcular ruta segura');
    expect(boton.props.accessibilityState.disabled).toBe(true);
    fireEvent.press(boton);
    expect(calcularRuta).toHaveBeenCalledTimes(1);

    await act(async () => { resolver?.(respuestaRuta()); });
    expect(screen.getByText('Turno Tarde')).toBeTruthy();
    expect(screen.getByText('¡Ruta calculada!')).toBeTruthy();
    expect(screen.queryByText(/Corta ·/)).toBeNull();
  });

  it('muestra el aviso de conexión si falla la petición de ruta', async () => {
    const log = jest.spyOn(console, 'log').mockImplementation(() => {});
    jest.mocked(calcularRuta).mockRejectedValue(new TypeError('Failed to fetch'));
    render(<MapaScreen />);
    await prepararDestino();
    fireEvent.press(screen.getByLabelText('Calcular ruta segura'));
    expect(await screen.findByText('No pudimos conectarnos')).toBeTruthy();
    log.mockRestore();
  });

  it('compara la ruta corta y resume como prácticamente iguales las diferencias pequeñas', async () => {
    const respuesta = respuestaRuta(rutaCorta);
    respuesta.comparacion.desvio_m = 25;
    respuesta.comparacion.reduccion_riesgo_pct = 8;
    jest.mocked(calcularRuta).mockResolvedValue(respuesta);
    render(<MapaScreen />);
    await prepararDestino();
    fireEvent.press(screen.getByLabelText('Calcular ruta segura'));
    expect(await screen.findByText('Prácticamente igual')).toBeTruthy();
    expect(screen.getByText('Corta · 100 m · 1 min')).toBeTruthy();
  });
});
