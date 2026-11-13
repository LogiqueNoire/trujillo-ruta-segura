import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
  pantalla: {
    flex: 1,
    backgroundColor: '#F6F7F9',
  },
  cabecera: {
    minHeight: 56,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#D9DCE2',
  },
  tituloCabecera: {
    flex: 1,
    textAlign: 'center',
    fontSize: 17,
    fontWeight: '700',
    color: '#2B3039',
  },
  botonAtras: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  espaciadorCabecera: {
    width: 40,
    height: 40,
  },
  botonCerrar: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cerrarTexto: {
    fontSize: 32,
    lineHeight: 36,
    color: '#60646C',
  },
  contenido: {
    flex: 1,
  },
  contenidoInterior: {
    padding: 16,
    paddingBottom: 24,
    gap: 12,
  },
  tituloCuestionario: {
    fontSize: 21,
    lineHeight: 28,
    fontWeight: '800',
    color: '#2B3039',
  },
  instrucciones: {
    fontSize: 14,
    lineHeight: 21,
    color: '#4B5058',
  },
  progreso: {
    marginTop: 4,
    fontSize: 14,
    fontWeight: '700',
    color: '#2B3039',
  },
  leyenda: {
    fontSize: 12,
    lineHeight: 18,
    color: '#60646C',
  },
  dimensionTitulo: {
    marginTop: 6,
    fontSize: 15,
    fontWeight: '800',
    color: '#2F6FEB',
  },
  tarjetaItem: {
    padding: 14,
    gap: 12,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    elevation: 2,
  },
  textoItem: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '600',
    color: '#2B3039',
  },
  opciones: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 6,
  },
  opcion: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#C9CDD4',
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
  },
  opcionActiva: {
    borderColor: '#2F6FEB',
    backgroundColor: '#2F6FEB',
  },
  opcionTexto: {
    fontSize: 16,
    fontWeight: '700',
    color: '#2B3039',
  },
  opcionTextoActiva: {
    color: '#FFFFFF',
  },
  pie: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 12,
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#D9DCE2',
  },
  botonEnviar: {
    minHeight: 50,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    backgroundColor: '#1F9D55',
  },
  botonEnviarDesactivado: {
    backgroundColor: '#9AA0A6',
  },
  botonEnviarTexto: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  ayudaEnviar: {
    textAlign: 'center',
    fontSize: 12,
    color: '#60646C',
  },
  tarjetaCuestionario: {
    padding: 16,
    gap: 6,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    elevation: 2,
  },
  nombreCuestionario: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '700',
    color: '#2B3039',
  },
  detalleCuestionario: {
    fontSize: 13,
    color: '#60646C',
  },
});
