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
import type {
  PressEvent,
  PressEventWithFeatures,
} from '@maplibre/maplibre-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { NativeSyntheticEvent } from 'react-native';
import {
  ActivityIndicator,
  PanResponder,
  Pressable,
  Text,
  View,
} from 'react-native';

import { calcularRuta, type RespuestaRuta } from '@/api/rutasegura';
import { useUbicacion } from '@/hooks/use-ubicacion';
import {
  ajustarALimites,
  CENTRO_CIUDAD,
  dentroDeTrujillo,
  distanciaM,
  LIMITES_MAPA,
  type Punto,
} from '@/utils/geo';
import trujilloStyle from '@/assets/maps/trujillo-style.json';
import { ASA, styles } from './MapaScreen.styles';
import { PinSalida } from './PinSalida';

const style = trujilloStyle as StyleSpecification;

// Celeste del punto de ubicacion actual (RF-002).
const CELESTE = '#33B5E5';

// Vista inicial: centro de la ciudad. Es tambien el punto de salida por defecto
// cuando no hay ubicacion utilizable (RF-003).
const INICIO = {
  center: [CENTRO_CIUDAD.lon, CENTRO_CIUDAD.lat] as [number, number],
  zoom: 15,
};

// Si el punto de salida esta a menos de esto de la ubicacion, se considera que
// coinciden y no se ofrece el boton para usar la ubicacion.
const COINCIDE_M = 20;
// Mover la salida mas que esto respecto a la ruta calculada la deja obsoleta.
const RUTA_OBSOLETA_M = 10;

type Pantalla = { x: number; y: number };

// Estados del boton confirmar. 'confirmado' solo se alcanza cuando la promesa
// del callback resuelve; si revienta, vuelve a 'inactivo'.
type EstadoConfirmacion = 'inactivo' | 'cargando' | 'confirmado';

