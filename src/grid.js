import proj4 from 'proj4';

const UTM = '+proj=utm +zone=44 +datum=WGS84 +units=m +no_defs';
export const toUTM = (lat, lng) => proj4('WGS84', UTM, [lng, lat]);
export const toLatLng = (x, y) => proj4(UTM, 'WGS84', [x, y]).reverse();

/** The 50 m city grid. Each field is an Int16Array with one value per cell; ward 0 means outside the city. */
export class Grid {
  constructor(meta, values) {
    this.meta = meta;
    this.size = meta.NR * meta.NC;
    if (values.length !== this.size * meta.fields.length)
      throw new Error('grid.bin does not match grid.json');
    this.fields = {};
    meta.fields.forEach((name, i) => {
      this.fields[name] = values.subarray(i * this.size, (i + 1) * this.size);
    });
    this.cells = [];
    for (let i = 0; i < this.size; i++) if (this.fields.ward[i] > 0) this.cells.push(i);
  }

  has(i) {
    return this.fields.ward[i] > 0;
  }

  /** Temperatures and effects are stored as hundredths of a degree. */
  degrees(field, i) {
    return this.fields[field][i] / 100;
  }

  wardMean(ward) {
    return this.meta.wardMeans[ward][0];
  }

  /** Index of the cell at a position, or -1 outside the city. */
  cellAt({ lat, lng }) {
    const { x0, y1, cell, NR, NC } = this.meta;
    const [x, y] = toUTM(lat, lng);
    const c = Math.floor((x - x0) / cell);
    const r = Math.floor((y1 - y) / cell);
    if (r < 0 || c < 0 || r >= NR || c >= NC) return -1;
    const i = r * NC + c;
    return this.has(i) ? i : -1;
  }

  /** UTM position of a cell's centre. */
  centerUTM(i) {
    const { x0, y1, cell, NC } = this.meta;
    return [x0 + ((i % NC) + 0.5) * cell, y1 - (Math.floor(i / NC) + 0.5) * cell];
  }

  center(i) {
    return toLatLng(...this.centerUTM(i));
  }

  /** The four corners of a cell as [lat, lng]. */
  outline(i) {
    const [x, y] = this.centerUTM(i);
    const h = this.meta.cell / 2;
    return [
      [-h, h],
      [h, h],
      [h, -h],
      [-h, -h],
    ].map(([dx, dy]) => toLatLng(x + dx, y + dy));
  }
}
