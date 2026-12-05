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

> **Importante:** Windows y CMake/ninja pueden fallar cuando la ruta completa del proyecto es demasiado larga (`ninja: error: manifest 'build.ninja' still dirty after 100 tries`). Esta copia del proyecto está en `C:\trujillo-rutas-seguras\trujillo-expo`, una ruta suficientemente corta para compilar directamente. Si el proyecto se mueve a una ruta más larga y aparece ese error, usa una ubicación corta como `C:\trs`.

`npx expo run:android --variant release` no sirve aquí: además de compilar intenta instalar en un dispositivo y falla si no hay uno conectado.

```powershell
npx expo prebuild --platform android --no-install
```

Compilar desde la carpeta del proyecto (solo arm64, ~65 MB; sirve para casi cualquier celular reciente):

```powershell
cd C:\trujillo-rutas-seguras\trujillo-expo\android
.\gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a
```

Para un APK que funcione en todas las arquitecturas (~158 MB), omitir `-PreactNativeArchitectures`:

```powershell
.\gradlew assembleRelease
```

Pasar el APK al celular (USB, Drive, WhatsApp), abrirlo y permitir "instalar apps de orígenes desconocidos". El build release se firma con la keystore de debug: sirve para instalar, no para publicar en Play Store.

Si cambias la carpeta de lugar o le cambias el nombre, pueden quedar cachés obsoletas que también rompen el build: las cachés de CMake (`.cxx`) guardan rutas absolutas de la ubicación anterior. Bórralas y compila de nuevo (en PowerShell; `robocopy` contra una carpeta vacía borra también las rutas de más de 260 caracteres, donde `Remove-Item` falla):

```powershell
cd android; .\gradlew --stop; cd ..
$vacio = Join-Path $env:TEMP 'vacio'; New-Item -ItemType Directory -Force $vacio | Out-Null
Get-ChildItem android, node_modules -Directory -Recurse -Depth 4 -Force -Filter .cxx | ForEach-Object {
  robocopy $vacio $_.FullName /MIR /NFL /NDL /NJH /NJS /NP | Out-Null
  Remove-Item -Recurse -Force -LiteralPath $_.FullName
}
```

Si cambias dependencias nativas, ejecuta antes `npx expo prebuild --clean` en la raíz del proyecto y luego vuelve a compilar.

## Generar una versión para iOS sin EAS (macOS)

La compilación local de iOS requiere una Mac con Xcode instalado. No se puede generar un `.ipa` localmente desde Windows. En la Mac, desde la raíz del proyecto, ejecuta:

```bash
npx expo prebuild --platform ios
npx expo run:ios --configuration Release --device
```

Esto compila e intenta instalar la app en un iPhone conectado. Para generar un archivo `.ipa` para distribución/ad hoc desde Xcode, abre `ios/trujilloexpo.xcworkspace`, selecciona **Any iOS Device (arm64)** y usa **Product > Archive**; luego distribuye el archivo desde Organizer. La instalación en dispositivos requiere firma con certificados y perfil de aprovisionamiento de Apple.

## Generar una versión para iOS con EAS Build

Desde Windows, EAS compila la app iOS en la nube. Requiere una cuenta de Expo. Para instalarla en un iPhone como build interno, se necesita una cuenta del Apple Developer Program y registrar el dispositivo en el proceso de EAS. Ejecuta desde la raíz del proyecto:

```bash
npx eas-cli login
npx eas-cli build --platform ios --profile preview
```

El perfil `preview` está configurado para Android; antes de usar el comando iOS, EAS puede pedir que configures las credenciales y el dispositivo Apple. Para distribución por App Store se requiere configurar firma de producción y App Store Connect.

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
