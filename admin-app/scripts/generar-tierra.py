"""Genera admin-app/src/pages/vivo/tierra.js: los puntitos de tierra del globo
de la página "En vivo" (sin librerías de mapas en el panel).

Uso:  python admin-app/scripts/generar-tierra.py <ne_50m_land.geojson>

El GeoJSON es "Land" 1:50m de Natural Earth (dominio público):
https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_50m_land.geojson

Cómo funciona: se dibuja la tierra en una imagen equirectangular de 0.1° por
pixel y se arma una malla hexagonal de puntos sobre la esfera (filas cada
PASO grados; en cada fila, tantos puntos como quepan a esa latitud). Cada
punto es tierra si al menos UMBRAL de su celda es tierra. Sale un bit por
punto (base64) + cuántos puntos lleva cada fila; el panel rehace la misma
malla y prende solo los bits en 1.
"""
import base64, json, math, sys
from pathlib import Path
from PIL import Image, ImageDraw

PASO = 1.5        # grados entre filas (y entre puntos en el ecuador)
LAT_MAX = 84.0    # de -LAT_MAX a +LAT_MAX
UMBRAL = 0.12     # fracción de tierra en la celda para prender el punto
RES = 10          # pixeles por grado

src = Path(sys.argv[1])
out = Path(__file__).resolve().parents[1] / 'src' / 'pages' / 'vivo' / 'tierra.js'

W, H = 360 * RES, 180 * RES
img = Image.new('1', (W, H), 0)
dr = ImageDraw.Draw(img)
px = lambda lon, lat: ((lon + 180) * RES, (90 - lat) * RES)

data = json.loads(src.read_text(encoding='utf-8'))
for f in data['features']:
    g = f['geometry']
    polys = g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]
    for poly in polys:
        dr.polygon([px(*p[:2]) for p in poly[0]], fill=1)
        for hole in poly[1:]:
            dr.polygon([px(*p[:2]) for p in hole], fill=0)

pix = img.load()
filas, bits = [], []
nfilas = int(round(2 * LAT_MAX / PASO)) + 1
for i in range(nfilas):
    lat = -LAT_MAX + i * PASO
    n = max(1, int(round(360 * math.cos(math.radians(lat)) / PASO)))
    filas.append(n)
    dlon = 360 / n
    for j in range(n):
        lon = -180 + (j + (0.5 if i % 2 else 0)) * dlon
        # Celda del punto: ±media fila en latitud y ±medio paso en longitud.
        x0, y0 = px(lon - dlon / 2, lat + PASO / 2)
        x1, y1 = px(lon + dlon / 2, lat - PASO / 2)
        tot = tierra = 0
        for y in range(max(0, int(y0)), min(H, int(math.ceil(y1)))):
            for x in range(int(x0), int(math.ceil(x1))):
                tot += 1
                tierra += pix[x % W, y]
        bits.append(1 if tot and tierra / tot >= UMBRAL else 0)

buf = bytearray((len(bits) + 7) // 8)
for k, b in enumerate(bits):
    if b:
        buf[k >> 3] |= 1 << (k & 7)

out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(
    '// Generado por admin-app/scripts/generar-tierra.py (Natural Earth 1:50m, dominio público).\n'
    '// No editar a mano. Malla hexagonal de puntos sobre la esfera: filas cada PASO grados\n'
    '// desde -LAT_MAX; FILAS[i] = puntos de la fila i; BITS = 1 bit por punto (1 = tierra).\n'
    f'export const PASO = {PASO};\n'
    f'export const LAT_MAX = {LAT_MAX};\n'
    f'export const FILAS = {json.dumps(filas, separators=(",", ":"))};\n'
    f"export const BITS = '{base64.b64encode(bytes(buf)).decode()}';\n",
    encoding='utf-8')
print(f'{out}: {len(bits)} puntos, {sum(bits)} de tierra, {out.stat().st_size} bytes')
