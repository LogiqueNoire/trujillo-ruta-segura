import { Pressable, StyleSheet, Text, View } from 'react-native';

import { PinSvg, type TipoPin } from './Iconos';

// Colores de los pines de assets/ (ver Iconos.tsx).
export const COLOR_SALIDA = '#ec5044';
export const COLOR_DESTINO = '#45aded';

// Alto del pin en dp; el ancho sale de la proporcion del dibujo (36 x 45).
const ALTO = 50;
const ANCHO = (ALTO * 36) / 45;
// Ancho del contenedor de la etiqueta: el pin mide ANCHO, asi que sobra a cada
// lado para que un nombre largo quede centrado sobre el pin.
const MARGEN_ETIQUETA = 100;

type Pantalla = { x: number; y: number };

function Forma({ tipo, etiqueta }: { tipo: TipoPin; etiqueta?: string }) {
  return (
    <View style={styles.forma}>
      {etiqueta ? (
        <View style={styles.etiquetaCaja} pointerEvents="none">
          <View style={styles.etiqueta}>
            <Text style={styles.etiquetaTexto} numberOfLines={1}>
              {etiqueta}
            </Text>
          </View>
        </View>
      ) : null}
      <PinSvg tipo={tipo} alto={ALTO} />
    </View>
  );
}

/**
 * Pin fijo en el centro de la pantalla (RF-003, RF-004): el mapa se mueve por
 * debajo y el punto elegido es lo que quede bajo la punta. Es una View normal y
 * no un marcador del mapa para que no se mueva con el. La etiqueta, si hay,
 * nombra el sitio sobre el que esta.
 */
export function PinCentrado({
  tipo,
  etiqueta,
}: {
  tipo: TipoPin;
  etiqueta?: string;
}) {
  return (
    <View style={styles.centro} pointerEvents="none">
      {/* Subimos medio alto del pin para que la punta, y no el medio del
          dibujo, caiga justo en el centro del mapa. */}
      <View style={{ transform: [{ translateY: -ALTO / 2 }] }}>
        <Forma tipo={tipo} etiqueta={etiqueta} />
      </View>
    </View>
  );
}

/**
 * Pin anclado a una coordenada del mapa, ya proyectada a pantalla con
 * mapRef.project() (en dp, la misma unidad que left y top). La punta queda
 * sobre la coordenada. Se puede tocar para volver a mover ese punto en el
 * mapa.
 */
export function PinAnclado({
  tipo,
  posicion,
  onPress,
  descripcion,
}: {
  tipo: TipoPin;
  posicion: Pantalla;
  onPress?: () => void;
  descripcion: string;
}) {
  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.anclado,
        { left: posicion.x - ANCHO / 2, top: posicion.y - ALTO },
      ]}
    >
      <Pressable
        onPress={onPress}
        disabled={!onPress}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel={descripcion}
      >
        <Forma tipo={tipo} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  centro: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  anclado: {
    position: 'absolute',
  },
  forma: {
    alignItems: 'center',
    width: ANCHO,
    height: ALTO,
  },
  etiquetaCaja: {
    position: 'absolute',
    bottom: ALTO + 6,
    left: -MARGEN_ETIQUETA,
    right: -MARGEN_ETIQUETA,
    alignItems: 'center',
  },
  etiqueta: {
    maxWidth: ANCHO + MARGEN_ETIQUETA * 2,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: '#2B3039',
    elevation: 6,
  },
  etiquetaTexto: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
