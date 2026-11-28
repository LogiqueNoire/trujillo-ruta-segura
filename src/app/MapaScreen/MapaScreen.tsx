import {
  Camera,
  type CameraRef,
  GeoJSONSource,
  Layer,
  LayerAnnotation,
  Map,
  type MapRef,
  type PressEventWithFeatures,
  type StyleSpecification,
  type ViewStateChangeEvent,
} from '@maplibre/maplibre-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  LayoutChangeEvent,
  NativeSyntheticEvent,
} from 'react-native';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  calcularRuta,
  type GeoJSONDelitos,
  type RespuestaRuta,
} from '@/api/rutasegura';
import delitosOffline from '@/data/delitos.json';
import { useDestinosRecientes } from '@/hooks/use-destinos-recientes';
import { useUbicacion } from '@/hooks/use-ubicacion';
import { type Lugar } from '@/utils/buscar';
import {
  AVISO_DESTINO_CERCA,
  describirErrorRuta,
  type AvisoError,
} from '@/utils/errores';
import {
  ajustarALimites,
  CENTRO_CIUDAD,
  dentroDeTrujillo,
  distanciaM,
  LIMITES_MAPA,
  type Punto,
} from '@/utils/geo';
import trujilloStyle from '@/assets/maps/trujillo-style.json';
import { IconoLupa, IconoMenu, IconoNavegar, PinMini } from './Iconos';
import { styles } from './MapaScreen.styles';
import { CuestionariosScreen } from './CuestionariosScreen';
import { type Campo, PanelBusqueda } from './PanelBusqueda';
import { PinAnclado, PinCentrado } from './Pin';

const style = {
  ...trujilloStyle,
  layers: [trujilloStyle.layers[0]],
} as StyleSpecification;

type PaletaMapa = {
  fondo: string;
  terreno: string;
  manzanas: string;
  parques: string;
  agua: string;
  cursoAgua: string;
  edificios: string;
  calles: string;
  avenidas: string;
  texto: string;
  halo: string;
  barrios: string;
};

const PALETA_CLARA: PaletaMapa = {
  fondo: '#f2efe9',
  terreno: '#dfe8d5',
  manzanas: '#e8e4dc',
  parques: '#b8d9b0',
  agua: '#9ecae1',
  cursoAgua: '#7db7d8',
  edificios: '#d9d2c5',
  calles: '#ffffff',
  avenidas: '#f4a261',
  texto: '#222222',
  halo: '#ffffff',
  barrios: '#7a8288',
};

const PALETA_CONTRASTE: PaletaMapa = {
  fondo: '#ffffff',
  terreno: '#e3eedb',
  manzanas: '#fffaf0',
  parques: '#acd99d',
  agua: '#a9d8f2',
  cursoAgua: '#3784aa',
  edificios: '#d1ccc1',
  calles: '#ffffff',
  avenidas: '#e87522',
  texto: '#202124',
  halo: '#ffffff',
  barrios: '#39434c',
};

const PALETA_NOCTURNA: PaletaMapa = {
  fondo: '#151a22',
  terreno: '#212b24',
  manzanas: '#292c31',
  parques: '#263d2b',
  agua: '#17344a',
  cursoAgua: '#4d87a5',
  edificios: '#3a3f46',
  calles: '#737b86',
  avenidas: '#d98250',
  texto: '#f5f7fa',
  halo: '#151a22',
  barrios: '#d1d6dc',
};

function crearEstiloMapa(paleta: PaletaMapa): StyleSpecification {
  const estilo = JSON.parse(
    JSON.stringify(trujilloStyle),
  ) as StyleSpecification;
  const overrides: Record<string, Record<string, string>> = {
    background: { 'background-color': paleta.fondo },
    landcover: { 'fill-color': paleta.terreno },
    landuse: { 'fill-color': paleta.manzanas },
    park: { 'fill-color': paleta.parques },
    water: { 'fill-color': paleta.agua },
    waterway: { 'line-color': paleta.cursoAgua },
    buildings: {
      'fill-color': paleta.edificios,
      'fill-outline-color': paleta.edificios,
    },
    roads: { 'line-color': paleta.calles },
    'roads-major': { 'line-color': paleta.avenidas },
    'road-label-minor': {
      'text-color': paleta.texto,
      'text-halo-color': paleta.halo,
    },
    'road-label-major': {
      'text-color': paleta.texto,
      'text-halo-color': paleta.halo,
    },
    'place-neighborhood': {
      'text-color': paleta.barrios,
      'text-halo-color': paleta.halo,
    },
  };

  for (const layer of estilo.layers) {
    const colors = overrides[layer.id];
    if (colors && 'paint' in layer && layer.paint) {
      Object.assign(layer.paint, colors);
    }
  }
  return estilo;
}

const ESTILOS_MAPA = [
  { id: 'claro', nombre: 'Claro', paleta: PALETA_CLARA, estilo: style },
  {
    id: 'contraste',
    nombre: 'Contraste',
    paleta: PALETA_CONTRASTE,
    estilo: crearEstiloMapa(PALETA_CONTRASTE),
  },
  {
    id: 'nocturno',
    nombre: 'Noche',
    paleta: PALETA_NOCTURNA,
    estilo: crearEstiloMapa(PALETA_NOCTURNA),
  },
] as const;
type EstiloMapaId = (typeof ESTILOS_MAPA)[number]['id'];
const CAPAS_NOMBRE_CALLE = ESTILOS_MAPA.flatMap(({ id }) => [
  `${id}-road-label-minor`,
  `${id}-road-label-major`,
]);

const FILTROS_HORARIO = [
  { id: 'todos', nombre: 'Todos', horas: '00–23 h' },
  { id: 'madrugada', nombre: 'Madrugada', horas: '00–05 h' },
  { id: 'manana', nombre: 'Mañana', horas: '06–11 h' },
  { id: 'tarde', nombre: 'Tarde', horas: '12–17 h' },
  { id: 'noche', nombre: 'Noche', horas: '18–23 h' },
] as const;
type FiltroHorario = (typeof FILTROS_HORARIO)[number]['id'];

