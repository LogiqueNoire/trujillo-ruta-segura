"""Genera el GeoJSON compacto de la capa de delitos para uso sin conexión."""

import csv
import json
from pathlib import Path


ROOT = Path(__file__).resolve().parents[2]
FUENTE = ROOT / "back" / "datos" / "delitos_limpios.csv"
SALIDA = ROOT / "trujillo-expo" / "src" / "data" / "delitos.json"
LIMITES = {"lat_min": -8.30, "lat_max": -7.95, "lon_min": -79.20, "lon_max": -78.85}


def generar() -> int:
    features = []
    with FUENTE.open(encoding="utf-8-sig", newline="") as archivo:
        filas = csv.DictReader(archivo)
        columnas = set(filas.fieldnames or [])
        requeridas = {"coord_ok", "lat", "lon", "tipo_delito", "fecha"}
        faltantes = requeridas - columnas
        if faltantes:
            raise ValueError(f"Faltan columnas en {FUENTE}: {', '.join(sorted(faltantes))}")
        opcionales = {
            "modalidad": "modalidad",
            "tipo_via": "tipo_via",
            "turno": "turno",
        }
        disponibles = {
            salida: fuente
            for salida, fuente in opcionales.items()
            if fuente in columnas
        }

        for fila in filas:
            try:
                coord_ok = float(fila["coord_ok"])
            except (TypeError, ValueError):
                continue
            if coord_ok != 1:
                continue
            try:
                lat = float(fila["lat"])
                lon = float(fila["lon"])
            except (TypeError, ValueError):
                continue
            if not (
                LIMITES["lat_min"] <= lat <= LIMITES["lat_max"]
                and LIMITES["lon_min"] <= lon <= LIMITES["lon_max"]
            ):
                continue
            propiedades = {
                "tipo": fila["tipo_delito"],
                "fecha": fila["fecha"],
            }
            for salida, fuente in disponibles.items():
                valor = (fila.get(fuente) or "").strip()
                if valor and valor.lower() not in {"null", "none", "nan", "—", "-"}:
                    propiedades[salida] = valor
            features.append(
                {
                    "type": "Feature",
                    "properties": propiedades,
                    "geometry": {
                        "type": "Point",
                        "coordinates": [lon, lat],
                    },
                }
            )

    if not features:
        raise ValueError(f"No se encontraron delitos geolocalizados en {FUENTE}")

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
