import { useEffect, useMemo, useState } from 'react';
import {
  BackHandler,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  buscarLugares,
  destinosPrincipales,
  ETIQUETA_TIPO,
  type Lugar,
} from '@/utils/buscar';
import { distanciaM, formatearDistancia, type Punto } from '@/utils/geo';
import {
  IconoAtras,
  IconoLugar,
  IconoLupa,
  PinMini,
  type TipoPin,
} from './Iconos';

export type Campo = 'de' | 'a';

type Props = {
  campoInicial: Campo;
  /** Nombre de la salida actual, que se muestra en el campo De. */
  textoDe: string;
  /** Nombre del destino actual, si ya hay uno. */
  textoA: string;
  /** Punto de salida, desde donde se miden las distancias del campo A. */
  origen: Punto;
  ubicacion: Punto | null;
  recientes: Lugar[];
  onElegir: (campo: Campo, lugar: Lugar) => void;
  onSeleccionarEnMapa: (campo: Campo) => void;
  onMiUbicacion: () => void;
  onCerrar: () => void;
};

// Panel de busqueda (RF-004): dos campos, De (salida) y A (destino), y debajo
// las sugerencias con su distancia. Con el campo vacio ofrece los atajos, los
// destinos recientes y los principales de la ciudad. Solo ofrece sitios dentro
// del mapa de Trujillo.
export function PanelBusqueda({
  campoInicial,
  textoDe,
  textoA,
  origen,
  ubicacion,
  recientes,
  onElegir,
  onSeleccionarEnMapa,
  onMiUbicacion,
  onCerrar,
}: Props) {
  const insets = useSafeAreaInsets();
  const [activo, setActivo] = useState<Campo>(campoInicial);
  const [textos, setTextos] = useState({ de: textoDe, a: textoA });
  // Mientras el usuario no escriba en un campo, su texto es el nombre que ya
  // tenia (por ejemplo "Mi ubicación") y no una busqueda.
  const [escrito, setEscrito] = useState({ de: false, a: false });

  // El boton Atras del telefono cierra el panel y no la app.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onCerrar();
      return true;
    });
    return () => sub.remove();
  }, [onCerrar]);

  const consulta = escrito[activo] ? textos[activo] : '';
  const escribiendo = consulta.trim().length > 0;
  const resultados = useMemo(
    () => (escribiendo ? buscarLugares(consulta, 12) : []),
    [consulta, escribiendo],
  );
  // En A importa que tan lejos queda del punto de salida; en De, de donde esta
  // el usuario.
  const referencia = activo === 'a' ? origen : (ubicacion ?? origen);

  const escribir = (campo: Campo, texto: string) => {
    setTextos((t) => ({ ...t, [campo]: texto }));
    setEscrito((e) => ({ ...e, [campo]: true }));
  };

  return (
    <View style={[styles.panel, { paddingTop: insets.top + 8 }]}>
      <View style={styles.cabecera}>
        <Pressable
          onPress={onCerrar}
          hitSlop={12}
          style={styles.atras}
          accessibilityRole="button"
          accessibilityLabel="Volver al mapa"
        >
          <IconoAtras />
        </Pressable>
        <Text style={styles.titulo}>¿A dónde deseas ir?</Text>
      </View>

      <View style={styles.campos}>
        <CampoBusqueda
          valor={textos.de}
          activo={activo === 'de'}
          placeholder="Punto de salida"
          tipo="salida"
          autoFocus={campoInicial === 'de'}
          onFocus={() => setActivo('de')}
          onChangeText={(t) => escribir('de', t)}
          onSeleccionarEnMapa={() => {
            Keyboard.dismiss();
            onSeleccionarEnMapa('de');
          }}
        />
        <CampoBusqueda
          valor={textos.a}
          activo={activo === 'a'}
          placeholder="Punto de destino"
          tipo="destino"
          autoFocus={campoInicial === 'a'}
          onFocus={() => setActivo('a')}
          onChangeText={(t) => escribir('a', t)}
          onSeleccionarEnMapa={() => {
            Keyboard.dismiss();
            onSeleccionarEnMapa('a');
          }}
        />
      </View>

      <ScrollView
        style={styles.lista}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        {escribiendo ? (
          resultados.length ? (
            resultados.map((l) => (
              <FilaLugar
                key={`${l.t}-${l.n}`}
                lugar={l}
                referencia={referencia}
                onPress={() => onElegir(activo, l)}
              />
            ))
          ) : (
            <View style={styles.vacio}>
              <Text style={styles.vacioTitulo}>Sin resultados en Trujillo</Text>
              <Text style={styles.vacioTexto}>
                Prueba con otra calle, avenida o lugar conocido.
              </Text>
            </View>
          )
        ) : (
          <>
            {activo === 'de' && ubicacion ? (
              <Fila
                icono={<IconoLugar color="#33B5E5" />}
                titulo="Mi ubicación"
                subtitulo="Usar el GPS como punto de salida"
                onPress={onMiUbicacion}
              />
            ) : null}
            {recientes.length ? (
              <>
                <Text style={styles.seccion}>Recientes</Text>
                {recientes.map((l) => (
                  <FilaLugar
                    key={`r-${l.t}-${l.n}`}
                    lugar={l}
                    referencia={referencia}
                    onPress={() => onElegir(activo, l)}
                  />
                ))}
              </>
            ) : null}

            <Text style={styles.seccion}>Destinos principales</Text>
            {destinosPrincipales().map((l) => (
              <FilaLugar
                key={`p-${l.t}-${l.n}`}
                lugar={l}
                referencia={referencia}
                onPress={() => onElegir(activo, l)}
              />
            ))}
          </>
        )}
      </ScrollView>
    </View>
  );
}

