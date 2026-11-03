"""Genera src/data/lugares.json a partir de assets/maps/trujillo.mbtiles.

Es el indice del buscador de destinos (RF-004): calles, avenidas, lugares y
puntos de interes con nombre, cada uno con una coordenada representativa. Se
construye del mismo mbtiles que dibuja el mapa, asi el buscador funciona sin
internet y solo ofrece sitios que existen en el mapa de Trujillo.

Uso (desde la raiz del proyecto):  python scripts/generar-lugares.py

No necesita dependencias: trae un decodificador minimo de Mapbox Vector Tiles.
"""

import gzip
import json
import math
import os
import sqlite3
import unicodedata
from collections import defaultdict

MBTILES = "assets/maps/trujillo.mbtiles"
SALIDA = "src/data/lugares.json"
# Zoom del que se leen los datos. A z15 (maximo del mbtiles) hay mas detalle.
Z = 15

# Clases de transportation_name que se indexan como calles.
CLASES_CALLE = {
    "motorway", "trunk", "primary", "secondary", "tertiary", "minor",
    "service", "pedestrian", "residential", "busway",
}

# Destinos principales de la ciudad, en el orden en que se muestran al abrir el
# buscador sin escribir nada. Se resuelven por nombre exacto contra el indice, asi
# que las coordenadas salen del propio mapa. Un nombre que no exista se avisa.
PRINCIPALES = [
    # La Plaza de Armas del centro no figura con nombre en los tiles (el unico
    # "Plaza de Armas" exacto es el de Huanchaco), asi que va la Catedral, que
    # esta en la plaza.
    "Catedral de Trujillo",
    "Chan Chan",
    "Huaca de la Luna",
    "Huanchaco",
    "Aeropuerto Internacional Capitán FAP Carlos Martínez de Pinillos",
    "Mall Plaza Trujillo",
    "Centro Comercial Real Plaza",
    "Open Plaza - Los Jardines",
    "Hospital Regional Docente de Trujillo",
    "Hospital Belén de Trujillo",
    "Universidad Nacional de Trujillo",
    "Universidad Privada Antenor Orrego",
    "Universidad César Vallejo",
    "Estadio Mansiche",
]

# Subclases de poi que se ignoran: las paradas de bus repiten el nombre de la
# calle en la que estan y solo ensucian las sugerencias.
SUBCLASES_IGNORADAS = {"bus_stop"}


# ---- Decodificador minimo de protobuf / MVT ---------------------------------
def varint(buf, i):
    r = s = 0
    while True:
        b = buf[i]
        i += 1
        r |= (b & 0x7F) << s
        if not b & 0x80:
            return r, i
        s += 7


def campos(buf):
    i, n = 0, len(buf)
    while i < n:
        clave, i = varint(buf, i)
        num, tipo = clave >> 3, clave & 7
        if tipo == 0:
            v, i = varint(buf, i)
        elif tipo == 2:
            ln, i = varint(buf, i)
            v = buf[i:i + ln]
            i += ln
        elif tipo == 1:
            v = buf[i:i + 8]
            i += 8
        elif tipo == 5:
            v = buf[i:i + 4]
            i += 4
        else:
            raise ValueError(f"tipo protobuf {tipo}")
        yield num, tipo, v


def desempaquetar(buf):
    i, out = 0, []
    while i < len(buf):
        v, i = varint(buf, i)
        out.append(v)
    return out


def zigzag(n):
    return (n >> 1) ^ -(n & 1)


def geometria(cmds):
    """Devuelve una lista de partes; cada parte es una lista de (x, y)."""
    partes, actual = [], []
    x = y = 0
    i = 0
    while i < len(cmds):
        c = cmds[i]
        cmd, cnt = c & 7, c >> 3
        i += 1
        if cmd == 7:  # ClosePath
            continue
        for _ in range(cnt):
            x += zigzag(cmds[i])
            y += zigzag(cmds[i + 1])
            i += 2
            if cmd == 1:  # MoveTo: empieza una parte nueva
                if actual:
                    partes.append(actual)
                actual = [(x, y)]
            else:
                actual.append((x, y))
    if actual:
        partes.append(actual)
    return partes


def capas(datos):
    for num, _, v in campos(datos):
        if num != 3:
            continue
        nombre, extent, claves, valores, feats = "", 4096, [], [], []
        for n, t, val in campos(v):
            if n == 1:
                nombre = val.decode()
            elif n == 2:
                feats.append(val)
            elif n == 3:
                claves.append(val.decode())
            elif n == 4:
                for nn, _, vv in campos(val):
                    if nn == 1:
                        valores.append(vv.decode())
                    else:
                        valores.append(vv)
            elif n == 5:
                extent = val
        yield nombre, extent, claves, valores, feats


