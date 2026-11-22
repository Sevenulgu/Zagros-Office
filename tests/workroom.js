async () => {
  await editorReady;
  const groups = Object.entries(Companion.groups),
    failures = [],
    passed = [];
  function ok(value, message) {
    if (!value) throw Error(message);
  }
  ok(
    Edit.actions.size >= 494 && groups.length === 10 && groups.every(([, tools]) => tools.length === 10),
    'Command registry',
  );
  const mark = 'Källa "ord" 50:- 59° 51\' 29" H2O 3x5 12345 elev\'s 1/2 4m2 (-3) A -> B A. Svensson hej ,';
  const scratch =
    '<h1>Rubrik.</h1><h1>Ny rubrik</h1><p class="writing">' +
    mark +
    '</p><p class="b">Ett något längre stycke.</p><p class="b">Kort.</p><p class="b">Kort.</p><p>Det här är en hel mening.</p><p>Det här är en hel mening.</p><p>TODO mycketlångtsammansattordmedöverttrettiotecken</p><p></p><p></p><p><a href="https://example.org"></a></p><p><img alt="" width="60" src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a438AAAAASUVORK5CYII="></p>' +
    '<hr class="page-break"><hr class="page-break"><table class="first"><tr><th>Grupp</th><th>Tal</th><th>Vikt</th></tr><tr><td>A</td><td>2</td><td>3</td></tr><tr><td>A</td><td>6</td><td>1</td></tr><tr><td></td><td>4</td><td>2</td></tr></table>' +
    '<table class="other"><tr><th>Grupp</th><th>Belopp</th><th>Belopp</th></tr><tr><td>A</td><td>2,1</td><td>7</td></tr><tr><td>B</td><td>2.2</td><td>5</td></tr></table>';
  const outputs = [],
    create = URL.createObjectURL;
  URL.createObjectURL = function (blob) {
    outputs.push(blob);
    return create.call(URL, blob);
  };
  const stats = {
    groupmedian: '4',
    groupmean: '4',
    quartiles: '3',
    intervals: '[2; 2,8)',
    rankties: '3',
    percenttotal: '16,667 %',
    previous: '4',
    weightedmean: '3,333',
    fillrate: '66,667 %',
    spread: '1,633',
  };
  const typo = {
    currency: '50\u00a0kr',
    thousands: '12\u00a0345',
    arcminutes: '51′ 29″',
    apostrophes: 'elev’s',
    chemistry: 'H₂O',
    powers: '4m²',
    minus: '(−3)',
    arrows: 'A → B',
    initials: 'A.\u00a0Svensson',
    dimensions: '3 × 5',
  };
  const extensions = {
    jsonout: 'JSON',
    anki: 'Anki',
    moodleout: 'Moodle',
    srt: 'SRT',
    opmlout: 'OPML',
    freemind: 'FreeMind',
  };
  for (const [group, tools] of groups)
    for (const [id, title] of tools) {
      const key = id.slice('workroom-'.length);
      try {
        if (dialog.open) dialog.close();
        outputs.length = 0;
        ed.innerHTML = scratch;
        changed();
        const tab = ed.querySelector('table'),
          sample = ed.querySelector('.writing'),
          blocks = [...ed.querySelectorAll('.b')];
        const inTable = ['Statistik', 'Omforma tabeller'].includes(group) || key === 'jsonout';
        let target = inTable ? tab.querySelector('td') : sample;
        const r = document.createRange();
        r.selectNodeContents(target);
        if (['pairedblocks', 'adjacent', 'lengthsort'].includes(key)) {
          target = blocks[0];
          r.setStartBefore(target);
          r.setEndAfter(blocks.at(-1));
        }
        Edit.setRange(r);
        const c = Edit.capture(target, r);
        ok(Edit.actions.get(id).allowed(c), 'Disabled');
        const before = ed.innerHTML;
        await Edit.execute(id, c);
        const apply = dialog.open && body.querySelector('.dlg-actions .primary');
        if (apply) {
          if (key === 'aliases') body.querySelector('textarea').value = 'Alex såg Bo.';
          await apply.onclick();
        }
        ok(
          !body.querySelector('[role=alert]') &&
            !($('dialogTitle').textContent === 'Det gick inte att slutföra' && dialog.open),
          body.innerText,
        );
        if (group === 'Granska dokument') {
          ok(dialog.open && body.querySelector('.dlg-list button'), title + ' had no matches');
          body.querySelector('.dlg-list button').click();
          ok(!dialog.open, 'Did not navigate');
        } else if (extensions[key]) {
          ok(outputs.length === 1, 'Download missing');
          const s = await outputs[0].text();
          if (key === 'jsonout') ok(JSON.parse(s)[1].Tal === '6', 'JSON value');
          if (key === 'anki') ok(s.includes('"Källa"\t"Varifrån en uppgift kommer"'), 'Anki');
          if (key === 'srt') ok(s.includes('00:00:01,000 --> 00:00:05,000'), 'SRT');
          if (['moodleout', 'opmlout', 'freemind'].includes(key)) {
            const xml = new DOMParser().parseFromString(s, 'application/xml');
            ok(
              !xml.querySelector('parsererror') &&
                xml.querySelector(
                  {
                    moodleout: 'answer[fraction="100"]',
                    opmlout: 'outline[text="Rubrik."]',
                    freemind: 'node[TEXT="Rubrik."]',
                  }[key],
                ),
              'Exported XML',
            );
          }
        } else {
          ok(ed.innerHTML !== before, 'No change');
          if (group === 'Statistik') {
            const res = tab.nextElementSibling.nextElementSibling;
            ok(res.matches('table') && res.innerText.includes(stats[key]), res.innerText);
          }
          if (group === 'Svensk typografi') ok(sample.textContent.includes(typo[key]), sample.textContent);
          if (group === 'Diagram') {
            const img = ed.querySelector('img[alt*="Datavärden"]');
            await img.decode();
            ok(
              img.naturalWidth === 1980 && img.alt && img.parentElement.nextElementSibling.matches('table'),
              'Missing chart, alt or data',
            );
          }
          if (['Källkritik och resonemang', 'Skapa elevövningar', 'Följ upp lärandet'].includes(group)) {
            ok(ed.querySelectorAll('h2').length > 0 && ed.innerText.includes(title), 'Missing worksheet');
          }
          const checks = {
            leftjoin: () => tab.nextElementSibling.nextElementSibling.rows[1].cells.length === 5,
            antijoin: () => tab.nextElementSibling.nextElementSibling.rows.length === 2,
            segments: () => tab.nextElementSibling.textContent === 'Del 1',
            sample: () => tab.nextElementSibling.nextElementSibling.rows.length === 3,
            pickcols: () => tab.nextElementSibling.nextElementSibling.rows[0].cells[0].textContent === 'Tal',
            carry: () => tab.nextElementSibling.nextElementSibling.rows[3].cells[0].textContent === 'A',
            recordcards: () => ed.innerText.includes('Post 3'),
            rowid: () => ed.innerText.includes('P-003'),
            aliases: () => ed.textContent.includes('Elev A såg Elev B.') && !ed.textContent.includes('Alex'),
            adjacent: () => ed.querySelectorAll('.b').length === 2,
            pairedblocks: () => ed.querySelector('table').rows[1].cells[1].textContent === 'Kort.',
            lengthsort: () => ed.querySelector('.b').textContent === 'Kort.',
            leads: () => ed.innerText.includes('Avsnittens inledningar'),
            concordance: () => ed.innerText.includes('Träff'),
            timebudget: () => ed.innerText.includes('18'),
            moodlein: () => ed.innerText.includes('☐ Riksdagen'),
            jsonin: () => ed.innerText.includes('Medier'),
            vtt: () => ed.innerText.includes('00:00:05,000'),
            opmlin: () => ed.querySelector('h2')?.textContent === 'Nyhetsvärdering',
            roles: () => ed.innerText.includes('Sammanfattar'),
            distractors: () => ed.innerText.includes('Regeringen'),
            calibration: () => ed.innerText.includes('−20') || ed.innerText.includes('20'),
          };
          if (checks[key]) ok(checks[key](), key + ' result');
        }
        passed.push(key);
      } catch (e) {
        failures.push([key, e.message]);
      }
    }
  return { passed: passed.length, failures };
};
