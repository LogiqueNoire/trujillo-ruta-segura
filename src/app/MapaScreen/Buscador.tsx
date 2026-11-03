import { useMemo, useState } from 'react';
import {
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import {
  buscarLugares,
  destinosPrincipales,
  ETIQUETA_TIPO,
  type Lugar,
} from '@/utils/buscar';

type Props = {
  recientes: Lugar[];
  onSeleccionar: (lugar: Lugar) => void;
};

// Buscador de destinos (RF-004). Con el campo vacio ofrece los destinos
// recientes y los principales de la ciudad; al escribir, sugerencias segun lo
// escrito. Solo ofrece sitios dentro del mapa de Trujillo.
export function Buscador({ recientes, onSeleccionar }: Props) {
  const [texto, setTexto] = useState('');
  const [abierto, setAbierto] = useState(false);

  const escribiendo = texto.trim().length > 0;
  const sugerencias = useMemo(
    () => (escribiendo ? buscarLugares(texto) : []),
    [texto, escribiendo],
  );

  const elegir = (lugar: Lugar) => {
    setTexto(lugar.n);
    setAbierto(false);
    Keyboard.dismiss();
    onSeleccionar(lugar);
  };

  const limpiar = () => {
    setTexto('');
    setAbierto(true);
  };

  return (
    <View style={styles.contenedor}>
      <View style={styles.campo}>
        <TextInput
          style={styles.input}
          value={texto}
          onChangeText={(t) => {
            setTexto(t);
            setAbierto(true);
          }}
          onFocus={() => setAbierto(true)}
          placeholder="Buscar destino o dirección"
          placeholderTextColor="#8A8F98"
          autoCorrect={false}
          returnKeyType="search"
          accessibilityLabel="Buscar destino"
        />
        {escribiendo ? (
          <Pressable
            onPress={limpiar}
            hitSlop={8}
            accessibilityLabel="Borrar búsqueda"
          >
            <Text style={styles.borrar}>✕</Text>
          </Pressable>
        ) : null}
      </View>

      {abierto ? (
        <ScrollView
          style={styles.lista}
          keyboardShouldPersistTaps="handled"
          nestedScrollEnabled
        >
          {escribiendo ? (
            sugerencias.length ? (
              sugerencias.map((l) => (
                <Fila key={`${l.t}-${l.n}`} lugar={l} onPress={elegir} />
              ))
            ) : (
              <Text style={styles.vacio}>Sin resultados en Trujillo</Text>
            )
          ) : (
            <>
              {recientes.length ? (
                <>
                  <Text style={styles.seccion}>Recientes</Text>
                  {recientes.map((l) => (
                    <Fila key={`r-${l.t}-${l.n}`} lugar={l} onPress={elegir} />
                  ))}
                </>
              ) : null}
              <Text style={styles.seccion}>Destinos principales</Text>
              {destinosPrincipales().map((l) => (
                <Fila key={`p-${l.t}-${l.n}`} lugar={l} onPress={elegir} />
              ))}
            </>
          )}
        </ScrollView>
      ) : null}
    </View>
  );
}

function Fila({
  lugar,
  onPress,
}: {
  lugar: Lugar;
  onPress: (l: Lugar) => void;
}) {
  return (
    <Pressable style={styles.fila} onPress={() => onPress(lugar)}>
      <Text style={styles.nombre} numberOfLines={1}>
        {lugar.n}
      </Text>
      <Text style={styles.tipo}>{ETIQUETA_TIPO[lugar.t]}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  contenedor: {
    alignSelf: 'stretch',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    elevation: 6,
    overflow: 'hidden',
  },
  campo: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  input: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 15,
    color: '#1A1A1A',
  },
  borrar: {
    fontSize: 16,
    color: '#60646C',
    paddingLeft: 8,
  },
  lista: {
    maxHeight: 280,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#D0D1D6',
  },
  seccion: {
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 4,
    fontSize: 12,
    fontWeight: '600',
    color: '#60646C',
  },
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  nombre: {
    flex: 1,
    fontSize: 14,
    color: '#1A1A1A',
  },
  tipo: {
    fontSize: 12,
    color: '#8A8F98',
  },
  vacio: {
    padding: 12,
    fontSize: 13,
    color: '#60646C',
  },
});
