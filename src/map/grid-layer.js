import L from 'leaflet';
import { CLASS_COLORS, GRID_ZOOM } from '../config.js';
import { toUTM } from '../grid.js';
import { fieldName, mapScenario, state } from '../state.js';

const RGB = CLASS_COLORS.map((c) => c && [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)));
const FILL_ALPHA = 185;
const FILL_ALPHA_CLOSE = 105; // lighter when zoomed in, so houses stay visible

/**
 * Draws the grid pixel by pixel on map tiles. The grid is in UTM and the map in Web Mercator;
 * within one tile the conversion is close to linear, so three tile corners are enough.
 */
export function createGridLayer(grid) {
  const { x0, y1, cell, NR, NC } = grid.meta;
  const { ward } = grid.fields;

  const GridLayer = L.GridLayer.extend({
    createTile(coords) {
      const tile = document.createElement('canvas');
      const size = this.getTileSize();
      tile.width = size.x;
      tile.height = size.y;
      const scenario = mapScenario();
      const lines = coords.z >= GRID_ZOOM;
      if (!scenario && !lines) return tile;

      const origin = coords.scaleBy(size);
      const corner = (dx, dy) => {
        const p = this._map.unproject(origin.add([dx, dy]), coords.z);
        return toUTM(p.lat, p.lng);
      };
      const a = corner(0, 0);
      const b = corner(size.x, 0);
      const d = corner(0, size.y);
      const ax = (b[0] - a[0]) / size.x; // metres east per pixel right
      const ay = (b[1] - a[1]) / size.x;
      const bx = (d[0] - a[0]) / size.y; // metres east per pixel down
      const by = (d[1] - a[1]) / size.y;
      const lineWidth = Math.max(1, Math.hypot(ax, ay));

      const cls = scenario && grid.fields[fieldName('cls', scenario, state.climate)];
      const alpha = lines ? FILL_ALPHA_CLOSE : FILL_ALPHA;
      const [lineShade, lineAlpha] = scenario ? [60, 140] : [255, 170];

      const ctx = tile.getContext('2d');
      const image = ctx.createImageData(size.x, size.y);
      const px = image.data;
      for (let j = 0; j < size.y; j++) {
        for (let i = 0; i < size.x; i++) {
          const x = a[0] + ax * (i + 0.5) + bx * (j + 0.5);
          const y = a[1] + ay * (i + 0.5) + by * (j + 0.5);
          const col = (x - x0) / cell;
          const row = (y1 - y) / cell;
          const c = Math.floor(col);
          const r = Math.floor(row);
          if (r < 0 || c < 0 || r >= NR || c >= NC) continue;
          const k = r * NC + c;
          if (ward[k] <= 0) continue;
          const o = (j * size.x + i) * 4;
          if (lines && ((col - c) * cell < lineWidth || (row - r) * cell < lineWidth)) {
            px[o] = px[o + 1] = px[o + 2] = lineShade;
            px[o + 3] = lineAlpha;
          } else if (cls && RGB[cls[k]]) {
            [px[o], px[o + 1], px[o + 2]] = RGB[cls[k]];
            px[o + 3] = alpha;
          }
        }
      }
      ctx.putImageData(image, 0, 0);
      return tile;
    },
  });
  return new GridLayer({ zIndex: 400 });
}
