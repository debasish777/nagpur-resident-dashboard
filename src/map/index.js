import L from 'leaflet';
import { BLOCK_ZOOM, CITY_CENTER, GRID_ZOOM, YOUR_BLOCK } from '../config.js';
import { animate, formatTemp, setStatus } from '../dom.js';
import { toLatLng } from '../grid.js';
import { t } from '../i18n/index.js';
import { fieldName, mapScenario, onChange, state } from '../state.js';
import { addBasemaps } from './basemaps.js';
import { createGridLayer } from './grid-layer.js';

const outlineOf = (color, weight, extra) => ({
  interactive: false,
  style: { color, weight, fill: false, ...extra },
});

/** Build the Leaflet map and return the few actions the rest of the page needs. */
export function createMap(element, { wards, nature }) {
  const map = L.map(element, { maxZoom: 19, zoomSnap: 0.25 }).setView(CITY_CENTER, 12);
  map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
  addBasemaps(map, nature);
  const nameZoom = () => {
    for (const [cls, key] of [
      ['in', 'map.zoomin'],
      ['out', 'map.zoomout'],
    ]) {
      const button = element.querySelector(`.leaflet-control-zoom-${cls}`);
      button.title = t(key);
      button.setAttribute('aria-label', t(key));
    }
  };
  nameZoom();
  onChange(['lang'], nameZoom);

  // Ward boundaries: a pale line under a dark one, so they show on satellite and on colour.
  const pane = map.createPane('wards');
  pane.style.zIndex = 420;
  pane.style.pointerEvents = 'none';
  L.geoJSON(wards, { pane: 'wards', ...outlineOf('#fff', 3.5, { opacity: 0.55 }) }).addTo(map);
  const wardLayer = L.geoJSON(wards, { pane: 'wards', ...outlineOf('#111', 1.4) }).addTo(map);
  const wardById = new Map();
  wardLayer.eachLayer((l) => wardById.set(l.feature.properties.ward_no, l));
  map.fitBounds(wardLayer.getBounds(), { padding: [8, 8] });
  new ResizeObserver(() => map.invalidateSize({ animate: false })).observe(element);

  let gridLayer = null;
  let blockOutline = null;
  let wardOutline = null;

  return {
    wardNumbers: [...wardById.keys()],

    redraw() {
      gridLayer?.redraw();
    },

    showBlock(grid, i) {
      blockOutline?.remove();
      const shape = (color, weight) =>
        L.polygon(grid.outline(i), { color, weight, fill: false, interactive: false });
      blockOutline = L.layerGroup([shape('#fff', 8), shape(YOUR_BLOCK, 4)]).addTo(map);
    },

    clearBlock() {
      blockOutline?.remove();
      blockOutline = null;
    },

    goToWard(ward) {
      const layer = wardById.get(ward);
      wardOutline?.remove();
      wardOutline = L.geoJSON(layer.feature, { pane: 'wards', ...outlineOf(YOUR_BLOCK, 4) }).addTo(map);
      map.fitBounds(layer.getBounds(), { padding: [24, 24], animate: animate() });
    },

    goTo(latlng, zoom, animated = animate()) {
      map.setView(latlng, zoom, { animate: animated });
    },

    /** Add the heat grid once its data has arrived. */
    addGrid(grid, onPick) {
      gridLayer = createGridLayer(grid).addTo(map);
      addWardNumbers(map, grid);
      addHoverInfo(map, grid);
      map.on('click', ({ latlng }) => {
        const i = grid.cellAt(latlng);
        if (i < 0) setStatus(t('status.outside'));
        else if (map.getZoom() < GRID_ZOOM) {
          map.setView(latlng, BLOCK_ZOOM, { animate: animate() });
          setStatus(t('status.click'));
        } else onPick(i);
      });
    },
  };
}

function addHoverInfo(map, grid) {
  const control = L.control({ position: 'topright' });
  control.onAdd = () => L.DomUtil.create('div', 'info');
  control.addTo(map);
  const box = control.getContainer();
  box.hidden = true;
  map.on('mousemove', ({ latlng }) => {
    const i = grid.cellAt(latlng);
    box.hidden = i < 0;
    if (i < 0) return;
    const scenario = mapScenario();
    const risk = scenario ? `, ${t('risk')[grid.fields[fieldName('cls', scenario, state.climate)][i]]}` : '';
    box.textContent = `${t('ward', { n: grid.fields.ward[i] })},  ${formatTemp(grid.degrees('lst_B26', i))}${risk}`;
  });
  map.on('mouseout', () => (box.hidden = true));
}

/** Ward numbers at the middle of each ward, at zoom levels where they fit. */
function addWardNumbers(map, grid) {
  const sums = new Map();
  for (const i of grid.cells) {
    const s = sums.get(grid.fields.ward[i]) || [0, 0, 0];
    const [x, y] = grid.centerUTM(i);
    sums.set(grid.fields.ward[i], [s[0] + x, s[1] + y, s[2] + 1]);
  }
  const labels = L.layerGroup(
    [...sums].map(([ward, [x, y, n]]) =>
      L.tooltip({ permanent: true, direction: 'center', className: 'wn', interactive: false, offset: [0, 0] })
        .setLatLng(toLatLng(x / n, y / n))
        .setContent(String(ward)),
    ),
  );
  const update = () => {
    const zoom = map.getZoom();
    if (zoom >= 13 && zoom < BLOCK_ZOOM) labels.addTo(map);
    else labels.remove();
  };
  map.on('zoomend', update);
  update();
}
