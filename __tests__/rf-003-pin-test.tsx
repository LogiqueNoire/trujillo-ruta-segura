import { render } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { PinCentrado } from '@/app/MapaScreen/Pin';

jest.mock('@/app/MapaScreen/Iconos', () => {
  const React = require('react');
  const { View } = require('react-native');
  return { PinSvg: () => React.createElement(View) };
});

describe('RF-003 y RF-004 pin de selección centrado', () => {
  it('mantiene la salida fija al centro de la pantalla mientras se mueve el mapa', () => {
    const tree = render(<PinCentrado tipo="salida" etiqueta="Salida" />).toJSON();
    expect(tree).not.toBeNull();
    const raiz = Array.isArray(tree) ? tree[0] : tree;
    const estilo = StyleSheet.flatten(raiz?.props.style);
    expect(raiz?.props.pointerEvents).toBe('none');
    expect(estilo).toMatchObject({
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      alignItems: 'center',
      justifyContent: 'center',
    });
  });

  it('usa el pin de destino en la misma posición fija de la pantalla', () => {
    const tree = render(<PinCentrado tipo="destino" etiqueta="Destino" />).toJSON();
    const raiz = Array.isArray(tree) ? tree[0] : tree;
    const estilo = StyleSheet.flatten(raiz?.props.style);
    expect(estilo.top).toBe(0);
    expect(estilo.bottom).toBe(0);
    expect(estilo.justifyContent).toBe('center');
    expect(estilo.position).toBe('absolute');
  });
});
