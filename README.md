# Nagpur Resident Dashboard

Helps residents of Nagpur understand urban heat: how hot it gets around their home, why cities heat up, and what they can do. In English, Hindi and Marathi. Plain HTML, CSS and JavaScript, with [Leaflet](https://leafletjs.com) for the map and [Vite](https://vite.dev) for development and builds. There is no server code.

## Run it

Needs Node.js 22 or newer.

```
npm install
npm run dev
```

Open the address it prints. Opening `index.html` directly does not work, because browsers block modules and data files loaded from disk.

| Command | What it does |
|---|---|
| `npm run dev` | Development server that reloads as you edit |
| `npm test` | Checks the data and calculations against the model summary |
| `npm run build` | Makes the finished site in `dist/` |
| `npm run preview` | Serves `dist/` locally |
| `npm run format` | Tidies code style |

## Structure

```
index.html              Page structure and fixed text
public/data/            Data files, loaded by the browser
src/
  main.js               Starts the page and connects the parts
  config.js             Risk classes, colours, zoom levels
  state.js              Shared state: year, pathway, climate, selected block
  data.js               Loads the data files
  grid.js               The 50 m grid: positions and values
  stats.js              City and ward calculations (no page code)
  i18n/                 All text in English, Hindi and Marathi
  dom.js                Small page and formatting helpers
  map/                  Leaflet map, backgrounds, heat grid layer
  ui/                   One file per part of the page
  styles/               One file per part of the page
tests/                  Run with npm test
tools/                  Python scripts that make the data
```

A control calls `setState`. Each part that depends on that value has registered with `onChange` and redraws itself.

## Where to change things

| To change | Edit |
|---|---|
| Any wording | `src/i18n/en.js`, `hi.js` and `mr.js` |
| Names of lakes and parks | `public/data/places.json` |
| Risk colours | `src/config.js` |
| Quiz questions | `quiz` in each language file |
| The street pictures | `src/ui/learn.js` and `src/ui/drawing.js` |
| Site colours | the variables at the top of `src/styles/base.css` |

## Languages

`index.html` marks each text with a key, such as `data-i18n="quiz.title"`, and scripts call `t('quiz.title')`. The text for each key is in `src/i18n/`. The language files must have the same keys and the same `{values}`; `npm test` checks this.

To add a language, copy `en.js`, translate it, add it to `LANGUAGES` in `src/i18n/index.js` and to `LANGUAGE_NAMES` in `src/ui/controls.js`, and add names to `places.json`.

## What the browser remembers

The chosen language and the ticked steps stay in the visitor's own browser. Nothing is sent anywhere. The welcome screen shows on each visit, except when a link opens a result directly.

## Update the data

1. Run `tools/build_city_grid.py`. It writes `city_grid_arrays.npz` and `city_grid_summary.csv`.
2. Run `python tools/pack_for_web.py city_grid_arrays.npz public/data/wards.geojson public/data`.
3. Copy the new `city_grid_summary.csv` into `tests/` and run `npm test`.

The model accuracy figures under "Technical details" are typed into `about.techtext` in each language file and need a manual edit.

## Put it online

- **Vercel:** import this GitHub repository in Vercel. It detects Vite automatically; use `npm run build` as the build command and `dist` as the output directory. Pushes to `main` deploy to production, and other branches get preview deployments.
- **Netlify or Cloudflare Pages:** build command `npm run build`, output folder `dist`.
- **Your own server:** upload the contents of `dist/`.

"Use my location" needs an https address. Before a busy public launch, check the usage terms for the Esri imagery and OpenStreetMap tiles.

## Data sources

Landsat 8/9 (USGS), GHSL (EC JRC), NASA NEX-GDDP-CMIP6, Census of India 2011, own local climate zone classification. Lakes, parks and street map © OpenStreetMap contributors. Satellite imagery © Esri.
