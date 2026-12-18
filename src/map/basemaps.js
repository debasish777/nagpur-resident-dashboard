import L from 'leaflet';
import { $ } from '../dom.js';
import { t } from '../i18n/index.js';
import { onChange } from '../state.js';

export function addBasemaps(map, nature) {
  const satellite = L.tileLayer(
    'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    { maxZoom: 19, attribution: 'Imagery © Esri' },
  );
  const street = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '© OpenStreetMap contributors',
  });
  map.createPane('nature').style.zIndex = 150;
  const plain = L.geoJSON(nature, {
    pane: 'nature',
    interactive: false,
    attribution: 'Lakes and parks © OpenStreetMap contributors',
    style: (f) => ({
      stroke: false,
      fillOpacity: 1,
      fillColor: f.properties.kind === 'water' ? '#6fa6cd' : '#b9cfae',
    }),
  });

  onChange(['lang'], () => ($('mapnote').textContent = t('map.notiles')));
  fallBack(map, satellite, plain);
  fallBack(map, street, plain);
  satellite.addTo(map);

  let switcher = null;
  const addSwitcher = () => {
    switcher?.remove();
    const names = { [t('map.satellite')]: satellite, [t('map.street')]: street, [t('map.plain')]: plain };
    switcher = L.control.layers(names).addTo(map);
  };
  addSwitcher();
  onChange(['lang'], addSwitcher);
}

/** If no tile of a layer can load (offline or blocked), switch to the plain map and say so. */
function fallBack(map, layer, plain) {
  const note = $('mapnote');
  let loaded = false;
  const failed = () => !loaded && map.hasLayer(layer);
  layer.on('tileload', () => {
    loaded = true;
    note.hidden = true;
  });
  layer.on('tileerror', () => {
    if (!failed()) return;
    setTimeout(() => {
      if (!failed()) return;
      layer.remove();
      plain.addTo(map);
      note.textContent = t('map.notiles');
      note.hidden = false;
      setTimeout(() => (note.hidden = true), 9000);
    }, 1500);
  });
}
