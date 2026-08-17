import sqlite3
import gzip
import os
import shutil

MBTILES = "assets/maps/trujillo.mbtiles"
OUTPUT = "assets/maps/tiles"

if os.path.exists(OUTPUT):
    shutil.rmtree(OUTPUT)

os.makedirs(OUTPUT, exist_ok=True)

db = sqlite3.connect(MBTILES)

rows = db.execute("""
    SELECT zoom_level, tile_column, tile_row, tile_data
    FROM tiles
""")

count = 0

for z, x, tms_y, data in rows:
    xyz_y = (2 ** z - 1) - tms_y

    folder = os.path.join(OUTPUT, str(z), str(x))
    os.makedirs(folder, exist_ok=True)

    path = os.path.join(folder, f"{xyz_y}.pbf")

    with open(path, "wb") as f:
        f.write(gzip.decompress(data))

    count += 1

db.close()

print(f"Tiles extraídos: {count}")