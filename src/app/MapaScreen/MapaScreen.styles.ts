import { StyleSheet } from "react-native";
export const styles = StyleSheet.create({
    container: {
        flex: 1,
    },

    map: {
        flex: 1,
    },

    // Boton (icono) de establecer el punto de destino, abajo a la derecha.
    botonDestino: {
        position: 'absolute',
        right: 16,
        bottom: 32,
        width: 56,
        height: 56,
        borderRadius: 28,
        backgroundColor: '#FFFFFF',
        alignItems: 'center',
        justifyContent: 'center',
        elevation: 8,
    },

    // Franja superior con el aviso de GPS y el boton de usar la ubicacion. No
    // bloquea el mapa: solo sus hijos reciben toques.
    barraSuperior: {
        position: 'absolute',
        left: 0,
        right: 0,
        top: 0,
        padding: 16,
        gap: 8,
        alignItems: 'flex-start',
    },
    botonUbicacion: {
        paddingVertical: 10,
        paddingHorizontal: 16,
        borderRadius: 20,
        backgroundColor: '#FFFFFF',
        elevation: 6,
    },
    botonUbicacionTexto: {
        fontWeight: '600',
        color: '#1A1A1A',
    },
    avisoGpsCaja: {
        alignSelf: 'stretch',
        backgroundColor: '#FFFFFF',
        borderRadius: 12,
        padding: 12,
        gap: 8,
        elevation: 6,
    },
    avisoGpsTexto: {
        fontSize: 13,
        color: '#1A1A1A',
    },
    avisoGpsBoton: {
        alignSelf: 'flex-start',
        paddingVertical: 8,
        paddingHorizontal: 14,
        borderRadius: 10,
        backgroundColor: '#33B5E5',
    },
    avisoGpsBotonTexto: {
        fontWeight: '600',
        color: '#FFFFFF',
    },

    // Tarjeta de confirmacion sobre el mapa.
    tarjeta: {
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        padding: 16,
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