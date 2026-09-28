import * as Location from 'expo-location';
import {
  Camera,
  type CameraRef,
  Map,
  StyleSpecification,
  UserLocation,
} from '@maplibre/maplibre-react-native';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import trujilloStyle from '@/assets/maps/trujillo-style.json';

const style = trujilloStyle as StyleSpecification;

// Trujillo: centro inicial mientras no haya ubicacion del usuario.
const INICIO = { center: [-79.025, -8.09] as [number, number], zoom: 12.5 };

export default function MapaScreen() {
  const [permiso, setPermiso] = useState<Location.PermissionStatus | null>(null);
  const cameraRef = useRef<CameraRef>(null);
  // Guardamos la ubicacion solo para disparar el centrado, no para renderizar.
  const [ubicacion, setUbicacion] = useState<{ lat: number; lon: number } | null>(null);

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
    cameraRef.current?.easeTo({
      center: [ubicacion.lon, ubicacion.lat],
      zoom: 15,
      duration: 1200,
    });
  }, [ubicacion]);

  return (
    <View style={styles.container}>
      <Map
        style={styles.map}
        mapStyle={style}
        logo={false}
        attribution={true}
      >
        <Camera ref={cameraRef} initialViewState={INICIO} />
        {permiso === 'granted' && <UserLocation animated accuracy />}
      </Map >
    </View >
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },

  map: {
    flex: 1,
  },
});
