# Nagpur Municipal Corporation - 50 m grid heat risk (all 136 wards)
# Inputs (same folder): LST 2026.tif, Nagpur136_NDVI_Summer2026_L9.tif, Nagpur LCZ 2026.tif,
#   Nagpur BuiltUp 2025.tif, hosp_distance.tif, water_distance.tif, parks.gpkg, HRI 2026.shp (+.shx .dbf .prj)
# Outputs: Nagpur_50m_grid_2026_2050.gpkg (QGIS), Nagpur_50m_grid.csv, city_grid_arrays.npz (for the dashboard)
import os, sys, time, numpy as np, pandas as pd, geopandas as gpd, rasterio
from rasterio.warp import reproject, Resampling
from rasterio.features import rasterize
from rasterio.transform import from_origin
from scipy.ndimage import distance_transform_edt
from sklearn.ensemble import RandomForestRegressor
from sklearn.model_selection import GroupKFold
import mapclassify, shap

D = sys.argv[1] if len(sys.argv) > 1 else '.'
P = lambda f: os.path.join(D, f)
CELL, CRS = 50.0, 'EPSG:32644'
t0 = time.time()

# ---------- 1. 50 m target grid over the 136 wards ----------
wards = gpd.read_file(P('HRI 2026.shp')).to_crs(CRS)
wards['ward_no'] = wards['ward_no'].astype(int)
x0, y0, x1, y1 = wards.total_bounds
x0, y1 = np.floor(x0 / CELL) * CELL, np.ceil(y1 / CELL) * CELL
NC, NR = int(np.ceil((x1 - x0) / CELL)), int(np.ceil((y1 - y0) / CELL))
T = from_origin(x0, y1, CELL, CELL)
print(f'grid {NR} rows x {NC} cols, origin {x0}, {y1}')

def warp(path, how, band=1):
    with rasterio.open(path) as src:
        a = src.read(band).astype('float32')
        nd = src.nodata
        if nd is not None: a[a == nd] = np.nan
        if nd is not None and nd < -1e30: a[a < -1e30] = np.nan
        out = np.full((NR, NC), np.nan, 'float32')
        reproject(a, out, src_transform=src.transform, src_crs=src.crs, dst_transform=T, dst_crs=CRS,
                  resampling=how, src_nodata=np.nan, dst_nodata=np.nan)
    return out

ward_id = rasterize([(g, w) for g, w in zip(wards.geometry, wards.ward_no)], out_shape=(NR, NC), transform=T, fill=0, dtype='int16')
lst = warp(P('LST 2026.tif'), Resampling.average)
lst_max = warp(P('LST 2026.tif'), Resampling.max)
ndvi = warp(P('Nagpur136_NDVI_Summer2026_L9.tif'), Resampling.average)
bu = warp(P('Nagpur BuiltUp 2025.tif'), Resampling.bilinear)
lcz = warp(P('Nagpur LCZ 2026.tif'), Resampling.mode)
d_health = warp(P('hosp_distance.tif'), Resampling.average)
d_water = warp(P('water_distance.tif'), Resampling.average)
parks = gpd.read_file(P('parks.gpkg')).to_crs(CRS)
park_mask = rasterize([(g, 1) for g in parks.geometry if g is not None], out_shape=(NR, NC), transform=T, fill=0, all_touched=True, dtype='uint8')
d_park = (distance_transform_edt(park_mask == 0) * CELL).astype('float32')

valid = (ward_id > 0) & np.isfinite(lst) & np.isfinite(ndvi)
r, c = np.nonzero(valid)
g = pd.DataFrame({'row': r, 'col': c, 'ward': ward_id[r, c], 'lst': lst[r, c], 'lst_max': lst_max[r, c],
                  'ndvi': ndvi[r, c], 'bu': bu[r, c], 'lcz': lcz[r, c], 'd_health': d_health[r, c],
                  'd_water': d_water[r, c], 'd_park': d_park[r, c]})
for k in ['bu', 'd_health', 'd_water']:
    g[k] = g[k].fillna(g.groupby('ward')[k].transform('median')).fillna(g[k].median())
