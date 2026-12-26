import * as Location from 'expo-location';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';

import type { Punto } from '@/utils/geo';

// RF-002: la ubicacion se refresca cada 5 segundos.
export const INTERVALO_UBICACION_MS = 5000;

// 'pendiente' mientras se pide permiso; 'sin-permiso' y 'gps-apagado' no
// bloquean la app (activar el GPS no es obligatorio), solo dejan al usuario sin
// punto celeste hasta que lo active.
export type EstadoUbicacion =
  | 'pendiente'
  | 'activa'
  | 'sin-permiso'
  | 'gps-apagado';

export function useUbicacion() {
  const [estado, setEstado] = useState<EstadoUbicacion>('pendiente');
  const [ubicacion, setUbicacion] = useState<Punto | null>(null);
  // Precision en metros del ultimo fix, para dibujar el circulo de error.
  const [precision, setPrecision] = useState<number | null>(null);
  const suscripcion = useRef<Location.LocationSubscription | null>(null);
  // Evita dos arranques simultaneos (montaje + vuelta a primer plano).
  const arrancando = useRef(false);

  const detener = useCallback(() => {
    suscripcion.current?.remove();
    suscripcion.current = null;
  }, []);

  const iniciar = useCallback(
    async (opts: { preguntar: boolean }) => {
      if (suscripcion.current || arrancando.current) return;
      arrancando.current = true;
      try {
        let permiso = await Location.getForegroundPermissionsAsync();
        if (permiso.status !== 'granted' && opts.preguntar) {
          permiso = await Location.requestForegroundPermissionsAsync();
        }
        if (permiso.status !== 'granted') {
          setEstado('sin-permiso');
          return;
        }

        let gps = await Location.hasServicesEnabledAsync();
        if (!gps && opts.preguntar && Platform.OS === 'android') {
          // Abre el dialogo del sistema para activar la ubicacion. Rechaza si el
          // usuario dice que no; es legitimo, seguimos sin ubicacion.
          try {
            await Location.enableNetworkProviderAsync();
          } catch {
            // El usuario lo rechazo.
          }
          gps = await Location.hasServicesEnabledAsync();
        }
        if (!gps) {
          setEstado('gps-apagado');
          return;
        }

        suscripcion.current = await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.High,
            // timeInterval solo aplica en Android; distanceInterval 0 evita que
            // el umbral por defecto de la precision silencie las actualizaciones.
            timeInterval: INTERVALO_UBICACION_MS,
            distanceInterval: 0,
            mayShowUserSettingsDialog: opts.preguntar,
          },
          (posicion) => {
            setEstado('activa');
            setUbicacion({
              lat: posicion.coords.latitude,
              lon: posicion.coords.longitude,
            });
            setPrecision(posicion.coords.accuracy);
          },
          (mensaje) => console.log('[gps] error en el seguimiento', mensaje),
        );
      } catch (e) {
        console.log('[gps] error al iniciar ubicacion', e);
        // Si el arranque falla no hay ubicacion: que el usuario lo vea en vez de
        // quedarse en 'pendiente' sin aviso.
        setEstado((previo) => (previo === 'pendiente' ? 'gps-apagado' : previo));
      } finally {
        arrancando.current = false;
      }
    },
    [],
  );

  useEffect(() => {
    let activo = true;
    void Promise.resolve().then(() => {
      if (activo) void iniciar({ preguntar: true });
    });

    // El GPS se puede apagar o encender con la app abierta (por ejemplo desde
    // los ajustes rapidos), y la suscripcion no avisa. Cada 5 s revisamos: si se
    // apago, quitamos el punto y mostramos el aviso; si estaba apagado y ya hay
    // GPS, retomamos sin mostrar dialogos.
    const revision = setInterval(async () => {
      try {
        const servicios = await Location.hasServicesEnabledAsync();
        if (!servicios) {
          // Se revisa siempre, haya o no suscripcion y este o no a medias un
          // arranque: asi el aviso sale aunque el GPS se apague en cualquier
          // momento.
          detener();
          setUbicacion(null);
          setPrecision(null);
          // Sin permiso el aviso correcto es el del permiso, no el del GPS.
          setEstado((e) => (e === 'sin-permiso' ? e : 'gps-apagado'));
          return;
        }
        if (!suscripcion.current) iniciar({ preguntar: false });
      } catch (e) {
        console.log('[gps] error al revisar el estado', e);
      }
    }, INTERVALO_UBICACION_MS);

    // Si el usuario activo el GPS desde ajustes y vuelve a la app, retomamos sin
    // volver a mostrarle dialogos.
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') iniciar({ preguntar: false });
    });

    return () => {
      activo = false;
      clearInterval(revision);
      sub.remove();
      detener();
    };
  }, [iniciar, detener]);

  // Para el boton "Activar GPS": vuelve a preguntar de forma explicita.
  const reintentar = useCallback(() => iniciar({ preguntar: true }), [iniciar]);

  return { estado, ubicacion, precision, reintentar };
}
