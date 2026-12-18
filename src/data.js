import { Grid } from './grid.js';

const url = (file) => `${import.meta.env.BASE_URL}data/${file}`;

async function get(file) {
  const res = await fetch(url(file));
  if (!res.ok) throw new Error(`${file}: HTTP ${res.status}`);
  return res;
}
const json = async (file) => (await get(file)).json();

export const loadWards = () => json('wards.geojson');
export const loadFacts = () => json('facts.json');

export async function loadPlaces() {
  const [nature, places] = await Promise.all(['nature.geojson', 'places.json'].map(json));
  return { nature, places };
}

export async function loadGrid() {
  const [meta, buffer] = await Promise.all([json('grid.json'), get('grid.bin').then((r) => r.arrayBuffer())]);
  return new Grid(meta, new Int16Array(await gunzip(buffer)));
}

// grid.bin is gzipped. Some servers unpack it on the way, so check for the gzip signature first.
async function gunzip(buffer) {
  const head = new Uint8Array(buffer, 0, 2);
  if (head[0] !== 0x1f || head[1] !== 0x8b) return buffer;
  const stream = new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).arrayBuffer();
}
