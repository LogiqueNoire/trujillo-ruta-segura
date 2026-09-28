// Copia assets/maps/ dentro del proyecto nativo para que MapLibre pueda leer
// los tiles con el protocolo asset:// desde el propio APK, sin servidor HTTP.
//
// Se ejecuta en cada `expo prebuild`, asi que sobrevive a `prebuild --clean`
// (android/ e ios/ estan en .gitignore y se regeneran).
const { withDangerousMod } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

const SRC = 'assets/maps';
// Carpeta de destino dentro del proyecto nativo. El prefijo va porque
// `android/app/src/main/assets` ya contiene archivos de Expo (fonts, etc).
const DEST = 'maps';

function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  let files = 0;
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const src = path.join(from, entry.name);
    const dest = path.join(to, entry.name);
    if (entry.isDirectory()) {
      files += copyDir(src, dest);
    } else {
      fs.copyFileSync(src, dest);
      files += 1;
    }
  }
  return files;
}

module.exports = function withLocalMapAssets(config) {
  return withDangerousMod(config, [
    'android',
    async (cfg) => {
      const src = path.join(cfg.modRequest.projectRoot, SRC);
      const dest = path.join(cfg.modRequest.platformProjectRoot, 'app/src/main/assets', DEST);

      if (!fs.existsSync(src)) {
        throw new Error(`[withLocalMapAssets] no existe ${SRC} en ${cfg.modRequest.projectRoot}`);
      }

      // Limpiamos el destino para no dejar tiles viejos de un prebuild previo.
      fs.rmSync(dest, { recursive: true, force: true });
      const files = copyDir(src, dest);
      console.log(`[withLocalMapAssets] ${files} archivos -> ${dest}`);

      return cfg;
    },
  ]);
};
