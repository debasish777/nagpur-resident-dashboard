/** Mark the menu link of the section being read. */
export function initNav() {
  const links = [...document.querySelectorAll('.top nav a')];
  const sections = links.map((a) => document.querySelector(a.hash));
  const update = () => {
    const line = innerHeight * 0.4;
    let current = 0;
    sections.forEach((s, i) => s.getBoundingClientRect().top <= line && (current = i));
    if (scrollY + innerHeight >= document.documentElement.scrollHeight - 4) current = links.length - 1;
    links.forEach((a, i) =>
      i === current ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'),
    );
  };
  addEventListener('scroll', update, { passive: true });
  update();
}
