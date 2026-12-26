# Matriz de pruebas de requisitos funcionales

Ejecutar las pruebas automáticas desde `trujillo-expo`:

```powershell
pnpm test -- --ci
```

## Cobertura RF-001 a RF-009

| Requisito | Criterios incluidos y evidencia | Validación pendiente |
|---|---|---|
| RF-001 Mapa | Tiles y glifos locales, vías y etiquetas, centro de Trujillo, límites de cámara/zoom y estilos base: `rf-contracts-test.ts`, `rf-001-007-008-009-mapa-test.tsx`. | Revisar visualmente el mapa, zoom/paneo y rotación en teléfono. La app no muestra un control explícito para restablecer la orientación. |
| RF-002 Ubicación | Solicitud de permiso al iniciar, continuar sin permiso/GPS, intervalo de 5 s, coordenadas y punto celeste: `rf-002-ubicacion-test.tsx`, `rf-001-007-008-009-mapa-test.tsx`. | Confirmar permiso, GPS apagado/encendido y refresco con ubicación real en Android. |
| RF-003 Salida | Centro predeterminado, centrado de cámara con GPS válido, GPS fuera de Trujillo ignorado, límites de cámara y pin fijo: pruebas RF-001/002 y `rf-003-pin-test.tsx`. | Probar arrastre, botón “Ir a mi ubicación” y separación visual entre salida y ubicación actual en el teléfono. |
| RF-004 Destino | Destinos principales, sugerencias mientras se escribe, destinos recientes, guardar selección y filtrar resultados fuera de Trujillo: `rf-004-busqueda-test.tsx`, `rf-001-007-008-009-mapa-test.tsx`, `buscar-test.ts`. | Comprobar el flujo visual completo y la selección moviendo el mapa en el dispositivo. |
| RF-005 Ruta segura | Una petición con ambos modos, hora local por defecto, botón deshabilitado durante el cálculo, doble toque y mensaje cuando falla la conexión: `rf-005-api-ruta-test.ts`, `rf-001-007-008-009-mapa-test.tsx`. | Medir cuánto tarda el aviso usando una conexión real sin internet; Jest simula el rechazo de red. |
| RF-006 Alternativas | Presentar ruta corta cuando existe, ocultarla si falta, y aplicar los umbrales de 5 % o 50 m para “Prácticamente igual”: `rf-contracts-test.ts`, `rf-001-007-008-009-mapa-test.tsx`. | Confirmar visualmente la comparación de ambas líneas sobre el mapa. |
| RF-007 Calor | Activar capa, elegir vista de calor, filtrar por turno, año y mes, datos locales y límites geográficos ampliados solo al explorar delitos: `rf-001-007-008-009-mapa-test.tsx`, `rf-contracts-test.ts`. | Medir orden visual y latencia (<500 ms; carga <1 s) en teléfono. **Brecha detectada:** `src/data/delitos.json` pesa 9.199.366 bytes, supera 1 MB y contiene puntos, no una cuadrícula agregada. |
| RF-008 Estilos (2) | Prueba selector claro/oscuro, conserva fuentes/tiles locales y comprueba contraste de etiquetas: `rf-001-007-008-009-mapa-test.tsx`, `rf-contracts-test.ts`. | Medir cambio (<1 s), ausencia de parpadeo y revisar miniaturas en teléfono; el selector actual usa iconos. |
| RF-009 Detalle | Tocar un delito, normalizar tipo, fecha en español y omitir modalidad/vía faltantes: `rf-001-007-008-009-mapa-test.tsx`, `rf-contracts-test.ts`. | Revisar el diseño final del cuadro en teléfono. |

Las pruebas unitarias simulan MapLibre y GPS. Por eso verifican las propiedades y decisiones de la app, pero no reemplazan las comprobaciones de interacción y rendimiento en un dispositivo real.
