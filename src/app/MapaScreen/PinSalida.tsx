import { StyleSheet, View } from 'react-native';

const COLOR = '#E8590C';
const CABEZA = 34;
const NUCLEO = 24;
const PUNTA_ALTO = 9;
const PUNTA_SOLAPE = 3;
const ALTO = CABEZA - PUNTA_SOLAPE + PUNTA_ALTO;

// Pin del punto de salida (RF-003). Esta fijo en el centro de la pantalla: el
// mapa se mueve por debajo y el punto de salida es lo que quede bajo la punta.
// Por eso es una View normal y no un marcador del mapa.
export function PinSalida() {
  return (
    <View style={styles.centro} pointerEvents="none">
      {/* Subimos medio alto del pin para que la punta, y no el medio del
          dibujo, caiga justo en el centro del mapa. */}
      <View style={[styles.pin, { transform: [{ translateY: -ALTO / 2 }] }]}>
        <View style={styles.cabeza}>
          <View style={styles.nucleo} />
        </View>
        <View style={styles.punta} />
      </View>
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
  pin: {
    alignItems: 'center',
    height: ALTO,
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
    backgroundColor: COLOR,
  },
  punta: {
    marginTop: -PUNTA_SOLAPE,
    borderLeftWidth: 5,
    borderRightWidth: 5,
    borderTopWidth: PUNTA_ALTO,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: COLOR,
  },
});
