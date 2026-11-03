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
        paddingBottom: 16,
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

    // Tarjeta de confirmacion sobre el mapa.
    tarjeta: {
        paddingBottom: 16,
    },
    puntos: {
        gap: 4,
    },
    punto: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingVertical: 8,
        paddingHorizontal: 12,
        borderRadius: 12,
        backgroundColor: '#F0F1F4',
    },
    puntoTextos: {
        flex: 1,
    },
    puntoEtiqueta: {
        fontSize: 11,
        fontWeight: '700',
        color: '#60646C',
    },
    puntoNombre: {
        fontSize: 14,
        fontWeight: '700',
        color: '#1A1A1A',
    },
    puntoCambiar: {
        fontSize: 12,
        fontWeight: '700',
        color: '#2F6FEB',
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
    errorTexto: {
        fontSize: 13,
        color: '#C62828',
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