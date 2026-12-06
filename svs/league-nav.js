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
