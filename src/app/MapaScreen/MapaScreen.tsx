import {
  Camera,
  type CameraRef,
  GeoJSONSource,
  Layer,
  LayerAnnotation,
  Map,
  type MapRef,
  StyleSpecification,
  type ViewStateChangeEvent,
} from '@maplibre/maplibre-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { NativeSyntheticEvent } from 'react-native';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import { calcularRuta, type RespuestaRuta } from '@/api/rutasegura';
import { useDestinosRecientes } from '@/hooks/use-destinos-recientes';
import { useUbicacion } from '@/hooks/use-ubicacion';
import { type Lugar } from '@/utils/buscar';
import {
  ajustarALimites,
  CENTRO_CIUDAD,
  dentroDeTrujillo,
  distanciaM,
  LIMITES_MAPA,
  type Punto,
} from '@/utils/geo';
import trujilloStyle from '@/assets/maps/trujillo-style.json';
import { Buscador } from './Buscador';
import { styles } from './MapaScreen.styles';
import {
  COLOR_DESTINO,
  COLOR_SALIDA,
  IconoPin,
  PinAnclado,
  PinCentrado,
} from './Pin';

const style = trujilloStyle as StyleSpecification;

// Celeste del punto de ubicacion actual (RF-002).
const CELESTE = '#33B5E5';

// Vista inicial: centro de la ciudad. Es tambien el punto de salida por defecto
// cuando no hay ubicacion utilizable (RF-003).
const INICIO = {
  center: [CENTRO_CIUDAD.lon, CENTRO_CIUDAD.lat] as [number, number],
  zoom: 15,
};

// Con menos zoom que esto la ciudad ya cabe entera en pantalla y el resto es
// fondo vacio: el mbtiles solo cubre Trujillo.
const ZOOM_MINIMO = 10;