function CampoBusqueda({
  valor,
  activo,
  placeholder,
  tipo,
  autoFocus,
  onFocus,
  onChangeText,
  onSeleccionarEnMapa,
}: {
  valor: string;
  activo: boolean;
  placeholder: string;
  tipo: TipoPin;
  autoFocus: boolean;
  onFocus: () => void;
  onChangeText: (t: string) => void;
  onSeleccionarEnMapa: () => void;
}) {
  return (
    <View style={[styles.campo, activo && styles.campoActivo]}>
      <IconoLupa color={activo ? '#2B3039' : '#8A8F98'} size={18} />
      <TextInput
        style={styles.input}
        value={valor}
        onChangeText={onChangeText}
        onFocus={onFocus}
        autoFocus={autoFocus}
        selectTextOnFocus
        placeholder={placeholder}
        placeholderTextColor="#8A8F98"
        autoCorrect={false}
        returnKeyType="search"
        accessibilityLabel={placeholder}
      />
      <Pressable
        style={styles.pinAccion}
        onPress={onSeleccionarEnMapa}
        accessibilityRole="button"
        accessibilityLabel={`Elegir punto de ${tipo === 'salida' ? 'salida' : 'llegada'} en el mapa`}
        hitSlop={4}
      >
        <PinMini tipo={tipo} />
      </Pressable>
    </View>
  );
}

function Fila({
  icono,
  titulo,
  subtitulo,
  derecha,
  onPress,
}: {
  icono: React.ReactNode;
  titulo: string;
  subtitulo: string;
  derecha?: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      style={({ pressed }) => [styles.fila, pressed && styles.filaPresionada]}
      onPress={onPress}
      accessibilityRole="button"
    >
      {icono}
      <View style={styles.filaTextos}>
        <Text style={styles.nombre} numberOfLines={1}>
          {titulo}
        </Text>
        <Text style={styles.subtitulo} numberOfLines={1}>
          {subtitulo}
        </Text>
      </View>
      {derecha ? (
        <Text style={styles.distancia} numberOfLines={1}>
          {derecha}
        </Text>
      ) : null}
    </Pressable>
  );
}

function FilaLugar({
  lugar,
  referencia,
  onPress,
}: {
  lugar: Lugar;
  referencia: Punto;
  onPress: () => void;
}) {
  return (
    <Fila
      icono={<IconoLugar />}
      titulo={lugar.n}
      subtitulo={`${ETIQUETA_TIPO[lugar.t]} · Trujillo`}
      derecha={formatearDistancia(distanciaM(referencia, lugar))}
      onPress={onPress}
    />
  );
}

const styles = StyleSheet.create({
  panel: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: '#FFFFFF',
  },
  cabecera: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  atras: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F0F1F4',
  },
  titulo: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1A1A1A',
  },
  campos: {
    gap: 8,
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  campo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: '#E8EAEE',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  campoActivo: {
    backgroundColor: '#FFFFFF',
    borderColor: '#2B3039',
  },
  input: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 15,
    fontWeight: '600',
    color: '#1A1A1A',
  },
  pinAccion: {
    width: 40,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lista: {
    flex: 1,
    marginTop: 4,
  },
  seccion: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 4,
    fontSize: 12,
    fontWeight: '700',
    color: '#60646C',
  },
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 11,
  },
  filaPresionada: {
    backgroundColor: '#F0F1F4',
  },
  filaTextos: {
    flex: 1,
    gap: 2,
  },
  nombre: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1A1A1A',
  },
  subtitulo: {
    fontSize: 12,
    color: '#60646C',
  },
  distancia: {
    flexShrink: 0,
    fontSize: 12,
    color: '#60646C',
  },
  vacio: {
    padding: 24,
    gap: 4,
    alignItems: 'center',
  },
  vacioTitulo: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1A1A1A',
  },
  vacioTexto: {
    fontSize: 13,
    color: '#60646C',
    textAlign: 'center',
  },
});
