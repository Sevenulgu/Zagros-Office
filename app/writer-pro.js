'use strict';
const WriterPro = (() => {
  const TYPEWRITER_KEY = 'sr-typewriter';
  let typewriter = false;
  try { typewriter = localStorage.getItem(TYPEWRITER_KEY) === '1'; } catch {}

  const isWriter = () => typeof doc !== 'undefined' && doc && !doc.layout?.suite && document.body.dataset.office === 'word';

  function placeCaret(el, atEnd = false) {
    if (!el) return;
    const sel = getSelection();
    if (!sel) return;
    const r = document.createRange();
    r.selectNodeContents(el);
    r.collapse(!atEnd);
    sel.removeAllRanges();
    sel.addRange(r);
  }

  function currentBlock() {
    const sel = getSelection();
    if (!sel || !sel.rangeCount) return null;
    const n = sel.anchorNode;
    if (!n || !ed.contains(n)) return null;
    const el = n.nodeType === 1 ? n : n.parentElement;
    const block = el?.closest('p,div,h1,h2,h3,h4,h5,h6,blockquote,pre,li');
    return block && block !== ed ? block : null;
  }

  function insertBlockEl(el, replaceBlock, focusTarget, trailingPara = true) {
    ed.focus();
    const block = replaceBlock || currentBlock();
    const hostBlock = block?.closest('#editor > *') || block;
    let after = null;
    if (trailingPara) {
      after = node('p');
      after.append(node('br'));
    }
    if (replaceBlock && replaceBlock.parentNode) {
      replaceBlock.replaceWith(el);
      if (after && !el.nextElementSibling) el.after(after);
    } else if (hostBlock && hostBlock.parentNode === ed) {
      if (hostBlock.tagName === 'P' && !hostBlock.textContent.trim() && !hostBlock.querySelector('img,table,hr')) {
        hostBlock.replaceWith(el);
      } else {
        hostBlock.after(el);
      }
      if (after && (!el.nextElementSibling || el.nextElementSibling.matches('.doc-toc,.doc-callout,pre,table,ul,ol'))) {
        el.after(after);
      }
    } else {
      ed.append(el);
      if (after) ed.append(after);
    }
    changed();
    if (focusTarget) placeCaret(focusTarget, true);
    else if (after) placeCaret(after, false);
    el.scrollIntoView({ block: 'nearest' });
  }

  /* ---------- Rich Document Building Blocks ---------- */
  function makeChecklistItem(text = '') {
    const li = node('li');
    const cb = node('input');
    cb.type = 'checkbox';
    cb.setAttribute('aria-label', 'Bocka av uppgift');
    const span = node('span');
    if (text) span.textContent = text;
    else span.append(node('br'));
    li.append(cb, span);
    return li;
  }

  function insertChecklist(replaceBlock = null) {
    const ul = node('ul', undefined, 'doc-checklist');
    const first = makeChecklistItem('Uppgift 1');
    const second = makeChecklistItem('Uppgift 2');
    ul.append(first, second);
    insertBlockEl(ul, replaceBlock, first.querySelector('span'), true);
    notify('Checklista infogad.');
  }

  function insertCallout(tone = 'info', replaceBlock = null) {
    const titles = { info: 'Information', tip: 'Tips', warn: 'Viktigt att tänka på' };
    const box = node('div', undefined, 'doc-callout');
    box.dataset.tone = tone;
    const head = node('strong', titles[tone] || 'Faktaruta');
    const bodyP = node('p', 'Skriv en kort sammanfattning eller viktig anteckning här …');
    box.append(head, bodyP);
    insertBlockEl(box, replaceBlock, bodyP, true);
    notify('Faktaruta infogad.');
  }

  function insertCodeBlock(replaceBlock = null) {
    const pre = node('pre', undefined, 'doc-code');
    const code = node('code', '// Skriv kod eller exempel här');
    pre.append(code);
    insertBlockEl(pre, replaceBlock, code, true);
    notify('Kodblock infogat.');
  }

  function insertTable3x3(replaceBlock = null) {
    const table = node('table');
    const thead = node('thead'), hr = node('tr');
    const cols = ['Rubrik 1', 'Rubrik 2', 'Rubrik 3'];
    for (const c of cols) hr.append(node('th', c));
    thead.append(hr);
    const tbody = node('tbody');
    for (let r = 0; r < 2; r++) {
      const tr = node('tr');
      for (let c = 0; c < 3; c++) tr.append(node('td', ''));
      tbody.append(tr);
    }
    table.append(thead, tbody);
    insertBlockEl(table, replaceBlock, hr.firstElementChild, true);
    notify('Tabell (3×3) infogad.');
  }

  function buildTocContent(nav) {
    const headings = Array.from(ed.querySelectorAll('h1,h2,h3')).filter(h => !h.closest('.doc-toc'));
    nav.replaceChildren();
    const headRow = node('div', undefined, 'toc-title');
    headRow.style.display = 'flex';
    headRow.style.justifyContent = 'space-between';
    headRow.style.alignItems = 'center';
    headRow.append(node('span', 'Innehållsförteckning'));
    const refreshBtn = button('Uppdatera', e => {
      e.preventDefault();
      e.stopPropagation();
      buildTocContent(nav);
      changed();
      notify('Innehållsförteckningen uppdaterad.');
    }, 'btn-chip', 'refresh-cw');
    refreshBtn.type = 'button';
    headRow.append(refreshBtn);
    nav.append(headRow);
    const ul = node('ul');
    if (!headings.length) {
      ul.append(node('li', 'Lägg till Rubrik 1–3 i dokumentet och klicka på Uppdatera.'));
    } else {
      headings.forEach((h, i) => {
        const level = Number(h.tagName[1]) || 1;
        const li = node('li', undefined, 'toc-l' + level);
        const link = node('a', h.textContent.trim() || ('Avsnitt ' + (i + 1)));
        link.href = '#';
        link.dataset.tocIndex = String(i);
        link.style.color = 'inherit';
        link.style.textDecoration = 'none';
        li.append(link);
        ul.append(li);
      });
    }
    nav.append(ul);
  }

  function insertToc(replaceBlock = null) {
    const existing = ed.querySelector('.doc-toc');
    if (existing && !replaceBlock) {
      buildTocContent(existing);
      changed();
      existing.scrollIntoView({ block: 'nearest' });
      notify('Innehållsförteckningen uppdaterad.');
      return;
    }
    const nav = node('nav', undefined, 'doc-toc');
    nav.setAttribute('contenteditable', 'false');
    nav.setAttribute('aria-label', 'Innehållsförteckning');
    buildTocContent(nav);
    insertBlockEl(nav, replaceBlock, null, true);
    notify('Innehållsförteckning infogad.');
  }

  function toggleInlineCode() {
    const sel = getSelection();
    if (!sel || !sel.rangeCount || sel.isCollapsed) return;
    const r = sel.getRangeAt(0);
    if (!ed.contains(r.commonAncestorContainer)) return;
    const parentCode = (r.commonAncestorContainer.nodeType === 1 ? r.commonAncestorContainer : r.commonAncestorContainer.parentElement)?.closest('code');
    if (parentCode && ed.contains(parentCode) && !parentCode.closest('pre')) {
      const txt = document.createTextNode(parentCode.textContent);
      parentCode.replaceWith(txt);
      const nr = document.createRange();
      nr.selectNodeContents(txt);
      sel.removeAllRanges();
      sel.addRange(nr);
    } else {
      const code = node('code');
      code.style.cssText = 'font-family:ui-monospace,"SF Mono",Consolas,monospace;background:rgba(0,0,0,.07);padding:1px 5px;border-radius:4px;font-size:.92em';
      const frag = r.extractContents();
      code.append(frag);
      r.insertNode(code);
      const nr = document.createRange();
      nr.selectNodeContents(code);
      sel.removeAllRanges();
      sel.addRange(nr);
    }
    changed();
  }

  /* ---------- Interactive Checklist & TOC Delegation inside #editor ---------- */
  if (typeof ed !== 'undefined' && ed) {
    ed.addEventListener('change', e => {
      const cb = e.target.closest('.doc-checklist input[type=checkbox]');
      if (!cb) return;
      if (cb.checked) cb.setAttribute('checked', '');
      else cb.removeAttribute('checked');
      cb.closest('li')?.classList.toggle('checked', cb.checked);
      changed();
    });

    ed.addEventListener('click', e => {
      const tocLink = e.target.closest('.doc-toc a[data-toc-index]');
      if (tocLink) {
        e.preventDefault();
        const idx = Number(tocLink.dataset.tocIndex);
        const headings = Array.from(ed.querySelectorAll('h1,h2,h3')).filter(h => !h.closest('.doc-toc'));
        const target = headings[idx];
        if (target) {
          target.scrollIntoView({ behavior: 'smooth', block: 'center' });
          Edit.goto?.(target);
        }
        return;
      }
      const refreshBtn = e.target.closest('.doc-toc button');
      if (refreshBtn) {
        e.preventDefault();
        const nav = refreshBtn.closest('.doc-toc');
        if (nav) { buildTocContent(nav); changed(); notify('Innehållsförteckningen uppdaterad.'); }
      }
    });

    ed.addEventListener('keydown', e => {
      if (e.key !== 'Enter' || e.shiftKey || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
      if (!isWriter()) return;
      const sel = getSelection();
      if (!sel || !sel.rangeCount) return;
      const li = (sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentElement)?.closest('.doc-checklist li');
      if (!li) return;
      e.preventDefault();
      const span = li.querySelector('span');
      const ul = li.closest('.doc-checklist');
      if (!span || !span.textContent.trim()) {
        const p = node('p'); p.append(node('br'));
        ul.after(p);
        li.remove();
        if (!ul.children.length) ul.remove();
        placeCaret(p, false);
      } else {
        const nextLi = makeChecklistItem('');
        li.after(nextLi);
        placeCaret(nextLi.querySelector('span'), false);
      }
      changed();
    });
  }

  /* ---------- Floating Selection Formatting Toolbar (.writer-float-bar) ---------- */
  const floatBar = node('div', undefined, 'writer-float-bar');
  floatBar.id = 'writerFloatBar';
  floatBar.setAttribute('role', 'toolbar');
  floatBar.setAttribute('aria-label', 'Snabbformatering för markerad text');
  floatBar.hidden = true;

  const floatButtons = {};
  function addFloatBtn(id, label, text, glyph, run) {
    const b = button(text || '', e => {
      e.preventDefault();
      e.stopPropagation();
      run();
      updateFloatState();
    }, undefined, glyph);
    b.type = 'button';
    b.dataset.float = id;
    b.title = label;
    b.setAttribute('aria-label', 'Snabbformat: ' + label);
    b.onmousedown = e => e.preventDefault();
    floatBar.append(b);
    floatButtons[id] = b;
    return b;
  }
  function addFloatSep() { floatBar.append(node('span', undefined, 'float-sep')); }

  addFloatBtn('bold', 'Fet (Ctrl+B)', 'B', null, () => command('bold'));
  addFloatBtn('italic', 'Kursiv (Ctrl+I)', 'I', null, () => command('italic'));
  floatButtons.italic.style.fontStyle = 'italic';
  addFloatBtn('underline', 'Understruken (Ctrl+U)', 'U', null, () => command('underline'));
  floatButtons.underline.style.textDecoration = 'underline';
  addFloatBtn('strike', 'Genomstruken', 'S', null, () => command('strikeThrough'));
  floatButtons.strike.style.textDecoration = 'line-through';
  addFloatBtn('code', 'Inline-kod', '</>', null, toggleInlineCode);
  addFloatSep();
  addFloatBtn('highlight', 'Överstrykning (gul)', '', 'highlighter', () => {
    const cur = document.queryCommandValue('hiliteColor') || '';
    const isMarked = cur && cur !== 'transparent' && cur !== 'rgba(0, 0, 0, 0)' && cur !== 'rgb(255, 255, 255)';
    command('hiliteColor', isMarked ? 'transparent' : '#ffe68a');
  });
  addFloatBtn('h1', 'Rubrik 1', 'H1', null, () => { command('formatBlock', 'h1'); changed(); });
  addFloatBtn('h2', 'Rubrik 2', 'H2', null, () => { command('formatBlock', 'h2'); changed(); });
  addFloatSep();
  addFloatBtn('link', 'Infoga länk', '', 'link', () => { hideFloatBar(); $('link')?.click(); });
  addFloatBtn('comment', 'Lägg till kommentar', '', 'notebook-pen', () => {
    hideFloatBar();
    const c = Edit.current();
    if (Edit.actions.get('note')?.allowed(c)) Edit.execute('note', c);
  });

  document.body.append(floatBar);

  function hideFloatBar() { floatBar.hidden = true; }

  function updateFloatState() {
    if (floatBar.hidden) return;
    try {
      floatButtons.bold.setAttribute('aria-pressed', String(document.queryCommandState('bold')));
      floatButtons.italic.setAttribute('aria-pressed', String(document.queryCommandState('italic')));
      floatButtons.underline.setAttribute('aria-pressed', String(document.queryCommandState('underline')));
      floatButtons.strike.setAttribute('aria-pressed', String(document.queryCommandState('strikeThrough')));
      const block = currentBlock();
      floatButtons.h1.setAttribute('aria-pressed', String(block?.tagName === 'H1'));
      floatButtons.h2.setAttribute('aria-pressed', String(block?.tagName === 'H2'));
      const sel = getSelection();
      const inCode = !!(sel?.anchorNode && (sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentElement)?.closest('code'));
      floatButtons.code.setAttribute('aria-pressed', String(inCode));
    } catch {}
  }

  let floatTimer = null, pointerDragging = false;
  function scheduleFloatBar() {
    clearTimeout(floatTimer);
    if (pointerDragging) { hideFloatBar(); return; }
    floatTimer = setTimeout(() => {
      if (pointerDragging || !isWriter() || dialog.open || !$('contextMenu')?.hidden || !slashMenu.hidden) { hideFloatBar(); return; }
      const sel = getSelection();
      if (!sel || !sel.rangeCount || sel.isCollapsed || !sel.toString().trim()) { hideFloatBar(); return; }
      if (!ed.contains(sel.anchorNode) || !ed.contains(sel.focusNode)) { hideFloatBar(); return; }
      const ancestor = sel.getRangeAt(0).commonAncestorContainer;
      const el = ancestor.nodeType === 1 ? ancestor : ancestor.parentElement;
      if (el?.closest('.doc-toc')) { hideFloatBar(); return; }
      const rect = sel.getRangeAt(0).getBoundingClientRect();
      if (!rect || (rect.width === 0 && rect.height === 0)) { hideFloatBar(); return; }
      const half = 175;
      const x = Math.max(half + 10, Math.min(innerWidth - half - 10, rect.left + rect.width / 2));
      const y = Math.max(66, rect.top - 10);
      floatBar.style.left = x + 'px';
      floatBar.style.top = y + 'px';
      floatBar.hidden = false;
      updateFloatState();
    }, 50);
  }

  if (typeof ed !== 'undefined' && ed) {
    const startDrag = e => { if (e.button === 0) { pointerDragging = true; hideFloatBar(); } };
    ed.addEventListener('pointerdown', startDrag);
    ed.addEventListener('mousedown', startDrag);
  }
  const endDrag = () => { if (pointerDragging) { pointerDragging = false; scheduleFloatBar(); } };
  window.addEventListener('pointerup', endDrag);
  window.addEventListener('mouseup', endDrag);
  window.addEventListener('pointercancel', endDrag);
  document.addEventListener('selectionchange', scheduleFloatBar);
  $('desk')?.addEventListener('scroll', hideFloatBar, { passive: true });
  document.addEventListener('contextmenu', hideFloatBar, true);
  document.addEventListener('draftleaving', hideFloatBar);

  /* ---------- Slash Commands (/) Quick-Insert Popover (.slash-menu) ---------- */
  const SLASH_ITEMS = [
    { id: 'h1', label: 'Rubrik 1', hint: '# Stor rubrik', glyph: 'type', keys: 'h1 rubrik 1 stor titel', run: b => replaceWithTag(b, 'h1') },
    { id: 'h2', label: 'Rubrik 2', hint: '## Avsnitt', glyph: 'type', keys: 'h2 rubrik 2 underrubrik', run: b => replaceWithTag(b, 'h2') },
    { id: 'h3', label: 'Rubrik 3', hint: '### Delrubrik', glyph: 'type', keys: 'h3 rubrik 3', run: b => replaceWithTag(b, 'h3') },
    { id: 'ul', label: 'Punktlista', hint: 'Lista', glyph: 'list', keys: 'punktlista ul bullets lista', run: b => replaceWithList(b, 'ul') },
    { id: 'ol', label: 'Numrerad lista', hint: '1. 2. 3.', glyph: 'list-ordered', keys: 'numrerad lista ol nummer', run: b => replaceWithList(b, 'ol') },
    { id: 'checklist', label: 'Checklista', hint: 'Avbockning', glyph: 'check-square', keys: 'checklista todo uppgift bocka', run: b => insertChecklist(b) },
    { id: 'quote', label: 'Citat', hint: 'Indraget', glyph: 'quote', keys: 'citat quote blockquote', run: b => replaceWithTag(b, 'blockquote') },
    { id: 'callout-info', label: 'Faktaruta (Info)', hint: 'Blå ruta', glyph: 'info', keys: 'faktaruta info callout ruta', run: b => insertCallout('info', b) },
    { id: 'callout-tip', label: 'Faktaruta (Tips)', hint: 'Grön ruta', glyph: 'sparkles', keys: 'faktaruta tips callout grön', run: b => insertCallout('tip', b) },
    { id: 'callout-warn', label: 'Faktaruta (Varning)', hint: 'Gul ruta', glyph: 'shield-check', keys: 'faktaruta varning viktigt callout', run: b => insertCallout('warn', b) },
    { id: 'code', label: 'Kodblock', hint: 'Monospace', glyph: 'code', keys: 'kodblock code programmering', run: b => insertCodeBlock(b) },
    { id: 'table', label: 'Tabell (3×3)', hint: 'Rutnät', glyph: 'table-2', keys: 'tabell table rutnät kolumner', run: b => insertTable3x3(b) },
    { id: 'toc', label: 'Innehållsförteckning', hint: 'Auto-TOC', glyph: 'list-tree', keys: 'innehållsförteckning toc rubriker', run: b => insertToc(b) },
    { id: 'hr', label: 'Avdelare', hint: 'Linje', glyph: 'minus', keys: 'avdelare linje hr streck', run: b => { const hr = node('hr'); insertBlockEl(hr, b, null, true); } },
    { id: 'pagebreak', label: 'Sidbrytning', hint: 'Ny sida', glyph: 'between-horizontal-start', keys: 'sidbrytning ny sida pagebreak', run: b => { b.textContent = ''; placeCaret(b, false); $('pagebreak')?.click(); } },
    { id: 'date', label: 'Dagens datum', hint: new Date().toLocaleDateString('sv-SE'), glyph: 'calendar-days', keys: 'datum idag dagens date', run: b => { const p = node('p', new Date().toLocaleDateString('sv-SE', { year: 'numeric', month: 'long', day: 'numeric' })); b.replaceWith(p); placeCaret(p, true); changed(); } },
    { id: 'symbol', label: 'Symbol eller emoji', hint: '€ → ✅', glyph: 'smile', keys: 'symbol emoji tecken valuta pil', run: b => { b.textContent = ''; placeCaret(b, false); openSymbolPicker(); } }
  ];

  function replaceWithTag(block, tag) {
    const el = node(tag);
    el.append(node('br'));
    block.replaceWith(el);
    placeCaret(el, false);
    changed();
    formatState?.();
  }
  function replaceWithList(block, tag) {
    const list = node(tag), li = node('li');
    li.append(node('br'));
    list.append(li);
    block.replaceWith(list);
    placeCaret(li, false);
    changed();
    formatState?.();
  }

  const slashMenu = node('div', undefined, 'slash-menu');
  slashMenu.id = 'writerSlashMenu';
  slashMenu.setAttribute('role', 'listbox');
  slashMenu.setAttribute('aria-label', 'Snabbinfogning');
  slashMenu.hidden = true;
  document.body.append(slashMenu);

  let slashState = { block: null, matches: [], activeIdx: 0 };

  function hideSlashMenu() {
    slashMenu.hidden = true;
    slashState = { block: null, matches: [], activeIdx: 0 };
  }

  function runSlashItem(item) {
    const blk = slashState.block;
    hideSlashMenu();
    if (!item || !blk || !ed.contains(blk)) return;
    item.run(blk);
  }

  function renderSlashMenu(matches, rect) {
    slashMenu.replaceChildren();
    slashMenu.append(node('div', 'Infoga block', 'slash-menu-head'));
    matches.forEach((item, idx) => {
      const b = button(item.label, e => { e.preventDefault(); runSlashItem(item); }, idx === slashState.activeIdx ? 'active' : '', item.glyph);
      b.type = 'button';
      b.setAttribute('role', 'option');
      b.setAttribute('aria-selected', String(idx === slashState.activeIdx));
      b.onmousedown = e => e.preventDefault();
      b.onmouseenter = () => {
        slashState.activeIdx = idx;
        slashMenu.querySelectorAll('button').forEach((el, i) => {
          el.classList.toggle('active', i === idx);
          el.setAttribute('aria-selected', String(i === idx));
        });
      };
      b.append(node('small', item.hint));
      slashMenu.append(b);
    });
    const left = Math.max(10, Math.min(innerWidth - 285, rect.left));
    const below = rect.bottom + 6;
    const top = below + 300 > innerHeight ? Math.max(60, rect.top - 310) : below;
    slashMenu.style.left = left + 'px';
    slashMenu.style.top = top + 'px';
    slashMenu.hidden = false;
    hideFloatBar();
  }

  function checkSlash() {
    if (!isWriter() || dialog.open) { hideSlashMenu(); return; }
    const sel = getSelection();
    if (!sel || !sel.rangeCount || !sel.isCollapsed) { hideSlashMenu(); return; }
    const r = sel.getRangeAt(0);
    if (!ed.contains(r.startContainer)) { hideSlashMenu(); return; }
    const el = r.startContainer.nodeType === 1 ? r.startContainer : r.startContainer.parentElement;
    const block = el?.closest('p,div');
    if (!block || block === ed || block.closest('pre,td,th,li,h1,h2,h3,blockquote,.doc-callout,.doc-toc')) { hideSlashMenu(); return; }
    const txt = block.textContent || '';
    const m = /^\/([^\s/]{0,24})$/.exec(txt);
    if (!m) { hideSlashMenu(); return; }
    const q = m[1].toLocaleLowerCase('sv');
    const matches = q ? SLASH_ITEMS.filter(it => (it.label + ' ' + it.keys).toLocaleLowerCase('sv').includes(q)) : SLASH_ITEMS;
    if (!matches.length) { hideSlashMenu(); return; }
    slashState.block = block;
    slashState.matches = matches;
    slashState.activeIdx = Math.min(slashState.activeIdx, matches.length - 1);
    const rect = r.getBoundingClientRect().height ? r.getBoundingClientRect() : block.getBoundingClientRect();
    renderSlashMenu(matches, rect);
  }

  if (typeof ed !== 'undefined' && ed) {
    ed.addEventListener('input', () => {
      checkSlash();
      updateWordGoalUI();
      if (typewriter) centerTypewriter();
    });
    ed.addEventListener('keyup', e => {
      if (['ArrowDown', 'ArrowUp', 'Enter', 'Tab', 'Escape'].includes(e.key)) return;
      checkSlash();
      if (typewriter && ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) centerTypewriter();
    });
    ed.addEventListener('keydown', e => {
      if (slashMenu.hidden || !slashState.matches.length) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        e.stopImmediatePropagation();
        const len = slashState.matches.length;
        slashState.activeIdx = (slashState.activeIdx + (e.key === 'ArrowDown' ? 1 : -1) + len) % len;
        const btns = [...slashMenu.querySelectorAll('button')];
        btns.forEach((b, i) => {
          b.classList.toggle('active', i === slashState.activeIdx);
          b.setAttribute('aria-selected', String(i === slashState.activeIdx));
        });
        btns[slashState.activeIdx]?.scrollIntoView({ block: 'nearest' });
      } else if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        e.stopImmediatePropagation();
        runSlashItem(slashState.matches[slashState.activeIdx]);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        hideSlashMenu();
      }
    }, true);
  }

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      if (!slashMenu.hidden) hideSlashMenu();
      if (!floatBar.hidden) hideFloatBar();
    }
  });
  document.addEventListener('pointerdown', e => {
    if (!slashMenu.hidden && !slashMenu.contains(e.target)) hideSlashMenu();
    if (!floatBar.hidden && !floatBar.contains(e.target) && !ed.contains(e.target)) hideFloatBar();
  });
  document.addEventListener('draftleaving', hideSlashMenu);

  /* ---------- Word Goal Tracker ---------- */
  function countWords() {
    const t = (ed?.innerText || '').trim();
    return t ? t.split(/\s+/).filter(Boolean).length : 0;
  }

  function updateWordGoalUI() {
    const card = $('writerWordGoalCard');
    if (!card || !isWriter()) return;
    const goal = Number(doc?.layout?.wordGoal) || 0;
    if (!goal) { card.remove(); return; }
    const words = countWords();
    const pct = Math.min(100, Math.round((words / goal) * 100));
    const head = card.querySelector('.word-goal-head strong');
    const pctEl = card.querySelector('.word-goal-pct');
    const fill = card.querySelector('.word-goal-fill');
    if (head) head.textContent = words.toLocaleString('sv-SE') + ' / ' + goal.toLocaleString('sv-SE') + ' ord';
    if (pctEl) pctEl.textContent = pct + ' %';
    if (fill) {
      fill.style.width = pct + '%';
      fill.style.background = pct >= 100 ? 'linear-gradient(90deg,#1e8e4e,#30d158)' : '';
    }
  }

  function renderWordGoal(container) {
    if (!container || !isWriter()) return;
    const goal = Number(doc?.layout?.wordGoal) || 0;
    if (!goal) return;
    const card = node('div', undefined, 'word-goal-card');
    card.id = 'writerWordGoalCard';
    card.title = 'Klicka för att ändra ordmål';
    card.style.cursor = 'pointer';
    card.onclick = setWordGoal;
    const head = node('div', undefined, 'word-goal-head');
    head.append(node('span', 'Ordmål'), node('strong', '0 / ' + goal), node('span', '0 %', 'word-goal-pct'));
    const track = node('div', undefined, 'word-goal-track');
    track.append(node('div', undefined, 'word-goal-fill'));
    card.append(head, track);
    container.append(card);
    updateWordGoalUI();
  }

  function setWordGoal() {
    if (!isWriter()) return;
    const current = Number(doc?.layout?.wordGoal) || 500;
    const inp = Edit.textbox(String(current));
    inp.type = 'number';
    inp.min = '0';
    inp.max = '500000';
    inp.step = '50';
    Edit.form('Skrivmål (antal ord)', [['Mål i antal ord (0 = stäng av)', inp]], v => {
      const n = Math.max(0, Math.round(Number(v) || 0));
      doc.layout.wordGoal = n;
      dirty = true;
      saveDraft().catch(() => {});
      OfficeStudio?.wordPanel?.();
      notify(n ? 'Ordmål satt till ' + n.toLocaleString('sv-SE') + ' ord.' : 'Ordmål borttaget.');
    }, 'Spara mål');
  }

  /* ---------- Typewriter Scroll Mode ---------- */
  function centerTypewriter() {
    const desk = $('desk');
    if (!desk || !isWriter()) return;
    const sel = getSelection();
    if (!sel || !sel.rangeCount || !ed.contains(sel.anchorNode)) return;
    const rect = sel.getRangeAt(0).getBoundingClientRect();
    if (!rect || (!rect.top && !rect.height)) return;
    const deskRect = desk.getBoundingClientRect();
    const targetY = deskRect.top + deskRect.height * 0.45;
    const delta = rect.top - targetY;
    if (Math.abs(delta) > 28) desk.scrollBy({ top: delta, behavior: 'smooth' });
  }

  function toggleTypewriter() {
    typewriter = !typewriter;
    try { localStorage.setItem(TYPEWRITER_KEY, typewriter ? '1' : '0'); } catch {}
    document.body.classList.toggle('typewriter-mode', typewriter);
    if (typewriter) centerTypewriter();
    OfficeStudio?.wordPanel?.();
    notify(typewriter ? 'Skrivmaskinsläge aktiverat (markören hålls centrerad).' : 'Skrivmaskinsläge avstängt.');
    return typewriter;
  }

  /* ---------- Contextual Table Toolbar (.writer-table-bar) ---------- */
  const tableBar = node('div', undefined, 'writer-table-bar');
  tableBar.id = 'writerTableBar';
  tableBar.setAttribute('role', 'toolbar');
  tableBar.setAttribute('aria-label', 'Tabellverktyg');
  tableBar.hidden = true;
  let activeTableCell = null;

  function activeTableContext() {
    const sel = getSelection();
    if (!sel || !sel.rangeCount || !ed.contains(sel.anchorNode)) return null;
    const el = sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentElement;
    const cell = el?.closest('td,th');
    const table = cell?.closest('table');
    if (!cell || !table || !ed.contains(table)) return null;
    return { table, row: cell.parentElement, cell, colIndex: cell.cellIndex };
  }

  function addTableAct(id, label, text, cls, fn) {
    const b = button(text, e => {
      e.preventDefault();
      e.stopPropagation();
      const ctx = activeTableContext() || (activeTableCell && ed.contains(activeTableCell) ? {
        table: activeTableCell.closest('table'),
        row: activeTableCell.parentElement,
        cell: activeTableCell,
        colIndex: activeTableCell.cellIndex
      } : null);
      if (!ctx || !ctx.table || !ctx.row) return;
      fn(ctx);
      changed();
      scheduleTableBar();
    }, cls);
    b.type = 'button';
    b.dataset.tableAct = id;
    b.title = label;
    b.setAttribute('aria-label', 'Tabellverktyg: ' + label);
    b.onmousedown = e => e.preventDefault();
    tableBar.append(b);
  }

  function cloneEmptyRow(refRow) {
    const tr = node('tr');
    const count = refRow.cells.length || 3;
    for (let i = 0; i < count; i++) {
      const td = node('td');
      td.append(node('br'));
      tr.append(td);
    }
    return tr;
  }

  addTableAct('row-above', 'Infoga rad ovanför', '+ Rad ↑', '', ({ row }) => {
    const tr = cloneEmptyRow(row);
    row.before(tr);
    placeCaret(tr.cells[0], false);
  });
  addTableAct('row-below', 'Infoga rad nedanför', '+ Rad ↓', '', ({ row }) => {
    const tr = cloneEmptyRow(row);
    row.after(tr);
    placeCaret(tr.cells[0], false);
  });
  addTableAct('col-after', 'Infoga kolumn till höger', '+ Kolumn', '', ({ table, colIndex }) => {
    for (const r of table.rows) {
      const tag = r.cells[0]?.tagName === 'TH' ? 'th' : 'td';
      const cell = node(tag);
      cell.append(node('br'));
      const ref = r.cells[colIndex + 1] || null;
      r.insertBefore(cell, ref);
    }
  });
  addTableAct('del-row', 'Ta bort aktuell rad', '− Rad', '', ({ table, row }) => {
    if (table.rows.length <= 1) { table.remove(); hideTableBar(); return; }
    const next = row.nextElementSibling || row.previousElementSibling;
    row.remove();
    if (next?.cells?.[0]) placeCaret(next.cells[0], false);
  });
  addTableAct('del-col', 'Ta bort aktuell kolumn', '− Kol', '', ({ table, colIndex }) => {
    if ((table.rows[0]?.cells.length || 0) <= 1) { table.remove(); hideTableBar(); return; }
    for (const r of table.rows) if (r.cells[colIndex]) r.cells[colIndex].remove();
  });
  addTableAct('zebra', 'Växla zebraränder i tabellen', 'Randig', '', ({ table }) => {
    table.classList.toggle('zebra-table');
  });
  addTableAct('del-table', 'Ta bort hela tabellen', 'Ta bort', 'danger', ({ table }) => {
    const p = node('p'); p.append(node('br'));
    table.replaceWith(p);
    hideTableBar();
    placeCaret(p, false);
  });
  document.body.append(tableBar);

  function hideTableBar() { tableBar.hidden = true; activeTableCell = null; }

  let tableTimer = null;
  function scheduleTableBar() {
    clearTimeout(tableTimer);
    if (pointerDragging) { hideTableBar(); return; }
    tableTimer = setTimeout(() => {
      if (pointerDragging || !isWriter() || dialog.open || !$('contextMenu')?.hidden || !floatBar.hidden || !slashMenu.hidden) {
        hideTableBar();
        return;
      }
      const ctx = activeTableContext();
      if (!ctx) { hideTableBar(); return; }
      activeTableCell = ctx.cell;
      const rect = ctx.table.getBoundingClientRect();
      if (!rect || rect.height === 0) { hideTableBar(); return; }
      const half = 210;
      const x = Math.max(half + 10, Math.min(innerWidth - half - 10, rect.left + rect.width / 2));
      const y = Math.max(66, rect.top - 8);
      tableBar.style.left = x + 'px';
      tableBar.style.top = y + 'px';
      tableBar.hidden = false;
    }, 65);
  }

  document.addEventListener('selectionchange', scheduleTableBar);
  $('desk')?.addEventListener('scroll', hideTableBar, { passive: true });
  document.addEventListener('contextmenu', hideTableBar, true);
  document.addEventListener('draftleaving', hideTableBar);
  document.addEventListener('pointerdown', e => {
    if (!tableBar.hidden && !tableBar.contains(e.target) && !ed.contains(e.target)) hideTableBar();
  });

  /* ---------- Symbol & Emoji Picker ---------- */
  const SYMBOL_GROUPS = {
    'Valuta & matte': [
      '€', '£', '$', '¥', 'kr', '‰', '±', '×', '÷', '≠', '≤', '≥', '≈', '∞', '°', '℃',
      '½', '¼', '¾', '⅓', '⅔', '√', '∑', '∏', 'π', 'Δ', 'Ω', 'μ', 'α', 'β', '²', '³'
    ],
    'Pilar & typografi': [
      '→', '←', '↑', '↓', '↔', '⇒', '⇐', '⇔', '↗', '↘', '•', '◦', '▪', '–', '—', '…',
      '«', '»', '”', '’', '©', '®', '™', '§', '¶', '†', '‡', '№', '★', '☆', '◆', '●'
    ],
    'Kontor & status': [
      '✅', '❌', '⚠️', 'ℹ️', '⭐', '📌', '📍', '📅', '🕒', '📊', '📈', '📉', '💡', '🔥', '🎯', '🚀',
      '📝', '📎', '📁', '🔒', '🔓', '✉️', '📞', '💬', '👍', '👏', '🤝', '🎉', '🧭', '🛠️', '✨', '📋'
    ]
  };

  function openSymbolPicker() {
    if (!isWriter()) return;
    remember();
    section('Symboler och emoji');
    const groupNames = Object.keys(SYMBOL_GROUPS);
    let activeGroup = groupNames[0];
    const tabs = node('div', undefined, 'symbol-tabs');
    const grid = node('div', undefined, 'symbol-grid');
    grid.id = 'symbolPickerGrid';

    function paintSymbols() {
      tabs.replaceChildren();
      for (const name of groupNames) {
        const b = button(name, () => { activeGroup = name; paintSymbols(); });
        b.type = 'button';
        b.setAttribute('aria-pressed', String(name === activeGroup));
        tabs.append(b);
      }
      grid.replaceChildren();
      for (const ch of SYMBOL_GROUPS[activeGroup]) {
        const btn = button(ch, () => {
          dialog.close();
          restore();
          document.execCommand('insertText', false, ch);
          remember();
          changed();
          notify('Infogade ' + ch);
        }, 'symbol-btn');
        btn.type = 'button';
        btn.title = 'Infoga ' + ch;
        btn.setAttribute('aria-label', 'Infoga ' + ch);
        grid.append(btn);
      }
    }
    paintSymbols();
    body.append(tabs, grid, node('p', 'Klicka på en symbol eller emoji för att infoga den vid markören.', 'dlg-note'));
  }

  /* ---------- Watermark, Page Color & Multi-Column Layout ---------- */
  function syncPaperVisuals() {
    const paper = $('paper');
    if (!paper || !doc) return;
    const wm = (doc.layout?.watermark || '').trim();
    if (wm) paper.dataset.watermark = wm;
    else delete paper.dataset.watermark;
    const bg = (doc.layout?.pageBg || '').trim();
    paper.style.backgroundColor = bg || '';
    const cols = Number(doc.layout?.columns) || 1;
    if (cols > 1) ed.dataset.cols = String(Math.min(3, cols));
    else delete ed.dataset.cols;
    const colSel = $('columnSelect');
    if (colSel) colSel.value = String(cols > 1 ? Math.min(3, cols) : 1);
  }

  function setColumns(n) {
    if (!isWriter()) return;
    const cols = Math.max(1, Math.min(3, Number(n) || 1));
    doc.layout.columns = cols;
    syncPaperVisuals();
    changed();
    notify(cols === 1 ? 'En spalt aktiverad.' : cols + ' spalter aktiverade.');
  }

  function openWatermarkDialog() {
    if (!isWriter()) return;
    const inp = Edit.textbox(doc.layout?.watermark || '');
    inp.placeholder = 't.ex. UTKAST, KONFIDENTIELLT eller EXEMPEL (tomt = ingen)';
    const presets = node('div');
    presets.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 8px';
    for (const txt of ['', 'UTKAST', 'KONFIDENTIELLT', 'EXEMPEL', 'INTERNT']) {
      const chip = button(txt || 'Ingen vattenstämpel', e => { e.preventDefault(); inp.value = txt; }, 'btn-chip');
      chip.type = 'button';
      presets.append(chip);
    }
    Edit.form('Vattenstämpel', [['Text på vattenstämpel', inp]], v => {
      doc.layout.watermark = String(v || '').trim().slice(0, 40);
      syncPaperVisuals();
      changed();
      notify(doc.layout.watermark ? 'Vattenstämpel satt till ”' + doc.layout.watermark + '”.' : 'Vattenstämpel borttagen.');
    }, 'Använd');
    body.insertBefore(presets, body.querySelector('.dlg-actions') || null);
  }

  function openPageColorDialog() {
    if (!isWriter()) return;
    const cur = doc.layout?.pageBg || '#ffffff';
    const picker = node('input');
    picker.type = 'color';
    picker.value = /^#[a-f\d]{6}$/i.test(cur) ? cur : '#ffffff';
    const swatches = node('div');
    swatches.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 8px';
    for (const [label, hex] of [['Vit (standard)', '#ffffff'], ['Varmt papper', '#fdfaf3'], ['Mjuk grå', '#f4f6f8'], ['Sepia', '#f7f1e3'], ['Ljusblå', '#f2f7fc']]) {
      const chip = button(label, e => { e.preventDefault(); picker.value = hex; }, 'btn-chip');
      chip.type = 'button';
      swatches.append(chip);
    }
    Edit.form('Sidfärg', [['Välj pappersfärg', picker]], v => {
      doc.layout.pageBg = v === '#ffffff' ? '' : v;
      syncPaperVisuals();
      changed();
      notify(doc.layout.pageBg ? 'Sidfärg uppdaterad.' : 'Standardvit sidfärg återställd.');
    }, 'Använd');
    body.insertBefore(swatches, body.querySelector('.dlg-actions') || null);
  }

  document.addEventListener('paperlayout', syncPaperVisuals);
  document.addEventListener('draftmounted', syncPaperVisuals);

  /* ---------- Read Aloud (Läs upp högt) ---------- */
  const readBar = node('div', undefined, 'read-aloud-bar');
  readBar.id = 'readAloudBar';
  readBar.setAttribute('role', 'region');
  readBar.setAttribute('aria-label', 'Uppläsning');
  readBar.hidden = true;
  let readPaused = false, readRate = 1.0, readText = '';

  const readLabel = node('span', 'Läser upp …');
  const readPauseBtn = button('Pausa', () => {
    if (!window.speechSynthesis) return;
    if (readPaused) { window.speechSynthesis.resume(); readPaused = false; readPauseBtn.textContent = 'Pausa'; readLabel.textContent = 'Läser upp …'; }
    else { window.speechSynthesis.pause(); readPaused = true; readPauseBtn.textContent = 'Fortsätt'; readLabel.textContent = 'Pausad'; }
  });
  readPauseBtn.type = 'button';
  const rateSel = node('select');
  rateSel.setAttribute('aria-label', 'Uppläsningshastighet');
  for (const r of [0.8, 1.0, 1.25, 1.5]) rateSel.add(new Option(String(r).replace('.', ',') + '×', String(r)));
  rateSel.value = '1';
  rateSel.onchange = () => { readRate = Number(rateSel.value) || 1; if (!readBar.hidden && readText) speakNow(readText); };
  const readStopBtn = button('Stoppa', () => stopReadAloud());
  readStopBtn.type = 'button';
  readBar.append(icon('volume-2'), readLabel, readPauseBtn, rateSel, readStopBtn);
  document.body.append(readBar);

  let voiceSession=0, wordRanges=[];
  function prepareReading(selection){
    wordRanges=[];
    if(!CSS.highlights)return;
    const walker=document.createTreeWalker(ed,NodeFilter.SHOW_TEXT);
    while(walker.nextNode()&&wordRanges.length<12000){
      const n=walker.currentNode;
      if(selection&&!selection.intersectsNode(n))continue;
      if(n.parentElement.closest('[hidden],del,[data-word-hidden]'))continue;
      const start=selection?.startContainer===n?selection.startOffset:0;
      const end=selection?.endContainer===n?selection.endOffset:n.length;
      for(const token of n.data.slice(start,end).matchAll(/[\p{L}\p{N}]+/gu)){
        wordRanges.push({n,start:start+token.index,value:token[0]});
      }
    }
  }
  function speakNow(text) {
    const session=++voiceSession;CSS.highlights?.delete('spoken24');
    readText = text;
    readPaused = false;
    readPauseBtn.textContent = 'Pausa';
    readLabel.textContent = 'Läser upp …';
    readBar.hidden = false;
    if (typeof window.speechSynthesis === 'undefined' || typeof SpeechSynthesisUtterance === 'undefined') return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text.slice(0, 12000));
      u.lang = ed?.lang || 'sv-SE';
      u.rate = readRate;
      let pointer=0;
      u.onboundary=e=>{
        if(e.name!=='word'||session!==voiceSession||!CSS.highlights)return;
        const word=text.slice(e.charIndex).match(/^[\p{L}\p{N}]+/u)?.[0];
        if(!word)return;
        for(let i=pointer;i<Math.min(pointer+12,wordRanges.length);i++){
          const {n,start,value}=wordRanges[i];if(value!==word||!n.isConnected||n.data.slice(start,start+value.length)!==word)continue;
          const range=new Range();range.setStart(n,start);range.setEnd(n,start+word.length);
          CSS.highlights.set('spoken24',new Highlight(range));pointer=i+1;return;
        }
      };
      const expectedText = text;
      u.onend = () => { if(session===voiceSession&&!readPaused){readBar.hidden=true;CSS.highlights?.delete('spoken24');wordRanges=[]} };
      u.onerror = ev => { if(session===voiceSession&&readText===expectedText){readBar.hidden=true;CSS.highlights?.delete('spoken24');wordRanges=[]} };
      window.speechSynthesis.speak(u);
    } catch {}
  }

  function startReadAloud() {
    if (!isWriter()) return;
    const sel=getSelection(),selText=ed.contains(sel?.anchorNode)&&ed.contains(sel?.focusNode)?sel.toString().trim():'';
    prepareReading(selText?sel.getRangeAt(0):null);
    const text = selText || (ed?.innerText || '').trim();
    if (!text) { notify('Skriv eller markera text som ska läsas upp.'); return; }
    speakNow(text);
    notify(selText ? 'Läser upp markerad text.' : 'Läser upp dokumentet.');
  }

  function stopReadAloud() {
    voiceSession++;CSS.highlights?.delete('spoken24');wordRanges=[];
    readBar.hidden = true;
    readPaused = false;
    try { window.speechSynthesis?.cancel(); } catch {}
  }
  document.addEventListener('draftleaving', stopReadAloud);

  /* ---------- Interactive Zoom Slider in Statusbar ---------- */
  function mountZoomSlider() {
    const zoomBtn = $('zoom');
    if (!zoomBtn || $('zoomSlider')) return;
    const slider = node('input');
    slider.type = 'range';
    slider.id = 'zoomSlider';
    slider.min = '50';
    slider.max = '200';
    slider.step = '5';
    slider.value = String(Math.round((typeof zoom === 'number' ? zoom : 1) * 100));
    slider.title = 'Zooma dokumentet';
    slider.setAttribute('aria-label', 'Zoomreglage');
    slider.oninput = () => {
      const pct = Number(slider.value) || 100;
      zoomMode = 'manual';
      zoom = pct / 100;
      document.documentElement.style.setProperty('--zoom', zoom);
      zoomBtn.textContent = Math.round(pct) + ' %';
    };
    zoomBtn.after(slider);
    const syncSlider = () => {
      if (typeof zoom === 'number' && Number.isFinite(zoom)) {
        slider.value = String(Math.max(50, Math.min(200, Math.round(zoom * 100))));
      }
    };
    document.addEventListener('paperlayout', syncSlider);
    $('zoomOut')?.addEventListener('click', () => setTimeout(syncSlider, 0));
    $('zoomIn')?.addEventListener('click', () => setTimeout(syncSlider, 0));
    zoomBtn.addEventListener('click', () => setTimeout(syncSlider, 0));
  }

  document.body.classList.toggle('typewriter-mode', typewriter);
  mountZoomSlider();
  if (typeof doc !== 'undefined' && doc) syncPaperVisuals();

  return {
    insertChecklist,
    insertCallout,
    insertCodeBlock,
    insertTable3x3,
    insertToc,
    toggleInlineCode,
    setWordGoal,
    renderWordGoal,
    updateWordGoalUI,
    toggleTypewriter,
    isTypewriter: () => typewriter,
    openSymbolPicker,
    openWatermarkDialog,
    openPageColorDialog,
    setColumns,
    syncPaperVisuals,
    startReadAloud,
    stopReadAloud,
    hideFloatBar,
    hideTableBar,
    hideSlashMenu
  };
})();
window.WriterPro = WriterPro;
