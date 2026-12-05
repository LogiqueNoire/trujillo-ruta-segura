import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { View } from 'react-native';

import { PanelBusqueda } from '@/app/MapaScreen/PanelBusqueda';
import type { Lugar } from '@/utils/buscar';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

jest.mock('@/app/MapaScreen/Iconos', () => {
  const React = require('react');
  const { View } = require('react-native');
  const icono = () => React.createElement(View);
  return {
    IconoAtras: icono,
    IconoLugar: icono,
    IconoLupa: icono,
    PinMini: icono,
  };
});

const lugar = (cambios: Partial<Lugar> = {}): Lugar => ({
  n: 'Catedral de Trujillo',
  t: 'lugar',
  lat: -8.11064,
  lon: -79.02814,
  s: 'christian',
  p: 1,
  ...cambios,
});

function renderPanel(campoInicial: 'de' | 'a' = 'a', recientes: Lugar[] = []) {
  const onElegir = jest.fn();
  const onSeleccionarEnMapa = jest.fn();
  const onMiUbicacion = jest.fn();
  const onCerrar = jest.fn();
  render(
    <PanelBusqueda
      campoInicial={campoInicial}
      textoDe="Centro"
      textoA=""
      origen={{ lat: -8.1116, lon: -79.0288 }}
      ubicacion={{ lat: -8.1116, lon: -79.0288 }}
      recientes={recientes}
      onElegir={onElegir}
      onSeleccionarEnMapa={onSeleccionarEnMapa}
      onMiUbicacion={onMiUbicacion}
      onCerrar={onCerrar}
    />,
  );
  return { onElegir, onSeleccionarEnMapa, onMiUbicacion, onCerrar };
}

describe('RF-004 elegir destino', () => {
  it('muestra destinos principales cuando el campo está vacío', () => {
    renderPanel();
    expect(screen.getByText('Destinos principales')).toBeTruthy();
    expect(screen.getByText('Catedral de Trujillo')).toBeTruthy();
  });

  it('filtra sugerencias mientras se escribe y elige el lugar seleccionado', async () => {
    const { onElegir } = renderPanel();
    fireEvent.changeText(screen.getByLabelText('Punto de destino'), 'catedral de trujillo');
    await waitFor(() => expect(screen.getByText('Catedral de Trujillo')).toBeTruthy());
    fireEvent.press(screen.getByText('Catedral de Trujillo'));
    expect(onElegir).toHaveBeenCalledWith('a', expect.objectContaining({ n: 'Catedral de Trujillo' }));
  });

  it('no sugiere lugares fuera de Trujillo', async () => {
    renderPanel();
    fireEvent.changeText(screen.getByLabelText('Punto de destino'), 'Machupicchu');
    await waitFor(() => expect(screen.getByText('Sin resultados en Trujillo')).toBeTruthy());
  });

  it('ofrece recientes y permite establecer salida en el mapa', () => {
    const reciente = lugar({ n: 'Destino reciente', p: 0 });
    const { onSeleccionarEnMapa, onMiUbicacion } = renderPanel('de', [reciente]);
    expect(screen.getByText('Destino reciente')).toBeTruthy();
    fireEvent.press(screen.getByLabelText('Elegir punto de salida en el mapa'));
    expect(onSeleccionarEnMapa).toHaveBeenCalledWith('de');
    fireEvent.press(screen.getByText('Mi ubicación'));
    expect(onMiUbicacion).toHaveBeenCalledTimes(1);
  });

  it('cierra el panel con el botón de retorno', () => {
    const { onCerrar } = renderPanel();
    fireEvent.press(screen.getByLabelText('Volver al mapa'));
    expect(onCerrar).toHaveBeenCalledTimes(1);
  });
});
