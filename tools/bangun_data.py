"""Bangun data/peta.js dari lapisan di tools/sumber/ (jalankan ulang bila lapisan berubah).

  python3 tools/bangun_data.py

Hasilnya satu berkas JavaScript (window.PETA_DATA) supaya generator tetap jalan
saat index.html dibuka langsung dari folder (file://) tanpa server.
"""
import base64
import json
import os

AKAR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SUMBER = os.path.join(AKAR, 'tools', 'sumber')


def baca(nama):
    with open(os.path.join(SUMBER, nama), encoding='utf-8') as f:
        return json.load(f)


def bulat(c, d=5):
    if isinstance(c[0], (int, float)):
        return [round(c[0], d), round(c[1], d)]
    return [bulat(x, d) for x in c]


def sederhana(garis, tol):
    """Douglas-Peucker sederhana dalam derajat (tol ~ 0.00004 = 4 m)."""
    if len(garis) < 3:
        return garis
    a, b = garis[0], garis[-1]
    dx, dy = b[0] - a[0], b[1] - a[1]
    n = (dx * dx + dy * dy) ** 0.5 or 1e-12
    jauh, idx = -1, 0
    for i in range(1, len(garis) - 1):
        p = garis[i]
        d = abs(dy * p[0] - dx * p[1] + b[0] * a[1] - b[1] * a[0]) / n
        if d > jauh:
            jauh, idx = d, i
    if jauh <= tol:
        return [a, b]
    return sederhana(garis[:idx + 1], tol)[:-1] + sederhana(garis[idx:], tol)


def poligon(geom):
    """Kembalikan daftar poligon; tiap poligon = daftar cincin [[lon,lat],...]."""
    if geom['type'] == 'Polygon':
        return [bulat(geom['coordinates'])]
    return [bulat(p) for p in geom['coordinates']]


def garis(geom, tol=0.00004):
    cs = [geom['coordinates']] if geom['type'] == 'LineString' else geom['coordinates']
    return [sederhana(bulat(c), tol) for c in cs if len(c) > 1]


def main():
    out = {}
    b = baca('batas_tambora.geojson')['features'][0]
    out['kawasan'] = {'poligon': poligon(b['geometry']), 'nama': b['properties'].get('Nama'),
                      'sk': b['properties'].get('Penetapan'), 'luas_sk': b['properties'].get('SK_Ha')}
    out['resor'] = [{'nama': f['properties']['nama'], 'sptn': f['properties']['sptn'],
                     'luas_ha': f['properties']['luas_ha'], 'poligon': poligon(f['geometry'])}
                    for f in baca('batas_resor_2026.geojson')['features']]
    out['zonasi'] = [{'zona': f['properties']['Zonasi'], 'kode': f['properties']['Kode_Zona'],
                      'poligon': poligon(f['geometry'])} for f in baca('zonasi.geojson')['features']]
    out['jalur'] = [{'tipe': f['properties']['Tipe'], 'nama': f['properties'].get('Name'),
                     'garis': garis(f['geometry'])} for f in baca('jalur.geojson')['features']]
    out['grid'] = {str(f['properties']['Grid_ID']): bulat(f['geometry']['coordinates'][0])
                   for f in baca('grid.geojson')['features']}
    ntb = baca('provinsi_ntb.geojson')['features'][0]
    out['ntb'] = [[sederhana(c[:-1], 0.002) + [c[0]] for c in p] for p in poligon(ntb['geometry'])]  # cincin dibuka dulu agar tidak runtuh
    with open(os.path.join(AKAR, 'img', 'logo.png'), 'rb') as f:
        out['logo'] = 'data:image/png;base64,' + base64.b64encode(f.read()).decode()
    teks = 'window.PETA_DATA = ' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n'
    with open(os.path.join(AKAR, 'data', 'peta.js'), 'w', encoding='utf-8') as f:
        f.write(teks)
    print('data/peta.js', len(teks) // 1024, 'KB;', len(out['grid']), 'sel grid,', len(out['jalur']), 'jalur')


if __name__ == '__main__':
    main()
