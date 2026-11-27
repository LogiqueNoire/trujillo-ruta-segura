# Welcome to your Expo app 👋

This is an [Expo](https://expo.dev) project created with [`create-expo-app`](https://www.npmjs.com/package/create-expo-app).

## Get started

1. Install dependencies

   ```bash
   npm install
   ```

2. Start the app

   ```bash
   npx expo start
   ```

In the output, you'll find options to open the app in a

- [development build](https://docs.expo.dev/develop/development-builds/introduction/)
- [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/)
- [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/)
- [Expo Go](https://expo.dev/go), a limited sandbox for trying out app development with Expo

You can start developing by editing the files inside the **app** directory. This project uses [file-based routing](https://docs.expo.dev/router/introduction).

## Get a fresh project

When you're ready, run:

```bash
npm run reset-project
```

This command will move the starter code to the **app-example** directory and create a blank **app** directory where you can start developing.

## Development Build (debug)

```bash
npx expo prebuild --clean
```

Solo cuando cambias algo que requiere recompilar la app nativa

```bash
npx expo run:android
```

```bash
adb reverse tcp:8081 tcp:8081
npx expo start --dev-client --localhost
```

## Generar APK para instalar en el celular (release)

No requiere cuenta de Expo ni dispositivo conectado. El APK queda en `android/app/build/outputs/apk/release/app-release.apk`.

> **Importante:** la ruta del proyecto debe ser **corta**. Windows limita las rutas a 260 caracteres, y CMake/ninja repite dentro de `.cxx` la ruta completa del código fuente de `react-native-reanimated`, así que compilando desde una ruta larga (por ejemplo `C:\Users\<usuario>\workspace\trujillo-rutas-seguras\trujillo-expo`) el build falla con `ninja: error: manifest 'build.ninja' still dirty after 100 tries` (CMake se reconfigura sin parar). Los espacios en la ruta lo empeoran, pero quitarlos no basta. **Compila siempre desde una copia corta, `C:\trs`** (pasos abajo); activar `LongPathsEnabled` en Windows no es fiable con el ninja de Android.

`npx expo run:android --variant release` no sirve aquí: además de compilar intenta instalar en un dispositivo y falla si no hay uno conectado.

```powershell
npx expo prebuild --platform android --no-install
```

Copiar el proyecto a `C:\trs` (PowerShell):

```powershell
$src = "C:\Users\leand\workspace\trujillo-rutas-seguras\trujillo-expo"
robocopy $src "C:\trs" /E /NFL /NDL /NJH /NJS /NP /XD "$src\.git" "$src\android\build" "$src\android\app\build" "$src\android\.gradle" ".cxx" /XF "*.apk"
```

Compilar (solo arm64, ~65 MB; sirve para casi cualquier celular reciente):

```powershell
cd C:\trs\android
.\gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a
```

Para un APK que funcione en todas las arquitecturas (~158 MB), omitir `-PreactNativeArchitectures`:

```powershell
.\gradlew assembleRelease
```

Pasar el APK al celular (USB, Drive, WhatsApp), abrirlo y permitir "instalar apps de orígenes desconocidos". El build release se firma con la keystore de debug: sirve para instalar, no para publicar en Play Store.

Si cambias la carpeta de lugar o le cambias el nombre, o la copias desde otro disco, pueden quedar cachés obsoletas que también rompen el build: las cachés de CMake (`.cxx`) guardan rutas absolutas de la ubicación anterior. Bórralas y compila de nuevo (en PowerShell; `robocopy` contra una carpeta vacía borra también las rutas de más de 260 caracteres, donde `Remove-Item` falla):

```powershell
cd android; .\gradlew --stop; cd ..
$vacio = Join-Path $env:TEMP 'vacio'; New-Item -ItemType Directory -Force $vacio | Out-Null
Get-ChildItem android, node_modules -Directory -Recurse -Depth 4 -Force -Filter .cxx | ForEach-Object {
  robocopy $vacio $_.FullName /MIR /NFL /NDL /NJH /NJS /NP | Out-Null
  Remove-Item -Recurse -Force -LiteralPath $_.FullName
}
```

Si cambias el código y compilas desde una copia (`C:\trs`), vuelve a correr el `robocopy` antes de compilar. Si cambias dependencias nativas, ejecuta antes `npx expo prebuild --clean` en el proyecto original.

### Alternativa: EAS (nube, requiere cuenta de Expo)

```bash
npx eas-cli login
npx eas-cli build --platform android --profile preview
```

## Buscador de destinos

El buscador funciona sin internet con un índice generado del mismo mapa offline (`assets/maps/trujillo.mbtiles`): calles, avenidas, lugares y zonas con nombre, en `src/data/lugares.json`. Si cambias el mbtiles, o la lista de destinos principales dentro del script, regénéralo:

```bash
python scripts/generar-lugares.py
```

La barra «¿A dónde deseas ir?» abre un panel con los campos **De** y **A**; cada resultado muestra su distancia desde el punto de salida. El nombre sobre el pin sale de las etiquetas de calles del propio mapa (sin internet); el índice no tiene numeración de predios, así que no se muestra el número de puerta.

La capa de delitos también está empaquetada para funcionar sin conexión. Para actualizar `src/data/delitos.json` desde `back/datos/delitos_limpios.csv`, ejecuta desde la raíz de este proyecto:

```bash
python scripts/generar-delitos.py
```

El cálculo de rutas sí requiere conexión con el servidor.
