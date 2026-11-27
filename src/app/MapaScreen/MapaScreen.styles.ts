import { StyleSheet } from "react-native";
export const styles = StyleSheet.create({
    container: {
        flex: 1,
    },

    map: {
        flex: 1,
    },

    // Franja superior con el aviso de GPS. No bloquea el mapa: solo sus hijos
    // reciben toques.
    barraSuperior: {
        position: 'absolute',
        left: 0,
        right: 0,
        top: 0,
        paddingHorizontal: 16,
        paddingRight: 72,
        paddingBottom: 16,
        gap: 8,
    },
    // Resumen de salida y destino ya elegidos; tocar una fila la cambia.
    resumen: {
        alignSelf: 'stretch',
        paddingVertical: 6,
        paddingHorizontal: 8,
        borderRadius: 20,
        backgroundColor: '#FFFFFF',
        elevation: 8,
    },
    resumenFila: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingVertical: 8,
        paddingHorizontal: 8,
    },
    resumenNombre: {
        flex: 1,
        fontSize: 15,
        fontWeight: '700',
        color: '#2B3039',
    },
    resumenDestino: {
        flex: 1,
        gap: 2,
    },
    resumenEtiqueta: {
        fontSize: 11,
        fontWeight: '600',
        color: '#60646C',
    },
    // Aviso rojo cuando no hay ubicacion; al pulsarlo se pide el acceso.
    avisoGps: {
        alignSelf: 'stretch',
        alignItems: 'center',
        gap: 2,
        paddingVertical: 12,
        paddingHorizontal: 16,
        borderRadius: 24,
        backgroundColor: '#B00000',
        elevation: 8,
    },
    avisoGpsTitulo: {
        fontSize: 16,
        fontWeight: '800',
        color: '#FFFFFF',
    },
    avisoGpsTexto: {
        fontSize: 13,
        fontWeight: '600',
        color: '#FFFFFF',
    },

    // Zona inferior sobre el mapa: acciones, barra de busqueda o tarjeta. No
    // bloquea el mapa fuera de sus hijos.
    zonaInferior: {
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        paddingHorizontal: 16,
        gap: 12,
    },
    filaAcciones: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    botonConfirmar: {
        flex: 1,
        paddingVertical: 14,
        borderRadius: 28,
        alignItems: 'center',
        backgroundColor: '#E8590C',
        elevation: 8,
    },
    botonConfirmarDestino: {
        paddingVertical: 14,
        borderRadius: 28,
        alignItems: 'center',
        backgroundColor: '#E8590C',
        elevation: 8,
    },
    botonConfirmarTexto: {
        fontSize: 15,
        fontWeight: '700',
        color: '#FFFFFF',
    },
    botonUbicacion: {
        width: 56,
        height: 56,
        borderRadius: 28,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#FFFFFF',
        elevation: 8,
    },
    barraBusqueda: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingHorizontal: 16,
        paddingVertical: 14,
        borderRadius: 28,
        backgroundColor: '#FFFFFF',
        elevation: 8,
    },
    barraBusquedaTexto: {
        fontSize: 15,
        fontWeight: '700',
        color: '#60646C',
    },

    pista: {
        alignSelf: 'center',
        paddingVertical: 6,
        paddingHorizontal: 14,
        borderRadius: 16,
        backgroundColor: 'rgba(43, 48, 57, 0.85)',
    },
    pistaTexto: {
        fontSize: 12,
        fontWeight: '600',
        color: '#FFFFFF',
    },
    botonCalcular: {
        paddingVertical: 16,
        borderRadius: 28,
        alignItems: 'center',
        backgroundColor: '#C98A00',
        elevation: 8,
    },
    botonCalcularOcupado: {
        opacity: 0.8,
    },
    botonCalcularTexto: {
        fontSize: 16,
        fontWeight: '800',
        color: '#FFFFFF',
    },

    menuContenedor: {
        position: 'absolute',
        top: 0,
        right: 16,
        zIndex: 10,
        alignItems: 'flex-end',
    },
    botonMenu: {
        width: 48,
        height: 48,
        borderRadius: 24,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#FFFFFF',
        elevation: 8,
    },
    menuDesplegable: {
        width: 260,
        marginTop: 8,
        paddingVertical: 6,
        borderRadius: 16,
        backgroundColor: '#FFFFFF',
        elevation: 12,
    },
    menuOpcion: {
        minHeight: 52,
        paddingHorizontal: 16,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
    },
    menuOpcionTexto: {
        flex: 1,
        fontSize: 15,
        fontWeight: '600',
        color: '#2B3039',
    },
    menuSeparador: {
        height: 1,
        marginHorizontal: 16,
        backgroundColor: '#E0E1E6',
    },
    menuInterruptor: {
        width: 44,
        height: 26,
        padding: 3,
        borderRadius: 13,
        justifyContent: 'center',
        backgroundColor: '#9AA0A6',
    },
    menuInterruptorActivo: {
        backgroundColor: '#1F9D55',
    },
    menuInterruptorPunto: {
        width: 20,
        height: 20,
        borderRadius: 10,
        backgroundColor: '#FFFFFF',
    },
    menuInterruptorPuntoActivo: {
        alignSelf: 'flex-end',
    },

    // Tarjeta de la ruta calculada sobre el mapa.
    tarjeta: {
        paddingBottom: 16,
    },
    trayecto: {
        fontSize: 13,
        color: '#60646C',
    },
    tarjetaCaja: {
        backgroundColor: '#FFFFFF',
        borderRadius: 16,
        padding: 16,
        gap: 12,
        elevation: 8,
    },
    tarjetaTitulo: {
        fontSize: 16,
        fontWeight: '600',
        color: '#000000',
    },
    tarjetaCoordenadas: {
        fontSize: 13,
        color: '#60646C',
    },
    resumenCaja: {
        display: 'flex',
        gap: 4,
    },
    resumenTexto: {
        fontSize: 14,
        color: '#1A1A1A',
        fontWeight: '500',
    },
    detalleTexto: {
        fontSize: 13,
        color: '#1F9D55',
        fontWeight: '600',
    },
    detalleSecundario: {
        fontSize: 12,
        color: '#60646C',
    },
    acciones: {
        flexDirection: 'row',
        gap: 8,
    },
    botonSecundario: {
        flex: 1,
        paddingVertical: 12,
        borderRadius: 12,
        alignItems: 'center',
        backgroundColor: '#E0E1E6',
    },
    botonPrimario: {
        flex: 1,
        paddingVertical: 12,
        borderRadius: 12,
        alignItems: 'center',
        backgroundColor: '#2F6FEB',
    },
    botonPrimarioListo: {
        backgroundColor: '#1F9D55',
    },
    cargando: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    botonTextoSecundario: {
        fontWeight: '600',
        color: '#000000',
    },
    botonTextoPrimario: {
        fontWeight: '600',
        color: '#FFFFFF',
    },
});