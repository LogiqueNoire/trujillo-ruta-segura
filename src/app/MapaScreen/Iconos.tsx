import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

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

/** Cursor de "ir a mi ubicacion" (assets/cursor-svgrepo-com.svg). */
export function IconoNavegar({
  color = '#2B3039',
  size = 28,
}: {
  color?: string;
  size?: number;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        fill={color}
        d="M20.606,2.081,2.606,9.8A1,1,0,0,0,2.858,11.7l8.258,1.18,1.18,8.258a1,1,0,0,0,1.909.252l7.714-18a1,1,0,0,0-1.313-1.313ZM13.771,17.328l-.781-5.47a1,1,0,0,0-.848-.848l-5.471-.781L19.1,4.9Z"
      />
    </Svg>
  );
}

export function IconoMenu({ color = '#2B3039' }: { color?: string }) {
  return (
    <View style={{ width: 22, height: 18, justifyContent: 'space-between' }}>
      {[0, 1, 2].map((linea) => (
        <View
          key={linea}
          style={{ height: 2.5, borderRadius: 2, backgroundColor: color }}
        />
      ))}
    </View>
  );
}

export function IconoOpcionMenu({
  tipo,
  color = '#2B3039',
}: {
  tipo: 'mapa' | 'luna' | 'sol' | 'delitos' | 'puntos' | 'calor' | 'reloj' | 'formulario' | 'ojo';
  color?: string;
}) {
  const trazos = {
    mapa: 'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2V5zm6-2v16m6-14v16',
    luna: 'M20 15.2A8 8 0 018.8 4 8 8 0 1020 15.2z',
    sol: 'M12 3v2m0 14v2M3 12h2m14 0h2M5.6 5.6L7 7m10 10l1.4 1.4M18.4 5.6L17 7M7 17l-1.4 1.4M16 12a4 4 0 11-8 0 4 4 0 018 0z',
    delitos: 'M12 21s7-5.5 7-11a7 7 0 10-14 0c0 5.5 7 11 7 11zm0-8a3 3 0 100-6 3 3 0 000 6z',
    puntos: 'M5 5h2v2H5zm6 0h2v2h-2zm6 0h2v2h-2zM5 11h2v2H5zm6 0h2v2h-2zm6 0h2v2h-2zM5 17h2v2H5zm6 0h2v2h-2zm6 0h2v2h-2z',
    calor: 'M12 21c4 0 7-3 7-7 0-3-2-5-3-7-1 3-2 3-3 2-1-1-1-3-1-6-4 3-7 7-7 11 0 4 3 7 7 7zm0-3a3 3 0 01-3-3c0-2 2-4 3-5 0 2 3 3 3 5a3 3 0 01-3 3z',
    reloj: 'M12 3a9 9 0 100 18 9 9 0 000-18zm0 4v5l3 2',
    formulario: 'M7 3h10l3 3v15H4V3h3zm2 7h6m-6 4h8m-8 4h6',
    ojo: 'M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6zm10 3a3 3 0 100-6 3 3 0 000 6z',
  };
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24">
      <Path d={trazos[tipo]} stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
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

export type TipoPin = 'salida' | 'destino';

// Colores de assets/pin-svgrepo-com.svg (salida, rojo) y assets/pinfinal.svg
// (destino, azul): el cuerpo y el circulo interior.
const COLORES_PIN: Record<TipoPin, { cuerpo: string; nucleo: string }> = {
  salida: { cuerpo: '#ec5044', nucleo: '#a1362e' },
  destino: { cuerpo: '#45aded', nucleo: '#2e76a3' },
};

// Proporcion del dibujo recortado a su contenido (viewBox 6 1 36 45): la punta
// queda justo en el borde inferior y centrada.
const PIN_PROPORCION = 36 / 45;

/** Pin de salida (rojo) o destino (azul). La punta toca el borde inferior. */
export function PinSvg({ tipo, alto }: { tipo: TipoPin; alto: number }) {
  const { cuerpo, nucleo } = COLORES_PIN[tipo];
  return (
    <Svg width={alto * PIN_PROPORCION} height={alto} viewBox="6 1 36 45">
      <Path
        fill={cuerpo}
        d="M24,1.32c-9.92,0-18,7.8-18,17.38A16.83,16.83,0,0,0,9.57,29.09l12.84,16.8a2,2,0,0,0,3.18,0l12.84-16.8A16.84,16.84,0,0,0,42,18.7C42,9.12,33.92,1.32,24,1.32Z"
      />
      <Path
        fill={nucleo}
        d="M25.37,12.13a7,7,0,1,0,5.5,5.5A7,7,0,0,0,25.37,12.13Z"
      />
    </Svg>
  );
}

/** Pin pequeno para los campos De y A. */
export function PinMini({ tipo }: { tipo: TipoPin }) {
  return <PinSvg tipo={tipo} alto={26} />;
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
