import { StyleSheet, View } from 'react-native';

// Iconos dibujados con Views para no depender de una fuente de iconos: asi se
// ven igual en Android e iOS y funcionan con el mapa offline.

export function IconoLupa({
  color = '#60646C',
  size = 20,
}: {
  color?: string;
  size?: number;
}) {
  const aro = size * 0.68;
  return (
    <View style={{ width: size, height: size }}>
      <View
        style={{
          width: aro,
          height: aro,
          borderRadius: aro / 2,
          borderWidth: 2,
          borderColor: color,
        }}
      />
      <View
        style={{
          position: 'absolute',
          left: size * 0.58,
          top: size * 0.78,
          width: size * 0.42,
          height: 2.5,
          borderRadius: 2,
          backgroundColor: color,
          transform: [{ rotate: '45deg' }],
        }}
      />
    </View>
  );
}

/** Flecha de "ir a mi ubicacion". */
export function IconoNavegar({ color = '#2B3039' }: { color?: string }) {
  return (
    <View
      style={{
        width: 0,
        height: 0,
        borderLeftWidth: 9,
        borderRightWidth: 9,
        borderBottomWidth: 22,
        borderLeftColor: 'transparent',
        borderRightColor: 'transparent',
        borderBottomColor: color,
        transform: [{ rotate: '35deg' }],
      }}
    />
  );
}

export function IconoAtras({ color = '#2B3039' }: { color?: string }) {
  return (
    <View
      style={{
        width: 12,
        height: 12,
        borderLeftWidth: 2.5,
        borderBottomWidth: 2.5,
        borderColor: color,
        borderRadius: 1,
        transform: [{ rotate: '45deg' }, { translateX: 2 }, { translateY: -2 }],
      }}
    />
  );
}

/** Pin pequeno de color, para los campos De y A. */
export function PinMini({ color }: { color: string }) {
  return (
    <View style={styles.pinMini}>
      <View style={[styles.pinMiniCabeza, { backgroundColor: color }]}>
        <View style={styles.pinMiniNucleo} />
      </View>
      <View style={[styles.pinMiniPunta, { borderTopColor: color }]} />
    </View>
  );
}

/** Marcador gris de los resultados de busqueda. */
export function IconoLugar({ color = '#9AA0A6' }: { color?: string }) {
  return (
    <View style={styles.lugar}>
      <View style={[styles.lugarCirculo, { backgroundColor: color }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  pinMini: {
    width: 20,
    height: 26,
    alignItems: 'center',
  },
  pinMiniCabeza: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinMiniNucleo: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  pinMiniPunta: {
    marginTop: -2,
    borderLeftWidth: 4,
    borderRightWidth: 4,
    borderTopWidth: 6,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
  },
  lugar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#ECEDF0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lugarCirculo: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
});
