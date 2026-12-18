import { $ } from '../dom.js';
import { t } from '../i18n/index.js';
import { onChange } from '../state.js';

/** True or false questions. Answers survive a change of language. */
export function initQuiz() {
  let answers = [];

  function render() {
    const questions = t('quiz');
    $('questions').innerHTML = questions
      .map(({ q, a, why }, i) => {
        const given = answers[i];
        const done = given !== undefined;
        const button = (value) => {
          const state = !done ? '' : value === a ? 'right' : value === given ? 'wrong' : '';
          return `<button type="button" data-q="${i}" data-a="${value}" class="${state}"${done ? ' disabled' : ''}>${t(`quiz.${value}`)}</button>`;
        };
        const verdict = done ? `<strong>${t(given === a ? 'quiz.right' : 'quiz.wrong')}</strong> ${why}` : '';
        return `<li><p class="q">${q}</p><div class="answers">${button(true)}${button(false)}</div><p class="why" role="status">${verdict}</p></li>`;
      })
      .join('');
    const finished = questions.every((_, i) => answers[i] !== undefined);
    const n = questions.filter(({ a }, i) => answers[i] === a).length;
    $('score').innerHTML = finished
      ? `${t('quiz.score', { n, m: questions.length })} <button type="button" id="again">${t('quiz.again')}</button>`
      : '';
  }

  $('quiz').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.id === 'again') answers = [];
    else answers[Number(b.dataset.q)] = b.dataset.a === 'true';
    render();
    // Drawing the list again drops keyboard focus, so move it to the next question or the retry button.
    const next = $('questions').querySelector('button:not(:disabled)') || $('again');
    next?.focus({ preventScroll: true });
  });
  render();
  onChange(['lang'], render);
}