// Escala del arrastre en grados por dp de pantalla. Depende del zoom, asi que
// se vuelve a medir cada vez que la camara cambia de zoom.
type Escala = { lon: number; lat: number };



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
  const [destino, setDestino] = useState<Punto | null>(null);
  const [pantalla, setPantalla] = useState<Pantalla | null>(null);
  const [estado, setEstado] = useState<EstadoConfirmacion>('inactivo');
  const [arrastrando, setArrastrando] = useState(false);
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
  // Punto de salida = centro del mapa, bajo el pin fijo de la pantalla. El ref
  // sigue la camara en cada frame; el state se actualiza al terminar el gesto.
  const [origen, setOrigen] = useState<Punto>(CENTRO_CIUDAD);
  const origenRef = useRef<Punto>(CENTRO_CIUDAD);
  // Salida con la que se pidio la ruta que se muestra (o se esta calculando).
  const origenCalculado = useRef<Punto | null>(null);
  // Identifica la peticion de ruta vigente; las respuestas viejas se descartan.
  const peticion = useRef(0);
  // El usuario ya movio el mapa a mano: el primer fix no debe quitarselo.
  const usuarioMovio = useRef(false);
  // El centrado por GPS ocurre una sola vez, con el primer fix. Los siguientes
  // fixes solo mueven el punto celeste; mover la camara cada 5 s no deja usar
  // el mapa.
  const centrado = useRef(false);
  // Ancla del arrastre en curso. Se lee dentro de los callbacks del PanResponder,
  // que se crean una sola vez, asi que va en un ref.
  const ancla = useRef<Punto | null>(null);
  // Espejo de destino para leerlo desde el grant sin depender del cierre.
  const destinoRef = useRef<Punto | null>(null);
  // Ultima posicion proyectada, para no setState en cada frame de la camara.
  const ultimaProyeccion = useRef<Pantalla | null>(null);

  // Cuando llega la ubicacion, movemos la camara. Lo hacemos imperativamente
  // porque Camera.initialViewState solo se aplica en el primer render.
  useEffect(() => {
    if (!ubicacion || centrado.current) return;
    centrado.current = true;
    // Si el usuario ya toco el mapa, su eleccion manda. Centrar despues en el
    // GPS lo saca de pantalla sin avisar.
    if (destinoRef.current || usuarioMovio.current) return;
    cameraRef.current?.easeTo({
      center: [ubicacion.lon, ubicacion.lat],
      zoom: 15,
      duration: 1200,
    });
  }, [ubicacion]);

  // El asa va encima del pin, asi que hay que reproyectarla cada vez que la
  // camara se mueve. project() es asincrono y devuelve en pixeles del mapa.
  const reproyectar = useCallback(async () => {
    const punto = destinoRef.current;
    if (!punto || !mapRef.current) return;
    const [x, y] = await mapRef.current.project([punto.lon, punto.lat]);
    // Si la proyeccion sale rara, dejamos el pin donde estaba. Sin este filtro
    // un project() que devuelve NaN deja left y top sin sentido y el pin se
    // desaparece de la pantalla sin aviso.
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    const previa = ultimaProyeccion.current;
    // Durante el paneo esto corre a cada frame. Si la posicion no cambio de
    // verdad, un setState por frame solo quema CPU.
    if (previa && Math.abs(previa.x - x) < 0.5 && Math.abs(previa.y - y) < 0.5) {
      return;
    }
    ultimaProyeccion.current = { x, y };
    setPantalla({ x, y });
  }, []);

  // Cuantos grados vale un dp de pantalla a la zoom actual. Con dos unproject
  // alcanza: el origen y un punto 100dp a la derecha y abajo. y crece hacia
  // abajo y la latitud hacia el norte, asi que el coeficiente de latitud sale
  // negativo y no hay que corregirlo.
  //
  // Se mide aqui y no solo al agarrar el pin porque unproject es asincrono: si
  // el primer movimiento del dedo llegara antes de que la promesa resuelva, el
  // arrastre se quedaria con la escala de siempre, que al empezar es cero.
  const escalaLista = useRef<Escala | null>(null);
  const calibrar = useCallback(async () => {
    const mapa = mapRef.current;
    if (!mapa) return;
    try {
      const [x0, y0] = await mapa.unproject([0, 0]);
      const [x1, y1] = await mapa.unproject([100, 100]);
      if (
        !Number.isFinite(x0) ||
        !Number.isFinite(y0) ||
        !Number.isFinite(x1) ||
        !Number.isFinite(y1)
      ) {
        return;
      }
      escalaLista.current = { lon: (x1 - x0) / 100, lat: (y1 - y0) / 100 };
    } catch (e) {
      console.log('[pin] no se pudo calibrar la escala', e);
    }
  }, []);

  // La escala depende del zoom, asi que se vuelve a medir cuando termina el
  // centrado por GPS, que es el unico cambio de zoom que hace la app sola.
  const hayUbicacion = ubicacion !== null;
  useEffect(() => {
    if (!hayUbicacion) return;
    calibrar();
  }, [hayUbicacion, calibrar]);

  useEffect(() => {
    reproyectar();
  }, [destino, reproyectar]);

  // Mover el pin despues de confirmar invalida la confirmacion, asi que el
  // boton vuelve a su estado inicial.
  const moverDestino = (p: Punto) => {
    peticion.current++;
    origenCalculado.current = null;
    destinoRef.current = p;
    setDestino(p);
    setRuta(null);
    setErrorRuta(null);
    setEstado((e) => (e === 'confirmado' ? 'inactivo' : e));
  };

  // La camara se mueve: el centro del mapa es el nuevo punto de salida. Corre a
  // cada frame, asi que solo toca refs; el state se fija al terminar el gesto.
  const alMoverCamara = (e: NativeSyntheticEvent<ViewStateChangeEvent>) => {
    const { center, userInteraction } = e.nativeEvent;
    const [lon, lat] = center;
    if (Number.isFinite(lat) && Number.isFinite(lon)) {
      // maxBounds ya lo impide en el mapa; esto garantiza que la salida nunca
      // quede fuera aunque el centro llegue un poco pasado el borde.
      origenRef.current = ajustarALimites({ lat, lon });
      if (userInteraction) usuarioMovio.current = true;

      // Una salida distinta deja obsoleta la ruta ya calculada (o en curso).
      const calculado = origenCalculado.current;
      if (calculado && distanciaM(calculado, origenRef.current) > RUTA_OBSOLETA_M) {
        peticion.current++;
        origenCalculado.current = null;
        setRuta(null);
        setErrorRuta(null);
        setEstado('inactivo');
      }
    }
    reproyectar();
  };

  const alTerminarCamara = () => {
    setOrigen(origenRef.current);
    // El zoom pudo cambiar con el gesto, y con el la escala del arrastre.
    calibrar();
    reproyectar();
  };

  // Lleva la salida a la ubicacion actual moviendo el mapa hasta ella.
  const usarMiUbicacion = () => {
    if (!ubicacion) return;
    usuarioMovio.current = true;
    origenRef.current = ubicacion;
    setOrigen(ubicacion);
    cameraRef.current?.easeTo({
      center: [ubicacion.lon, ubicacion.lat],
      duration: 600,
    });
  };

  // onPress tambien dispara al tocar un Marker, asi que si ya hay destino
  // un toque encima podria reposicionar el pin sin querer. Solo aceptamos
  // toques del mapa cuando todavia no hay nada elegido.
  const elegirDestino = (
    e: NativeSyntheticEvent<PressEvent> | NativeSyntheticEvent<PressEventWithFeatures>,
  ) => {
    if (destino) return;
    const [lon, lat] = e.nativeEvent.lngLat;
    setEstado('inactivo');
    setRuta(null);
    setErrorRuta(null);
    // Sin esto la proyeccion cacheada puede coincidir con la nueva y el pin
    // se quedaria sin coordenada en pantalla, invisible.
    ultimaProyeccion.current = null;
    setPantalla(null);
    destinoRef.current = { lat, lon };
    setDestino({ lat, lon });
  };

  // El asa es una View normal de React Native montada encima del mapa, asi que
  // PanResponder funciona sin depender de las vistas nativas de MapLibre.
  //
  // No usamos g.moveX/moveY: son relativas a la vista que captura el gesto, que
  // es el asa (48dp), no al mapa. Si usaramos eso, el punto se descuadra. En
  // cambio dx/dy es la distancia recorrida, independiente del origen, y la
  // convertimos a grados con la escala medida en calibrar().
  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 2 || Math.abs(g.dy) > 2,
      // La tarjeta de confirmacion esta encima del mapa y pide el gesto cuando
      // el dedo pasa sobre ella. Sin esto nos lo quitan a mitad del arrastre y el
      // pin se queda corto, o directamente deja de responder al segundo arrastre.
      onPanResponderTerminationRequest: () => false,

      onPanResponderGrant: () => {
        // El ancla se fija aca y solo aca. Si se recalculara en cada frame los
        // deltas se irian acumulando y el pin se dispararia al infinito.
        ancla.current = destinoRef.current;
        setArrastrando(true);
        // Por si el usuario agarra el pin antes de que llegue el primer fix.
        calibrar();
      },

      onPanResponderMove: (_, g) => {
        const base = ancla.current;
        const e = escalaLista.current;
        if (!base || !e) return;
        const lat = base.lat + g.dy * e.lat;
        const lon = base.lon + g.dx * e.lon;
        if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
        moverDestino({ lat, lon });
      },

      onPanResponderRelease: () => {
        ancla.current = null;
        setArrastrando(false);
      },
      onPanResponderTerminate: () => {
        ancla.current = null;
        setArrastrando(false);
      },
    }),
  ).current;

  // El pin crece un poco mientras se arrastra para que se vea que esta activo.
  const tamCabeza = arrastrando ? 40 : 34;
  const tamNucleo = arrastrando ? 30 : 24;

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

  const confirmar = () => {
    if (!destino || estado !== 'inactivo') return;

    const salida = origenRef.current;
    const mia = ++peticion.current;
    origenCalculado.current = salida;
    setEstado('cargando');
    setErrorRuta(null);

    const trabajo = calcularRuta(salida, destino).then(async (respuesta) => {
      // Si la salida o el destino cambiaron mientras tanto, esta respuesta ya
      // no corresponde a lo que hay en pantalla.
      if (mia !== peticion.current) return;
      setRuta(respuesta);
      if (onConfirmar) await onConfirmar(destino, respuesta);
    });

    trabajo.then(
      () => {
        if (mia === peticion.current) setEstado('confirmado');
      },
      (e) => {
        if (mia !== peticion.current) return;
        const mensaje =
          e instanceof Error ? e.message : 'No se pudo calcular la ruta';
        console.log('[destino] fallo al confirmar', e);
        setErrorRuta(mensaje);
        setRuta(null);
        origenCalculado.current = null;
        setEstado('inactivo');
      },
    );
  };

  const limpiar = () => {
    peticion.current++;
    origenCalculado.current = null;
    destinoRef.current = null;
    ultimaProyeccion.current = null;
    setPantalla(null);
    setDestino(null);
    setRuta(null);
    setErrorRuta(null);
    setEstado('inactivo');
  };

  const segura = ruta?.rutas.segura;
  const corta = ruta?.rutas.corta;

  return (
    <View style={styles.container}>
      <Map
        ref={mapRef}
        style={styles.map}
        mapStyle={style}
        logo={false}
        attribution={true}
        onPress={elegirDestino}
        onRegionIsChanging={alMoverCamara}
        onRegionDidChange={alTerminarCamara}
      >
        {/* maxBounds impide llevar el centro del mapa, y con el la salida,
            fuera de la ciudad (RF-003). */}
        <Camera
          ref={cameraRef}
          initialViewState={INICIO}
          maxBounds={LIMITES_MAPA}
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

      <PinSalida />

      {/*
        El pin es una View normal de RN posicionada con mapRef.project(), no un
        Marker. Se hizo asi porque en Android v11 las dos alternativas fallan:
        Marker mide su hijo en un contenedor de 0x0 y nunca toma el tamano real
        (MLRNMarkerView.kt:155), y GeoJSONSource + Layer pierde la capa cuando
        data cambia en cada frame del arrastre. Una View de RN siempre mide bien
        y siempre recibe el gesto.

        Cada pieza va como hija directa del contenedor con left/top explicitos.
        Ojo: project() devuelve dp, que es la misma unidad que mide left y top,
        asi que no hay que convertir a pixeles.

        Un aviso sobre lo que NO es un problema: el pin se ve cortado cuando cae
        en la mitad de arriba de la pantalla porque el panel de bienvenida de
        index.tsx esta montado encima y lo tapa. Se debe a ese panel, no a estas
        vistas.
      */}
      <View style={styles.barraSuperior} pointerEvents="box-none">
        {(estadoGps === 'gps-apagado' || estadoGps === 'sin-permiso') && (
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

        {ubicacion && distanciaM(origen, ubicacion) > COINCIDE_M && (
          <Pressable style={styles.botonUbicacion} onPress={usarMiUbicacion}>
            <Text style={styles.botonUbicacionTexto}>
              Usar mi ubicación como salida
            </Text>
          </Pressable>
        )}
      </View>

      {destino && pantalla && (
        <>
          {/* Anillo blanco, la cabeza y el nucleo, de mas grande a mas
              pequeno. La punta se dibuja aparte, 3dp mas abajo. */}
          <View
            pointerEvents="none"
            style={[
              styles.pieza,
              {
                left: pantalla.x - tamCabeza / 2,
                top: pantalla.y - 3 - tamCabeza,
                width: tamCabeza,
                height: tamCabeza,
                borderRadius: tamCabeza / 2,
                backgroundColor: '#FFFFFF',
              },
            ]}
          />
          <View
            pointerEvents="none"
            style={[
              styles.pieza,
              {
                left: pantalla.x - tamNucleo / 2,
                top: pantalla.y - 3 - tamCabeza / 2 - tamNucleo / 2,
                width: tamNucleo,
                height: tamNucleo,
                borderRadius: tamNucleo / 2,
                backgroundColor:
                  estado === 'confirmado' ? '#1F9D55' : '#2F6FEB',
              },
            ]}
          />
          <View
            pointerEvents="none"
            style={[
              styles.pieza,
              {
                left: pantalla.x - 5,
                top: pantalla.y - 9,
                borderLeftWidth: 5,
                borderRightWidth: 5,
                borderTopWidth: 9,
                borderLeftColor: 'transparent',
                borderRightColor: 'transparent',
                borderTopColor:
                  estado === 'confirmado' ? '#1F9D55' : '#2F6FEB',
              },
            ]}
          />

          {/* Asa: area tactil centrada en la coordenada, encima del pin. */}
          <View
            style={[
              styles.asa,
              { left: pantalla.x - ASA / 2, top: pantalla.y - ASA / 2 },
            ]}
            {...pan.panHandlers}
          />
        </>
      )}

      {destino && (
        <View style={styles.tarjeta} pointerEvents="box-none">
          <View style={styles.tarjetaCaja}>
            <Text style={styles.tarjetaTitulo}>
              {arrastrando
                ? 'Ajustando destino'
                : estado === 'confirmado'
                  ? '¡Ruta calculada!'
                  : 'Destino seleccionado'}
            </Text>
            <Text style={styles.tarjetaCoordenadas}>
              Salida: {origen.lat.toFixed(5)}, {origen.lon.toFixed(5)}
            </Text>
            <Text style={styles.tarjetaCoordenadas}>
              Destino: {destino.lat.toFixed(5)}, {destino.lon.toFixed(5)} {ruta ? (<>  |   Turno {ruta.turno_texto}</>) : null}
            </Text>

            {errorRuta ? (
              <Text style={styles.errorTexto}>{errorRuta}</Text>
            ) : null}

            {ruta ? (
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
            ) : null}

            <View style={styles.acciones}>
              <Pressable
                style={styles.botonSecundario}
                onPress={limpiar}
                disabled={estado === 'cargando'}
              >
                <Text style={styles.botonTextoSecundario}>Cambiar</Text>
              </Pressable>

              <Pressable
                style={[
                  styles.botonPrimario,
                  estado === 'confirmado' && styles.botonPrimarioListo,
                ]}
                onPress={confirmar}
                disabled={estado !== 'inactivo'}
              >
                {estado === 'cargando' ? (
                  <View style={styles.cargando}>
                    <ActivityIndicator size="small" color="#FFFFFF" />
                    <Text style={styles.botonTextoPrimario}>Calculando</Text>
                  </View>
                ) : (
                  <Text style={styles.botonTextoPrimario}>
                    {estado === 'confirmado' ? 'Listo' : 'Calcular ruta segura'}
                  </Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      )}
    </View>
  );
}


