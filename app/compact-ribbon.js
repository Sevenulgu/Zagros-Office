'use strict';
(() => {
  const format = $('format');
  for (const group of format.querySelectorAll('.rib-group')) group.setAttribute('role', 'group');
  format.addEventListener('pointerdown', remember, true);
  const meta = $('ribbonMeta');
  meta.setAttribute('role', 'group');
  meta.setAttribute('aria-label', 'Dokumentverktyg');
  for (const label of ['Kommentarer', 'Dokumentläge', 'Dela']) {
    meta.querySelector('[aria-label="' + label + '"]').classList.add('doc-control');
  }
})();
