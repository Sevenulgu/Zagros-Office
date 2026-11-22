async () => {
  await editorReady;
  const failures = [],
    passed = [];
  function ok(x, label) {
    if (!x) throw Error(label);
  }
  let prints = 0;
  window.print = () => {
    prints++;
  };
  try {
    Object.defineProperty(navigator, 'clipboard', { value: { readText: async () => 'Urklipp' } });
  } catch {}
  const canvas = node('canvas');
  canvas.width = 48;
  canvas.height = 30;
  const g = canvas.getContext('2d');
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, 48, 30);
  g.fillStyle = '#5b3a70';
  g.fillRect(10, 5, 24, 19);
  const png = canvas.toDataURL();
  const para = {
      id: 'PyStyleabc1',
      kind: 'paragraph',
      name: 'Mål',
      font: 'Georgia',
      size: 15,
      color: '#553355',
      weight: 'Fet',
    },
    ch = { ...para, id: 'PyStyleabc2', name: 'Ord', kind: 'character' },
    other = { ...para, id: 'PyStyleabc3', name: 'Importmall' };
  const donor = makeDoc('Mallkälla', '<p>Mall</p>');
  donor.layout.namedStyles = [other];
  await addDoc(donor);
  await saveDraft();
  const active = makeDoc('Redigeringstest', '<p>Text</p>');
  await addDoc(active);
  await saveDraft();
  const allTools = Object.entries(Manuscript.groups);
  ok(
    allTools.length === 10 && allTools.every(([, xs]) => xs.length === 10) && Edit.actions.size >= 594,
    'register',
  );
  const source =
    '<p id="sample" data-ms-style="PyStyleabc1">En käll-kritisk klass arbetar med källor. Åsa läser i skolan.</p><p data-bookmark="Ursprung">Detta är källan.</p><p><span data-word-field="REF Ursprung">Referens</span> <span data-word-field="MERGEFIELD &quot;Namn&quot;">«Namn»</span></p><p id="notes"></p><p><ins data-revision="1" data-author="Lärare">nytt</ins><del data-revision="2" data-author="Lärare">förr</del><ins data-revision="3" data-author="Kollega">nyare</ins></p><p><span style="background-color:yellow" lang="en">highlight</span><sup>2</sup><span data-word-hidden="1">hemligt</span></p><table><tr><th>Datum</th><th>Värde</th></tr><tr><td>2026-02-12</td><td>10,1</td></tr><tr><td>2026-01-07</td><td>2,1</td></tr></table><p><img alt="Provbild" width="48" height="30" src="' +
    png +
    '"></p>';
  const rec = () => JSON.parse(getItem('ms-recipients-' + doc.id)),
    setRec = () =>
      setItem(
        'ms-recipients-' + doc.id,
        JSON.stringify({
          cols: ['Namn', 'Klass'],
          sort: '',
          filter: null,
          rows: [
            { id: 'a', on: true, values: ['Alex', '7A'] },
            { id: 'b', on: true, values: ['Bo', '7B'] },
          ],
        }),
      );
  async function zip() {
    const blob = await Word.write(ed, doc.name, doc.layout);
    return JSZip.loadAsync(await blob.arrayBuffer());
  }
  const autoExamples = {
    autocaps: ['KLocka ', 'Klocka '],
    autostart: ['en ', 'En '],
    autocell: ['svar ', 'Svar '],
    autodays: ['monday ', 'Monday '],
    autoquote: ['"', '”'],
    autodash: ['--', '–'],
    autofraction: ['1/2 ', '½ '],
    autosymbol: ['(c)', '©'],
    autobold: ['*viktigt* ', 'viktigt '],
    autolink: ['https://example.org ', 'https://example.org '],
  };
  for (const [group, cmds] of allTools)
    for (const [id, title] of cmds) {
      const key = id.slice(3);
      try {
        if (dialog.open) dialog.close();
        if (doc.id !== active.id) await choose(active.id);
        doc.layout = { ...baseLayout(), theme: 'papyra', namedStyles: structuredClone([para, ch]) };
        ed.innerHTML = source;
        ed.querySelector('#notes').dataset.comments = JSON.stringify([
          { text: 'testrespons', author: 'Lärare', resolved: true },
          { text: 'annan', author: 'Kollega' },
        ]);
        ed.querySelector('#notes').textContent = 'Kommentar här';
        applyLayout();
        changed();
        setRec();
        setItem('ms-autotype', '{}');
        const table = ed.querySelector('table'),
          img = ed.querySelector('img'),
          p = ed.querySelector('#sample'),
          f = ed.querySelector('[data-word-field]');
        await img.decode();
        let el = p;
        if (group === 'Tabellverktyg') el = table.rows[1].cells[key === 'decimalorder' ? 1 : 0];
        if (['lockfield', 'unlinkfield', 'editfield'].includes(key)) el = f;
        if (group === 'Bildformat och effekter') el = img;
        if (key === 'resetpicture') {
          img.dataset.msSource = png;
          img.dataset.msWidth = 48;
          img.dataset.msHeight = 30;
          img.width = 30;
        }
        if (key === 'acceptnext' || key === 'rejectnext') el = ed.querySelector('ins');
        const r = document.createRange();
        r.selectNodeContents(el);
        if (
          group === 'Ekvationsstrukturer' ||
          ['reftext', 'filename', 'numchars', 'mergefield', 'booklink', 'colbreak'].includes(key)
        )
          r.collapse(false);
        Edit.setRange(r);
        const c = Edit.capture(el, r);
        ok(Edit.actions.get(id).allowed(c), 'disabled');
        const originalPrint = prints;
        await Edit.execute(id, c);
        let rounds = 0;
        while (dialog.open && body.querySelector('.primary') && rounds++ < 4) {
          const inputs = [...body.querySelectorAll('input:not([type=checkbox]),textarea,select')];
          if (key === 'copystyles' && inputs[0]) inputs[0].value = donor.id;
          if (key === 'renamestyle' && inputs[0]?.localName === 'input') inputs[0].value = 'Nytt mallnamn';
          if (key === 'modstyle' && inputs[0]?.localName === 'input') inputs[0].value = 'Arial';
          if (key === 'nextstyle' && inputs.length === 2) inputs[1].value = para.id;
          if (key === 'editfield') {
            inputs[0].value = 'FILENAME';
            inputs[1].value = 'Filnamn';
          }
          if (key === 'editrecipient' && inputs[0]?.localName === 'input') inputs[0].value = 'Ändrat';
          if (key === 'addrecipient') inputs[0].value = 'Charlie';
          if (key === 'filtermerge') inputs[1].value = 'Alex';
          if (key === 'sortmerge') inputs[1].value = '-1';
          if (key === 'pickrecipients') body.querySelector('input').checked = false;
          if (['searchcomments', 'findrecipient'].includes(key))
            inputs[0].value = key === 'findrecipient' ? 'Alex' : 'test';
          const seeks = {
            findprefix: 'käll',
            findsuffix: 'olan',
            findnopunct: 'källkritisk',
            findnospace: 'källorar',
            findaccent: 'Asa',
          };
          if (seeks[key]) inputs[0].value = key === 'findnospace' ? 'klassarbetar' : seeks[key];
          if (key === 'clipreplace') {
            inputs[0].value = 'klass';
            inputs[1].value = 'grupp';
          }
          if (key === 'envelope') inputs[2].value = 'Provperson\n123 45 Testort';
          if (key === 'labels') inputs[2].value = 'Klass 7A';
          if (key === 'picturecm') {
            inputs[0].value = '2';
            inputs[1].value = '1';
          }
          await body.querySelector('.primary').onclick();
          if (body.querySelector('[role=alert]')) throw Error(body.innerText);
        }
        ok(
          rounds < 5 && !(dialog.open && $('dialogTitle').textContent === 'Det gick inte att slutföra'),
          body.innerText,
        );
        const getResults = () => body.querySelectorAll('.dlg-list button').length;
        if (group === 'Ekvationsstrukturer') {
          const math = ed.querySelector('[data-ms-math]');
          ok(math?.querySelector('math') && math.dataset.msArgs, 'Missing editable math');
          const blob = await Word.write(ed, doc.name, doc.layout),
            z = await JSZip.loadAsync(await blob.arrayBuffer());
          ok((await z.file('word/document.xml').async('string')).includes('<m:oMath'), 'native math');
          const out = await Word.read(new File([blob], 'Ord.docx'));
          const wrap = node('div');
          wrap.innerHTML = out.html;
          ok(wrap.querySelector('[data-ms-math]')?.dataset.msArgs === math.dataset.msArgs, 'math roundtrip');
        } else if (group === 'Autoformat medan du skriver') {
          const [raw, expected] = autoExamples[key],
            host = key === 'autocell' ? table.rows[1].cells[0] : p;
          host.textContent = raw;
          const range = document.createRange();
          range.setStart(host.firstChild, raw.length);
          range.collapse(true);
          Edit.setRange(range);
          host.dispatchEvent(
            new InputEvent('input', { bubbles: true, inputType: 'insertText', data: raw.at(-1) }),
          );
          ok(host.textContent === expected, 'auto: ' + host.textContent);
          if (key === 'autobold') ok(host.querySelector('strong'), 'bold');
          if (key === 'autolink') ok(host.querySelector('a[href]'), 'link');
        } else if (group === 'Bildformat och effekter') {
          if (key === 'resetpicture') ok(!img.dataset.msSource && img.width === 48, 'reset');
          else if (key === 'picturecm') ok(img.width === 76, 'cm');
          else {
            ok(img.dataset.msSource === png && img.src.startsWith('data:image/png'), 'pixels');
            await img.decode();
            if (key === 'aspectcrop') ok(img.naturalWidth === img.naturalHeight, 'crop');
            if (key === 'reflection') ok(img.naturalHeight > 30, 'reflection');
          }
        } else if (group === 'Precisionssökning') {
          if (key === 'clipreplace') ok(p.textContent.includes('grupp arbetar'), 'replace');
          else ok(dialog.open && getResults() > 0, 'No results');
        } else {
          const checks = {
            createpara: () => doc.layout.namedStyles.length === 3 && p.dataset.msStyle !== para.id,
            applypara: () => p.dataset.msStyle === para.id,
            createchar: () => doc.layout.namedStyles.length === 3 && p.querySelector('[data-ms-style]'),
            applychar: () => p.querySelector('[data-ms-style="PyStyleabc2"]'),
            modstyle: () => doc.layout.namedStyles[0].font === 'Arial',
            renamestyle: () => doc.layout.namedStyles[0].name === 'Nytt mallnamn',
            deletestyle: () => doc.layout.namedStyles.length === 1 && !p.dataset.msStyle,
            nextstyle: () => doc.layout.namedStyles[0].next === para.id,
            styleusage: () => getResults() > 0,
            copystyles: () => doc.layout.namedStyles.some((s) => s.name === 'Importmall'),
            renamebookmark: () => f.dataset.wordField === 'REF Avsnitt_1',
            removebookmark: () => !ed.querySelector('[data-bookmark]'),
            booklink: () => ed.querySelector('a[href="#Ursprung"]'),
            reftext: () => p.querySelector('[data-word-field="REF Ursprung"]'),
            lockfield: () => f.dataset.fieldLock === '1',
            unlinkfield: () => !f.isConnected,
            editfield: () => f.dataset.wordField === 'FILENAME',
            fieldcodes: () => ed.classList.contains('ms-show-codes'),
            filename: () => p.querySelector('[data-word-field="FILENAME"]'),
            numchars: () => p.querySelector('[data-word-field="NUMCHARS"]'),
            nested: () => c.cell.querySelector('table'),
            manyrows: () => table.rows.length === 6,
            manycols: () => table.rows[0].cells.length === 4,
            cellspacing: () => table.dataset.cellSpacing === '3',
            fixedrow: () => c.cell.parentElement.dataset.exactHeight === '1',
            cellnowrap: () => c.cell.dataset.noWrap === '1',
            decimalorder: () => table.rows[1].cells[1].textContent === '2,1',
            datesort: () => table.rows[1].cells[0].textContent === '2026-01-07',
            rowtocol: () => table.rows.length === 4,
            leftinsert: () => table.rows[1].cells.length === 3,
            datasource: () => rec().cols.length === 3,
            addrecipient: () => rec().rows.length === 3,
            editrecipient: () => rec().rows[0].values[0] === 'Ändrat',
            pickrecipients: () => !rec().rows[0].on,
            filtermerge: () => rec().filter.q === 'Alex',
            sortmerge: () => rec().sort === '0:-1',
            mergefield: () => p.querySelector('[data-word-field]'),
            previewmerge: () => body.querySelector('.reading-pane')?.textContent.includes('Alex'),
            mergedocs: () => doc.name.endsWith('kopplade brev') && ed.textContent.includes('Bo'),
            findrecipient: () => body.querySelector('table')?.textContent.includes('Alex'),
            acceptnext: () => !ed.querySelector('ins[data-revision="1"]') && ed.textContent.includes('nytt'),
            rejectnext: () => !ed.textContent.includes('nytt'),
            acceptauthor: () => !ed.querySelector('del') && ed.textContent.includes('nytt'),
            rejectauthor: () => !ed.querySelector('del') && ed.textContent.includes('förr'),
            revieweraudit: () => getResults() === 2,
            commentauthor: () => getResults() === 1,
            searchcomments: () => getResults() === 1,
            delresolved: () => Edit.noteData(ed.querySelector('#notes')).length === 1,
            delauthor: () => Edit.noteData(ed.querySelector('#notes'))[0].author === 'Kollega',
            printmarkup: () => prints === originalPrint + 1,
            custompaper: () => doc.layout.sheet === 'Eget',
            mirror: () => doc.layout.mirror,
            gutterpos: () => doc.layout.gutter === 8,
            colgap: () => doc.layout.columnGap === 13,
            colrule: () => doc.layout.columnRule,
            colbreak: () => ed.querySelector('[data-ms-column-break]'),
            borderdist: () => doc.layout.edgeDistance === 18,
            borderkind: () => doc.layout.edgeKind === 'double',
            envelope: () => doc.layout.customPaper[0] === 110,
            labels: () => ed.querySelector('table').rows.length === 7,
          };
          ok(checks[key]?.(), key + ' output ' + (dialog.open ? body.innerText : ''));
        }
        passed.push(key);
      } catch (error) {
        failures.push([key, error.message]);
      }
    }
  return { passed: passed.length, failures };
};
