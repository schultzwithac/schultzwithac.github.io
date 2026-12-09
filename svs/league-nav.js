/* Native disclosures work without this script; these handlers improve dismissal. */
(() => {
  const nav = document.querySelector('.svs-nav');
  if (!nav) return;
  const menus = [...nav.querySelectorAll('details')];
  const hide = except => {
    menus.forEach(menu => { if (menu !== except) menu.open = false; });
  };
  menus.forEach(menu => {
    menu.addEventListener('toggle', () => { if (menu.open) hide(menu); });
  });
  document.addEventListener('click', event => {
    if (!nav.contains(event.target) || event.target.closest('.svs-nav-panel a')) hide();
  });
  nav.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    const open = menus.find(menu => menu.open);
    if (!open) return;
    event.preventDefault();
    open.open = false;
    open.querySelector('summary').focus();
  });
})();

/* One page-local index, derived after the deferred archive renderers run. */
document.addEventListener('DOMContentLoaded', () => {
  const main = document.querySelector('main');
  if (!main) return;
  const items = [];
  const mode = main.querySelector('#scenario-mode');
  for (const source of main.querySelectorAll('h2, [data-page-jump], #wrong-opponent')) {
    const modePanel = mode && source.closest('#winner-mode, #score-mode');
    if (source.closest('.owner-card, [data-jump-scope]') &&
        !source.hasAttribute('data-page-jump')) continue;
    if (source.closest('[hidden]') && !modePanel) continue;
    const label = (source.dataset.pageJump || source.textContent).trim();
    if (!label) continue;
    const target = source.dataset.jumpTarget ? document.getElementById(source.dataset.jumpTarget) : source;
    if (!target) continue;
    if (!target.id) {
      const base = label.toLowerCase().normalize('NFKD').replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'section';
      let id = base, suffix = 2;
      while (document.getElementById(id)) id = base + '-' + suffix++;
      target.id = id;
    }
    items.push([target, label, modePanel]);
    target.classList.add('svs-jump-target');
  }
  if (!items.length) return;
  const index = document.createElement('nav');
  index.className = 'svs-page-jumps';
  index.setAttribute('aria-label', 'On this page');
  const caption = document.createElement('span');
  caption.textContent = 'On this page';
  index.append(caption);
  for (const [target, label, modePanel] of items) {
    const link = document.createElement('a');
    link.href = '#' + encodeURIComponent(target.id);
    link.textContent = label;
    if (modePanel) {
      const sync = () => { link.hidden = modePanel.hidden; };
      mode.addEventListener('change', sync);
      sync();
    }
    index.append(link);
  }
  const intro = main.querySelector(':scope > .hero, :scope > .lede') || main.querySelector('h1');
  if (intro) intro.after(index);
  else main.prepend(index);
  // Handle direct URLs for anchors brought to life by the archive scripts.
  const direct = items.find(([target]) => '#' + encodeURIComponent(target.id) === location.hash);
  if (direct) {
    if (direct[2]?.hidden && !mode.disabled) {
      mode.value = direct[2].id === 'score-mode' ? 'scores' : 'picks';
      mode.dispatchEvent(new Event('change'));
    }
    if (!direct[2]?.hidden) direct[0].scrollIntoView();
  }
});
