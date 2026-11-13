import { Fragment, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { IconoAtras } from './Iconos';
import { styles } from './CuestionariosScreen.styles';

type Cuestionario = {
  id: string;
  titulo: string;
  objetivo: string;
  dimensiones?: { indice: number; titulo: string }[];
  items: string[];
};

const CUESTIONARIOS: Cuestionario[] = [
  {
    id: 'usabilidad',
    titulo: 'Escala de usabilidad del sistema',
    objetivo:
      'El propósito es evaluar la usabilidad de la aplicación móvil',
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
  },
  {
    id: 'percepcion-inseguridad',
    titulo: 'Percepción de inseguridad en el vecindario',
    objetivo:
      'El propósito es identificar el nivel de percepción de inseguridad en el vecindario',
    dimensiones: [
      { indice: 0, titulo: 'Miedo emocional al delito' },
      { indice: 4, titulo: 'Frecuencia del miedo' },
      { indice: 6, titulo: 'Magnitud del miedo' },
    ],
    items: [
      'Siento miedo de ser víctima de un delito en mi vecindario.',
      'Me preocupa mi seguridad al moverme por mi vecindario.',
      'Siento temor cuando camino solo(a) por mi vecindario.',
      'Me siento inseguro(a) cuando camino solo(a) por la noche en mi vecindario.',
      'Frecuentemente siento miedo de ser víctima de un delito en mi vecindario.',
      'Con frecuencia me preocupa la delincuencia en mi vecindario.',
      'El miedo que siento por la delincuencia en mi vecindario es alto.',
      'La posibilidad de ser víctima de un delito me genera mucho temor.',
      'Me siento vulnerable a la inseguridad de mi vecindario.',
      'La inseguridad en mi vecindario influye en mis decisiones diarias de movilidad.',
    ],
  },
  {
    id: 'conocimiento-crimen',
    titulo: 'Nivel de conocimiento sobre el crimen',
    objetivo:
      'El propósito es identificar el nivel de conocimiento sobre el crimen',
    dimensiones: [
      { indice: 0, titulo: 'Conocimiento sobre zonas' },
      { indice: 5, titulo: 'Conocimiento sobre rutas' },
    ],
    items: [
      'Conozco los delitos frecuentes que se dan en mi zona.',
      'Conozco cuáles son las zonas seguras en mi ciudad.',
      'Conozco los horarios donde se cometen más delitos en mi zona.',
      'Conozco las zonas de mi ciudad que presentan mayor riesgo de delincuencia.',
      'Conozco cómo varía el nivel de seguridad entre las distintas zonas de mi ciudad.',
      'Conozco cuáles son las rutas seguras en mi ciudad.',
      'Conozco si han ocurrido delitos por mis rutas frecuentes.',
      'Conozco rutas alternativas para evitar zonas de riesgo.',
      'Conozco qué rutas son más seguras según el horario del día.',
      'Conozco el nivel de seguridad de las rutas que utilizo con frecuencia.',
    ],
  },
  {
    id: 'seguridad-espacios-publicos',
    titulo: 'Sensación de seguridad en espacios públicos',
    objetivo:
      'El propósito es identificar la sensación de seguridad en espacios públicos',
    dimensiones: [
      { indice: 0, titulo: 'Seguridad durante el desplazamiento' },
      { indice: 5, titulo: 'Confianza en el entorno' },
    ],
    items: [
      'Me siento seguro(a) al desplazarme por las rutas que utilizo con frecuencia.',
      'Me siento seguro(a) al caminar por calles y avenidas de uso público.',
      'Me siento seguro(a) cuando camino solo(a) durante la noche.',
      'Me siento seguro(a) cuando camino por espacios públicos de mi ciudad.',
      'Me siento tranquilo(a) al transitar por calles poco concurridas.',
      'Siento confianza al utilizar parques, plazas y avenidas de mi ciudad.',
      'Puedo desplazarme por la ciudad sin preocuparme constantemente por mi seguridad.',
      'Considero que los espacios públicos que frecuento son seguros.',
      'Considero que es poco probable ser víctima de un delito en espacios públicos.',
      'En general, me siento protegido(a) cuando utilizo espacios públicos.',
    ],
  },
];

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

  const cuestionario =
    CUESTIONARIOS.find((item) => item.id === seleccionadoId) ?? null;
  const completadas = valoraciones.filter((valor) => valor !== null).length;

  const volverALista = () => {
    setSeleccionadoId(null);
    setValoraciones([]);
  };

  const cerrar = () => {
    volverALista();
    onCerrar();
  };

  const seleccionar = (id: string) => {
    setSeleccionadoId(id);
    setValoraciones(Array(10).fill(null));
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
                {cuestionario.objetivo}. La información es confidencial y se
                utilizará con fines académicos para optar el título de Ingeniero
                de Computación y Sistemas de la Universidad Privada Antenor
                Orrego. No solicitamos datos personales. Marca una respuesta por
                afirmación.
              </Text>
              <Text style={styles.progreso}>
                {completadas} de {cuestionario.items.length} afirmaciones respondidas
              </Text>
              <Text style={styles.leyenda}>
                1 Totalmente en desacuerdo · 2 En desacuerdo · 3 Neutral · 4 De
                acuerdo · 5 Totalmente de acuerdo
              </Text>

              {cuestionario.items.map((item, indice) => {
                const dimension = cuestionario.dimensiones?.find(
                  (grupo) => grupo.indice === indice,
                );
                return (
                  <Fragment key={`${cuestionario.id}-${indice}`}>
                    {dimension && (
                      <Text style={styles.dimensionTitulo}>
                        {dimension.titulo}
                      </Text>
                    )}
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
            </ScrollView>

            <View style={styles.pie}>
              <Pressable
                style={[styles.botonEnviar, styles.botonEnviarDesactivado]}
                disabled
                accessibilityRole="button"
                accessibilityLabel="Enviar respuesta"
                accessibilityState={{ disabled: true }}
              >
                <Text style={styles.botonEnviarTexto}>Enviar respuesta</Text>
              </Pressable>
              <Text style={styles.ayudaEnviar}>
                El envío está desactivado. Las respuestas no se guardan ni se
                envían.
              </Text>
            </View>
          </>
        ) : (
          <ScrollView
            style={styles.contenido}
            contentContainerStyle={styles.contenidoInterior}
          >
            <Text style={styles.tituloCuestionario}>Responder cuestionarios</Text>
            <Text style={styles.instrucciones}>
              Puedes completar los cuestionarios, pero las respuestas no se
              guardan ni se envían porque el envío está desactivado.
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
