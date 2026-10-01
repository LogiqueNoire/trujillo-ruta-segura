import * as Location from 'expo-location';
import {
  Camera,
  type CameraRef,
  GeoJSONSource,
  Layer,
  Map,
  type MapRef,
  StyleSpecification,
  UserLocation,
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
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { calcularRuta, type RespuestaRuta } from '@/api/rutasegura';
import trujilloStyle from '@/assets/maps/trujillo-style.json';

const style = trujilloStyle as StyleSpecification;

// Trujillo: centro inicial mientras no haya ubicacion del usuario.
const INICIO = { center: [-79.025, -8.09] as [number, number], zoom: 12.5 };

type Punto = { lat: number; lon: number };
type Pantalla = { x: number; y: number };

// Estados del boton confirmar. 'confirmado' solo se alcanza cuando la promesa
// del callback resuelve; si revienta, vuelve a 'inactivo'.
type EstadoConfirmacion = 'inactivo' | 'cargando' | 'confirmado';

// Escala del arrastre en grados por dp de pantalla. Depende del zoom, asi que
// se vuelve a medir cada vez que la camara cambia de zoom.
type Escala = { lon: number; lat: number };

// Lado del area tactil del asa, en dp. Mas grande que el pin para que el dedo
// entre sin precision.
const ASA = 48;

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
  const [permiso, setPermiso] = useState<Location.PermissionStatus | null>(null);
  const [destino, setDestino] = useState<Punto | null>(null);
  const [pantalla, setPantalla] = useState<Pantalla | null>(null);
  const [estado, setEstado] = useState<EstadoConfirmacion>('inactivo');
  const [arrastrando, setArrastrando] = useState(false);
  const [ruta, setRuta] = useState<RespuestaRuta | null>(null);
  const [errorRuta, setErrorRuta] = useState<string | null>(null);
  const cameraRef = useRef<CameraRef>(null);
  const mapRef = useRef<MapRef>(null);
  // Guardamos la ubicacion solo para disparar el centrado, no para renderizar.
  const [ubicacion, setUbicacion] = useState<Punto | null>(null);
  // Ancla del arrastre en curso. Se lee dentro de los callbacks del PanResponder,
  // que se crean una sola vez, asi que va en un ref.
  const ancla = useRef<Punto | null>(null);
  // Espejo de destino para leerlo desde el grant sin depender del cierre.
  const destinoRef = useRef<Punto | null>(null);
  // Ultima posicion proyectada, para no setState en cada frame de la camara.
  const ultimaProyeccion = useRef<Pantalla | null>(null);

  useEffect(() => {
    let activo = true;

    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (!activo) return;
      setPermiso(status);
      if (status !== 'granted') return;

      const posicion = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      if (!activo) return;
      setUbicacion({
        lat: posicion.coords.latitude,
        lon: posicion.coords.longitude,
      });
    })().catch((e) => console.log('[gps] error al obtener ubicacion', e));

    return () => {
      activo = false;
    };
  }, []);

  // Cuando llega la ubicacion, movemos la camara. Lo hacemos imperativamente
  // porque Camera.initialViewState solo se aplica en el primer render.
  useEffect(() => {
    if (!ubicacion) return;
    // Si el usuario ya toco el mapa, su eleccion manda. Centrar despues en el
    // GPS lo saca de pantalla sin avisar.
    if (destinoRef.current) return;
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
  useEffect(() => {
    if (!ubicacion) return;
    calibrar();
  }, [ubicacion, calibrar]);

  useEffect(() => {
    reproyectar();
  }, [destino, reproyectar]);

  // Mover el pin despues de confirmar invalida la confirmacion, asi que el
  // boton vuelve a su estado inicial.
  const moverDestino = (p: Punto) => {
    destinoRef.current = p;
    setDestino(p);
    setRuta(null);
    setErrorRuta(null);
    setEstado((e) => (e === 'confirmado' ? 'inactivo' : e));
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
    if (!ubicacion) {
      setErrorRuta('Activa el GPS para usar tu ubicación como origen.');
      return;
    }

    setEstado('cargando');
    setErrorRuta(null);

    const trabajo = calcularRuta(ubicacion, destino).then(async (respuesta) => {
      setRuta(respuesta);
      if (onConfirmar) await onConfirmar(destino, respuesta);
      return respuesta;
    });

    trabajo.then(
      () => setEstado('confirmado'),
      (e) => {
        const mensaje =
          e instanceof Error ? e.message : 'No se pudo calcular la ruta';
        console.log('[destino] fallo al confirmar', e);
        setErrorRuta(mensaje);
        setRuta(null);
        setEstado('inactivo');
      },
    );
  };

  const limpiar = () => {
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
        onRegionIsChanging={reproyectar}
      >
        <Camera ref={cameraRef} initialViewState={INICIO} />
        {permiso === 'granted' && <UserLocation animated accuracy />}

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
                  ? 'Ruta calculada'
                  : 'Destino seleccionado'}
            </Text>
            <Text style={styles.tarjetaCoordenadas}>
              {destino.lat.toFixed(5)}, {destino.lon.toFixed(5)}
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
                <Text style={styles.detalleSecundario}>
                  Turno {ruta.turno_texto}
                </Text>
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
                    {estado === 'confirmado' ? 'Listo' : 'Confirmar'}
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

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },

  map: {
    flex: 1,
  },

  // Area tactil sobre el pin: mas grande que el pin para que el dedo entre sin
  // precision. Es una View normal, no una del mapa, asi que siempre mide lo
  // que le digamos y recibe el gesto.
  asa: {
    position: 'absolute',
    width: ASA,
    height: ASA,
  },

  // Pieza del pin: circulo o punta, cada una colocada por separado sobre el
  // mapa. Se posiciona con left/top explicitos desde la proyeccion.
  pieza: {
    position: 'absolute',
  },

  // Tarjeta de confirmacion sobre el mapa.
  tarjeta: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    padding: 16,
  },
  tarjetaCaja: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    gap: 12,
    elevation: 8,
  },
  tarjetaTitulo: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000000',
  },
  tarjetaCoordenadas: {
    fontSize: 13,
    color: '#60646C',
  },
  errorTexto: {
    fontSize: 13,
    color: '#C62828',
  },
  resumenCaja: {
    gap: 4,
  },
  resumenTexto: {
    fontSize: 14,
    color: '#1A1A1A',
    fontWeight: '500',
  },
  detalleTexto: {
    fontSize: 13,
    color: '#1F9D55',
    fontWeight: '600',
  },
  detalleSecundario: {
    fontSize: 12,
    color: '#60646C',
  },
  acciones: {
    flexDirection: 'row',
    gap: 8,
  },
  botonSecundario: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    backgroundColor: '#E0E1E6',
  },
  botonPrimario: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    backgroundColor: '#2F6FEB',
  },
  botonPrimarioListo: {
    backgroundColor: '#1F9D55',
  },
  cargando: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  botonTextoSecundario: {
    fontWeight: '600',
    color: '#000000',
  },
  botonTextoPrimario: {
    fontWeight: '600',
    color: '#FFFFFF',
  },
});
