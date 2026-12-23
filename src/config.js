// Risk colours, yellow to dark red (no green: every part of Nagpur is hot in summer), indexed by the class code stored in the grid (1-6). Names are under "risk" in src/i18n/.
export const CLASS_COLORS = [null, '#ffffb2', '#fecc5c', '#fd8d3c', '#f03b20', '#bd0026', '#d9d9d9'];
export const HIGH = 4; // High and above count as "high risk"
export const NO_RESIDENTS = 6;

export const GRID_ZOOM = 15; // grid lines appear, and a click picks a block
export const BLOCK_ZOOM = 17; // a click from further out zooms to here
export const MOBILE_WIDTH = 900; // keep in step with styles/responsive.css

export const CITY_CENTER = [21.146, 79.088];
export const YOUR_BLOCK = '#1238c4';

// Zero Mile Stone. The welcome map appears outward from here.
export const ZERO_MILE = [21.1498, 79.0806];