import { Fragment, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { enviarRespuestasUsabilidad } from '@/api/rutasegura';
import { IconoAtras } from './Iconos';
import { styles } from './CuestionariosScreen.styles';

type Cuestionario = {
  id: string;
  titulo: string;
  objetivo: string;
  items: string[];
};

const CUESTIONARIO_USABILIDAD: Cuestionario = {
  id: 'usabilidad',
  titulo: 'Escala de usabilidad del sistema',
  objetivo: 'Evaluar la usabilidad de la aplicación móvil',
  items: [
    'Creo que me gustaría utilizar este sistema con frecuencia.',
    'Encontré el sistema innecesariamente complejo.',
    'Me pareció que el sistema era fácil de usar.',
    'Creo que necesitaría el apoyo de una persona técnica para poder utilizar este sistema.',
    'Comprobé que las diversas funciones de este sistema estaban bien integradas.',
    'Me pareció que había demasiada inconsistencia en este sistema.',
    'Imagino que la mayoría de las personas aprenderían a utilizar este sistema muy rápidamente.',
    'El sistema me resultó muy engorroso de usar.',
    'Me sentí muy seguro al utilizar el sistema.',
    'Necesité aprender muchas cosas antes de poder empezar a utilizar este sistema.',
  ],
};

const VERSION_CONSENTIMIENTO = '2026-11-27-v2';
const CUESTIONARIOS = [CUESTIONARIO_USABILIDAD];

type EstadoEnvio = {
  tipo: 'exito' | 'error';
  mensaje: string;
};

const OPCIONES = [
  'Totalmente en desacuerdo',
  'En desacuerdo',
  'Neutral',
  'De acuerdo',
  'Totalmente de acuerdo',
];

export function CuestionariosScreen({
  visible,
  onCerrar,
}: {
  visible: boolean;
  onCerrar: () => void;
}) {
  const [seleccionadoId, setSeleccionadoId] = useState<string | null>(null);
  const [valoraciones, setValoraciones] = useState<(number | null)[]>([]);
  const [nombreParticipante, setNombreParticipante] = useState('');
  const [consentimiento, setConsentimiento] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [estadoEnvio, setEstadoEnvio] = useState<EstadoEnvio | null>(null);

  const cuestionario =
    CUESTIONARIOS.find((item) => item.id === seleccionadoId) ?? null;
  const completadas = valoraciones.filter((valor) => valor !== null).length;
  const respuestas = valoraciones.every(
    (valor): valor is number => valor !== null,
  )
    ? valoraciones
    : null;
  const puedeEnviar =
    respuestas !== null &&
    nombreParticipante.trim().length > 0 &&
    consentimiento &&
    !enviando &&
    estadoEnvio?.tipo !== 'exito';

  const volverALista = () => {
    if (enviando) return;
    setSeleccionadoId(null);
    setValoraciones([]);
    setNombreParticipante('');
    setConsentimiento(false);
    setEstadoEnvio(null);
  };

  const cerrar = () => {
    if (enviando) return;
    volverALista();
    onCerrar();
  };

  const seleccionar = (id: string) => {
    setSeleccionadoId(id);
    setValoraciones(Array(10).fill(null));
    setNombreParticipante('');
    setConsentimiento(false);
    setEstadoEnvio(null);
  };

  const enviar = async () => {
    if (!puedeEnviar || !respuestas) return;
    setEnviando(true);
    setEstadoEnvio(null);
    try {
      await enviarRespuestasUsabilidad(
        nombreParticipante.trim(),
        respuestas,
        VERSION_CONSENTIMIENTO,
      );
      setEstadoEnvio({
        tipo: 'exito',
        mensaje: 'Respuestas enviadas. Gracias por participar.',
      });
    } catch (error) {
      console.error('[cuestionarios] no se pudieron enviar las respuestas', error);
      const motivo =
        error instanceof Error ? error.message : 'Error desconocido.';
      setEstadoEnvio({
        tipo: 'error',
        mensaje: motivo.startsWith('No se pudieron enviar las respuestas')
          ? motivo
          : `No se pudieron enviar las respuestas. ${motivo}`,
      });
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={cerrar}
    >
      <SafeAreaView style={styles.pantalla} edges={['top', 'bottom']}>
        <View style={styles.cabecera}>
          {cuestionario ? (
            <Pressable
              style={styles.botonAtras}
              onPress={volverALista}
              accessibilityRole="button"
              accessibilityLabel="Volver a la lista de cuestionarios"
            >
              <IconoAtras />
            </Pressable>
          ) : (
            <View style={styles.espaciadorCabecera} />
          )}
          <Text style={styles.tituloCabecera}>
            {cuestionario ? 'Cuestionario' : 'Cuestionarios'}
          </Text>
          <Pressable
            style={styles.botonCerrar}
            onPress={cerrar}
            accessibilityRole="button"
            accessibilityLabel="Cerrar cuestionarios"
          >
            <Text style={styles.cerrarTexto}>×</Text>
          </Pressable>
        </View>

        {cuestionario ? (
          <>
            <ScrollView
              style={styles.contenido}
              contentContainerStyle={styles.contenidoInterior}
              keyboardShouldPersistTaps="handled"
            >
              <Text style={styles.tituloCuestionario}>{cuestionario.titulo}</Text>
              <Text style={styles.instrucciones}>
                {cuestionario.objetivo}. Marca una respuesta por afirmación.
              </Text>
              <View style={styles.campoNombre}>
                <Text style={styles.etiquetaNombre}>Nombre completo</Text>
                <TextInput
                  style={styles.inputNombre}
                  value={nombreParticipante}
                  onChangeText={(nombre) => {
                    setNombreParticipante(nombre);
                    setEstadoEnvio(null);
                    setConsentimiento(false);
                  }}
                  placeholder="Escribe tu nombre"
                  placeholderTextColor="#8A8F98"
                  autoCapitalize="words"
                  autoCorrect={false}
                  maxLength={100}
                  accessibilityLabel="Nombre completo, obligatorio"
                />
              </View>
              <Text style={styles.progreso}>
                {completadas} de {cuestionario.items.length} afirmaciones respondidas
              </Text>
              <Text style={styles.leyenda}>
                1 Totalmente en desacuerdo · 2 En desacuerdo · 3 Neutral · 4 De
                acuerdo · 5 Totalmente de acuerdo
              </Text>

              {cuestionario.items.map((item, indice) => {
                return (
                  <Fragment key={`${cuestionario.id}-${indice}`}>
                    <View style={styles.tarjetaItem}>
                      <Text style={styles.textoItem}>
                        {indice + 1}. {item}
                      </Text>
                      <View style={styles.opciones}>
                        {OPCIONES.map((opcion, opcionIndice) => {
                          const valor = opcionIndice + 1;
                          const activo = valoraciones[indice] === valor;
                          return (
                            <Pressable
                              key={valor}
                              style={[
                                styles.opcion,
                                activo && styles.opcionActiva,
                              ]}
                              onPress={() => {
                                setValoraciones((anteriores) =>
                                  anteriores.map((actual, i) =>
                                    i === indice ? valor : actual,
                                  ),
                                );
                                setEstadoEnvio(null);
                              }}
                              accessibilityRole="radio"
                              accessibilityLabel={`${opcion}. Afirmación ${indice + 1}`}
                              accessibilityState={{ checked: activo }}
                            >
                              <Text
                                style={[
                                  styles.opcionTexto,
                                  activo && styles.opcionTextoActiva,
                                ]}
                              >
                                {valor}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>
                  </Fragment>
                );
              })}
              <View style={styles.consentimiento}>
                <Text style={styles.consentimientoTitulo}>
                  Consentimiento informado
                </Text>
                <Text style={styles.consentimientoTexto}>
                  Tu participación es voluntaria. Si aceptas, el nombre que
                  indiques y tus respuestas se enviarán por correo electrónico
                  al responsable y se utilizarán para la tesis para optar el
                  título de Ingeniero de Computación y Sistemas de la
                  Universidad Privada Antenor Orrego y para mejorar la
                  aplicación RutaSegura. El responsable tratará esta
                  información confidencialmente y solo para esos fines. Puedes
                  cerrar el cuestionario antes de enviarlo si no deseas
                  participar.
                </Text>
                <Pressable
                  style={styles.consentimientoFila}
                  onPress={() => {
                    setConsentimiento((aceptado) => !aceptado);
                    setEstadoEnvio(null);
                  }}
                  accessibilityRole="checkbox"
                  accessibilityLabel="Acepto participar y autorizo el uso de mis respuestas para la tesis y la mejora de RutaSegura"
                  accessibilityState={{ checked: consentimiento }}
                >
                  <View
                    style={[
                      styles.consentimientoCasilla,
                      consentimiento && styles.consentimientoCasillaActiva,
                    ]}
                  >
                    {consentimiento ? (
                      <Text style={styles.consentimientoMarca}>✓</Text>
                    ) : null}
                  </View>
                  <Text style={styles.consentimientoTexto}>
                    He leído la información y acepto participar. Autorizo el uso
                    de mis respuestas para los fines descritos.
                  </Text>
                </Pressable>
              </View>
            </ScrollView>

            <View style={styles.pie}>
              <Pressable
                style={[
                  styles.botonEnviar,
                  !puedeEnviar && styles.botonEnviarDesactivado,
                ]}
                onPress={enviar}
                disabled={!puedeEnviar}
                accessibilityRole="button"
                accessibilityLabel={enviando ? 'Enviando respuestas' : 'Enviar respuestas'}
                accessibilityState={{ disabled: !puedeEnviar }}
              >
                <Text style={styles.botonEnviarTexto}>
                  {enviando ? 'Enviando…' : 'Enviar respuestas'}
                </Text>
              </Pressable>
              {estadoEnvio ? (
                <Text
                  style={[
                    styles.estadoEnvio,
                    estadoEnvio.tipo === 'exito'
                      ? styles.estadoEnvioExito
                      : styles.estadoEnvioError,
                  ]}
                  accessibilityRole={estadoEnvio.tipo === 'error' ? 'alert' : 'text'}
                >
                  {estadoEnvio.mensaje}
                </Text>
              ) : null}
            </View>
          </>
        ) : (
          <ScrollView
            style={styles.contenido}
            contentContainerStyle={styles.contenidoInterior}
          >
            <Text style={styles.tituloCuestionario}>Responder cuestionarios</Text>
            <Text style={styles.instrucciones}>
              Por ahora solo está disponible la Escala de usabilidad del
              sistema.
            </Text>
            {CUESTIONARIOS.map((item) => (
              <Pressable
                key={item.id}
                style={styles.tarjetaCuestionario}
                onPress={() => seleccionar(item.id)}
                accessibilityRole="button"
                accessibilityLabel={`Abrir ${item.titulo}`}
              >
                <Text style={styles.nombreCuestionario}>{item.titulo}</Text>
                <Text style={styles.detalleCuestionario}>
                  10 afirmaciones · Escala de 1 a 5
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        )}
      </SafeAreaView>
    </Modal>
  );
}