type DetalleDelito = {
  tipo?: string;
  fecha?: string;
  turno?: string;
  modalidad?: string;
  via?: string;
};

function textoDelito(valor: unknown): string | undefined {
  if (typeof valor !== 'string') return undefined;
  const limpio = valor.trim().replace(/\s+/g, ' ');
  if (
    !limpio ||
    ['null', 'undefined', 'nan', '—', '-'].includes(limpio.toLowerCase())
  ) {
    return undefined;
  }
  const minusculas = limpio.toLocaleLowerCase('es-PE');
  return minusculas.charAt(0).toLocaleUpperCase('es-PE') + minusculas.slice(1);
}

function fechaDelito(fecha?: string, turno?: string): string | undefined {
  const coincidencia = fecha?.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!coincidencia) return undefined;

  const [, anioTexto, mesTexto, diaTexto] = coincidencia;
  const anio = Number(anioTexto);
  const mes = Number(mesTexto);
  const dia = Number(diaTexto);
  const fechaUtc = new Date(Date.UTC(anio, mes - 1, dia));
  if (
    fechaUtc.getUTCFullYear() !== anio ||
    fechaUtc.getUTCMonth() !== mes - 1 ||
    fechaUtc.getUTCDate() !== dia
  ) {
    return undefined;
  }

  const legible = new Intl.DateTimeFormat('es-PE', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(fechaUtc);
  const turnoLegible = turno?.trim().toLocaleLowerCase('es-PE');
  return `${legible}${turnoLegible ? `, ${turnoLegible}` : ''}`;
}

function MiniaturaEstilo({ paleta }: { paleta: PaletaMapa }) {
  return (
    <View style={[styles.miniMapa, { backgroundColor: paleta.fondo }]}>
      <View style={[styles.miniParque, { backgroundColor: paleta.parques }]} />
      <View style={[styles.miniAgua, { backgroundColor: paleta.agua }]} />
      <View
        style={[
          styles.miniCalle,
          { backgroundColor: paleta.calles, transform: [{ rotate: '-18deg' }] },
        ]}
      />
      <View
        style={[
          styles.miniAvenida,
          { backgroundColor: paleta.avenidas, transform: [{ rotate: '24deg' }] },
        ]}
      />
      <View style={[styles.miniEtiqueta, { backgroundColor: paleta.texto }]} />
    </View>
  );
}

// Celeste del punto de ubicacion actual (RF-002).
const CELESTE = '#33B5E5';

// Vista inicial: centro de la ciudad. Es tambien el punto de salida por defecto
// cuando no hay ubicacion utilizable (RF-003).
const INICIO = {
  center: [CENTRO_CIUDAD.lon, CENTRO_CIUDAD.lat] as [number, number],
  zoom: 15,
};

// Con menos zoom que esto la pantalla mostraria mas de lo que abarca
// LIMITES_MAPA y se veria el campo de alrededor (una pantalla alta cubre unos
// 20 km a este zoom, y la zona mide unos 22 km de alto).
const ZOOM_MINIMO = 11.75;

// Zoom al llevar el mapa a un sitio elegido en el buscador.
const ZOOM_DESTINO = 16;

// Radio (dp) alrededor del pin donde se busca el nombre de la calle.
const RADIO_NOMBRE = 70;
const NOMBRE_SIN_CALLE = 'Punto en el mapa';
const NOMBRE_UBICACION = 'Mi ubicación';

// Si el punto de salida esta a menos de esto de la ubicacion, se considera que
// coinciden y no se ofrece el boton para usar la ubicacion.
const COINCIDE_M = 20;
// Salida y destino mas cerca que esto no tienen una ruta que calcular.
const MIN_DISTANCIA_M = 30;

type Pantalla = { x: number; y: number };
type Proyecciones = { salida: Pantalla | null; destino: Pantalla | null };

// Etapas de la pantalla:
//  - 'salida': el pin centrado es la salida; al mover el mapa cambia la salida.
//  - 'destino': la salida queda fijada en el mapa y el pin centrado es el
//    destino; al mover el mapa, o al elegir en el buscador, cambia el destino.
//  - 'ruta': salida y destino fijos y la ruta calculada a la vista.
type Modo = 'salida' | 'destino' | 'ruta';

const SIN_PROYECCION: Proyecciones = { salida: null, destino: null };

function cercanos(a: Pantalla | null, b: Pantalla | null) {
  if (!a || !b) return a === b;
  return Math.abs(a.x - b.x) < 0.5 && Math.abs(a.y - b.y) < 0.5;
}

function featureRuta(
  id: string,
  geometry: { type: string; coordinates: number[][] },
) {
  return {
    type: 'Feature' as const,
    id,
    properties: { id },
    geometry: {
      type: 'LineString' as const,
      coordinates: geometry.coordinates as [number, number][],
    },
  };
}

