'use strict';
const MaterialBar = (() => {
  function add(host, kind, commands) {
    const menu = node('div', undefined, 'quick-command-menu');
    menu.id = 'quick-tools-' + kind;
    menu.popover = 'auto';
    menu.setAttribute('role', 'menu');
    menu.setAttribute('aria-label', 'Snabbverktyg');
    const toggle = button('Snabbverktyg', e => { e.preventDefault(); openMenu(); }, 'material-toggle');
    toggle.popoverTargetElement = menu;
    toggle.type = 'button';
    toggle.append(icon('chevron-down'));
    toggle.setAttribute('aria-haspopup', 'menu');
    toggle.setAttribute('aria-controls', menu.id);
    toggle.setAttribute('aria-expanded', 'false');
    toggle.onmousedown = e => e.preventDefault();

    function closeMenu(focusTrigger) {
      menu.hidePopover();
      if (focusTrigger) toggle.focus({preventScroll:true});
    }
    function openMenu() {
      if (menu.matches(':popover-open')) { closeMenu(true); return; }
      if (kind === 'writer') remember();
      menu.showPopover({source:toggle});
      const anchor = toggle.getBoundingClientRect(), box = menu.getBoundingClientRect();
      menu.style.left = Math.max(4, Math.min(anchor.left, innerWidth - box.width - 4)) + 'px';
      const top = anchor.bottom + box.height + 4 <= innerHeight ? anchor.bottom + 3 : anchor.top - box.height - 3;
      menu.style.top = Math.max(4, top) + 'px';
      menu.querySelector('button:enabled')?.focus({preventScroll:true});
    }
    menu.addEventListener('beforetoggle', e => toggle.setAttribute('aria-expanded', String(e.newState === 'open')));
    toggle.onkeydown = e => {
      if (e.key === 'ArrowDown') { e.preventDefault(); openMenu(); }
    };
    for (const [label, glyph, run, enabled = true] of commands) {
      const item = button(label, protect(() => {closeMenu(true); return run()}), undefined, glyph);
      item.type = 'button'; item.disabled = !enabled; item.tabIndex = -1;
      item.setAttribute('role', 'menuitem');
      item.onmousedown = e => e.preventDefault();
      menu.append(item);
    }
    menu.onkeydown = e => {
      const items = [...menu.querySelectorAll('button:enabled')];
      const index = items.indexOf(document.activeElement);
      const next = {ArrowDown:(index + 1) % items.length, ArrowUp:(index + items.length - 1) % items.length, Home:0, End:items.length - 1}[e.key];
      if (next !== undefined) {e.preventDefault(); items[next]?.focus(); return;}
      if (e.key === 'Escape') {e.preventDefault(); e.stopPropagation(); closeMenu(true);}
      if (e.key === 'Tab') closeMenu(true);
    };
    const start = host.querySelector(kind === 'writer' ? '#tabs [data-tab="format"]' : '.office-menu-tabs .selected');
    if (kind === 'writer') {
      const dismiss = () => { if (menu.matches(':popover-open')) closeMenu(false); };
      document.addEventListener('draftleaving', dismiss);
      start.parentElement.addEventListener('click', e => { if (e.target.closest('[data-tab]')) dismiss(); });
      $('ribbonMeta').querySelector('.ribbon-fold').addEventListener('click', dismiss);
    }
    start.after(toggle);
    host.append(menu);
  }
  return {add};
})();