// Zoom al llevar el mapa a un destino elegido en el buscador.
const ZOOM_DESTINO = 16;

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
  const [ruta, setRuta] = useState<RespuestaRuta | null>(null);
  const [errorRuta, setErrorRuta] = useState<string | null>(null);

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
      if (userInteraction) usuarioMovio.current = true;
    }
    reproyectar();
  };

  const alTerminarCamara = () => {
    setCentro(centroRef.current);
    reproyectar();
  };

  // Lleva la salida a la ubicacion actual moviendo el mapa hasta ella.
  const usarMiUbicacion = () => {
    if (!ubicacion) return;
    usuarioMovio.current = true;
    irA(ubicacion);
  };

  // Fija la salida donde esta el pin y pasa a elegir el destino.
  const establecerDestino = () => {
    if (modo !== 'salida') return;
    const fija = centroRef.current;
    salidaRef.current = fija;
    setSalida(fija);
    setPantalla(SIN_PROYECCION);
    setErrorRuta(null);
    setModo('destino');
  };

  // Vuelve a mover la salida, dejando el pin donde estaba fijada.
  const cambiarSalida = () => {
    if (!salida || calculando) return;
    salidaRef.current = null;
    setSalida(null);
    setPantalla(SIN_PROYECCION);
    setErrorRuta(null);
    setModo('salida');
    irA(salida);
  };

  // Vuelve a mover el destino, dejando el pin donde estaba calculado.
  const cambiarDestino = () => {
    if (!destinoFijo) return;
    destinoFijoRef.current = null;
    setPantalla((p) => ({ ...p, destino: null }));
    setRuta(null);
    setErrorRuta(null);
    setModo('destino');
    irA(destinoFijo);
  };

  const nuevaRuta = () => {
    salidaRef.current = null;
    destinoFijoRef.current = null;
    setSalida(null);
    setDestinoFijo(null);
    setPantalla(SIN_PROYECCION);
    setRuta(null);
    setErrorRuta(null);
    setModo('salida');
  };

  // El usuario elige una sugerencia del buscador: se guarda y el mapa va hasta
  // ella, con lo que el pin centrado queda en ese destino.
  const elegirDeBuscador = (lugar: Lugar) => {
    if (modo !== 'destino') return;
    const punto = { lat: lugar.lat, lon: lugar.lon };
    // El indice ya solo trae sitios de Trujillo; esto es una red de seguridad.
    if (!dentroDeTrujillo(punto)) return;
    guardar(lugar);
    setErrorRuta(null);
    usuarioMovio.current = true;
    irA(punto, ZOOM_DESTINO);
  };

  const calcular = () => {
    if (modo !== 'destino' || !salida || calculando) return;
    const meta = centroRef.current;
    if (distanciaM(salida, meta) < MIN_DISTANCIA_M) {
      setErrorRuta('El destino debe estar más lejos de la salida.');
      return;
    }

    setCalculando(true);
    setErrorRuta(null);

    calcularRuta(salida, meta)
      .then(async (respuesta) => {
        if (onConfirmar) await onConfirmar(meta, respuesta);
        destinoFijoRef.current = meta;
        setDestinoFijo(meta);
        setRuta(respuesta);
        setPantalla(SIN_PROYECCION);
        setModo('ruta');
      })
      .catch((e) => {
        const mensaje =
          e instanceof Error ? e.message : 'No se pudo calcular la ruta';
        console.log('[destino] fallo al confirmar', e);
        setErrorRuta(mensaje);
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

  return (
    <View style={styles.container}>
      <Map
        ref={mapRef}
        style={styles.map}
        mapStyle={style}
        logo={false}
        attribution={true}
        onRegionIsChanging={alMoverCamara}
        onRegionDidChange={alTerminarCamara}
      >
        {/* maxBounds impide llevar el centro del mapa, y con el la salida y el
            destino, fuera de la ciudad (RF-003, RF-004). */}
        <Camera
          ref={cameraRef}
          initialViewState={INICIO}
          maxBounds={LIMITES_MAPA}
          minZoom={ZOOM_MINIMO}
        />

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
      {modo === 'salida' && <PinCentrado color={COLOR_SALIDA} />}
      {modo === 'destino' && <PinCentrado color={COLOR_DESTINO} />}
      {modo !== 'salida' && pantalla.salida && (
        <PinAnclado color={COLOR_SALIDA} posicion={pantalla.salida} />
      )}
      {modo === 'ruta' && pantalla.destino && (
        <PinAnclado color={COLOR_DESTINO} posicion={pantalla.destino} />
      )}

      <View style={styles.barraSuperior} pointerEvents="box-none">
        {modo === 'destino' && (
          <Buscador recientes={recientes} onSeleccionar={elegirDeBuscador} />
        )}

        {modo === 'salida' &&
          (estadoGps === 'gps-apagado' || estadoGps === 'sin-permiso') && (
            <View style={styles.avisoGpsCaja}>
              <Text style={styles.avisoGpsTexto}>
                {estadoGps === 'gps-apagado'
                  ? 'El GPS está apagado. Actívalo para ver tu ubicación (opcional).'
                  : 'Sin permiso de ubicación. Puedes seguir usando el mapa.'}
              </Text>
              <Pressable style={styles.avisoGpsBoton} onPress={reintentar}>
                <Text style={styles.avisoGpsBotonTexto}>
                  {estadoGps === 'gps-apagado' ? 'Activar GPS' : 'Permitir'}
                </Text>
              </Pressable>
            </View>
          )}

        {modo === 'salida' &&
          ubicacion &&
          distanciaM(origen, ubicacion) > COINCIDE_M && (
            <Pressable style={styles.botonUbicacion} onPress={usarMiUbicacion}>
              <Text style={styles.botonUbicacionTexto}>
                Usar mi ubicación como salida
              </Text>
            </Pressable>
          )}
      </View>

      {/* Boton (icono) para establecer el punto de destino (RF-004). */}
      {modo === 'salida' && (
        <Pressable
          style={styles.botonDestino}
          onPress={establecerDestino}
          accessibilityRole="button"
          accessibilityLabel="Establecer punto de destino"
        >
          <IconoPin color={COLOR_DESTINO} />
        </Pressable>
      )}

      {modo === 'destino' && (
        <View style={styles.tarjeta} pointerEvents="box-none">
          <View style={styles.tarjetaCaja}>
            <Text style={styles.tarjetaTitulo}>Elige el punto de destino</Text>
            <Text style={styles.tarjetaCoordenadas}>
              Mueve el mapa o usa el buscador. Salida:{' '}
              {origen.lat.toFixed(5)}, {origen.lon.toFixed(5)}
            </Text>
            <Text style={styles.tarjetaCoordenadas}>
              Destino: {centro.lat.toFixed(5)}, {centro.lon.toFixed(5)}
            </Text>

            {errorRuta ? (
              <Text style={styles.errorTexto}>{errorRuta}</Text>
            ) : null}

            <View style={styles.acciones}>
              <Pressable
                style={styles.botonSecundario}
                onPress={cambiarSalida}
                disabled={calculando}
              >
                <Text style={styles.botonTextoSecundario}>Cambiar salida</Text>
              </Pressable>

              <Pressable
                style={styles.botonPrimario}
                onPress={calcular}
                disabled={calculando}
              >
                {calculando ? (
                  <View style={styles.cargando}>
                    <ActivityIndicator size="small" color="#FFFFFF" />
                    <Text style={styles.botonTextoPrimario}>Calculando</Text>
                  </View>
                ) : (
                  <Text style={styles.botonTextoPrimario}>
                    Calcular ruta segura
                  </Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      )}

      {modo === 'ruta' && ruta && (
        <View style={styles.tarjeta} pointerEvents="box-none">
          <View style={styles.tarjetaCaja}>
            <Text style={styles.tarjetaTitulo}>¡Ruta calculada!</Text>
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
              <Pressable style={styles.botonSecundario} onPress={cambiarDestino}>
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
  );
}