export default function MapaScreen({
  onConfirmar,
}: {
  onConfirmar?: (destino: Punto, ruta: RespuestaRuta) => Promise<unknown> | unknown;
}) {
  const [modo, setModo] = useState<Modo>('salida');
  // Centro del mapa al terminar el ultimo gesto. En 'salida' es la salida y en
  // 'destino' es el destino. centroRef lo sigue en cada frame de la camara.
  const [centro, setCentro] = useState<Punto>(CENTRO_CIUDAD);
  const centroRef = useRef<Punto>(CENTRO_CIUDAD);
  // Salida fijada al pasar a 'destino', y destino fijado al calcular la ruta.
  const [salida, setSalida] = useState<Punto | null>(null);
  const [destinoFijo, setDestinoFijo] = useState<Punto | null>(null);
  const salidaRef = useRef<Punto | null>(null);
  const destinoFijoRef = useRef<Punto | null>(null);
  // Donde caen en pantalla la salida y el destino fijados; ver reproyectar().
  const [pantalla, setPantalla] = useState<Proyecciones>(SIN_PROYECCION);

  const [calculando, setCalculando] = useState(false);
  const [destinoConfirmado, setDestinoConfirmado] = useState(false);
  const [ruta, setRuta] = useState<RespuestaRuta | null>(null);
  const [errorRuta, setErrorRuta] = useState<AvisoError | null>(null);
  const [menuAbierto, setMenuAbierto] = useState(false);
  const [mapaDelitosActivo, setMapaDelitosActivo] = useState(false);
  const [filtroHorario, setFiltroHorario] = useState<FiltroHorario>('todos');
  const [estiloMapa, setEstiloMapa] = useState<EstiloMapaId>('claro');
  const [detalleDelito, setDetalleDelito] = useState<DetalleDelito | null>(null);
  const [cuestionariosVisibles, setCuestionariosVisibles] = useState(false);
  const delitosGeoJSON = delitosOffline as GeoJSONDelitos;
  const delitosFiltrados = useMemo(() => {
    if (filtroHorario === 'todos') return delitosGeoJSON;
    return {
      ...delitosGeoJSON,
      features: delitosGeoJSON.features.filter(
        (feature) =>
          feature.properties.turno?.trim().toLocaleLowerCase('es-PE') ===
          filtroHorario,
      ),
    };
  }, [delitosGeoJSON, filtroHorario]);
  const fechaDetalle = detalleDelito
    ? fechaDelito(detalleDelito.fecha, detalleDelito.turno)
    : undefined;

  // Panel de busqueda abierto y el campo (De o A) que tiene el foco.
  const [panel, setPanel] = useState<Campo | null>(null);
  // Nombre del sitio bajo el pin centrado, y de la salida y el destino ya
  // fijados.
  const [nombreCentro, setNombreCentro] = useState<string | null>(null);
  const [nombreSalida, setNombreSalida] = useState('');
  const [nombreDestino, setNombreDestino] = useState('');
  // Nombre elegido en el buscador: manda sobre la calle que haya bajo el pin
  // hasta que el usuario mueva el mapa a mano.
  const nombreElegido = useRef<string | null>(null);
  const consultaNombre = useRef(0);
  const tamanoMapa = useRef<{ w: number; h: number } | null>(null);
  const insets = useSafeAreaInsets();

  const cameraRef = useRef<CameraRef>(null);
  const mapRef = useRef<MapRef>(null);
  // Se refresca cada 5 s (RF-002).
  const { estado: estadoGps, ubicacion: ubicacionGps, precision, reintentar } =
    useUbicacion();
  // Una ubicacion fuera del mapa de Trujillo se trata como si no hubiera GPS
  // (RF-003): ni punto celeste ni centrado, y la salida queda en el centro.
  const ubicacion =
    ubicacionGps && dentroDeTrujillo(ubicacionGps) ? ubicacionGps : null;
  const { recientes, guardar } = useDestinosRecientes();
  // El centrado por GPS ocurre una sola vez, con el primer fix. Los siguientes
  // fixes solo mueven el punto celeste; mover la camara cada 5 s no deja usar
  // el mapa.
  const centrado = useRef(false);
  // El usuario ya movio el mapa a mano: el primer fix no debe quitarselo.
  const usuarioMovio = useRef(false);

  // Mueve el mapa, y con el el pin centrado, hasta un punto.
  const irA = useCallback((p: Punto, zoom?: number) => {
    centroRef.current = p;
    setCentro(p);
    cameraRef.current?.easeTo({
      center: [p.lon, p.lat],
      ...(zoom != null ? { zoom } : {}),
      duration: 600,
    });
  }, []);

  // Cuando llega la ubicacion, movemos la camara. Lo hacemos imperativamente
  // porque Camera.initialViewState solo se aplica en el primer render.
  useEffect(() => {
    if (!ubicacion || centrado.current) return;
    centrado.current = true;
    // Si el usuario ya toco el mapa o ya paso a elegir el destino, su eleccion
    // manda. Centrar despues en el GPS lo saca de pantalla sin avisar.
    if (modo !== 'salida' || usuarioMovio.current) return;
    cameraRef.current?.easeTo({
      center: [ubicacion.lon, ubicacion.lat],
      zoom: 15,
      duration: 1200,
    });
  }, [ubicacion, modo]);

  // La salida y el destino fijados son pines anclados a una coordenada, asi que
  // hay que reproyectarlos cada vez que la camara se mueve. project() es
  // asincrono y devuelve dp, la misma unidad que left y top.
  const reproyectar = useCallback(async () => {
    const mapa = mapRef.current;
    if (!mapa) return;
    const proyectar = async (p: Punto | null) => {
      if (!p) return null;
      const [x, y] = await mapa.project([p.lon, p.lat]);
      // Si la proyeccion sale rara, dejamos el pin donde estaba. Sin este
      // filtro un NaN deja left y top sin sentido y el pin desaparece.
      return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : undefined;
    };
    const [nuevaSalida, nuevoDestino] = await Promise.all([
      proyectar(salidaRef.current),
      proyectar(destinoFijoRef.current),
    ]);
    // Durante el paneo esto corre a cada frame. Si nada cambio de verdad, un
    // setState por frame solo quema CPU.
    setPantalla((previa) => {
      const s = nuevaSalida === undefined ? previa.salida : nuevaSalida;
      const d = nuevoDestino === undefined ? previa.destino : nuevoDestino;
      return cercanos(previa.salida, s) && cercanos(previa.destino, d)
        ? previa
        : { salida: s, destino: d };
    });
  }, []);

  useEffect(() => {
    reproyectar();
  }, [modo, reproyectar]);

  // El aviso de error se quita solo; tambien se cierra pulsandolo.
  useEffect(() => {
    if (!errorRuta) return;
    const t = setTimeout(() => setErrorRuta(null), 8000);
    return () => clearTimeout(t);
  }, [errorRuta]);

  // Busca el nombre de la calle bajo el pin entre las etiquetas dibujadas
  // alrededor del centro del mapa. Es una ayuda: si no hay ninguna cerca, el pin
  // se llama "Punto en el mapa".
  const consultarNombre = useCallback(async () => {
    if (nombreElegido.current) {
      setNombreCentro(nombreElegido.current);
      return;
    }
    const mapa = mapRef.current;
    const t = tamanoMapa.current;
    if (!mapa || !t) return;
    const id = ++consultaNombre.current;
    const cx = t.w / 2;
    const cy = t.h / 2;
    try {
      const features = await mapa.queryRenderedFeatures(
        [
          [cx - RADIO_NOMBRE, cy - RADIO_NOMBRE],
          [cx + RADIO_NOMBRE, cy + RADIO_NOMBRE],
        ],
        { layers: CAPAS_NOMBRE_CALLE },
      );
      // Un gesto mas reciente ya pidio otro nombre: este llego tarde.
      if (id !== consultaNombre.current) return;
      // La calle mas repetida entre las etiquetas es la que mas pesa en la zona.
      const cuenta = new globalThis.Map<string, number>();
      for (const f of features) {
        const n = f.properties?.name;
        if (typeof n === 'string' && n) cuenta.set(n, (cuenta.get(n) ?? 0) + 1);
      }
      let mejor: string | null = null;
      let veces = 0;
      for (const [n, c] of cuenta) {
        if (c > veces) {
          mejor = n;
          veces = c;
        }
      }
      setNombreCentro(mejor);
    } catch (e) {
      console.log('[mapa] no se pudo leer el nombre de la calle', e);
      if (id === consultaNombre.current) setNombreCentro(null);
    }
  }, []);

  // Fija el nombre del pin centrado (lo que el usuario eligio en el buscador).
  const nombrarCentro = (nombre: string) => {
    nombreElegido.current = nombre;
    setNombreCentro(nombre);
  };

  // La camara se mueve: el centro del mapa es el punto que se esta eligiendo.
  // Corre a cada frame, asi que solo toca refs; el state se fija al terminar.
  const alMoverCamara = (e: NativeSyntheticEvent<ViewStateChangeEvent>) => {
    const { center, userInteraction } = e.nativeEvent;
    const [lon, lat] = center;
    if (Number.isFinite(lat) && Number.isFinite(lon)) {
      // maxBounds ya impide salir de la ciudad en el mapa; esto garantiza que
      // el punto elegido nunca quede fuera aunque el centro llegue un poco
      // pasado el borde.
      centroRef.current = ajustarALimites({ lat, lon });
      if (userInteraction) {
        usuarioMovio.current = true;
        if (modo === 'destino') setDestinoConfirmado(false);
        // Si mueve el mapa a mano, el nombre elegido ya no describe el pin.
        nombreElegido.current = null;
      }
    }
    reproyectar();
  };

  const alTerminarCamara = () => {
    setCentro(centroRef.current);
    reproyectar();
    consultarNombre();
  };

  const alMedirMapa = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    tamanoMapa.current = { w: width, h: height };
  };

  const abrirDetalleDelito = (
    event: NativeSyntheticEvent<PressEventWithFeatures>,
  ) => {
    const properties = event.nativeEvent.features[0]?.properties;
    if (!properties || typeof properties !== 'object') return;

    setDetalleDelito({
      tipo: textoDelito(properties['tipo']),
      fecha: textoDelito(properties['fecha']),
      turno: textoDelito(properties['turno']),
      modalidad: textoDelito(properties['modalidad']),
      via: textoDelito(properties['tipo_via']),
    });
  };

  // Nombre del sitio bajo el pin centrado. Si esta sobre el usuario, es "Mi
  // ubicación".
  const nombrePin =
    ubicacion && distanciaM(centro, ubicacion) < COINCIDE_M
      ? NOMBRE_UBICACION
      : (nombreCentro ?? NOMBRE_SIN_CALLE);

  // Lleva el pin de salida a la ubicacion actual moviendo el mapa hasta ella.
  // Sin ubicacion, vuelve a pedir el acceso al GPS.
  const usarMiUbicacion = () => {
    if (!ubicacion) {
      reintentar();
      return;
    }
    usuarioMovio.current = true;
    nombrarCentro(NOMBRE_UBICACION);
    irA(ubicacion);
  };

  // Fija la salida donde esta el pin y pasa a elegir el destino.
  const establecerDestino = () => {
    if (modo !== 'salida') return;
    const fija = centroRef.current;
    salidaRef.current = fija;
    setSalida(fija);
    setNombreSalida(nombrePin);
    setPantalla(SIN_PROYECCION);
    setErrorRuta(null);
    setDestinoConfirmado(false);
    setModo('destino');
  };

  // Cambia la salida ya fijada por otro punto, sin mover el mapa.
  const fijarSalidaEn = (punto: Punto, nombre: string) => {
    salidaRef.current = punto;
    setSalida(punto);
    setNombreSalida(nombre);
    setDestinoConfirmado(false);
    reproyectar();
  };

  const seleccionarEnMapa = (campo: Campo) => {
    setPanel(null);
    setErrorRuta(null);
    usuarioMovio.current = true;

    if (campo === 'de') {
      if (modo === 'destino') {
        salidaRef.current = null;
        setSalida(null);
        setDestinoConfirmado(false);
        setModo('salida');
      }
      return;
    }

    if (modo === 'salida') establecerDestino();
    else setDestinoConfirmado(false);
  };

  // Vuelve a mover la salida, dejando el pin donde estaba fijada. Se llega aqui
  // tocando el pin de salida, o el boton "Mover salida". Si ya habia una ruta,
  // se descarta junto con el destino.
  const cambiarSalida = () => {
    if (!salida || calculando) return;
    salidaRef.current = null;
    destinoFijoRef.current = null;
    setSalida(null);
    setDestinoFijo(null);
    setRuta(null);
    setPantalla(SIN_PROYECCION);
    setErrorRuta(null);
    setDestinoConfirmado(false);
    setModo('salida');
    nombrarCentro(nombreSalida);
    irA(salida);
  };

  // Vuelve a mover el destino, dejando el pin donde estaba calculado. Se llega
  // aqui tocando el pin de destino, o el boton "Cambiar destino".
  const cambiarDestino = () => {
    if (!destinoFijo) return;
    destinoFijoRef.current = null;
    setPantalla((p) => ({ ...p, destino: null }));
    setRuta(null);
    setErrorRuta(null);
    setDestinoConfirmado(false);
    setModo('destino');
    nombrarCentro(nombreDestino);
    irA(destinoFijo);
  };

  const nuevaRuta = () => {
    salidaRef.current = null;
    destinoFijoRef.current = null;
    setSalida(null);
    setDestinoFijo(null);
    setNombreSalida('');
    setNombreDestino('');
    setDestinoConfirmado(false);
    setPantalla(SIN_PROYECCION);
    setRuta(null);
    setErrorRuta(null);
    setModo('salida');
  };

  // El usuario elige una sugerencia en el panel de busqueda. En A, el mapa va
  // hasta ella y el pin centrado queda en ese destino (si aun no habia fijado
  // la salida, se fija donde estaba el pin). En De, la salida pasa a ese sitio.
  const elegirDeBuscador = (campo: Campo, lugar: Lugar) => {
    if (modo === 'ruta') return;
    const punto = { lat: lugar.lat, lon: lugar.lon };
    // El indice ya solo trae sitios de Trujillo; esto es una red de seguridad.
    if (!dentroDeTrujillo(punto)) return;
    setPanel(null);
    setErrorRuta(null);
    usuarioMovio.current = true;

    if (campo === 'a') {
      guardar(lugar);
      if (modo === 'salida') establecerDestino();
      setDestinoConfirmado(false);
      nombrarCentro(lugar.n);
      irA(punto, ZOOM_DESTINO);
    } else if (modo === 'salida') {
      nombrarCentro(lugar.n);
      irA(punto, ZOOM_DESTINO);
    } else {
      fijarSalidaEn(punto, lugar.n);
    }
  };

  const elegirMiUbicacion = () => {
    if (!ubicacion || modo === 'ruta') return;
    setPanel(null);
    setErrorRuta(null);
    if (modo === 'salida') usarMiUbicacion();
    else fijarSalidaEn(ubicacion, NOMBRE_UBICACION);
  };

  const confirmarLlegada = () => {
    if (modo !== 'destino' || !salida || ubicacionesCoinciden) return;
    setNombreDestino(nombrePin);
    setDestinoConfirmado(true);
    setErrorRuta(null);
  };

  const calcular = () => {
    if (modo !== 'destino' || !salida || !destinoConfirmado || calculando) return;
    const meta = centroRef.current;
    if (distanciaM(salida, meta) < MIN_DISTANCIA_M) {
      setErrorRuta(AVISO_DESTINO_CERCA);
      return;
    }

    setCalculando(true);
    setErrorRuta(null);

    calcularRuta(salida, meta)
      .then(async (respuesta) => {
        if (onConfirmar) await onConfirmar(meta, respuesta);
        destinoFijoRef.current = meta;
        setDestinoFijo(meta);
        setNombreDestino(nombrePin);
        setRuta(respuesta);
        setPantalla(SIN_PROYECCION);
        setModo('ruta');
      })
      .catch((e) => {
        // El detalle tecnico va a la consola; al usuario, un aviso claro.
        console.log('[destino] fallo al confirmar', e);
        setErrorRuta(describirErrorRuta(e));
      })
      .finally(() => setCalculando(false));
  };

  const geoRutas = (() => {
    if (!ruta?.rutas) return null;
    const features = [];
    if (ruta.rutas.corta?.geometry?.coordinates?.length) {
      features.push(featureRuta('corta', ruta.rutas.corta.geometry));
    }
    if (ruta.rutas.segura?.geometry?.coordinates?.length) {
      features.push(featureRuta('segura', ruta.rutas.segura.geometry));
    }
    if (!features.length) return null;
    return { type: 'FeatureCollection' as const, features };
  })();

  const segura = ruta?.rutas.segura;
  const corta = ruta?.rutas.corta;
  // En 'salida' la salida es el centro; despues, la fijada.
  const origen = salida ?? centro;
  const ubicacionesCoinciden =
    modo === 'destino' &&
    salida != null &&
    distanciaM(salida, centro) < MIN_DISTANCIA_M;

  // Un error de ruta tiene prioridad sobre el aviso de GPS.
  const sinGps = estadoGps === 'gps-apagado' || estadoGps === 'sin-permiso';
  const avisoSuperior: (AvisoError & { alPulsar: () => void }) | null = errorRuta
    ? { ...errorRuta, alPulsar: () => setErrorRuta(null) }
    : modo === 'salida' && sinGps
      ? {
          titulo: 'No pudimos encontrarte',
          detalle:
            estadoGps === 'gps-apagado'
              ? 'Pulsa para acceder a tu ubicación'
              : 'Pulsa para permitir el acceso a tu ubicación',
          alPulsar: reintentar,
        }
      : null;

  return (
    <View style={styles.container} onLayout={alMedirMapa}>
      <Map
        ref={mapRef}
        style={styles.map}
        mapStyle={style}
        logo={false}
        attribution={true}
        onRegionIsChanging={alMoverCamara}
        onRegionDidChange={alTerminarCamara}
        // Las etiquetas de las calles se colocan cuando el mapa termina de
        // dibujarse, un poco despues de que la camara se detiene.
        onDidFinishRenderingMapFully={consultarNombre}
      >
        {/* maxBounds impide llevar el centro del mapa, y con el la salida y el
            destino, fuera de la ciudad (RF-003, RF-004). */}
        <Camera
          ref={cameraRef}
          initialViewState={INICIO}
          maxBounds={LIMITES_MAPA}
          minZoom={ZOOM_MINIMO}
        />

        {ESTILOS_MAPA.flatMap((opcion) =>
          opcion.estilo.layers.slice(1).map((capa) => {
            const activo = opcion.id === estiloMapa;
            const layout = {
              ...('layout' in capa && capa.layout ? capa.layout : {}),
              visibility: activo ? ('visible' as const) : ('none' as const),
            };
            return (
              <Layer
                key={`${opcion.id}-${capa.id}`}
                {...capa}
                id={`${opcion.id}-${capa.id}`}
                layout={layout}
              />
            );
          }),
        )}

        {mapaDelitosActivo && (
          <GeoJSONSource
            id="delitos"
            data={delitosFiltrados}
            onPress={abrirDetalleDelito}
          >
            <Layer
              id="delitos-puntos"
              type="circle"
              paint={{
                'circle-radius': 7,
                'circle-color': '#D83B32',
                'circle-opacity': 0.82,
                'circle-stroke-width': 1.5,
                'circle-stroke-color': '#FFFFFF',
              }}
            />
          </GeoJSONSource>
        )}

        {ubicacion && (
          // Punto celeste de la ubicacion actual. animated interpola entre
          // fixes, que llegan cada 5 s, para que no salte.
          <LayerAnnotation
            id="ubicacion-usuario"
            lngLat={[ubicacion.lon, ubicacion.lat]}
            animated
            animationDuration={1000}
          >
            {precision != null && precision > 0 && (
              <Layer
                id="ubicacion-precision"
                type="circle"
                source="ubicacion-usuario"
                paint={{
                  'circle-color': CELESTE,
                  'circle-opacity': 0.2,
                  'circle-pitch-alignment': 'map',
                  'circle-radius': [
                    'interpolate',
                    ['exponential', 2],
                    ['zoom'],
                    0,
                    9,
                    22,
                    9 + precision * 100,
                  ],
                }}
              />
            )}
            <Layer
              id="ubicacion-borde"
              type="circle"
              source="ubicacion-usuario"
              paint={{
                'circle-radius': 9,
                'circle-color': '#FFFFFF',
                'circle-pitch-alignment': 'map',
              }}
            />
            <Layer
              id="ubicacion-punto"
              type="circle"
              source="ubicacion-usuario"
              paint={{
                'circle-radius': 6,
                'circle-color': CELESTE,
                'circle-pitch-alignment': 'map',
              }}
            />
          </LayerAnnotation>
        )}

        {geoRutas && (
          <GeoJSONSource id="rutas" data={geoRutas}>
            <Layer
              id="ruta-corta"
              type="line"
              filter={['==', ['get', 'id'], 'corta']}
              layout={{
                'line-join': 'round',
                'line-cap': 'round',
              }}
              paint={{
                'line-color': '#9AA0A6',
                'line-width': 4,
                'line-opacity': 0.85,
              }}
            />
            <Layer
              id="ruta-segura"
              type="line"
              filter={['==', ['get', 'id'], 'segura']}
              layout={{
                'line-join': 'round',
                'line-cap': 'round',
              }}
              paint={{
                'line-color': '#1F9D55',
                'line-width': 5,
                'line-opacity': 0.95,
              }}
            />
          </GeoJSONSource>
        )}
      </Map>

      {/*
        Los pines son Views normales de RN, no Marker. Se hizo asi porque en
        Android v11 Marker mide su hijo en un contenedor de 0x0 y nunca toma el
        tamano real (MLRNMarkerView.kt:155), y GeoJSONSource + Layer pierde la
        capa cuando data cambia en cada frame. Una View de RN siempre mide bien.

        Hay un pin fijo en el centro de la pantalla (la salida o el destino que
        se esta eligiendo) y pines anclados a coordenadas del mapa (los ya
        fijados), posicionados con mapRef.project().

        Ojo: el pin se ve cortado cuando cae en la mitad de arriba de la pantalla
        mientras el panel de bienvenida de index.tsx esta montado encima. Se debe
        a ese panel, no a estas vistas.
      */}
      {modo === 'salida' && (
        <PinCentrado tipo="salida" etiqueta={nombrePin} />
      )}
      {modo === 'destino' && (
        <PinCentrado tipo="destino" etiqueta={nombrePin} />
      )}
      {modo !== 'salida' && pantalla.salida && (
        <PinAnclado
          tipo="salida"
          posicion={pantalla.salida}
          onPress={cambiarSalida}
          descripcion="Punto de salida. Pulsa para moverlo en el mapa"
        />
      )}
      {modo === 'ruta' && pantalla.destino && (
        <PinAnclado
          tipo="destino"
          posicion={pantalla.destino}
          onPress={cambiarDestino}
          descripcion="Punto de destino. Pulsa para moverlo en el mapa"
        />
      )}

      {/* Arriba, una columna: el resumen de salida y destino cuando ya estan
          elegidos, y debajo el aviso rojo (errores al calcular la ruta o, en la
          primera etapa, que no hay ubicacion). Pulsar el de GPS vuelve a pedir
          el acceso (no es obligatorio: el mapa sigue usable); pulsar un error lo
          cierra. */}
      {(modo === 'destino' || avisoSuperior) && (
        <View
          style={[styles.barraSuperior, { paddingTop: insets.top + 8 }]}
          pointerEvents="box-none"
        >
          {modo === 'destino' && (
            <View style={styles.resumen}>
              <Pressable
                style={styles.resumenFila}
                onPress={() => setPanel('de')}
                disabled={calculando}
                accessibilityRole="button"
                accessibilityLabel={`Salida: ${nombreSalida}. Pulsa para cambiarla`}
              >
                <PinMini tipo="salida" />
                <Text style={styles.resumenNombre} numberOfLines={1}>
                  {nombreSalida}
                </Text>
              </Pressable>
              <Pressable
                style={styles.resumenFila}
                onPress={() => setPanel('a')}
                disabled={calculando}
                accessibilityRole="button"
                accessibilityLabel={`Destino: ${nombrePin}. Pulsa para cambiarlo`}
              >
                <PinMini tipo="destino" />
                <View style={styles.resumenDestino}>
                  <Text style={styles.resumenEtiqueta}>A dónde ir</Text>
                  <Text style={styles.resumenNombre} numberOfLines={1}>
                    {nombrePin}
                  </Text>
                </View>
              </Pressable>
            </View>
          )}

          {avisoSuperior && (
            <Pressable
              style={styles.avisoGps}
              onPress={avisoSuperior.alPulsar}
              accessibilityRole="alert"
              accessibilityLabel={`${avisoSuperior.titulo}. ${avisoSuperior.detalle}`}
            >
              <Text style={styles.avisoGpsTitulo}>{avisoSuperior.titulo}</Text>
              <Text style={styles.avisoGpsTexto}>{avisoSuperior.detalle}</Text>
            </Pressable>
          )}
        </View>
      )}

      <View
        style={[styles.menuContenedor, { top: insets.top + 8 }]}
        pointerEvents="box-none"
      >
        <Pressable
          style={styles.botonMenu}
          onPress={() => setMenuAbierto((abierto) => !abierto)}
          accessibilityRole="button"
          accessibilityLabel={menuAbierto ? 'Cerrar menú' : 'Abrir menú'}
          accessibilityState={{ expanded: menuAbierto }}
        >
          <IconoMenu />
        </Pressable>
        {menuAbierto && (
          <View style={styles.menuDesplegable}>
            <Text style={styles.menuSeccion}>Estilo del mapa</Text>
            <View style={styles.estilosMapa}>
              {ESTILOS_MAPA.map((opcion) => {
                const activo = opcion.id === estiloMapa;
                return (
                  <Pressable
                    key={opcion.id}
                    style={[
                      styles.opcionEstilo,
                      activo && styles.opcionEstiloActiva,
                    ]}
                    onPress={() => setEstiloMapa(opcion.id)}
                    accessibilityRole="radio"
                    accessibilityLabel={`Estilo ${opcion.nombre}`}
                    accessibilityState={{ checked: activo }}
                  >
                    <View style={styles.miniMapaContenedor}>
                      <MiniaturaEstilo paleta={opcion.paleta} />
                      {activo && (
                        <View style={styles.marcaEstiloActivo}>
                          <Text style={styles.marcaEstiloTexto}>✓</Text>
                        </View>
                      )}
                    </View>
                    <Text
                      style={[
                        styles.nombreEstilo,
                        activo && styles.nombreEstiloActivo,
                      ]}
                    >
                      {opcion.nombre}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <View style={styles.menuSeparador} />
            <Pressable
              style={styles.menuOpcion}
              onPress={() => setMapaDelitosActivo((activo) => !activo)}
              accessibilityRole="switch"
              accessibilityLabel="Activar mapa de delitos"
              accessibilityState={{ checked: mapaDelitosActivo }}
            >
              <Text style={styles.menuOpcionTexto}>Activar mapa de delitos</Text>
              <View
                style={[
                  styles.menuInterruptor,
                  mapaDelitosActivo && styles.menuInterruptorActivo,
                ]}
              >
                <View
                  style={[
                    styles.menuInterruptorPunto,
                    mapaDelitosActivo && styles.menuInterruptorPuntoActivo,
                  ]}
                />
              </View>
            </Pressable>
            {mapaDelitosActivo && (
              <>
                <Text style={styles.menuSeccion}>Puntos por horario</Text>
                <View style={styles.filtrosHorario}>
                  {FILTROS_HORARIO.map((filtro) => {
                    const activo = filtro.id === filtroHorario;
                    return (
                      <Pressable
                        key={filtro.id}
                        style={[
                          styles.opcionHorario,
                          activo && styles.opcionHorarioActiva,
                        ]}
                        onPress={() => setFiltroHorario(filtro.id)}
                        accessibilityRole="radio"
                        accessibilityLabel={`${filtro.nombre}, ${filtro.horas}`}
                        accessibilityState={{ checked: activo }}
                      >
                        <Text
                          style={[
                            styles.nombreHorario,
                            activo && styles.nombreHorarioActivo,
                          ]}
                        >
                          {filtro.nombre}
                        </Text>
                        <Text
                          style={[
                            styles.rangoHorario,
                            activo && styles.rangoHorarioActivo,
                          ]}
                        >
                          {filtro.horas}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
                <Text style={styles.conteoDelitos}>
                  {new Intl.NumberFormat('es-PE').format(
                    delitosFiltrados.features.length,
                  )}{' '}
                  puntos visibles
                </Text>
              </>
            )}
            <View style={styles.menuSeparador} />
            <Pressable
              style={styles.menuOpcion}
              onPress={() => {
                setMenuAbierto(false);
                setCuestionariosVisibles(true);
              }}
              accessibilityRole="button"
              accessibilityLabel="Responder cuestionarios"
            >
              <Text style={styles.menuOpcionTexto}>Responder cuestionarios</Text>
            </Pressable>
          </View>
        )}
      </View>

      <View
        style={[
          styles.zonaInferior,
          { paddingBottom: insets.bottom + 16 },
        ]}
        pointerEvents="box-none"
      >
        {modo === 'salida' && (
          <>
            <View style={styles.filaAcciones}>
              <Pressable
                style={styles.botonConfirmar}
                onPress={establecerDestino}
                accessibilityRole="button"
                accessibilityLabel="Confirmar punto de salida"
              >
                <Text style={styles.botonConfirmarTexto}>Confirmar salida</Text>
              </Pressable>
              <Pressable
                style={styles.botonUbicacion}
                onPress={usarMiUbicacion}
                accessibilityRole="button"
                accessibilityLabel="Ir a mi ubicación"
              >
                <IconoNavegar color={ubicacion ? '#2B3039' : '#9AA0A6'} />
              </Pressable>
            </View>
            <Pressable
              style={styles.barraBusqueda}
              onPress={() => setPanel('a')}
              accessibilityRole="search"
              accessibilityLabel="Buscar destino"
            >
              <IconoLupa color="#2B3039" />
              <Text style={styles.barraBusquedaTexto}>¿A dónde deseas ir?</Text>
            </Pressable>
          </>
        )}

        {modo === 'destino' && (
          <>
            <View style={styles.pista}>
              <Text style={styles.pistaTexto}>
                {ubicacionesCoinciden
                  ? 'El destino debe ser distinto a la salida'
                  : 'Mueve el mapa para ajustar el destino'}
              </Text>
            </View>
            {!ubicacionesCoinciden && !destinoConfirmado && (
              <Pressable
                style={styles.botonConfirmarDestino}
                onPress={confirmarLlegada}
                accessibilityRole="button"
                accessibilityLabel="Confirmar punto de llegada"
              >
                <Text style={styles.botonConfirmarTexto}>Confirmar llegada</Text>
              </Pressable>
            )}
            {!ubicacionesCoinciden && destinoConfirmado && (
              <Pressable
                style={[styles.botonCalcular, calculando && styles.botonCalcularOcupado]}
                onPress={calcular}
                disabled={calculando}
                accessibilityRole="button"
                accessibilityLabel="Calcular ruta segura"
              >
                {calculando ? (
                  <View style={styles.cargando}>
                    <ActivityIndicator size="small" color="#FFFFFF" />
                    <Text style={styles.botonCalcularTexto}>Calculando</Text>
                  </View>
                ) : (
                  <Text style={styles.botonCalcularTexto}>Calcular ruta segura</Text>
                )}
              </Pressable>
            )}
          </>
        )}

        {modo === 'ruta' && ruta && (
          <View style={styles.tarjeta}>
            <View style={styles.tarjetaCaja}>
              <Text style={styles.tarjetaTitulo}>¡Ruta calculada!</Text>
              <Text style={styles.trayecto} numberOfLines={1}>
                {nombreSalida} → {nombreDestino}
              </Text>
              <Text style={styles.tarjetaCoordenadas}>
                Turno {ruta.turno_texto}
              </Text>

              <View style={styles.resumenCaja}>
                <Text style={styles.resumenTexto}>{ruta.resumen}</Text>
                {segura ? (
                  <Text style={styles.detalleTexto}>
                    Segura · {segura.distancia_texto} · {segura.tiempo_texto}
                  </Text>
                ) : null}
                {corta && !ruta.comparacion.mismo_camino ? (
                  <Text style={styles.detalleSecundario}>
                    Corta · {corta.distancia_texto} · {corta.tiempo_texto}
                  </Text>
                ) : null}
              </View>

              <View style={styles.acciones}>
                <Pressable
                  style={styles.botonSecundario}
                  onPress={cambiarDestino}
                >
                  <Text style={styles.botonTextoSecundario}>Cambiar destino</Text>
                </Pressable>

                <Pressable
                  style={[styles.botonPrimario, styles.botonPrimarioListo]}
                  onPress={nuevaRuta}
                >
                  <Text style={styles.botonTextoPrimario}>Nueva ruta</Text>
                </Pressable>
              </View>
            </View>
          </View>
        )}
      </View>

      {panel && modo !== 'ruta' && (
        <PanelBusqueda
          campoInicial={panel}
          textoDe={modo === 'destino' ? nombreSalida : nombrePin}
          textoA={modo === 'destino' ? nombrePin : ''}
          origen={origen}
          ubicacion={ubicacion}
          recientes={recientes}
          onElegir={elegirDeBuscador}
          onSeleccionarEnMapa={seleccionarEnMapa}
          onMiUbicacion={elegirMiUbicacion}
          onCerrar={() => setPanel(null)}
        />
      )}
      <CuestionariosScreen
        visible={cuestionariosVisibles}
        onCerrar={() => setCuestionariosVisibles(false)}
      />
      <Modal
        visible={detalleDelito !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setDetalleDelito(null)}
      >
        <Pressable
          style={styles.detalleOverlay}
          onPress={() => setDetalleDelito(null)}
          accessibilityRole="button"
          accessibilityLabel="Cerrar detalle del delito"
        >
          <Pressable
            style={styles.detalleTarjeta}
            onPress={() => {}}
            accessibilityViewIsModal
          >
            <View style={styles.detalleCabecera}>
              <Text style={styles.detalleTitulo}>Detalle del delito</Text>
              <Pressable
                onPress={() => setDetalleDelito(null)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Cerrar detalle"
              >
                <Text style={styles.detalleCerrar}>×</Text>
              </Pressable>
            </View>
            {detalleDelito?.tipo && (
              <View style={styles.detalleCampo}>
                <Text style={styles.detalleEtiqueta}>Tipo</Text>
                <Text style={styles.detalleValor}>{detalleDelito.tipo}</Text>
              </View>
            )}
            {fechaDetalle && (
              <View style={styles.detalleCampo}>
                <Text style={styles.detalleEtiqueta}>Fecha</Text>
                <Text style={styles.detalleValor}>{fechaDetalle}</Text>
              </View>
            )}
            {detalleDelito?.modalidad && (
              <View style={styles.detalleCampo}>
                <Text style={styles.detalleEtiqueta}>Modalidad</Text>
                <Text style={styles.detalleValor}>
                  {detalleDelito.modalidad}
                </Text>
              </View>
            )}
            {detalleDelito?.via && (
              <View style={styles.detalleCampo}>
                <Text style={styles.detalleEtiqueta}>Vía</Text>
                <Text style={styles.detalleValor}>{detalleDelito.via}</Text>
              </View>
            )}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}
