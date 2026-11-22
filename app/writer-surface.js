'use strict';
(() => {
  const paper = $('paper'), desk = $('desk');
  let drag = null, scrollFrame = 0;

  function caretAt(x, y) {
    const box = ed.getBoundingClientRect(), view = desk.getBoundingClientRect();
    if (box.bottom <= view.top || box.top >= view.bottom) return null;
    const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
    const caret = document.caretRangeFromPoint(
      clamp(x, Math.max(box.left, view.left) + 1, Math.min(box.right, view.right) - 1),
      clamp(y, Math.max(box.top, view.top) + 1, Math.min(box.bottom, view.bottom) - 1)
    );
    return caret && ed.contains(caret.startContainer) ? caret : null;
  }
  function extendDrag() {
    const caret = caretAt(drag.x, drag.y);
    if (!caret) return;
    getSelection().setBaseAndExtent(drag.node, drag.offset, caret.startContainer, caret.startOffset);
    remember();
  }
  function scrollDrag() {
    scrollFrame = 0;
    if (!drag) return;
    const view = desk.getBoundingClientRect();
    const dy = drag.y < view.top + 16 ? -12 : drag.y > view.bottom - 16 ? 12 : 0;
    if (!dy) return;
    const previous = desk.scrollTop;
    desk.scrollTop += dy;
    if (desk.scrollTop === previous) return;
    extendDrag();
    scrollFrame = requestAnimationFrame(scrollDrag);
  }
  function finish() {
    drag = null;
    cancelAnimationFrame(scrollFrame);
    scrollFrame = 0;
  }
  // The editor keeps native word selection and drag-and-drop inside an existing selection.
  // A fresh text drag uses a stable DOM anchor even when the pointer crosses the page margin.
  paper.addEventListener('mousedown', e => {
    if (e.button !== 0 || e.detail > 1 || e.defaultPrevented || !ed.isContentEditable) return;
    if (e.target !== paper && (!ed.contains(e.target) || e.target.closest('img,a,input,button,[contenteditable=false]'))) return;
    const caret = caretAt(e.clientX, e.clientY);
    if (!caret) return;
    const sel = getSelection(), extend = e.shiftKey && ed.contains(sel.anchorNode);
    if (!extend && e.target !== paper && !sel.isCollapsed && sel.rangeCount) {
      const selected = sel.getRangeAt(0);
      if (caret.compareBoundaryPoints(Range.START_TO_START, selected) > 0 &&
          caret.compareBoundaryPoints(Range.END_TO_END, selected) < 0) return;
    }
    drag = {node:extend ? sel.anchorNode : caret.startContainer,
      offset:extend ? sel.anchorOffset : caret.startOffset, x:e.clientX, y:e.clientY};
    e.preventDefault();
    ed.focus({preventScroll:true});
    extendDrag();
  });
  document.addEventListener('mousemove', e => {
    if (!drag) return;
    if (!(e.buttons & 1)) { finish(); return; }
    drag.x = e.clientX;
    drag.y = e.clientY;
    extendDrag();
    if (!scrollFrame) scrollFrame = requestAnimationFrame(scrollDrag);
  });
  document.addEventListener('mouseup', e => {
    if (!drag || e.button !== 0) return;
    drag.x = e.clientX;
    drag.y = e.clientY;
    extendDrag();
    finish();
  });
  window.addEventListener('blur', finish);
  document.addEventListener('draftleaving', finish);
  ed.addEventListener('click', e => {
    if (e.button !== 0 || e.detail !== 3 || e.shiftKey) return;
    const block = e.target.closest('p,li,blockquote,h1,h2,h3,h4,h5,h6,td,th');
    if (block) Edit.pick(block);
  });

  $('table').onclick = () => {
    const insertion = Edit.liveRange()?.cloneRange(), docId = doc.id;
    section('Infoga tabell');
    const rows = node('input'), columns = node('input'), header = node('input');
    for (const [input, max] of [[rows, 30], [columns, 10]]) {
      input.type = 'number'; input.required = true; input.min = 1; input.max = max;
      input.step = 1; input.value = 3;
    }
    header.type = 'checkbox';
    header.checked = true;
    const label = node('label');
    label.append(header, ' Använd första raden som rubrikrad');
    function insert(height, width) {
      if (doc.id !== docId) { dialog.close(); return; }
      const table = node('table');
      for (let i = 0; i < height; i++) {
        const row = table.insertRow();
        for (let j = 0; j < width; j++) {
          const cell = node(header.checked && i === 0 ? 'th' : 'td');
          cell.append(node('br'));
          row.append(cell);
        }
      }
      const existing = new Set(ed.querySelectorAll('table'));
      dialog.close();
      if (insertion && ed.contains(insertion.commonAncestorContainer)) Edit.setRange(insertion);
      insertHTML(table.outerHTML + '<p><br></p>');
      const added = Array.from(ed.querySelectorAll('table')).find(t => !existing.has(t));
      if (added) Edit.pick(added.rows[0].cells[0], true);
    }
    const grid = node('div', undefined, 'table-picker');
    grid.setAttribute('role', 'group');
    grid.setAttribute('aria-label', 'Välj tabellstorlek');
    const sizeLabel = node('p', 'Välj storlek i rutnätet eller ange antal nedan.', 'table-size-label');
    const sizes = node('div', undefined, 'table-sizes');
    sizes.append(field('Rader', rows), field('Kolumner', columns));
    const across = 8, down = 6;
    function dimensions(h, w) {
      return w + (w === 1 ? ' kolumn, ' : ' kolumner, ') + h + (h === 1 ? ' rad' : ' rader');
    }
    function showSize() {
      const h = rows.valueAsNumber, w = columns.valueAsNumber;
      const valid = rows.validity.valid && columns.validity.valid;
      sizeLabel.textContent = valid ? dimensions(h, w) : 'Välj 1–30 rader och 1–10 kolumner.';
      for (const tile of grid.children) {
        tile.classList.toggle('chosen', valid && h <= down && w <= across &&
          Number(tile.dataset.rows) <= h && Number(tile.dataset.columns) <= w);
      }
    }
    rows.oninput = columns.oninput = showSize;
    function preview(cell) {
      rows.value = cell.dataset.rows;
      columns.value = cell.dataset.columns;
      for (const tile of grid.children) tile.tabIndex = tile === cell ? 0 : -1;
      showSize();
    }
    for (let h = 1; h <= down; h++) {
      for (let w = 1; w <= across; w++) {
        const cell = node('button');
        cell.type = 'button'; cell.dataset.rows = h; cell.dataset.columns = w;
        cell.tabIndex = h === 1 && w === 1 ? 0 : -1;
        cell.setAttribute('aria-label', dimensions(h, w));
        cell.onpointerenter = cell.onfocus = () => preview(cell);
        cell.onclick = () => insert(h, w);
        grid.append(cell);
      }
    }
    showSize();
    grid.onkeydown = e => {
      const delta = {ArrowRight:[1,0],ArrowLeft:[-1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
      if (!delta) return;
      e.preventDefault();
      const w = Math.min(across, Math.max(1, Number(e.target.dataset.columns) + delta[0]));
      const h = Math.min(down, Math.max(1, Number(e.target.dataset.rows) + delta[1]));
      grid.children[(h - 1) * across + w - 1].focus();
    };
    const submit = button('Infoga', () => {
      if (rows.reportValidity() && columns.reportValidity()) insert(rows.valueAsNumber, columns.valueAsNumber);
    }, 'primary');
    body.append(sizeLabel, grid, sizes, label, controls(submit));
  };
})();
