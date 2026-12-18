// Simple building blocks for the two street pictures. All sit on y = ground.

const WALLS = ['#e8c9a0', '#d9a58a', '#c9d2c0', '#e6d9b8', '#d4b3a6'];

export function tree(x, ground, size = 1) {
  const h = 70 * size;
  return `<g class="tree"><path d="M${x} ${ground}V${ground - h * 0.6}" stroke="#6b4a32" stroke-width="${7 * size}"/>
    <circle cx="${x}" cy="${ground - h}" r="${30 * size}" fill="#2f7d3b"/>
    <circle cx="${x - 20 * size}" cy="${ground - h * 0.78}" r="${21 * size}" fill="#3b9148"/>
    <circle cx="${x + 20 * size}" cy="${ground - h * 0.8}" r="${22 * size}" fill="#276c33"/></g>`;
}

export function house(x, ground, width, height, shade = 0) {
  const windows = [];
  for (let y = ground - height + 18; y < ground - 52; y += 38)
    for (let wx = x + 14; wx < x + width - 20; wx += 32)
      windows.push(`<rect class="window" x="${wx}" y="${y}" width="16" height="18"/>`);
  return `<rect x="${x}" y="${ground - height}" width="${width}" height="${height}" fill="${WALLS[shade % WALLS.length]}"/>
    <rect class="roof" x="${x - 4}" y="${ground - height - 7}" width="${width + 8}" height="9"/>
    ${windows.join('')}<rect x="${x + width / 2 - 9}" y="${ground - 32}" width="18" height="32" fill="#6e1a10"/>`;
}

/** Three wavy lines of rising heat. */
export const heat = (x, y) =>
  `<g class="heat">${[0, 22, 44].map((dx, k) => `<path style="animation-delay:${k * 350}ms" d="M${x + dx} ${y}q-9-12 0-24t0-24"/>`).join('')}</g>`;
