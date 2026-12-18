import { $, setStatus } from '../dom.js';
import { t } from '../i18n/index.js';

/** "Use my location" button. Stays hidden where the browser would refuse (no https, embedded frame). */
export function initLocate(grid, onFound) {
  if (!navigator.geolocation || !isSecureContext || self !== top) return;
  const button = $('locate');
  button.hidden = false;
  button.addEventListener('click', () => {
    setStatus(t('status.locating'));
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const i = grid.cellAt({ lat: coords.latitude, lng: coords.longitude });
        if (i < 0) {
          setStatus(t('status.away'));
          return;
        }
        onFound(i);
        if (coords.accuracy > grid.meta.cell)
          setStatus(t('status.rough', { n: Math.round(coords.accuracy) }));
      },
      () => setStatus(t('status.nolocation')),
      { enableHighAccuracy: true, timeout: 12000 },
    );
  });
}