def feature(buf, claves, valores):
    tags, geom = [], []
    for n, t, v in campos(buf):
        if n == 2:
            tags = desempaquetar(v)
        elif n == 4:
            geom = desempaquetar(v)
    props = {}
    for k in range(0, len(tags), 2):
        props[claves[tags[k]]] = valores[tags[k + 1]]
    return props, geometria(geom)


def a_lonlat(z, tx, ty, extent, x, y):
    n = 2 ** z
    lon = (tx + x / extent) / n * 360 - 180
    lat = math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * (ty + y / extent) / n))))
    return lon, lat


def normalizar(texto):
    """Minusculas y sin tildes, para comparar nombres."""
    sin = unicodedata.normalize("NFD", texto.lower())
    return "".join(c for c in sin if unicodedata.category(c) != "Mn")


def nombre_de(props):
    return (props.get("name:es") or props.get("name") or "").strip()


# ---- Indexado ---------------------------------------------------------------
def main():
    if not os.path.exists(MBTILES):
        raise SystemExit(f"no existe {MBTILES}; ejecuta desde la raiz del proyecto")
    db = sqlite3.connect(MBTILES)

    calles = defaultdict(list)    # nombre -> [(lon, lat), ...] vertices
    sitios = {}                   # (nombre, tipo) -> dict

    filas = db.execute(
        "SELECT tile_column, tile_row, tile_data FROM tiles WHERE zoom_level=?",
        (Z,),
    )
    for tx, tms_y, data in filas:
        ty = (2 ** Z - 1) - tms_y
        for capa, extent, claves, valores, feats in capas(gzip.decompress(data)):
            if capa not in ("transportation_name", "poi", "place", "park", "aerodrome_label"):
                continue
            for f in feats:
                props, partes = feature(f, claves, valores)
                nombre = nombre_de(props)
                if not nombre or not partes:
                    continue
                puntos = [a_lonlat(Z, tx, ty, extent, x, y) for p in partes for x, y in p]

                if capa == "transportation_name":
                    if props.get("class") in CLASES_CALLE:
                        calles[nombre].extend(puntos)
                    continue

                lon = sum(p[0] for p in puntos) / len(puntos)
                lat = sum(p[1] for p in puntos) / len(puntos)
                if capa == "poi":
                    sub = props.get("subclass", "")
                    if sub in SUBCLASES_IGNORADAS:
                        continue
                    sitios.setdefault((nombre, "lugar"), {
                        "n": nombre, "t": "lugar", "lat": lat, "lon": lon, "s": sub,
                    })
                else:  # place / park / aerodrome_label
                    tipo = "zona" if capa == "place" else "lugar"
                    sitios.setdefault((nombre, tipo), {
                        "n": nombre, "t": tipo, "lat": lat, "lon": lon,
                        "s": props.get("class", ""),
                    })

    lugares = list(sitios.values())

    # Una calle ocupa muchos tiles: tomamos como representativo el vertice mas
    # cercano al promedio, para que el punto caiga sobre la calle y no al lado.
    for nombre, pts in calles.items():
        mlon = sum(p[0] for p in pts) / len(pts)
        mlat = sum(p[1] for p in pts) / len(pts)
        lon, lat = min(pts, key=lambda p: (p[0] - mlon) ** 2 + (p[1] - mlat) ** 2)
        lugares.append({"n": nombre, "t": "calle", "lat": lat, "lon": lon, "s": ""})

    # Dos calles que solo difieren en tildes o mayusculas son la misma para el
    # buscador; nos quedamos con la primera.
    vistos, unicos = set(), []
    for l in lugares:
        clave = (normalizar(l["n"]), l["t"])
        if clave in vistos:
            continue
        vistos.add(clave)
        unicos.append(l)
    lugares = unicos

    # "p" = posicion entre los destinos principales (1 es el primero); 0 si no
    # es principal.
    por_nombre = {l["n"]: l for l in lugares if l["t"] != "calle"}
    for l in lugares:
        l["p"] = 0
    for orden, nombre in enumerate(PRINCIPALES, start=1):
        l = por_nombre.get(nombre)
        if l is None:
            print(f"AVISO: el destino principal '{nombre}' no esta en el mapa")
            continue
        l["p"] = orden

    # Redondeo: 5 decimales son ~1 m y recortan el archivo.
    for l in lugares:
        l["lat"] = round(l["lat"], 5)
        l["lon"] = round(l["lon"], 5)
    lugares.sort(key=lambda l: (l["p"] == 0, l["p"], l["n"].lower()))

    os.makedirs(os.path.dirname(SALIDA), exist_ok=True)
    with open(SALIDA, "w", encoding="utf-8") as f:
        json.dump(lugares, f, ensure_ascii=False, separators=(",", ":"))

    por_tipo = defaultdict(int)
    for l in lugares:
        por_tipo[l["t"]] += 1
    print(f"{len(lugares)} lugares -> {SALIDA} ({os.path.getsize(SALIDA) // 1024} KB)")
    print(dict(por_tipo), "principales:", sum(1 for l in lugares if l["p"]))


if __name__ == "__main__":
    main()
