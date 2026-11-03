import { StyleSheet, Text, View } from 'react-native';

export const COLOR_SALIDA = '#E8590C';
export const COLOR_DESTINO = '#2F6FEB';

const CABEZA = 34;
const NUCLEO = 24;
const PUNTA_ALTO = 9;
const PUNTA_SOLAPE = 3;
const ALTO = CABEZA - PUNTA_SOLAPE + PUNTA_ALTO;
// Ancho del contenedor de la etiqueta: el pin mide CABEZA, asi que sobra a cada
// lado para que un nombre largo quede centrado sobre el pin.
const MARGEN_ETIQUETA = 100;

type Pantalla = { x: number; y: number };

function Forma({ color, etiqueta }: { color: string; etiqueta?: string }) {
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
      <View style={styles.cabeza}>
        <View style={[styles.nucleo, { backgroundColor: color }]} />
      </View>
      <View style={[styles.punta, { borderTopColor: color }]} />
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
  color,
  etiqueta,
}: {
  color: string;
  etiqueta?: string;
}) {
  return (
    <View style={styles.centro} pointerEvents="none">
      {/* Subimos medio alto del pin para que la punta, y no el medio del
          dibujo, caiga justo en el centro del mapa. */}
      <View style={{ transform: [{ translateY: -ALTO / 2 }] }}>
        <Forma color={color} etiqueta={etiqueta} />
      </View>
    </View>
  );
}

/**
 * Pin anclado a una coordenada del mapa, ya proyectada a pantalla con
 * mapRef.project() (en dp, la misma unidad que left y top). La punta queda
 * sobre la coordenada.
 */
export function PinAnclado({
  color,
  posicion,
}: {
  color: string;
  posicion: Pantalla;
}) {
  return (
    <View
      pointerEvents="none"
      style={[
        styles.anclado,
        { left: posicion.x - CABEZA / 2, top: posicion.y - ALTO },
      ]}
    >
      <Forma color={color} />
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
    width: CABEZA,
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
    maxWidth: CABEZA + MARGEN_ETIQUETA * 2,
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
  cabeza: {
    width: CABEZA,
    height: CABEZA,
    borderRadius: CABEZA / 2,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
  },
  nucleo: {
    width: NUCLEO,
    height: NUCLEO,
    borderRadius: NUCLEO / 2,
  },
  punta: {
    marginTop: -PUNTA_SOLAPE,
    borderLeftWidth: 5,
    borderRightWidth: 5,
    borderTopWidth: PUNTA_ALTO,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
  },
});
