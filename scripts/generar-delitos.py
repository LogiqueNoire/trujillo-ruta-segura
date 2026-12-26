"""Genera el GeoJSON compacto de la capa de delitos para uso sin conexión."""

import csv
import json
from pathlib import Path


ROOT = Path(__file__).resolve().parents[2]
FUENTE = ROOT / "back" / "datos" / "delitos_limpios.csv"
SALIDA = ROOT / "trujillo-expo" / "src" / "data" / "delitos.json"
LIMITES = {"lat_min": -8.30, "lat_max": -7.95, "lon_min": -79.20, "lon_max": -78.85}
DISTRITOS_URBANOS = {
    "TRUJILLO", "ALTO TRUJILLO", "EL PORVENIR", "FLORENCIA DE MORA",
    "HUANCHACO", "LA ESPERANZA", "LAREDO", "MOCHE", "SALAVERRY",
    "VICTOR LARCO HERRERA",
}


def generar() -> int:
    features = []
    ids = set()
    for fuente in (FUENTE,):
        if not fuente.exists():
            raise FileNotFoundError(f"Falta {fuente}; genera primero el CSV unificado")
        with fuente.open(encoding="utf-8-sig", newline="") as archivo:
            filas = csv.DictReader(archivo)
            columnas = set(filas.fieldnames or [])
            requeridas = {"id", "coord_ok", "lat", "lon", "tipo_delito", "fecha", "distrito"}
            faltantes = requeridas - columnas
            if faltantes:
                raise ValueError(f"Faltan columnas en {fuente}: {', '.join(sorted(faltantes))}")
            opcionales = {"modalidad": "modalidad", "tipo_via": "tipo_via", "turno": "turno"}
            disponibles = {salida: origen for salida, origen in opcionales.items() if origen in columnas}

            for fila in filas:
                distrito = (fila.get("distrito") or "").strip().upper()
                if distrito not in DISTRITOS_URBANOS:
                    continue
                try:
                    if float(fila["coord_ok"]) != 1:
                        continue
                    lat, lon = float(fila["lat"]), float(fila["lon"])
                except (TypeError, ValueError):
                    continue
                if not (LIMITES["lat_min"] <= lat <= LIMITES["lat_max"]
                        and LIMITES["lon_min"] <= lon <= LIMITES["lon_max"]):
                    continue
                fecha = (fila.get("fecha") or "")[:10]
                try:
                    anio, mes = int(fecha[:4]), int(fecha[5:7])
                except ValueError:
                    continue
                if not (2018 <= anio <= 2026 and 1 <= mes <= 12):
                    continue
                identificador = (fila["id"], distrito, fecha)
                if identificador in ids:
                    continue
                ids.add(identificador)
                propiedades = {
                    "tipo": fila["tipo_delito"], "fecha": fecha,
                    "anio": anio, "mes": mes, "distrito": distrito,
                }
                for salida, origen in disponibles.items():
                    valor = (fila.get(origen) or "").strip()
                    if valor and valor.lower() not in {"null", "none", "nan", "—", "-"}:
                        propiedades[salida] = valor
                features.append({
                    "type": "Feature", "properties": propiedades,
                    "geometry": {"type": "Point", "coordinates": [lon, lat]},
                })

    if not features:
        raise ValueError("No se encontraron delitos geolocalizados en las fuentes")

    SALIDA.write_text(
        json.dumps(
            {"type": "FeatureCollection", "features": features},
            ensure_ascii=False,
            separators=(",", ":"),
        )
        + "\n",
        encoding="utf-8",
    )
    return len(features)


if __name__ == "__main__":
    print(f"{generar()} delitos -> {SALIDA}")
