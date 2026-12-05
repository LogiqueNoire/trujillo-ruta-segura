import { act, renderHook, waitFor } from '@testing-library/react-native';
import * as Location from 'expo-location';

import { INTERVALO_UBICACION_MS, useUbicacion } from '@/hooks/use-ubicacion';

jest.mock('expo-location', () => ({
  Accuracy: { High: 4 },
  PermissionStatus: { GRANTED: 'granted', DENIED: 'denied', UNDETERMINED: 'undetermined' },
  getForegroundPermissionsAsync: jest.fn(),
  requestForegroundPermissionsAsync: jest.fn(),
  hasServicesEnabledAsync: jest.fn(),
  watchPositionAsync: jest.fn(),
}));

describe('RF-002 obtener ubicación actual', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(Location.getForegroundPermissionsAsync).mockResolvedValue({
      status: Location.PermissionStatus.GRANTED,
      granted: true,
      canAskAgain: true,
      expires: 'never',
    });
    jest.mocked(Location.requestForegroundPermissionsAsync).mockResolvedValue({
      status: Location.PermissionStatus.GRANTED,
      granted: true,
      canAskAgain: true,
      expires: 'never',
    });
    jest.mocked(Location.hasServicesEnabledAsync).mockResolvedValue(true);
    jest.mocked(Location.watchPositionAsync).mockResolvedValue({ remove: jest.fn() } as never);
  });

  it('solicita permiso de ubicación al iniciar el hook', async () => {
    jest.mocked(Location.getForegroundPermissionsAsync).mockResolvedValue({
      status: Location.PermissionStatus.UNDETERMINED,
      granted: false,
      canAskAgain: true,
      expires: 'never',
    });
    renderHook(() => useUbicacion());
    await waitFor(() => expect(Location.requestForegroundPermissionsAsync).toHaveBeenCalled());
  });

  it('permite continuar sin permiso y no inicia el seguimiento GPS', async () => {
    jest.mocked(Location.getForegroundPermissionsAsync).mockResolvedValue({
      status: Location.PermissionStatus.DENIED,
      granted: false,
      canAskAgain: false,
      expires: 'never',
    });
    jest.mocked(Location.requestForegroundPermissionsAsync).mockResolvedValue({
      status: Location.PermissionStatus.DENIED,
      granted: false,
      canAskAgain: false,
      expires: 'never',
    });

    const { result } = renderHook(() => useUbicacion());
    await waitFor(() => expect(result.current.estado).toBe('sin-permiso'));
    expect(result.current.ubicacion).toBeNull();
    expect(Location.watchPositionAsync).not.toHaveBeenCalled();
  });

  it('sigue sin bloquear la app cuando el GPS está apagado', async () => {
    jest.mocked(Location.hasServicesEnabledAsync).mockResolvedValue(false);

    const { result } = renderHook(() => useUbicacion());
    await waitFor(() => expect(result.current.estado).toBe('gps-apagado'));
    expect(result.current.ubicacion).toBeNull();
    expect(Location.watchPositionAsync).not.toHaveBeenCalled();
  });

  it('solicita una actualización de ubicación cada cinco segundos', async () => {
    renderHook(() => useUbicacion());
    await waitFor(() => expect(Location.watchPositionAsync).toHaveBeenCalled());

    expect(INTERVALO_UBICACION_MS).toBe(5000);
    expect(Location.watchPositionAsync).toHaveBeenCalledWith(
      expect.objectContaining({ timeInterval: 5000, distanceInterval: 0 }),
      expect.any(Function),
      expect.any(Function),
    );
  });

  it('actualiza el estado con las coordenadas recibidas del GPS', async () => {
    let emitir: ((posicion: Location.LocationObject) => void) | undefined;
    jest.mocked(Location.watchPositionAsync).mockImplementation(async (_opciones, callback) => {
      emitir = callback;
      return { remove: jest.fn() } as never;
    });

    const { result } = renderHook(() => useUbicacion());
    await waitFor(() => expect(emitir).toBeDefined());
    await act(async () => {
      emitir?.({
        coords: { latitude: -8.11, longitude: -79.02, accuracy: 12 },
        timestamp: Date.now(),
      } as Location.LocationObject);
    });

    expect(result.current.estado).toBe('activa');
    expect(result.current.ubicacion).toEqual({ lat: -8.11, lon: -79.02 });
  });
});
