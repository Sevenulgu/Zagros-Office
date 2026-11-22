'use strict';
const Manuscript = (() => {
  const { ask, input, integer, select, check, grid, insert, items, tuples, results } = Fieldwork;
  const groups = {};
  let group;
  function category(name) {
    group = name;
    groups[name] = commandCatalog[name] = [];
  }
  function tool(id, title, fn, allowed) {
    id = 'ms-' + id;
    groups[group].push([id, title]);
    Edit.add(id, fn, allowed);
  }
  const els = (sel, root = ed) => [...root.querySelectorAll(sel)];
  const pOK = (c) => c.blocks.length > 0,
    cellOK = (c) => !!c.cell,
    imgOK = (c) => !!c.img;
  function choose(title, label, values, fn) {
    check(values.length, 'Inga val finns ännu.');
    ask(title, [select(label, values)], fn, 'Välj');
  }
  function inline(c, el) {
    const r = c.r?.cloneRange() || document.createRange();
    if (!c.r || !ed.contains(r.commonAncestorContainer)) {
      r.selectNodeContents(ed.lastElementChild || ed);
      r.collapse(false);
    }
    r.deleteContents();
    r.insertNode(el);
    Edit.after(el);
    changed();
  }
  function layout(values) {
    Object.assign(doc.layout, values);
    applyLayout();
    changed();
  }
  const local = (k, f) => {
    try {
      return JSON.parse(getItem('ms-' + k)) ?? f;
    } catch {
      return f;
    }
  };
  const saveLocal = (k, v) => setItem('ms-' + k, JSON.stringify(v));
  const colorField = (title, v) => {
    const x = Edit.textbox(v);
    x.type = 'color';
    return [title, x];
  };
  function nameCheck(s) {
    s = s.trim();
    check(s.length > 0 && s.length <= 60, 'Ange ett namn på 1–60 tecken.');
    return s;
  }
  const defs = () => doc.layout.namedStyles || [];
  const choices = (kind) =>
    defs()
      .filter((s) => !kind || s.kind === kind)
      .map((s) => [s.id, s.name]);
  const styleBy = (id) => defs().find((s) => s.id === id);
  const styleSheet = node('style');
  document.head.append(styleSheet);
  function renderStyles() {
    const css = styleSheet.sheet;
    if (!css) return;
    while (css.cssRules.length) css.deleteRule(0);
    for (const s of defs()) {
      const rule =
        css.cssRules[
          css.insertRule('#editor [data-ms-style="' + CSS.escape(s.id) + '"] {}', css.cssRules.length)
        ];
      Object.assign(rule.style, ManuscriptCodec.styleCSS(s));
    }
  }
  document.addEventListener('paperlayout', renderStyles);
  document.addEventListener('historyrestored', renderStyles);
  function saveDefs(a) {
    doc.layout.namedStyles = a;
    renderStyles();
    changed();
  }
  function setStyle(el, s) {
    for (const k of Object.keys(ManuscriptCodec.styleCSS(s))) el.style[k] = '';
    el.dataset.msStyle = s.id;
  }
  function styleFields(s) {
    return [
      input('Namn', s.name),
      input('Typsnitt', s.font),
      integer('Storlek i punkter', s.size, 5, 144),
      colorField('Textfärg', s.color),
      select('Teckensnittsstil', [
        s.weight,
        ...['Normal', 'Fet', 'Kursiv', 'Fet kursiv'].filter((x) => x !== s.weight),
      ]),
    ];
  }
  function newStyle(c, kind) {
    const at = c.el,
      cs = getComputedStyle(at),
      rgb = (cs.color.match(/\d+/g) || [48, 41, 56])
        .slice(0, 3)
        .map((v) => (+v).toString(16).padStart(2, '0'))
        .join('');
    const initial = {
      name: kind === 'paragraph' ? 'Mitt styckeformat' : 'Min betoning',
      font: cs.fontFamily.split(',')[0].replace(/["']/g, ''),
      size: Math.min(144, Math.max(5, Math.round(parseFloat(cs.fontSize) * 0.75))),
      color: '#' + rgb,
      weight:
        +cs.fontWeight >= 600
          ? cs.fontStyle === 'italic'
            ? 'Fet kursiv'
            : 'Fet'
          : cs.fontStyle === 'italic'
            ? 'Kursiv'
            : 'Normal',
    };
    ask(
      'Skapa formatmall',
      styleFields(initial),
      (name, font, size, color, weight) => {
        name = nameCheck(name);
        check(!defs().some((s) => s.name === name), 'Namnet används redan.');
        const s = {
          id: 'PyStyle' + uid().replace(/-/g, ''),
          name,
          kind,
          font: nameCheck(font),
          size: +size,
          color,
          weight,
        };
        saveDefs([...defs(), s]);
        if (kind === 'paragraph') c.blocks.forEach((p) => setStyle(p, s));
        else Edit.changeText(c, (el) => setStyle(el, s), true);
        changed();
      },
      'Skapa och använd',
    );
  }
  function pickStyle(kind, title, run) {
    choose(title, 'Formatmall', choices(kind), (id) => run(styleBy(id)));
  }
  category('Egna formatmallar');
  tool('createpara', 'Skapa en namngiven styckeformatmall', (c) => newStyle(c, 'paragraph'), pOK);
  tool(
    'applypara',
    'Använd egen styckeformatmall i markeringen',
    (c) =>
      pickStyle('paragraph', 'Styckeformatmall', (s) => {
        c.blocks.forEach((p) => setStyle(p, s));
        changed();
      }),
    (c) => pOK(c) && choices('paragraph').length,
  );
  tool('createchar', 'Skapa en namngiven teckenformatmall', (c) => newStyle(c, 'character'), Edit.selected);
  tool(
    'applychar',
    'Använd en egen teckenformatmall',
    (c) =>
      pickStyle('character', 'Teckenformatmall', (s) => Edit.changeText(c, (el) => setStyle(el, s), true)),
    (c) => Edit.selected(c) && choices('character').length,
  );
  tool(
    'modstyle',
    'Ändra en formatmall i hela dokumentet',
    () =>
      pickStyle(null, 'Ändra formatmall', (s) =>
        ask(
          s.name,
          styleFields(s).slice(1),
          (font, size, color, weight) =>
            saveDefs(
              defs().map((x) => (x === s ? { ...s, font: nameCheck(font), size: +size, color, weight } : x)),
            ),
          'Uppdatera',
        ),
      ),
    () => defs().length,
  );
  tool(
    'renamestyle',
    'Byt namn på en formatmall',
    () =>
      pickStyle(null, 'Byt namn på formatmall', (s) =>
        ask(
          'Nytt namn',
          [input('Namn', s.name)],
          (v) => {
            v = nameCheck(v);
            check(!defs().some((x) => x !== s && x.name === v), 'Namnet används.');
            saveDefs(defs().map((x) => (x === s ? { ...s, name: v } : x)));
          },
          'Spara',
        ),
      ),
    () => defs().length,
  );
  tool(
    'deletestyle',
    'Ta bort en egen formatmall och behåll utseendet',
    () =>
      pickStyle(null, 'Ta bort formatmall', (s) => {
        for (const el of els('[data-ms-style]'))
          if (el.dataset.msStyle === s.id) {
            Object.assign(el.style, ManuscriptCodec.styleCSS(s));
            delete el.dataset.msStyle;
          }
        saveDefs(
          defs()
            .filter((x) => x !== s)
            .map((x) => (x.next === s.id ? { ...x, next: '' } : x)),
        );
      }),
    () => defs().length,
  );
  tool(
    'nextstyle',
    'Välj formatmall för följande stycke',
    () =>
      ask(
        'Format efter Enter',
        [
          select('Aktuell mall', choices('paragraph')),
          select('Nästa stycke', [['normal', 'Brödtext'], ...choices('paragraph')]),
        ],
        (id, next) => saveDefs(defs().map((x) => (x.id === id ? { ...x, next } : x))),
        'Spara',
      ),
    () => choices('paragraph').length,
  );
  tool(
    'styleusage',
    'Visa alla förekomster av en egen formatmall',
    () =>
      pickStyle(null, 'Hitta formatmall', (s) =>
        results(
          s.name,
          els('[data-ms-style]')
            .filter((el) => el.dataset.msStyle === s.id)
            .map((el) => [el, s.name]),
        ),
      ),
    () => defs().length,
  );
  tool(
    'copystyles',
    'Kopiera egna formatmallar från ett annat utkast',
    async () => {
      const list = (await all()).filter((d) => d.id !== doc.id);
      choose(
        'Hämta formatmallar',
        'Källdokument',
        list.map((d) => [d.id, d.name]),
        async (id) => {
          const other = await fetchDoc(id),
            src = other?.layout.namedStyles || [];
          check(src.length, 'Utkastet har inga egna formatmallar.');
          const ids = new Map(
            src.map((s) => [
              s.id,
              defs().find((x) => x.kind === s.kind && x.name === s.name)?.id ||
                'PyStyle' + uid().replace(/-/g, ''),
            ]),
          );
          const added = src
            .filter((s) => !defs().some((x) => x.id === ids.get(s.id)))
            .map((s) => ({
              ...s,
              id: ids.get(s.id),
              next: ids.get(s.next) || (s.next === 'normal' && 'normal') || '',
            }));
          saveDefs([...defs(), ...added]);
          notify(added.length + ' formatmallar kopierades.');
        },
      );
    },
    () => !!db,
  );
  let afterEnter = null;
  ed.addEventListener('beforeinput', (e) => {
    afterEnter = null;
    if (e.inputType !== 'insertParagraph') return;
    const c = Edit.current();
    const s = styleBy(c.p?.dataset.msStyle);
    if (s?.next) afterEnter = { next: s.next, p: c.p };
  });
  ed.addEventListener('input', () => {
    if (!afterEnter) return;
    const { next, p } = afterEnter;
    afterEnter = null;
    const sel = getSelection(),
      el = sel.anchorNode?.nodeType === 1 ? sel.anchorNode : sel.anchorNode?.parentElement,
      current = el?.closest('p,h1,h2,h3,li,div');
    if (!current || current === ed || current === p) return;
    const s = styleBy(next);
    if (s) setStyle(current, s);
    else delete current.dataset.msStyle;
    changed();
  });

  const bookmarks = () => els('[data-bookmark]');
  const bookChoices = () => bookmarks().map((el) => [el.dataset.bookmark, el.dataset.bookmark]);
  const fieldAt = (c) =>
    c.el.closest('[data-word-field]') ||
    (c.r && !c.r.collapsed && els('[data-word-field]').find((el) => c.r.intersectsNode(el)));
  const asField = (code, value) => {
    const el = node('span', value);
    el.dataset.wordField = code;
    return el;
  };
  const refs = () => bookmarks().length > 0;
  const fieldOK = (c) => !!fieldAt(c);
  function updateExtra(el) {
    const code = el.dataset.wordField || '',
      m = /^REF\s+([A-Za-z_]\w*)$/i.exec(code);
    if (m) {
      const target = bookmarks().find((p) => p.dataset.bookmark === m[1]);
      if (!target || target.contains(el)) return;
      el.textContent = target.textContent;
    } else if (/^FILENAME$/i.test(code)) el.textContent = doc.original || doc.name;
    else if (/^NUMCHARS$/i.test(code)) el.textContent = String([...ed.innerText.replace(/\s/g, '')].length);
  }
  category('Bokmärken och fält');
  tool(
    'renamebookmark',
    'Byt namn på bokmärket och uppdatera hänvisningarna',
    () =>
      ask(
        'Byt namn på bokmärke',
        [select('Bokmärke', bookChoices()), input('Nytt namn', 'Avsnitt_1')],
        (old, v) => {
          check(
            /^[A-Za-z_][A-Za-z0-9_]{0,39}$/.test(v) &&
              !bookmarks().some((p) => p.dataset.bookmark === v && v !== old),
            'Välj ett unikt bokmärkesnamn med bokstäver, siffror och understreck.',
          );
          bookmarks().find((e) => e.dataset.bookmark === old).dataset.bookmark = v;
          for (const a of els('a[href]'))
            if (a.getAttribute('href') === '#' + old) a.setAttribute('href', '#' + v);
          for (const f of els('[data-word-field]'))
            if (f.dataset.wordField === 'REF ' + old) f.dataset.wordField = 'REF ' + v;
          changed();
        },
        'Byt namn',
      ),
    refs,
  );
  tool(
    'removebookmark',
    'Radera ett bokmärke och behåll texten',
    () =>
      choose('Ta bort bokmärke', 'Bokmärke', bookChoices(), (id) => {
        delete bookmarks().find((e) => e.dataset.bookmark === id).dataset.bookmark;
        changed();
      }),
    refs,
  );
  tool(
    'booklink',
    'Länka valfri text till ett befintligt bokmärke',
    (c) =>
      ask(
        'Länk till bokmärke',
        [select('Mål', bookChoices()), input('Länktext', c.r?.toString() || 'Gå till avsnittet')],
        (id, v) => {
          const a = node('a', v || id);
          a.setAttribute('href', '#' + id);
          inline(c, a);
        },
        'Infoga',
      ),
    refs,
  );
  tool(
    'reftext',
    'Infoga uppdateringsbar bokmärkestext med REF',
    (c) =>
      choose('Korsreferens till text', 'Bokmärke', bookChoices(), (id) => {
        const target = bookmarks().find((e) => e.dataset.bookmark === id);
        check(!target.contains(c.el), 'Placera referensen utanför bokmärket.');
        inline(c, asField('REF ' + id, target.textContent));
      }),
    refs,
  );
  tool(
    'lockfield',
    'Lås eller lås upp ett dokumentsfält',
    (c) => {
      const f = fieldAt(c);
      if (f.dataset.fieldLock) delete f.dataset.fieldLock;
      else f.dataset.fieldLock = '1';
      notify(f.dataset.fieldLock ? 'Fältet är låst.' : 'Fältet är upplåst.');
      changed();
    },
    fieldOK,
  );
  tool(
    'unlinkfield',
    'Omvandla fältresultatet till vanlig text',
    (c) => {
      const f = fieldAt(c);
      f.replaceWith(...f.childNodes);
      changed();
    },
    fieldOK,
  );
  tool(
    'editfield',
    'Redigera ett fälts instruktion och resultat',
    (c) => {
      const el = fieldAt(c);
      ask(
        'Redigera fält',
        [input('Word-instruktion', el.dataset.wordField), input('Visat värde', el.textContent)],
        (v, s) => {
          check(v.trim(), 'Ange en instruktion.');
          el.dataset.wordField = v.trim();
          el.textContent = s;
          changed();
        },
        'Spara',
      );
    },
    fieldOK,
  );
  tool('fieldcodes', 'Växla mellan fältkoder och fältresultat på skärmen', () => {
    ed.classList.toggle('ms-show-codes');
    notify(ed.classList.contains('ms-show-codes') ? 'Fältkoder visas.' : 'Fältresultat visas.');
  });
  tool('filename', 'Infoga filnamnet som ett Word-fält', (c) =>
    inline(c, asField('FILENAME', doc.original || doc.name)),
  );
  tool('numchars', 'Infoga teckenantal som ett Word-fält', (c) =>
    inline(c, asField('NUMCHARS', String([...plain().replace(/\s/g, '')].length))),
  );

  const tab = (c) => c.cell.closest('table'),
    simple = (c) => {
      if (!c.cell) return false;
      const rows = [...tab(c).rows];
      return rows.every(
        (r) =>
          r.cells.length === rows[0].cells.length &&
          [...r.cells].every((e) => e.rowSpan === 1 && e.colSpan === 1),
      );
    };
  category('Tabellverktyg');
  tool(
    'nested',
    'Infoga en nästlad tabell i aktuell cell',
    (c) =>
      ask(
        'Tabell i cell',
        [integer('Rader', 2, 1, 30), integer('Kolumner', 2, 1, 12)],
        (r, k) => {
          const t = node('table');
          for (let i = 0; i < r; i++) {
            const row = t.insertRow();
            for (let j = 0; j < k; j++) row.insertCell().append(node('br'));
          }
          c.cell.append(t, node('p'));
          Edit.goto(t.rows[0].cells[0]);
          changed();
        },
        'Infoga',
      ),
    cellOK,
  );
  tool(
    'manyrows',
    'Infoga flera tomma rader på en gång',
    (c) =>
      ask(
        'Infoga rader',
        [integer('Antal rader', 3, 1, 100), select('Placering', ['Under', 'Över'])],
        (n, side) => {
          const row = c.cell.parentElement,
            group = row.parentElement;
          for (let i = 0; i < n; i++) {
            const tr = node('tr');
            for (const old of row.cells) tr.append(node(old.localName));
            group.insertBefore(tr, side === 'Över' ? row : row.nextElementSibling);
          }
          changed();
        },
        'Infoga',
      ),
    simple,
  );
  tool(
    'manycols',
    'Infoga flera tomma kolumner på en gång',
    (c) =>
      ask(
        'Infoga kolumner',
        [integer('Antal kolumner', 2, 1, 40), select('Placering', ['Höger', 'Vänster'])],
        (n, side) => {
          const i = c.cell.cellIndex + (side === 'Höger' ? 1 : 0);
          for (const row of tab(c).rows) {
            const before = row.cells[i] || null;
            for (let j = 0; j < n; j++) row.insertBefore(node(row.cells[0].localName), before);
          }
          changed();
        },
        'Infoga',
      ),
    simple,
  );
  tool(
    'cellspacing',
    'Ange avstånd mellan tabellens celler',
    (c) =>
      ask(
        'Cellavstånd',
        [integer('Avstånd i punkter', 3, 0, 36)],
        (n) => {
          const t = tab(c);
          t.dataset.cellSpacing = n;
          t.style.borderCollapse = +n ? 'separate' : 'collapse';
          t.style.borderSpacing = n + 'pt';
          changed();
        },
        'Använd',
      ),
    cellOK,
  );
  tool(
    'fixedrow',
    'Lås en rads höjd till ett exakt mått',
    (c) =>
      ask(
        'Exakt radhöjd',
        [integer('Höjd i punkter', 32, 5, 500)],
        (n) => {
          const row = c.cell.parentElement;
          row.style.height = n + 'pt';
          row.dataset.exactHeight = '1';
          changed();
        },
        'Använd',
      ),
    cellOK,
  );
  tool(
    'cellnowrap',
    'Tillåt eller förhindra radbrytning i en cell',
    (c) => {
      const cell = c.cell;
      if (cell.dataset.noWrap) {
        delete cell.dataset.noWrap;
        cell.style.whiteSpace = '';
      } else {
        cell.dataset.noWrap = '1';
        cell.style.whiteSpace = 'nowrap';
      }
      changed();
    },
    cellOK,
  );
  tool(
    'decimalorder',
    'Sortera tal numeriskt med svenskt decimaltecken',
    (c) => {
      const t = tab(c),
        i = c.cell.cellIndex,
        rows = [...t.rows].slice(1),
        sorted = rows
          .map((row) => [row, Fieldwork.numeric(row.cells[i].textContent)])
          .sort((a, b) => a[1] - b[1]);
      check(
        rows.every((r) => r.parentElement === rows[0].parentElement),
        'Dataraderna måste ligga i samma del av tabellen.',
      );
      for (const [row] of sorted) row.parentElement.append(row);
      changed();
    },
    simple,
  );
  const monthNames = Array.from({ length: 12 }, (_, i) =>
    new Intl.DateTimeFormat('sv-SE', { month: 'long', timeZone: 'UTC' }).format(
      new Date(Date.UTC(2020, i, 1)),
    ),
  );
  function parseTableDate(text) {
    const normalized = text.trim().toLocaleLowerCase('sv');
    const parts = /^(\d{1,2})[ /]+([a-zåäö]+|\d{1,2})[ /]+(\d{4})$/.exec(normalized);
    if (!parts) return Fieldwork.date(normalized);
    const month = /^\d+$/.test(parts[2]) ? Number(parts[2]) : monthNames.indexOf(parts[2]) + 1;
    return Fieldwork.date(parts[3] + '-' + String(month).padStart(2, '0') + '-' + parts[1].padStart(2, '0'));
  }
  tool(
    'datesort',
    'Sortera tabellrader efter svenska datum eller ISO-datum',
    (c) => {
      const t = tab(c),
        i = c.cell.cellIndex,
        rows = [...t.rows].slice(1);
      const sorted = rows
        .map((row) => [row, parseTableDate(row.cells[i].textContent)])
        .sort((a, b) => a[1] - b[1]);
      check(
        rows.every((r) => r.parentElement === rows[0].parentElement),
        'Dataraderna måste ligga i samma del av tabellen.',
      );
      for (const [row] of sorted) row.parentElement.append(row);
      changed();
    },
    simple,
  );
  tool(
    'rowtocol',
    'Förskjut cellerna nedåt vid en ny cell',
    (c) => {
      const t = tab(c),
        i = c.cell.cellIndex,
        y = c.cell.parentElement.rowIndex,
        last = t.insertRow();
      for (let n = 0; n < t.rows[0].cells.length; n++) last.insertCell();
      for (let r = t.rows.length - 1; r > y; r--)
        t.rows[r].cells[i].replaceChildren(...t.rows[r - 1].cells[i].childNodes);
      c.cell.replaceChildren(node('br'));
      changed();
    },
    simple,
  );
  tool(
    'leftinsert',
    'Skjut celler åt höger vid infogning',
    (c) => {
      const t = tab(c),
        row = c.cell.parentElement;
      for (const r of t.rows) r.insertBefore(node(r.cells[0].localName), r === row ? c.cell : null);
      changed();
    },
    simple,
  );

  category('Ekvationsstrukturer');
  const math = (c, k) => ManuscriptCodec.editMath(k, null, (el) => inline(c, el));
  tool('subscript', 'Infoga en ekvation med index', (c) => math(c, 'sub'));
  tool('subsup', 'Infoga en ekvation med index och exponent', (c) => math(c, 'subsup'));
  tool('nthroot', 'Infoga en rot med valfri grad', (c) => math(c, 'nthroot'));
  tool('matrix', 'Infoga en matematisk matris', (c) => math(c, 'matrix'));
  tool('nary', 'Infoga summa, produkt eller integral med gränser', (c) => math(c, 'nary'));
  tool('overbar', 'Infoga ett uttryck med överstreck', (c) => math(c, 'bar'));
  tool('accent', 'Infoga vektor- eller hattaccent över en variabel', (c) => math(c, 'accent'));
  tool('delimit', 'Infoga skalbara parenteser eller absolutbelopp', (c) => math(c, 'delimit'));
  tool('limit', 'Infoga ett gränsvärde med villkor under lim', (c) => math(c, 'limit'));
  tool('aligned', 'Infoga ett ekvationssystem med rader under varandra', (c) => math(c, 'aligned'));

  const blankRecipients = () => ({ cols: [], rows: [], sort: '', filter: null });
  const recipientKey = () => 'recipients-' + doc.id;
  const recipients = () => local(recipientKey(), blankRecipients());
  const storeRec = (x) => saveLocal(recipientKey(), x);
  const hasRec = () => recipients().cols.length > 0;
  const sampleList = 'Namn\tKlass\tTid\nAlex\t7A\t09.00\nBo\t7B\t10.00';
  function readList(text) {
    const lines = text.trim().split(/\r?\n/),
      sep = lines[0].includes('\t') ? '\t' : '|',
      cells = (s) => s.split(sep).map((x) => x.trim());
    const cols = cells(lines.shift());
    check(
      cols.length <= 30 &&
        cols.every((s) => /^[\p{L}_][\p{L}\d_ ]{0,49}$/u.test(s)) &&
        new Set(cols).size === cols.length,
      'Ange unika fältnamn på första raden.',
    );
    check(lines.length > 0 && lines.length <= 500, 'Ange 1–500 mottagare.');
    return {
      ...blankRecipients(),
      cols,
      rows: lines.map((l, i) => {
        const values = cells(l);
        check(values.length === cols.length, 'Fel antal kolumner på rad ' + (i + 2) + '.');
        return { id: uid(), on: true, values };
      }),
    };
  }
  function activeRows(data) {
    let a = data.rows.filter(
      (r) =>
        r.on &&
        (!data.filter ||
          r.values[data.filter.col].toLocaleLowerCase('sv').includes(data.filter.q.toLocaleLowerCase('sv'))),
    );
    if (data.sort !== '') {
      const [col, dir] = data.sort.split(':');
      a.sort((a, b) => a.values[col].localeCompare(b.values[col], 'sv', { numeric: true }) * Number(dir));
    }
    return a;
  }
  const mergeField = (col) => 'MERGEFIELD "' + col + '"';
  function mergedRoot(data, row) {
    const copy = ed.cloneNode(true);
    copy.removeAttribute('id');
    for (const el of els('[data-word-field]', copy)) {
      const code = el.dataset.wordField,
        m = /^MERGEFIELD\s+(?:"([^"]+)"|(\S+))$/i.exec(code);
      if (m) {
        const i = data.cols.indexOf(m[1] || m[2]);
        check(i >= 0, 'Mottagarlistan saknar fältet ' + (m[1] || m[2]) + '.');
        el.replaceWith(row.values[i]);
      }
    }
    return copy;
  }
  const recipientsHelp = 'Mottagarlistan sparas lokalt för det här utkastet.';
  category('Kopplade utskick');
  tool('datasource', 'Anslut en mottagarlista till det aktiva dokumentet', () =>
    ask(
      'Mottagarlista',
      [input('Fältnamn och värden, separerade med tabb eller |', sampleList, true)],
      (s) => {
        storeRec(readList(s));
        notify('Mottagarlistan är ansluten.');
      },
      'Anslut',
      recipientsHelp,
    ),
  );
  tool(
    'addrecipient',
    'Lägg till en mottagare i kopplingen',
    () => {
      const d = recipients();
      ask(
        'Ny mottagare',
        d.cols.map((k) => input(k, '')),
        (...values) => {
          check(
            values.some((v) => v.trim()),
            'Fyll i minst ett värde.',
          );
          d.rows.push({ id: uid(), on: true, values });
          storeRec(d);
        },
        'Lägg till',
      );
    },
    hasRec,
  );
  tool(
    'editrecipient',
    'Redigera uppgifterna för en mottagare',
    () => {
      const d = recipients();
      choose(
        'Redigera mottagare',
        'Mottagare',
        d.rows.map((r) => [r.id, r.values.join(' · ')]),
        (id) => {
          const row = d.rows.find((r) => r.id === id);
          ask(
            'Mottagaruppgifter',
            d.cols.map((x, i) => input(x, row.values[i])),
            (...v) => {
              row.values = v;
              storeRec(d);
            },
            'Spara',
          );
        },
      );
    },
    hasRec,
  );
  tool(
    'pickrecipients',
    'Markera vilka mottagare som ska få utskicket',
    () => {
      const d = recipients();
      section('Välj mottagare');
      const checks = d.rows.map((r) => {
        const l = node('label'),
          cb = node('input');
        cb.type = 'checkbox';
        cb.checked = r.on;
        l.append(cb, ' ' + r.values.join(' · '));
        l.className = 'ms-recipient';
        body.append(l);
        return cb;
      });
      body.append(
        controls(
          button(
            'Spara urval',
            () => {
              d.rows.forEach((r, i) => (r.on = checks[i].checked));
              storeRec(d);
              dialog.close();
            },
            'primary',
          ),
        ),
      );
    },
    hasRec,
  );
  tool(
    'filtermerge',
    'Filtrera mottagare efter ett fältvärde',
    () => {
      const d = recipients();
      ask(
        'Filter för utskick',
        [
          select(
            'Fält',
            d.cols.map((k, i) => [i, k]),
          ),
          input('Innehåller (tomt visar alla)', d.filter?.q || ''),
        ],
        (col, q) => {
          d.filter = q.trim() ? { col: +col, q: q.trim() } : null;
          storeRec(d);
          notify(activeRows(d).length + ' mottagare i urvalet.');
        },
        'Filtrera',
      );
    },
    hasRec,
  );
  tool(
    'sortmerge',
    'Sortera mottagarna före koppling',
    () => {
      const d = recipients();
      ask(
        'Sortera mottagare',
        [
          select(
            'Fält',
            d.cols.map((k, i) => [i, k]),
          ),
          select('Ordning', [
            ['1', 'Stigande'],
            ['-1', 'Fallande'],
          ]),
        ],
        (k, o) => {
          d.sort = k + ':' + o;
          storeRec(d);
        },
        'Sortera',
      );
    },
    hasRec,
  );
  tool(
    'mergefield',
    'Infoga ett riktigt kopplingsfält vid markören',
    (c) =>
      choose('Kopplingsfält', 'Fält', recipients().cols, (k) =>
        inline(c, asField(mergeField(k), '«' + k + '»')),
      ),
    hasRec,
  );
  tool(
    'previewmerge',
    'Förhandsgranska brevet för en vald mottagare',
    () => {
      const d = recipients(),
        a = activeRows(d);
      choose(
        'Förhandsgranska utskick',
        'Mottagare',
        a.map((r) => [r.id, r.values.join(' · ')]),
        (id) => {
          section('Förhandsgranskning');
          const preview = mergedRoot(
            d,
            a.find((r) => r.id === id),
          );
          preview.contentEditable = 'false';
          preview.className = 'reading-pane';
          body.append(preview);
        },
      );
    },
    hasRec,
  );
  tool(
    'mergedocs',
    'Slutför kopplingen till ett redigerbart samlingsdokument',
    async () => {
      const d = recipients(),
        rows = activeRows(d);
      check(
        rows.length && ed.querySelector('[data-word-field^="MERGEFIELD"]'),
        'Infoga ett kopplingsfält och välj minst en mottagare.',
      );
      const wrap = node('div');
      rows.forEach((r, i) => {
        if (i) {
          const hr = node('hr', undefined, 'page-break');
          hr.contentEditable = 'false';
          wrap.append(hr);
        }
        const letter = mergedRoot(d, r);
        const names = new Map();
        for (const target of els('[data-bookmark]', letter)) {
          const old = target.dataset.bookmark;
          const next = 'PyB' + uid().replaceAll('-', '').slice(0, 24);
          names.set(old, next);
          target.dataset.bookmark = next;
        }
        for (const link of els('a[href^="#"]', letter)) {
          const name = names.get(link.getAttribute('href').slice(1));
          if (name) link.setAttribute('href', '#' + name);
        }
        for (const field of els('[data-word-field]', letter)) {
          const match = /^REF (\w+)$/i.exec(field.dataset.wordField);
          if (match && names.has(match[1])) field.dataset.wordField = 'REF ' + names.get(match[1]);
        }
        wrap.append(...letter.childNodes);
      });
      const copy = makeDoc(doc.name + ' – kopplade brev', wrap.innerHTML);
      copy.layout = structuredClone(doc.layout);
      await addDoc(copy);
    },
    hasRec,
  );
  tool(
    'findrecipient',
    'Sök efter en mottagare i alla fält',
    () => {
      const d = recipients();
      ask(
        'Sök mottagare',
        [input('Söktext', '')],
        (s) => {
          check(s.trim(), 'Ange text att söka efter.');
          const a = d.rows.filter((r) =>
            r.values.some((v) => v.toLocaleLowerCase('sv').includes(s.trim().toLocaleLowerCase('sv'))),
          );
          section('Hittade mottagare');
          body.append(
            a.length
              ? grid(
                  d.cols,
                  a.map((r) => r.values),
                )
              : node('p', 'Inga träffar.'),
          );
        },
        'Sök',
      );
    },
    hasRec,
  );

  const revs = () => els('ins[data-revision],del[data-revision]');
  const hasRev = () => revs().length > 0;
  const notes = () => els('[data-comments]').flatMap((el) => Edit.noteData(el).map((n) => [el, n]));
  const hasNotes = () => notes().length > 0;
  const reviewers = () => [...new Set(revs().map((el) => el.dataset.author || 'Redaktör'))];
  function resolve(el, accept) {
    if ((el.tagName === 'INS') === accept) el.replaceWith(...el.childNodes);
    else el.remove();
  }
  function stepRev(c, accept) {
    const a = revs(),
      index = a.findIndex((x) => x.contains(c.el) || (c.r && !c.r.collapsed && c.r.intersectsNode(x)));
    const i = index < 0 ? 0 : index;
    resolve(a[i], accept);
    changed();
    const next = a[i + 1] || a.slice(0, i)[0];
    if (next) Edit.pick(next);
    else notify('Alla ändringar är genomgångna.');
  }
  function authorRev(title, accept) {
    choose(title, 'Granskare', reviewers(), (name) => {
      revs()
        .filter((x) => (x.dataset.author || 'Redaktör') === name)
        .forEach((x) => resolve(x, accept));
      changed();
    });
  }
  function deleteNotes(pred) {
    for (const el of els('[data-comments]')) {
      const a = Edit.noteData(el).filter((n) => !pred(n));
      if (a.length) el.dataset.comments = JSON.stringify(a);
      else delete el.dataset.comments;
    }
    changed();
  }
  category('Granskning och markeringar');
  tool('acceptnext', 'Acceptera en ändring och gå till nästa', (c) => stepRev(c, true), hasRev);
  tool('rejectnext', 'Avvisa en ändring och gå till nästa', (c) => stepRev(c, false), hasRev);
  tool(
    'acceptauthor',
    'Acceptera ändringar från en vald granskare',
    () => authorRev('Acceptera granskarens ändringar', true),
    hasRev,
  );
  tool(
    'rejectauthor',
    'Avvisa ändringar från en vald granskare',
    () => authorRev('Avvisa granskarens ändringar', false),
    hasRev,
  );
  tool(
    'revieweraudit',
    'Visa ändringar från en viss granskare',
    () =>
      choose('Granskarens ändringar', 'Granskare', reviewers(), (n) =>
        results(
          'Ändringar av ' + n,
          revs()
            .filter((x) => (x.dataset.author || 'Redaktör') === n)
            .map((el) => [el, el.tagName === 'INS' ? 'Infogat' : 'Borttaget']),
        ),
      ),
    hasRev,
  );
  tool(
    'commentauthor',
    'Visa kommentarer av en vald författare',
    () =>
      choose(
        'Kommentarer per författare',
        'Författare',
        [...new Set(notes().map(([, n]) => n.author || 'Lärare'))],
        (v) =>
          results(
            v,
            notes()
              .filter(([, n]) => (n.author || 'Lärare') === v)
              .map(([el, n]) => [el, n.text]),
          ),
      ),
    hasNotes,
  );
  tool(
    'searchcomments',
    'Sök efter text i kommentarer',
    () =>
      ask(
        'Sök i kommentarer',
        [input('Sök efter', '')],
        (v) => {
          check(v.trim(), 'Skriv ett sökord.');
          results(
            'Kommentarträffar',
            notes()
              .filter(([, n]) => n.text.toLocaleLowerCase('sv').includes(v.toLocaleLowerCase('sv')))
              .map(([el, n]) => [el, n.text]),
          );
        },
        'Sök',
      ),
    hasNotes,
  );
  tool(
    'delresolved',
    'Radera alla lösta kommentarer',
    () => ask('Radera lösta kommentarer', [], () => deleteNotes((n) => n.resolved), 'Radera'),
    () => notes().some(([, n]) => n.resolved),
  );
  tool(
    'delauthor',
    'Radera kommentarer från en viss granskare',
    () =>
      choose(
        'Radera granskarens kommentarer',
        'Författare',
        [...new Set(notes().map(([, n]) => n.author || 'Lärare'))],
        (v) => deleteNotes((n) => (n.author || 'Lärare') === v),
      ),
    hasNotes,
  );
  tool(
    'printmarkup',
    'Skriv ut en lista över kommentarer och ändringar',
    () => {
      const part = node('article', undefined, 'print-part');
      part.append(
        node('h1', 'Granskningslista · ' + doc.name),
        grid(
          ['Typ', 'Författare', 'Text'],
          [
            ...notes().map(([, n]) => ['Kommentar', n.author, n.text]),
            ...revs().map((e) => [
              e.tagName === 'INS' ? 'Infogat' : 'Borttaget',
              e.dataset.author,
              e.textContent,
            ]),
          ],
        ),
      );
      document.body.append(part);
      document.body.classList.add('print-excerpt');
      try {
        window.print();
      } finally {
        document.body.classList.remove('print-excerpt');
        part.remove();
      }
    },
    () => hasNotes() || hasRev(),
  );

  function imageEffect(c, draw) {
    return OfficeTools.raster(c, draw);
  }
  function pixels(ctx, w, h, fn) {
    const data = ctx.getImageData(0, 0, w, h);
    fn(data.data);
    ctx.putImageData(data, 0, 0);
  }
  function rgb(hex) {
    return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  }
  category('Bildformat och effekter');
  tool(
    'picshape',
    'Beskär bilden till en ellips eller rundad rektangel',
    (c) =>
      choose('Beskär till form', 'Form', ['Ellips', 'Rundad rektangel'], (v) =>
        imageEffect(c, (can, g, img, w, h) => {
          g.beginPath();
          if (v === 'Ellips') g.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, 2 * Math.PI);
          else g.roundRect(0, 0, w, h, Math.min(w, h) * 0.15);
          g.clip();
          g.drawImage(img, 0, 0);
        }),
      ),
    imgOK,
  );
  tool(
    'aspectcrop',
    'Beskär bilden till ett bestämt sidförhållande',
    (c) =>
      choose('Beskär till proportion', 'Proportion', ['1:1', '4:3', '3:2', '16:9', '9:16'], (s) =>
        imageEffect(c, (can, g, img, w, h) => {
          const [a, b] = s.split(':').map(Number),
            cw = Math.min(w, (h * a) / b),
            ch = (cw * b) / a;
          can.width = Math.max(1, Math.round(cw));
          can.height = Math.max(1, Math.round(ch));
          g.drawImage(img, (w - cw) / 2, (h - ch) / 2, cw, ch, 0, 0, can.width, can.height);
        }),
      ),
    imgOK,
  );
  tool(
    'colorkey',
    'Gör en vald färg i bilden genomskinlig',
    (c) =>
      ask(
        'Genomskinlig färg',
        [colorField('Färg', '#ffffff'), integer('Färgtolerans', 8, 0, 100)],
        (hex, t) =>
          imageEffect(c, (_, g, img, w, h) => {
            g.drawImage(img, 0, 0);
            const ref = rgb(hex);
            pixels(g, w, h, (a) => {
              for (let i = 0; i < a.length; i += 4)
                if (ref.every((n, j) => Math.abs(a[i + j] - n) <= +t)) a[i + 3] = 0;
            });
          }),
        'Använd',
      ),
    imgOK,
  );
  tool(
    'duotone',
    'Färga om bilden med två egna toner',
    (c) =>
      ask(
        'Tvåtonsfärg',
        [colorField('Mörk ton', '#49345e'), colorField('Ljus ton', '#f6ead5')],
        (dark, light) =>
          imageEffect(c, (_, g, img, w, h) => {
            g.drawImage(img, 0, 0);
            const a = rgb(dark),
              b = rgb(light);
            pixels(g, w, h, (data) => {
              for (let i = 0; i < data.length; i += 4) {
                const f = (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255;
                for (let j = 0; j < 3; j++) data[i + j] = a[j] + f * (b[j] - a[j]);
              }
            });
          }),
        'Använd',
      ),
    imgOK,
  );
  tool(
    'sharpen',
    'Justera bildens skärpa med kantförstärkning',
    (c) =>
      ask(
        'Skärpa',
        [integer('Styrka i procent', 45, 0, 100)],
        (n) =>
          imageEffect(c, (_, g, img, w, h) => {
            g.drawImage(img, 0, 0);
            pixels(g, w, h, (out) => {
              const src = out.slice(),
                k = n / 100;
              for (let y = 1; y < h - 1; y++)
                for (let x = 1; x < w - 1; x++) {
                  const i = (y * w + x) * 4;
                  for (let j = i; j < i + 3; j++)
                    out[j] =
                      src[j] * (1 + 4 * k) - k * (src[j - 4] + src[j + 4] + src[j - w * 4] + src[j + w * 4]);
                }
            });
          }),
        'Använd',
      ),
    imgOK,
  );
  tool(
    'reflection',
    'Lägg en tonad spegling under bilden',
    (c) =>
      imageEffect(c, (can, g, img, w, h) => {
        const ext = Math.max(1, Math.round(h * 0.3));
        can.height = h + ext;
        g.drawImage(img, 0, 0);
        g.save();
        g.translate(0, 2 * h);
        g.scale(1, -1);
        g.globalAlpha = 0.45;
        g.drawImage(img, 0, 0);
        g.restore();
        g.globalCompositeOperation = 'destination-out';
        const fade = g.createLinearGradient(0, h, 0, h + ext);
        fade.addColorStop(0, 'transparent');
        fade.addColorStop(1, 'black');
        g.fillStyle = fade;
        g.fillRect(0, h, w, ext);
      }),
    imgOK,
  );
  tool(
    'softedge',
    'Tona ut bildens kanter',
    (c) =>
      ask(
        'Mjuka kanter',
        [integer('Bredd i procent', 10, 1, 45)],
        (n) =>
          imageEffect(c, (_, g, img, w, h) => {
            g.drawImage(img, 0, 0);
            const band = Math.max(1, (Math.min(w, h) * n) / 100);
            pixels(g, w, h, (a) => {
              for (let y = 0; y < h; y++)
                for (let x = 0; x < w; x++)
                  a[(y * w + x) * 4 + 3] *= Math.min(1, Math.min(x, y, w - 1 - x, h - 1 - y) / band);
            });
          }),
        'Använd',
      ),
    imgOK,
  );
  tool(
    'pencil',
    'Skapa en blyertsskiss av bilden',
    (c) =>
      imageEffect(c, (_, g, img, w, h) => {
        g.drawImage(img, 0, 0);
        pixels(g, w, h, (a) => {
          const gr = new Uint8Array(w * h);
          for (let i = 0; i < gr.length; i++)
            gr[i] = 0.3 * a[i * 4] + 0.59 * a[i * 4 + 1] + 0.11 * a[i * 4 + 2];
          for (let i = 0; i < gr.length; i++) {
            const edge = Math.abs(gr[i] - gr[i % w ? i - 1 : i]) + Math.abs(gr[i] - gr[i >= w ? i - w : i]);
            a[i * 4] = a[i * 4 + 1] = a[i * 4 + 2] = 255 - Math.min(240, edge * 3);
          }
        });
      }),
    imgOK,
  );
  tool(
    'picturecm',
    'Ställ in bildens bredd och höjd i centimeter',
    (c) => {
      const im = c.img;
      ask(
        'Bildmått',
        [
          input('Bredd i cm', ((im.width * 2.54) / 96).toFixed(2)),
          input('Höjd i cm', ((im.height * 2.54) / 96).toFixed(2)),
          select('Proportioner', ['Behåll enligt bredd', 'Använd båda måtten']),
        ],
        (a, b, mode) => {
          const w = Fieldwork.numeric(a),
            h =
              mode === 'Använd båda måtten' ? Fieldwork.numeric(b) : (w * im.height) / Math.max(1, im.width);
          check(w > 0 && h > 0 && w <= 100 && h <= 100, 'Ange mått mellan 0 och 100 cm.');
          im.width = Math.max(1, Math.round((w * 96) / 2.54));
          im.height = Math.max(1, Math.round((h * 96) / 2.54));
          im.style.aspectRatio = String(w / h);
          changed();
        },
        'Använd',
      );
    },
    imgOK,
  );
  tool(
    'resetpicture',
    'Återställ originalbilden efter redigering i utkastet',
    (c) => {
      const el = c.img;
      el.src = el.dataset.msSource;
      el.width = +el.dataset.msWidth;
      el.height = +el.dataset.msHeight;
      el.style.aspectRatio = '';
      delete el.dataset.msSource;
      delete el.dataset.msWidth;
      delete el.dataset.msHeight;
      changed();
    },
    (c) => !!c.img?.dataset.msSource,
  );

  const autoRules = new Map();
  function switchRule(key, title, pattern, replace) {
    autoRules.set(key, { pattern, replace });
    return () => {
      const active = local('autotype', {});
      active[key] = !active[key];
      saveLocal('autotype', active);
      notify(title + (active[key] ? ' är aktiverat.' : ' är avstängt.'));
    };
  }
  category('Autoformat medan du skriver');
  tool(
    'autocaps',
    'Rätta två inledande versaler medan du skriver',
    switchRule(
      'caps',
      'Två inledande versaler',
      /(?<!\p{L})(\p{Lu})(\p{Lu})(\p{Ll}{2,})(\s)$/u,
      (m, a, b, c, d) => a + b.toLocaleLowerCase('sv') + c + d,
    ),
  );
  tool(
    'autostart',
    'Börja meningar med stor bokstav automatiskt',
    switchRule(
      'sentence',
      'Stor bokstav vid ny mening',
      /(^|[.!?]\s+)(\p{Ll})([\p{L}-]*)(\s)$/u,
      (m, a, b, c, d) => a + b.toLocaleUpperCase('sv') + c + d,
    ),
  );
  tool(
    'autocell',
    'Inled text i en tabellcell med stor bokstav',
    switchRule(
      'cell',
      'Stor bokstav i tabellcell',
      /^(\p{Ll})([\p{L}-]*)(\s)$/u,
      (m, a, b, c) => a.toLocaleUpperCase('sv') + b + c,
    ),
  );
  tool(
    'autodays',
    'Skriv engelska veckodagar med stor bokstav',
    switchRule(
      'days',
      'Engelska veckodagar',
      /\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday)(\s)$/i,
      (m, w, s) => w[0].toUpperCase() + w.slice(1).toLowerCase() + s,
    ),
  );
  tool(
    'autoquote',
    'Använd svenska typografiska citattecken vid inskrivning',
    switchRule('quotes', 'Typografiska citattecken', /["']$/, (m) => (m === '"' ? '”' : '’')),
  );
  tool(
    'autodash',
    'Ersätt dubbla bindestreck med tankstreck när du skriver',
    switchRule('dash', 'Automatiskt tankstreck', /--$/, () => '–'),
  );
  tool(
    'autofraction',
    'Omvandla vanliga bråk direkt vid inskrivning',
    switchRule(
      'fraction',
      'Automatiska bråk',
      /(?<![\d/])(1\/2|1\/4|3\/4)(\s)$/,
      (m, f, s) => ({ '1/2': '½', '1/4': '¼', '3/4': '¾' })[f] + s,
    ),
  );
  tool(
    'autosymbol',
    'Ersätt (c), (r) och (tm) med symboler när du skriver',
    switchRule(
      'symbol',
      'Automatiska symboler',
      /\((c|r|tm)\)$/i,
      (m, x) => ({ c: '©', r: '®', tm: '™' })[x.toLowerCase()],
    ),
  );
  tool(
    'autobold',
    'Gör text mellan asterisker fet när du skriver',
    switchRule('bold', 'Automatisk fetstil', /(?:^|(?<=\s))\*([^\s*][^*\n]*?)\*(\s)$/, (m, t, s) => t + s),
  );
  tool(
    'autolink',
    'Skapa klickbara webbadresser vid inskrivning',
    switchRule('link', 'Automatiska webblänkar', /(https?:\/\/[^\s<>]+)(\s)$/i, (m, t, s) => t + s),
  );
  ed.addEventListener('input', (e) => {
    if (e.isComposing || e.inputType !== 'insertText' || doc.layout.trackText) return;
    const s = getSelection(),
      n = s.anchorNode;
    if (
      !s.isCollapsed ||
      n?.nodeType !== 3 ||
      !ed.contains(n) ||
      n.parentElement.closest('[contenteditable="false"],a')
    )
      return;
    const rules = local('autotype', {});
    let pos = s.anchorOffset;
    for (const [key, { pattern, replace }] of autoRules) {
      if (!rules[key]) continue;
      const parent = n.parentElement,
        block = parent.closest('p,h1,h2,h3,li,td,th') || ed;
      if (key === 'cell' && !parent.closest('td,th')) continue;
      const prefix = document.createRange();
      prefix.selectNodeContents(key === 'cell' ? parent.closest('td,th') : block);
      prefix.setEnd(n, 0);
      const prior = prefix.toString(),
        start = n.data.slice(0, pos),
        found = pattern.exec(start);
      if (
        !found ||
        ((key === 'sentence' || key === 'cell') &&
          found.index === 0 &&
          prior &&
          (key === 'cell' || !/[.!?]\s+$/.test(prior)))
      )
        continue;
      const out = replace(...found),
        r = document.createRange();
      r.setStart(n, found.index);
      r.setEnd(n, pos);
      if (key === 'bold' || key === 'link') {
        const el = key === 'bold' ? node('strong', found[1]) : node('a', found[1]);
        if (key === 'link') {
          if (!Word.href(found[1])) continue;
          el.href = found[1];
        }
        r.deleteContents();
        const rest = document.createTextNode(found[2]);
        const fragment = document.createDocumentFragment();
        fragment.append(el, rest);
        r.insertNode(fragment);
        r.setStart(rest, rest.length);
        r.collapse(true);
        Edit.setRange(r);
        changed();
        break;
      }
      if (found[0] === out) continue;
      n.replaceData(found.index, found[0].length, out);
      pos = found.index + out.length;
      r.setStart(n, pos);
      r.collapse(true);
      Edit.setRange(r);
      changed();
    }
  });

  function runRange(block, start, end) {
    const walk = document.createTreeWalker(block, NodeFilter.SHOW_TEXT),
      r = document.createRange();
    let n,
      pos = 0,
      found = false;
    while ((n = walk.nextNode())) {
      const last = pos + n.length;
      if (!found && start < last) {
        r.setStart(n, start - pos);
        found = true;
      }
      if (found && end <= last) {
        r.setEnd(n, end - pos);
        return r;
      }
      pos = last;
    }
    return null;
  }
  function normalized(str, mode) {
    const begins = [],
      ends = [];
    let folded = '';
    for (const m of str.matchAll(/\P{M}\p{M}*|\p{M}+/gu)) {
      let x = m[0].toLocaleLowerCase('sv');
      if (mode === 'punct') x = x.replace(/\p{P}/gu, '');
      if (mode === 'spaces') x = x.replace(/\s/gu, '');
      if (mode === 'accent') x = x.normalize('NFD').replace(/\p{M}/gu, '');
      for (let j = 0; j < x.length; j++) {
        begins.push(m.index);
        ends.push(m.index + m[0].length);
      }
      folded += x;
    }
    return { folded, begins, ends };
  }
  function matches(query, mode) {
    const q = normalized(query, mode).folded;
    check(q.trim(), 'Ange minst ett sökbart tecken.');
    const hits = [];
    for (const p of Fieldwork.paragraphs()) {
      const str = p.textContent,
        { folded, begins, ends } = normalized(str, mode);
      let at = 0;
      while ((at = folded.indexOf(q, at)) >= 0) {
        const a = begins[at],
          b = ends[at + q.length - 1];
        at += q.length;
        if (
          (mode === 'prefix' && /[\p{L}\p{N}_]$/u.test(str.slice(0, a))) ||
          (mode === 'suffix' && /^[\p{L}\p{N}_]/u.test(str.slice(b)))
        )
          continue;
        const r = runRange(p, a, b);
        if (r) hits.push([r, str.slice(Math.max(0, a - 22), b + 22)]);
        if (hits.length >= 500) return hits;
      }
    }
    return hits;
  }
  function hitsPanel(title, hits) {
    section(title);
    body.append(node('p', hits.length === 500 ? 'De första 500 träffarna' : hits.length + ' träffar'));
    const list = node('div', undefined, 'dlg-list');
    for (const [r, label] of hits)
      list.append(
        button(label, () => {
          dialog.close();
          Edit.setRange(r, true);
        }),
      );
    body.append(list);
  }
  function searchMode(c, title, mode) {
    ask(
      title,
      [input('Söktext', c.r?.toString().slice(0, 80) || '')],
      (v) => hitsPanel(title, matches(v, mode)),
      'Sök',
    );
  }
  category('Precisionssökning');
  tool('findprefix', 'Sök efter början av ord', (c) => searchMode(c, 'Början av ord', 'prefix'));
  tool('findsuffix', 'Sök efter slutet av ord', (c) => searchMode(c, 'Slutet av ord', 'suffix'));
  tool('findnopunct', 'Sök text och ignorera skiljetecken', (c) =>
    searchMode(c, 'Ignorera skiljetecken', 'punct'),
  );
  tool('findnospace', 'Sök text och ignorera mellanrum', (c) =>
    searchMode(c, 'Ignorera mellanrum', 'spaces'),
  );
  tool('findaccent', 'Sök med eller utan diakritiska tecken', (c) =>
    searchMode(c, 'Ignorera diakritiska tecken', 'accent'),
  );
  tool('findhighlight', 'Sök efter text med en viss markeringsfärg', () => {
    const a = els('span,mark,font').filter((el) => el.style.backgroundColor || el.matches('mark'));
    const get = (el) => getComputedStyle(el).backgroundColor;
    choose('Sök markeringsfärg', 'Färg', [...new Set(a.map(get))], (v) =>
      results(
        'Markerad text',
        a.filter((el) => get(el) === v).map((el) => [el, 'Markeringsfärg ' + v]),
      ),
    );
  });
  tool('findlanguage', 'Sök efter text med valt korrekturspråk', () => {
    const a = els('[lang]');
    choose('Korrekturspråk', 'Språk', [...new Set(a.map((el) => el.lang))], (v) =>
      results(
        v,
        a.filter((el) => el.lang === v).map((el) => [el, v]),
      ),
    );
  });
  tool('findsup', 'Sök efter upphöjd eller nedsänkt text', () =>
    choose('Sök teckenläge', 'Teckenläge', ['Upphöjd', 'Nedsänkt'], (v) =>
      results(
        v,
        els('sup,sub,span')
          .filter(
            (el) =>
              el.matches(v === 'Upphöjd' ? 'sup' : 'sub') ||
              el.style.verticalAlign === (v === 'Upphöjd' ? 'super' : 'sub'),
          )
          .map((el) => [el, v]),
      ),
    ),
  );
  tool('findhidden', 'Sök efter dold text i dokumentet', () =>
    results(
      'Dold text',
      els('[data-word-hidden]').map((el) => [el, 'Dold text']),
    ),
  );
  tool('clipreplace', 'Ersätt söktext med text från Urklipp', async (c) => {
    let initial = '';
    try {
      initial = await navigator.clipboard.readText();
    } catch {}
    ask(
      'Ersätt med urklipp',
      [
        input('Sök efter', c.r?.toString() || ''),
        input('Text från Urklipp (Ctrl+V för att klistra in)', initial, true),
      ],
      (q, v) => {
        check(v, 'Klistra in ersättningstext.');
        const a = matches(q, 'literal');
        check(a.length < 500, 'Avgränsa sökningen till färre än 500 träffar.');
        for (const [r] of a.reverse()) {
          r.deleteContents();
          r.insertNode(document.createTextNode(v));
        }
        if (a.length) changed();
        notify(a.length + ' ersättningar.');
      },
      'Ersätt alla',
    );
  });

  function validSizes(w, h) {
    return w >= 50 && h >= 50 && w <= 558 && h <= 558;
  }
  function setPaper(w, h) {
    layout({
      customPaper: [Math.min(w, h), Math.max(w, h)],
      sheet: 'Eget',
      orientation: w > h ? 'landscape' : 'portrait',
    });
  }
  category('Sidlayout och utskriftsmaterial');
  tool('custompaper', 'Ställ in egen pappersbredd och pappershöjd', () => {
    const [w, h] = OfficeOO.dims(doc.layout);
    ask(
      'Anpassad pappersstorlek',
      [integer('Bredd i mm', Math.round(w), 50, 558), integer('Höjd i mm', Math.round(h), 50, 558)],
      (w, h) => {
        check(validSizes(+w, +h), 'Kontrollera pappersmåtten.');
        setPaper(+w, +h);
      },
      'Använd',
    );
  });
  tool('mirror', 'Spegla inner- och yttermarginal på motstående sidor', () =>
    layout({ mirror: !doc.layout.mirror }),
  );
  tool('gutterpos', 'Placera fästmarginalen upptill eller på sidan', () =>
    ask(
      'Placering för inbindning',
      [
        select('Placering', [
          ['left', 'På sidan'],
          ['top', 'Upptill'],
        ]),
        integer('Fästmarginal i mm', doc.layout.gutter || 8, 0, 45),
      ],
      (v, n) => layout({ gutterTop: v === 'top', gutter: +n }),
      'Använd',
    ),
  );
  tool('colgap', 'Bestäm avståndet mellan textspalter', () =>
    ask(
      'Spaltmellanrum',
      [
        integer('Antal spalter', doc.layout.columns > 1 ? doc.layout.columns : 2, 2, 3),
        integer('Avstånd i mm', Math.round(doc.layout.columnGap ?? 12.7), 1, 35),
      ],
      (n, v) => layout({ columns: +n, columnGap: +v }),
      'Använd',
    ),
  );
  tool('colrule', 'Visa eller dölj skiljelinje mellan spalter', () =>
    layout({ columns: Math.max(2, doc.layout.columns || 1), columnRule: !doc.layout.columnRule }),
  );
  tool('colbreak', 'Infoga en manuell spaltbrytning vid markören', (c) => {
    if (!(doc.layout.columns >= 2)) layout({ columns: 2 });
    const br = node('br');
    br.dataset.msColumnBreak = '1';
    inline(c, br);
  });
  tool('borderdist', 'Ställ in sidkantlinjens avstånd från papperskanten', () =>
    ask(
      'Avstånd till sidkantlinje',
      [
        integer('Avstånd i punkter', doc.layout.edgeDistance ?? 18, 0, 31),
        colorField('Kantfärg', doc.layout.pageEdge || '#625575'),
      ],
      (n, col) => layout({ edgeDistance: +n, pageEdge: col }),
      'Använd',
    ),
  );
  tool('borderkind', 'Använd streckad, dubbel eller prickad sidkantlinje', () =>
    ask(
      'Sidkantens linjetyp',
      [
        select('Linjetyp', [
          ['double', 'Dubbel'],
          ['dashed', 'Streckad'],
          ['dotted', 'Prickad'],
          ['single', 'Heldragen'],
        ]),
        colorField('Färg', doc.layout.pageEdge || '#625575'),
      ],
      (v, col) => layout({ edgeKind: v, pageEdge: col }),
      'Använd',
    ),
  );
  tool('envelope', 'Skapa ett kuvert i C5- eller DL-format', () =>
    ask(
      'Nytt kuvert',
      [
        select('Kuvertformat', ['DL · 220 × 110 mm', 'C5 · 229 × 162 mm']),
        input('Avsändare', '', true),
        input('Mottagaradress', '', true),
      ],
      async (t, a, b) => {
        check(b.trim(), 'Ange en mottagaradress.');
        const root = node('div');
        for (const [v, offset] of [
          [a, 0],
          [b, 72],
        ]) {
          const p = node('p');
          v.split('\n').forEach((s, i) => {
            if (i) p.append(node('br'));
            p.append(s);
          });
          p.style.marginTop = offset + 'pt';
          if (offset) p.style.marginLeft = '180pt';
          root.append(p);
        }
        const d = makeDoc('Kuvert', root.innerHTML);
        Object.assign(d.layout, {
          sheet: 'Eget',
          customPaper: t.startsWith('DL') ? [110, 220] : [162, 229],
          orientation: 'landscape',
          margin: 12,
        });
        await addDoc(d);
      },
      'Skapa kuvert',
    ),
  );
  tool('labels', 'Skapa ett A4-ark med utskriftsetiketter', () =>
    ask(
      'Etikettark',
      [
        integer('Kolumner', 3, 1, 5),
        integer('Rader', 7, 1, 16),
        input('Etiketttext, använd radbrytningar', '', true),
      ],
      async (cols, rows, text) => {
        check(text.trim(), 'Ange etiketttext.');
        const t = node('table');
        t.style.width = '100%';
        for (let y = 0; y < rows; y++) {
          const r = t.insertRow();
          r.dataset.exactHeight = '1';
          r.style.height = Math.floor((260 * 72) / 25.4 / rows) + 'pt';
          for (let x = 0; x < cols; x++) {
            const cell = r.insertCell();
            cell.style.verticalAlign = 'middle';
            cell.style.textAlign = 'center';
            for (const line of text.split('\n')) cell.append(node('p', line));
          }
        }
        const d = makeDoc('Etikettark', t.outerHTML);
        Object.assign(d.layout, { sheet: 'A4', orientation: 'portrait', margin: 10 });
        await addDoc(d);
      },
      'Skapa etiketter',
    ),
  );
  return { groups, updateExtra };
})();