g['lcz'] = g['lcz'].fillna(g['lcz'].mode()[0]).round().astype(int)
g['lst_max'] = g['lst_max'].fillna(g['lst'])
g['bu'] = g['bu'].clip(0, 100)
g = g.astype({c: 'float64' for c in g.columns if g[c].dtype == 'float32'})
g['cell_id'] = g['row'] * NC + g['col']
g['x'] = x0 + (g['col'] + .5) * CELL; g['y'] = y1 - (g['row'] + .5) * CELL
print(f'cells: {len(g)}  ({time.time()-t0:.0f}s)')

# ---------- 2. Population: Census 2011 ward totals spread over built-up area (dasymetric) ----------
wv = wards[['ward_no', 'populati_1', 'Sensitivit', 'Housing', 'n_income', 'n_Water', 'LCZ_majori', 'HRI', 'HRI_cls']].copy()
wv['pop_ward'] = pd.to_numeric(wv['populati_1'], errors='coerce')
wv = wv.rename(columns={'ward_no': 'ward', 'Sensitivit': 'S_ward', 'Housing': 'housing', 'n_income': 'n_income',
                        'n_Water': 'n_water_access', 'LCZ_majori': 'lcz_ward', 'HRI': 'HRI_ward', 'HRI_cls': 'HRI_ward_cls'})
for k in ['S_ward', 'housing', 'n_income', 'n_water_access', 'HRI_ward']: wv[k] = pd.to_numeric(wv[k], errors='coerce')
g = g.merge(wv.drop(columns='populati_1'), on='ward', how='left')
water_cell = g['ndvi'] < 0           # open water
g['w_pop'] = np.where(water_cell | (g['bu'] < 5), 0, g['bu'])
tot = g.groupby('ward')['w_pop'].transform('sum')
g['pop'] = np.where(tot > 0, g['pop_ward'] * g['w_pop'] / tot, 0).round(1)

