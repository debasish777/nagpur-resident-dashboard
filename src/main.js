import '@fontsource-variable/anek-latin/standard.css';
import '@fontsource-variable/anek-devanagari/standard.css';
import 'leaflet/dist/leaflet.css';
import './styles/index.css';

import { BLOCK_ZOOM } from './config.js';
import { loadFacts, loadGrid, loadPlaces, loadWards } from './data.js';
import { $, isMobile, scrollMode, scrollToMap, setHash, setStatus } from './dom.js';
import { firstLanguage, initLanguage, t } from './i18n/index.js';
import { createMap } from './map/index.js';
import { onChange, setState, state } from './state.js';
import { heatRank, wardMeans } from './stats.js';
import { initControls, initLanguageSwitches, initTextLists } from './ui/controls.js';
import { initFuture } from './ui/future.js';
import { initLearn } from './ui/learn.js';
import { initLocate } from './ui/locate.js';
import { initNav } from './ui/nav.js';
import { initQuiz } from './ui/quiz.js';
import { initPledges, renderReport } from './ui/report.js';
import { initSearch } from './ui/search.js';
import { initWardsTable } from './ui/wards-table.js';
import { initWelcome } from './ui/welcome.js';

async function start() {
  state.lang = firstLanguage();
  initLanguage();
  initLanguageSwitches();
  initTextLists();
  initControls();
  initQuiz();
  initPledges();
  initNav();
  onChange(['lang'], () => setStatus(''));

  const loading = [loadWards(), loadPlaces(), loadFacts(), loadGrid()];
  loading.forEach((p) => p.catch(() => {})); // errors are reported where each one is awaited
  const [wardsLoading, placesLoading, factsLoading, gridLoading] = loading;
  initWelcome(wardsLoading);

  initLearn(await factsLoading);
  const { nature, places } = await placesLoading;
  const map = createMap($('map'), { wards: await wardsLoading, nature });

  const goToWard = (ward) => {
    setState({ block: null });
    map.goToWard(ward);
    setStatus(t('status.ward', { n: ward }));
    scrollToMap();
  };
  const goToPlace = (place) => {
    setState({ block: null });
    map.goTo([place.lat, place.lng], 16);
    setStatus(t('status.place', { name: place.name[state.lang] }));
    scrollToMap();
  };
  initSearch({ wardNumbers: map.wardNumbers, places, onWard: goToWard, onPlace: goToPlace });

  const grid = await gridLoading;
  // Ranks and ward averages for each year and future, worked out the first time they are needed.
  const ranks = {};
  const means = {};
  const stats = {
    rank: (field, value) => (ranks[field] ??= heatRank(grid, field))(value),
    wardMean: (field, ward) =>
      field === 'lst_B26' ? grid.wardMean(ward) : (means[field] ??= wardMeans(grid, field)).get(ward),
  };
  $('loading').remove();

  const pickBlock = (i) => {
    setState({ block: i });
    setStatus('');
    if (isMobile()) $('report').scrollIntoView({ behavior: scrollMode(), block: 'start' });
    else if (scrollY > 0) scrollTo({ top: 0, behavior: scrollMode() });
  };

  // One place decides what the panel shows: instructions, or the selected block's result.
  onChange(['block'], () => {
    const i = state.block;
    const selected = i !== null;
    $('finder').hidden = $('hint').hidden = selected;
    $('report').hidden = !selected;
    if (selected) {
      map.showBlock(grid, i);
      renderReport(grid, stats, i);
      setHash(`#block-${i}`);
    } else {
      map.clearBlock();
      setHash('#check');
    }
  });
  onChange(
    ['year', 'path', 'climate', 'lang'],
    () => state.block !== null && renderReport(grid, stats, state.block),
  );
  onChange(['year', 'path', 'climate'], map.redraw);

  map.addGrid(grid, pickBlock);
  initFuture(grid);
  initWardsTable(grid, goToWard);
  initLocate(grid, (i) => {
    map.goTo(grid.center(i), BLOCK_ZOOM);
    pickBlock(i);
  });

  // A link ending in #block-12345 opens that block.
  const openLinkedBlock = () => {
    const i = Number(/^#block-(\d+)$/.exec(location.hash)?.[1] ?? NaN);
    if (!grid.has(i) || i === state.block) return;
    map.goTo(grid.center(i), BLOCK_ZOOM, false);
    setState({ block: i });
  };
  openLinkedBlock();
  addEventListener('hashchange', openLinkedBlock);
}

start().catch((error) => {
  console.error(error);
  const box = $('loading');
  if (!box) return;
  const show = () => (box.textContent = t(navigator.onLine ? 'map.failed' : 'map.offline'));
  show();
  onChange(['lang'], show);
});