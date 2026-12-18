"""Turn the 50 m city grid into the website's data files.

Usage:  python tools/pack_for_web.py city_grid_arrays.npz wards.geojson public/data
Writes: grid.json (layout and field names), grid.bin (gzipped 16-bit values),
        facts.json (averages for the 'Why it gets hot' section) and wards.geojson

city_grid_arrays.npz comes from build_city_grid.py.
"""
import sys, os, json, gzip, shutil, numpy as np, pandas as pd

grid_npz, wards_geojson, out_dir = sys.argv[1:4]
z = np.load(grid_npz, allow_pickle=True)
x0, y1, cell, NR, NC = z['meta']; NR, NC = int(NR), int(NC)
N = NR * NC
idx = z['row'].astype(int) * NC + z['col'].astype(int)
CLS = {'Very Low': 1, 'Low': 2, 'Moderate': 3, 'High': 4, 'Very High': 5, 'No residents': 6}
DRV = ['None (cooler than average)', 'Too few trees and plants', 'Dense built-up surfaces',
       'Built form (local climate zone)', 'Far from parks', 'Far from water bodies']
CODES = ['B26', 'BAU35_45', 'RES35_45', 'BAU50_45', 'RES50_45', 'BAU35_85', 'RES35_85', 'BAU50_85', 'RES50_85']
fields = {}
def put(name, vals):
    a = np.zeros(N, 'int16'); a[idx] = vals; fields[name] = a
put('ward', z['ward'].astype(int))
put('pop', np.clip(np.round(z['pop'].astype(float)), 0, 32767))
put('drv', [DRV.index(d) for d in z['driver']])
for k in ['bld_c', 'veg_c', 'tree_dT']:
    put(k, np.round(z[k].astype(float) * 100))
for c in CODES:
    put('lst_' + c, np.round(z['lst_' + c].astype(float) * 100))
    put('cls_' + c, [CLS[v] for v in z['cls_' + c]])
names = list(fields)
buf = np.concatenate([fields[n] for n in names]).astype('<i2').tobytes()
packed = gzip.compress(buf, 9)
g = pd.DataFrame({'ward': z['ward'].astype(int), 'lst': z['lst'].astype(float), 'cls': z['HRI_ward_cls']})
wm = {int(w): [round(s['lst'].mean(), 2), s['cls'].iloc[0]] for w, s in g.groupby('ward')}
meta = {'x0': float(x0), 'y1': float(y1), 'cell': float(cell), 'NR': NR, 'NC': NC, 'fields': names,
        'codes': CODES, 'drivers': DRV, 'wardMeans': wm}
with open(os.path.join(out_dir, 'grid.json'), 'w', encoding='utf-8') as fh:
    json.dump(meta, fh)
with open(os.path.join(out_dir, 'grid.bin'), 'wb') as fh:
    fh.write(packed)
# Average ground temperatures in plain groups. "Lived-in" means the square has residents.
lst, ndvi, bu = (z[k].astype(float) for k in ('lst', 'ndvi', 'bu'))
lived = z['pop'].astype(float) > 0
fifth = np.searchsorted(np.quantile(ndvi[lived], [.2, .4, .6, .8]), ndvi)   # 0 = least green, 4 = greenest
low_green = ndvi < np.quantile(ndvi[ndvi >= 0], .4)
trees = [round(float(lst[lived & (fifth == k)].mean()), 1) for k in range(5)]
facts = {
    'trees': trees,                                                              # lived-in, least to most green
    'places': {
        'bare': round(float(lst[(ndvi >= 0) & low_green & (bu < 15)].mean()), 1),  # open, little green
        'few': trees[0],
        'leafy': trees[4],
        'park': round(float(lst[z['d_park'].astype(float) == 0].mean()), 1),
        'lake': round(float(lst[ndvi < 0].mean()), 1),
    },
}
with open(os.path.join(out_dir, 'facts.json'), 'w', encoding='utf-8') as fh:
    json.dump(facts, fh, indent=2)
target = os.path.join(out_dir, 'wards.geojson')
if os.path.abspath(wards_geojson) != os.path.abspath(target):
    shutil.copyfile(wards_geojson, target)
print('cells', len(idx), 'grid.bin MB', round(len(packed) / 1e6, 2))