# ---------- 3. Random Forest LST model + spatial block CV + SHAP ----------
FEAT = ['ndvi', 'bu', 'lcz', 'd_water', 'd_park']
rf = RandomForestRegressor(n_estimators=100, min_samples_leaf=20, max_depth=14, max_features=0.6, random_state=42, n_jobs=-1)
blocks = (g['x'] // 1000).astype(int) * 1000 + (g['y'] // 1000).astype(int)
pred = np.zeros(len(g))
for tr, te in GroupKFold(5).split(g, groups=blocks):
    rf.fit(g.iloc[tr][FEAT], g.iloc[tr]['lst']); pred[te] = rf.predict(g.iloc[te][FEAT])
r2 = 1 - ((g['lst'] - pred) ** 2).sum() / ((g['lst'] - g['lst'].mean()) ** 2).sum()
rmse = float(np.sqrt(((g['lst'] - pred) ** 2).mean()))
print(f'spatial block CV (1 km blocks): R2 = {r2:.2f}, RMSE = {rmse:.2f} C  ({time.time()-t0:.0f}s)')
rf.fit(g[FEAT], g['lst'])
base_pred = rf.predict(g[FEAT])
ex = shap.TreeExplainer(rf, feature_perturbation='tree_path_dependent')
sv = pd.DataFrame(ex.shap_values(g[FEAT].values, approximate=True, check_additivity=False), columns=FEAT)   # fast path-attribution (Saabas) for 80k cells
g['bld_c'] = (sv['bu'] + sv['lcz']).round(2)          # built form (built-up share + LCZ)
g['veg_c'] = sv['ndvi'].round(2)
g['wat_c'] = sv['d_water'].round(2); g['park_c'] = sv['d_park'].round(2)
MOD = {'ndvi': 'Too few trees and plants', 'bu': 'Dense built-up surfaces', 'lcz': 'Built form (local climate zone)',
       'd_park': 'Far from parks', 'd_water': 'Far from water bodies'}
pos = sv[list(MOD)].clip(lower=0)
g['driver'] = np.where(pos.max(axis=1) > 0.05, pos.idxmax(axis=1).map(MOD), 'None (cooler than average)')
g['driver_c'] = pos.max(axis=1).round(2)
print(f'SHAP done ({time.time()-t0:.0f}s)')

# ---------- 4. Heat risk = Hazard x Exposure x Vulnerability (2026) ----------
def mm(s, lo=None, hi=None):
    lo = s.min() if lo is None else lo; hi = s.max() if hi is None else hi
    return ((s - lo) / (hi - lo)).clip(0, 1)
res = g['pop'] > 0
LIM = {k: (g.loc[res, k].min(), g.loc[res, k].max()) for k in ['lst', 'lst_max', 'd_health', 'd_water', 'd_park']}
LIM['pop'] = (0, np.log1p(g['pop'].max()))
def risk_parts(f):
    H = (mm(f['lst'], *LIM['lst']) + mm(f['lst_max'], *LIM['lst_max'])) / 2
    E = mm(np.log1p(f['pop']), *LIM['pop'])
    LAC = (mm(f['d_health'], *LIM['d_health']) + mm(f['d_water'], *LIM['d_water']) + mm(f['d_park'], *LIM['d_park'])
           + f['n_income'] + f['n_water_access']) / 5
    V = (f['S_ward'] + LAC) / 2
    return H, E, V, H * E * V
H, E, V, raw = risk_parts(g)
RLO, RHI = raw[res].min(), raw[res].max()
g['hazard'], g['exposure'], g['vulner'] = H.round(3), E.round(3), V.round(3)
g['risk'] = np.where(res, mm(raw, RLO, RHI), np.nan).round(4)
np.random.seed(42)
fj = mapclassify.FisherJenksSampled(g.loc[res, 'risk'].values, k=5, pct=0.2, truncate=False)
BREAKS = list(fj.bins[:-1])
CLS = ['Very Low', 'Low', 'Moderate', 'High', 'Very High']
def classify(rk, has_res):
    k = np.digitize(rk, BREAKS, right=True)
    return np.where(has_res, np.array(CLS)[np.clip(k, 0, 4)], 'No residents')
g['cls_B26'] = classify(g['risk'].fillna(0), res)
g['lst_B26'] = g['lst'].round(2)
print('2026 classes:', g['cls_B26'].value_counts().to_dict(), 'breaks', np.round(BREAKS, 3))

# ---------- 5. What-if: residents green their block (NDVI +0.10) ----------
NDVI_MAX = g['ndvi'].quantile(0.95)
f = g[FEAT].copy(); f['ndvi'] = np.maximum(np.minimum(f['ndvi'] + 0.10, NDVI_MAX), g['ndvi'])
g['tree_dT'] = np.clip(rf.predict(f) - base_pred, -3, 0).round(2)   # cooling capped at 3 C so a single block's greening is not overstated

# ---------- 6. Future pathways 2035 / 2050 (same levers as the city-scale scenarios) ----------
DT = {'45': {2035: 0.58, 2050: 1.01}, '85': {2035: 0.88, 2050: 1.61}}      # CMIP6 warming vs 2006-2025
PATH = {'BAU': {2035: dict(expand=0.10, ndvi=-0.02, house=1.00, hd_max=None, water=1.0),
                2050: dict(expand=0.25, ndvi=-0.04, house=1.00, hd_max=None, water=1.0)},
        'RES': {2035: dict(expand=0.06, ndvi=+0.03, house=0.75, hd_max=1000, water=0.6),
                2050: dict(expand=0.15, ndvi=+0.06, house=0.50, hd_max=750, water=0.3)}}
POP_GROWTH = 0.015
open_cell = (g['bu'] < 10) & (g['ndvi'] >= 0) & (park_mask[g['row'], g['col']] == 0)
built = g['bu'] >= 30
# open cells closest to existing built-up are developed first
from scipy.spatial import cKDTree
dist_to_built = np.full(len(g), np.inf)
dist_to_built[open_cell.values] = cKDTree(g.loc[built, ['x', 'y']].values).query(g.loc[open_cell, ['x', 'y']].values)[0]
typ = g[built].groupby('ward')[['bu', 'ndvi']].median()
typ_lcz = g[built].groupby('ward')['lcz'].agg(lambda s: s.mode()[0])
typ_pop = g[built & res].groupby('ward')['pop'].median()
for pth, yrs in PATH.items():
    for yr, p in yrs.items():
        f = g.copy(); new = np.zeros(len(g), bool)
        for w, idx in g[open_cell].groupby('ward').groups.items():
            k = int(round(p['expand'] * len(idx)))
            if k == 0 or w not in typ.index: continue
            pick = pd.Index(idx)[np.argsort(dist_to_built[idx])[:k]]
            f.loc[pick, 'bu'] = typ.loc[w, 'bu']; f.loc[pick, 'ndvi'] = typ.loc[w, 'ndvi']; f.loc[pick, 'lcz'] = typ_lcz.loc[w]
            f.loc[pick, 'pop'] = typ_pop.get(w, 0); new[g.index.get_indexer(pick)] = True
        f.loc[~new, 'ndvi'] = (f.loc[~new, 'ndvi'] + p['ndvi']).clip(-1, NDVI_MAX) if p['ndvi'] > 0 else f.loc[~new, 'ndvi'] + p['ndvi']
        f.loc[~new & (g['ndvi'] < 0), 'ndvi'] = g.loc[~new & (g['ndvi'] < 0), 'ndvi']     # water stays water
        growth = (1 + POP_GROWTH) ** (yr - 2026)
        f.loc[~new, 'pop'] = g.loc[~new, 'pop'] * growth
        f['S_ward'] = g['S_ward'] - g['housing'] * (1 - p['house']) / 4
        if p['hd_max']: f['d_health'] = g['d_health'].clip(upper=p['hd_max'])
        f['n_water_access'] = g['n_water_access'] * p['water']
        dlst = rf.predict(f[FEAT]) - base_pred
        for ssp in ['45', '85']:
            code = f'{pth}{str(yr)[2:]}_{ssp}'
            f['lst'] = g['lst'] + dlst + DT[ssp][yr]; f['lst_max'] = g['lst_max'] + dlst + DT[ssp][yr]
            _, _, _, rw = risk_parts(f)
            has = f['pop'] > 0
            g[f'lst_{code}'] = f['lst'].round(2)
            g[f'cls_{code}'] = classify(mm(rw, RLO, RHI).fillna(0), has)
print(f'scenarios done ({time.time()-t0:.0f}s)')

# ---------- 7. Summary + outputs ----------
rows = []
for code in ['B26'] + [f'{p}{y}_{s}' for s in ['45', '85'] for p in ['BAU', 'RES'] for y in ['35', '50']]:
    hv = g[f'cls_{code}'].isin(['High', 'Very High'])
    pop = g['pop'] if code == 'B26' else None
    rows.append({'scenario': code, 'cells_high_vhigh': int(hv.sum()), 'mean_lst': round(g[f'lst_{code}'].mean(), 2)})
summ = pd.DataFrame(rows); print(summ.to_string(index=False))
summ.to_csv(P('city_grid_summary.csv'), index=False)
with open(P('city_grid_model.txt'), 'w') as fh:
    fh.write(f'cells={len(g)} residential={int(res.sum())}\nRF features={FEAT}\nspatial CV R2={r2:.3f} RMSE={rmse:.3f}\n'
             f'Jenks breaks (2026, fixed for future)={np.round(BREAKS,4).tolist()}\n')
keep = ['cell_id', 'row', 'col', 'ward', 'x', 'y', 'lst', 'lst_max', 'ndvi', 'bu', 'lcz', 'd_health', 'd_water', 'd_park', 'pop',
        'hazard', 'exposure', 'vulner', 'risk', 'bld_c', 'veg_c', 'driver', 'driver_c', 'tree_dT', 'HRI_ward', 'HRI_ward_cls'] + \
       [c for c in g.columns if c.startswith(('lst_B', 'lst_R', 'cls_'))]
g[keep].to_csv(P('Nagpur_50m_grid.csv'), index=False)
from shapely.geometry import box
geo = gpd.GeoDataFrame(g[keep], geometry=[box(x - 25, y - 25, x + 25, y + 25) for x, y in zip(g['x'], g['y'])], crs=CRS)
geo.to_file(P('Nagpur_50m_grid_2026_2050.gpkg'), layer='grid50', driver='GPKG')
np.savez_compressed(P('city_grid_arrays.npz'), meta=np.array([x0, y1, CELL, NR, NC]), **{k: g[k].values for k in keep})
print(f'done ({time.time()-t0:.0f}s)')
