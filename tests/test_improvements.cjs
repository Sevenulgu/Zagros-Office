'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require(process.env.ZAGROS_PLAYWRIGHT || 'playwright');

function parseRgb(str) {
  const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(str || '');
  return m ? [+m[1], +m[2], +m[3]] : null;
}
function luminance([r, g, b]) {
  return [r, g, b].map(v => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }).reduce((acc, v, i) => acc + v * [0.2126, 0.7152, 0.0722][i], 0);
}
function contrast(a, b) {
  const la = luminance(a), lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PAPYRA_CHROMIUM || undefined });
  try {
    const page = await browser.newPage({ viewport: { width: 1500, height: 900 } });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', e => { errors.push(e.message); console.error('PAGEERROR:', e.message); });
    await page.addInitScript(() => {
      window.showSaveFilePicker = undefined;
      window.showOpenFilePicker = undefined;
    });
    await page.goto(pathToFileURL(path.resolve('build/Papyra.html')).href);
    await page.waitForFunction(() => typeof doc !== 'undefined' && doc && typeof ZagrosEnhancements !== 'undefined');

    // Light by default, both palettes remain available and legible.
    assert.equal(await page.evaluate(() => document.body.dataset.theme), 'light');
    await page.locator('#nav').click();
    await page.locator('.studio-dock [aria-label="Visa eller dölj arbetsstödet"]').click();
    await page.locator('#dockThemeToggle').click();
    assert.equal(await page.evaluate(() => document.body.dataset.theme), 'dark');
    const darkTabBg = await page.evaluate(() => getComputedStyle(document.querySelector('#docTabs .doc-tab.active')).backgroundColor);
    const darkTabRgb = parseRgb(darkTabBg);
    assert.ok(darkTabRgb && luminance(darkTabRgb) < 0.15, 'Active doc-tab must stay dark in dark mode, got ' + darkTabBg);

    await page.locator('#dockThemeToggle').click();
    assert.equal(await page.evaluate(() => document.body.dataset.theme), 'light');
    const lightContrast = await page.evaluate(() => {
      const btn = document.querySelector('#studioPanel .studio-action');
      const s = getComputedStyle(btn);
      return [s.color, s.backgroundColor];
    });
    assert.ok(contrast(parseRgb(lightContrast[0]), parseRgb(lightContrast[1])) >= 4.5, 'Light theme contrast must be >= 4.5');
    await page.locator('#dockThemeToggle').click();
    assert.equal(await page.evaluate(() => document.body.dataset.theme), 'dark');

    // Work profile toggle
    await page.evaluate(() => ZagrosEnhancements.toggleWorkProfile());
    assert.equal(await page.evaluate(() => document.body.classList.contains('office-profile-clean')), true);
    await page.evaluate(() => ZagrosEnhancements.toggleWorkProfile());
    assert.equal(await page.evaluate(() => document.body.classList.contains('office-profile-clean')), false);

    // 2. Skriv: Live Markdown shortcuts, page counter, live metrics, .md import, favorites in sidebar, pinning
    await page.evaluate(() => { ed.innerHTML = '<p><br></p>'; changed(); });
    await page.locator('#editor').click();
    await page.keyboard.type('# Min rubrik');
    await page.keyboard.press('Enter');
    await page.keyboard.type('- Punkt ett');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    await page.keyboard.type('> Ett citat');
    assert.equal(await page.locator('#editor h1').innerText(), 'Min rubrik');
    assert.equal(await page.locator('#editor ul li').first().innerText(), 'Punkt ett');
    assert.equal(await page.locator('#editor blockquote').innerText(), 'Ett citat');
    assert.match(await page.locator('#paperSize').innerText(), /Sida \d+ av \d+/);
    await page.waitForTimeout(220);
    assert.ok(Number(await page.locator('#studioWordMetrics strong').first().innerText()) >= 5);

    // Import Markdown file
    await page.locator('#file').setInputFiles({
      name: 'anteckningar.md',
      mimeType: 'text/markdown',
      buffer: Buffer.from('# Projektplan\n\nDetta är **viktigt** och *kursivt*.\n\n- Steg 1\n- Steg 2\n', 'utf8')
    });
    await page.waitForFunction(() => ed.querySelector('h1')?.textContent.includes('Projektplan'));
    assert.equal(await page.locator('#editor strong').innerText(), 'viktigt');
    assert.equal(await page.locator('#editor ul li').count(), 2);

    // Pinning via draft context menu
    const firstDraft = page.locator('#draftList .draft').first();
    await firstDraft.click({ button: 'right' });
    await page.getByRole('menuitem', { name: 'Fäst överst' }).click();
    assert.equal(await page.locator('#draftList .draft.pinned').count(), 1);

    // Multilingual proofing wire format check (sv-SE stays 3-part, en-US sends 4-part)
    const proofPage = await browser.newPage();
    await proofPage.addInitScript(() => {
      window.__proofSent = [];
      const listeners = [];
      window.chrome = {
        webview: {
          addEventListener: (_, fn) => listeners.push(fn),
          postMessage: msg => {
            window.__proofSent.push(msg);
            const parts = msg.split('|');
            if (parts[0] === 'proofcheck') {
              const count = parts[2].split(',').length;
              setTimeout(() => listeners.forEach(fn => fn({ data: 'proof|' + parts[1] + '|' + '0'.repeat(count) })), 5);
            }
          }
        }
      };
    });
    await proofPage.goto(pathToFileURL(path.resolve('build/Papyra.html')).href);
    await proofPage.waitForFunction(() => typeof doc !== 'undefined' && doc && typeof Spelling !== 'undefined');
    await proofPage.evaluate(async () => {
      ed.innerHTML = '<p>korrekt</p><p lang="en-US">hello</p>';
      await Spelling.review();
    });
    const sentMsgs = await proofPage.evaluate(() => window.__proofSent);
    await proofPage.close();
    const svMsg = sentMsgs.find(m => m.includes('korrekt'));
    const enMsg = sentMsgs.find(m => m.includes('hello'));
    assert.ok(svMsg && svMsg.split('|').length === 3, 'sv-SE must keep 3-part wire format: ' + svMsg);
    assert.ok(enMsg && enMsg.split('|').length === 4 && enMsg.endsWith('|en-US'), 'en-US must send 4-part wire format: ' + enMsg);

    // Starring a productivity tool surfaces it in #studioPanel .studio-favorites
    await page.getByRole('button', { name: 'Granska', exact: true }).first().click();
    await page.getByRole('button', { name: 'Produktivitetsverktyg', exact: true }).click();
    await page.locator('#dialog .tool-favorite').first().click();
    await page.locator('#closeDialog').click();
    assert.ok(await page.locator('#studioPanel .studio-favorites .studio-action').count() >= 1);

    // 3. Kalkyl: CSV import, freeze panes + XLSX round-trip, wheel scroll, formula autocomplete, Ctrl+B, Find & Replace, sheet tab rename + ref rewrite, SVG charts
    await page.locator('#file').setInputFiles({
      name: 'budget.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from('Post;Belopp\nHyra;5000\nMat;2500\nSumma;=SUM(B2:B3)\n', 'utf8')
    });
    await page.locator('#suiteGrid').waitFor({ state: 'visible' });
    assert.equal(await page.locator('#suiteGrid td[data-cell="B4"]').innerText(), '7500');

    // Ctrl+B bold shortcut on B4
    await page.locator('#suiteGrid td[data-cell="B4"]').click();
    await page.keyboard.press('Control+b');
    assert.equal(await page.locator('#suiteGrid td[data-cell="B4"]').evaluate(el => getComputedStyle(el).fontWeight), '700');

    // Live Summa/Medel/Antal in statusbar & Studio sidebar
    await page.locator('#suiteGrid td[data-cell="B2"]').click();
    await page.locator('#suiteGrid td[data-cell="B3"]').click({ modifiers: ['Shift'] });
    assert.match(await page.locator('.desktop-status').innerText(), /Summa:\s*7\s?500/);
    assert.match(await page.locator('#studioSheetMetrics').innerText(), /7\s?500/);

    // Formula autocomplete
    await page.locator('#suiteGrid td[data-cell="C2"]').click();
    await page.locator('#formulaValue').fill('=SU');
    await page.locator('.formula-suggest button').first().waitFor({ state: 'visible' });
    await page.keyboard.press('Escape');

    // Freeze panes & XLSX round-trip
    await page.locator('.sheet-nav').getByRole('button', { name: 'Visa', exact: true }).click();
    await page.getByRole('button', { name: 'Lås fönsterrutor', exact: true }).click();
    await page.getByRole('button', { name: 'Lås översta raden', exact: true }).click();
    assert.ok(await page.locator('#suiteGrid td.frozen-row').count() >= 1);
    const freezeSaved = await page.evaluate(async () => {
      const b = await PapyraSuite.exportFile();
      const read = await PapyraBook.read(await OfficePackage.load(b), {});
      return read.sheets[0].freeze;
    });
    assert.deepEqual(freezeSaved, { rows: 1, cols: 0 });

    // Wheel scroll past row 32
    const gridBox = await page.locator('#suiteScroll').boundingBox();
    await page.mouse.move(gridBox.x + gridBox.width / 2, gridBox.y + gridBox.height / 2);
    await page.mouse.wheel(0, 1200);
    await page.mouse.wheel(0, 400);
    const hasLowerRow = await page.evaluate(() => {
      const rows = [...document.querySelectorAll('#suiteGrid tbody th')].map(th => Number(th.textContent));
      return Math.max(...rows) > 32;
    });
    assert.ok(hasLowerRow, 'Wheel scroll should advance virtual grid rows past 32');
    await page.mouse.wheel(0, -1800);
    await page.mouse.wheel(0, -600);

    // Find & Replace in Kalkyl (Ctrl+H)
    await page.keyboard.press('Control+h');
    await page.locator('#findBar').waitFor({ state: 'visible' });
    await page.getByLabel('Sök efter', { exact: true }).fill('Hyra');
    await page.getByLabel('Ersätt med', { exact: true }).fill('Lokal');
    await page.getByRole('button', { name: 'Ersätt träff', exact: true }).click();
    assert.equal(await page.locator('#suiteGrid td[data-cell="A2"]').innerText(), 'Lokal');
    await page.keyboard.press('Escape');

    // Sheet tab rename + cross-sheet reference rewrite + duplicate + delete via confirmModal
    await page.locator('.sheet-tabs [aria-label="Lägg till blad"]').click();
    await page.getByLabel('Bladnamn').fill('Kopia');
    await page.getByRole('button', { name: 'Skapa', exact: true }).click();
    await page.locator('#suiteGrid td[data-cell="A1"]').click();
    await page.locator('#formulaValue').fill("='budget'!B2*2");
    await page.locator('#formulaValue').press('Enter');
    assert.equal(await page.locator('#suiteGrid td[data-cell="A1"]').innerText(), '10000');
    await page.locator('.sheet-tabs button[aria-pressed]').first().click({ button: 'right' });
    await page.getByRole('menuitem', { name: 'Byt namn på blad' }).click();
    await page.getByLabel('Bladnamn').fill('Ekonomi');
    await page.getByRole('button', { name: 'Byt namn', exact: true }).click();
    const rewrittenFormula = await page.evaluate(() => doc.layout.suite.sheets[1].cells.A1.formula);
    assert.match(rewrittenFormula, /Ekonomi!B2\*2/);
    // Delete second sheet via confirmModal
    await page.locator('.sheet-tabs button[aria-pressed]').nth(1).click({ button: 'right' });
    await page.getByRole('menuitem', { name: 'Ta bort blad' }).click();
    await page.locator('#dialog').getByRole('button', { name: 'Ta bort', exact: true }).click();
    assert.equal(await page.locator('.sheet-tabs button[aria-pressed]').count(), 1);

    // SVG Chart creation + chart types + edit + delete
    await page.locator('#cellAddress').fill('A1:B3');
    await page.locator('#cellAddress').press('Enter');
    await page.locator('.sheet-nav').getByRole('button', { name: 'Infoga', exact: true }).click();
    await page.getByRole('button', { name: 'Diagram', exact: true }).click();
    await page.getByLabel('Diagramrubrik').fill('Utgifter');
    await page.getByLabel('Diagramtyp').selectOption('pie');
    await page.getByRole('button', { name: 'Infoga diagram', exact: true }).click();
    assert.equal(await page.locator('#dialogBody svg').count(), 1);
    await page.getByRole('button', { name: 'Klar', exact: true }).click();
    assert.equal(await page.locator('#studioPanel .studio-chart svg').count(), 1);

    // 4. Presentera: Start tab text controls, rich text PPTX round-trip, 8 handles + rotate, object context menu, Ctrl+D, Find & Replace, Presenter View + Laser + Pen
    await page.evaluate(() => PapyraSuite.create('pptx', true));
    await page.locator('.slide-stage .slide-canvas').waitFor({ state: 'visible' });
    // Select first text object
    await page.locator('.slide-stage .canvas-object').first().click();
    assert.equal(await page.locator('.slide-stage .selected-object .resize-handle').count(), 8);
    assert.equal(await page.locator('.slide-stage .selected-object .rotate-object').count(), 1);
    // Start tab Text group formatting + bullet list + PPTX round-trip
    await page.locator('.suite-ribbon').getByRole('button', { name: 'Punktlista', exact: true }).click();
    const pptxRichOk = await page.evaluate(async () => {
      const blob = await PapyraSuite.exportFile();
      const z = await OfficePackage.load(blob);
      const xml = await z.file('ppt/slides/slide1.xml').async('string');
      const reread = await PapyraDeck.read(z, {});
      return xml.includes('buChar') && !!reread.slides[0].objects[0].richHtml;
    });
    assert.ok(pptxRichOk, 'Rich bullet list must export <a:buChar> and round-trip into richHtml');

    // Object context menu & Ctrl+D duplicate
    const beforeObjs = await page.locator('.slide-stage .canvas-object').count();
    await page.locator('.slide-stage .canvas-object').first().focus();
    await page.keyboard.press('Control+d');
    assert.equal(await page.locator('.slide-stage .canvas-object').count(), beforeObjs + 1);

    // Find & Replace in Presentera (Ctrl+H)
    await page.keyboard.press('Control+h');
    await page.locator('#findBar').waitFor({ state: 'visible' });
    await page.getByLabel('Sök efter', { exact: true }).fill('Lärandemål');
    await page.getByLabel('Ersätt med', { exact: true }).fill('Mål för passet');
    await page.getByRole('button', { name: 'Ersätt träff', exact: true }).click();
    assert.equal(await page.evaluate(() => doc.layout.suite.slides[1].objects[0].text), 'Mål för passet');
    await page.keyboard.press('Escape');

    // Presenter View + Timer + Laser (L) + Pen (P)
    await page.locator('.office-menu-tabs').getByRole('button', { name: 'Bildspel', exact: true }).click();
    await page.locator('.suite-ribbon').getByRole('button', { name: 'Föredragshållarvy', exact: true }).click();
    await page.locator('.slide-show.presenter-mode .presenter-grid').waitFor({ state: 'visible' });
    assert.equal(await page.locator('.presenter-clock').count(), 1);
    assert.equal(await page.locator('.presenter-next .slide-canvas').count(), 1);
    await page.keyboard.press('p');
    assert.equal(await page.locator('.show-annotate').isVisible(), true);
    await page.keyboard.press('l');
    assert.equal(await page.locator('.show-annotate').isVisible(), false);
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !document.querySelector('.slide-show'));

    // 5. Command Palette (Ctrl+K), ZIP Backup & Restore, Opt-in Update Check
    await page.keyboard.press('Control+k');
    await page.locator('#dialog .cmd-palette').waitFor({ state: 'visible' });
    await page.locator('#dialog .cmd-palette input[type=search]').fill('uppdateringar');
    await page.keyboard.press('Enter');
    assert.equal(await page.locator('#dialogTitle').innerText(), 'Sök efter uppdateringar');
    assert.match(await page.locator('#dialogBody').innerText(), /lokalt/);
    await page.locator('#closeDialog').click();

    // ZIP backup & restore round-trip
    const backupResult = await page.evaluate(async () => {
      const docsBefore = await requestResult(db.transaction('docs').objectStore('docs').getAll());
      let capturedBlob = null;
      const origDownload = Fieldwork.download;
      Fieldwork.download = (blob) => { capturedBlob = blob; };
      try {
        await ZagrosEnhancements.exportBackupZip();
      } finally {
        Fieldwork.download = origDownload;
      }
      const restoredCount = await ZagrosEnhancements.restoreBackupBlob(capturedBlob);
      return { before: docsBefore.length, restored: restoredCount, size: capturedBlob?.size || 0 };
    });
    assert.ok(backupResult.before >= 2 && backupResult.restored === backupResult.before && backupResult.size > 200);

    // 6. Zagros Office 21.0 Pro Features: Skriv Pro, Kalkyl Pro, Presentera Pro, Snapshots & Shortcuts (Ctrl+/)
    // 6a. Keyboard Shortcuts modal via Ctrl+/
    await page.keyboard.press('Control+/');
    await page.locator('#dialog .shortcuts-grid').waitFor({ state: 'visible' });
    assert.equal(await page.locator('#dialog .shortcuts-card').count(), 4);
    await page.locator('#closeDialog').click();

    // 6b. Skriv Pro: Floating toolbar, Slash menu (/), Checklist, Callout, Code, TOC, Word Goal, Typewriter, Snapshots
    await page.evaluate(() => addDoc(makeDoc()));
    await page.waitForFunction(() => document.body.dataset.office === 'word');
    await page.evaluate(() => { ed.innerHTML = '<h1>Inledning</h1><p>Detta är en viktig mening för snabbformatering.</p><p><br></p>'; changed(); });
    // Floating toolbar on text selection
    await page.evaluate(() => {
      const p = ed.querySelector('p');
      const r = document.createRange();
      r.setStart(p.firstChild, 12);
      r.setEnd(p.firstChild, 18);
      const sel = getSelection();
      sel.removeAllRanges();
      sel.addRange(r);
    });
    await page.locator('#writerFloatBar').waitFor({ state: 'visible' });
    await page.locator('#writerFloatBar button[data-float="bold"]').click();
    assert.ok(await page.evaluate(() => ed.innerHTML.includes('<b>viktig</b>') || ed.innerHTML.includes('<strong>viktig</strong>')), 'Floating toolbar Bold must bold selection');

    // Slash command menu (/check -> interactive checklist)
    await page.evaluate(() => {
      const lastP = ed.querySelectorAll('p')[1];
      const r = document.createRange();
      r.selectNodeContents(lastP);
      r.collapse(true);
      const sel = getSelection();
      sel.removeAllRanges();
      sel.addRange(r);
      ed.focus();
    });
    await page.keyboard.type('/check');
    await page.locator('#writerSlashMenu').waitFor({ state: 'visible' });
    await page.keyboard.press('Enter');
    assert.equal(await page.locator('#editor .doc-checklist input[type=checkbox]').count(), 2);
    await page.locator('#editor .doc-checklist input[type=checkbox]').first().click();
    assert.equal(await page.locator('#editor .doc-checklist li.checked').count(), 1);

    // Callout, Code Block, Auto-TOC, Word Goal, Typewriter
    await page.evaluate(() => {
      WriterPro.insertCallout('tip');
      WriterPro.insertCodeBlock();
      WriterPro.insertToc();
    });
    assert.equal(await page.locator('#editor .doc-callout[data-tone="tip"]').count(), 1);
    assert.equal(await page.locator('#editor pre.doc-code').count(), 1);
    assert.match(await page.locator('#editor .doc-toc').innerText(), /Inledning/);
    await page.evaluate(() => { doc.layout.wordGoal = 200; OfficeStudio.wordPanel(); });
    await page.locator('#writerWordGoalCard').waitFor({ state: 'visible' });
    assert.match(await page.locator('#writerWordGoalCard').innerText(), /200 ord/);
    await page.evaluate(() => WriterPro.toggleTypewriter());
    assert.equal(await page.evaluate(() => document.body.classList.contains('typewriter-mode')), true);
    await page.evaluate(() => WriterPro.toggleTypewriter());
    assert.equal(await page.evaluate(() => document.body.classList.contains('typewriter-mode')), false);

    // Version Snapshots: save -> mutate -> restore
    await page.evaluate(() => ZagrosEnhancements.openSnapshots());
    await page.locator('#dialog input[aria-label="Namn på ögonblicksbild"]').fill('Milstolpe 1');
    await page.getByRole('button', { name: 'Spara ögonblicksbild', exact: true }).click();
    await page.locator('#dialog .snapshot-row').first().waitFor({ state: 'visible' });
    await page.locator('#closeDialog').click();
    await page.evaluate(() => { ed.innerHTML = '<p>Tillfällig ändring</p>'; changed(); });
    assert.equal(await page.locator('#editor .doc-callout').count(), 0);
    await page.evaluate(() => ZagrosEnhancements.openSnapshots());
    await page.locator('#dialog .snapshot-row').first().getByRole('button', { name: 'Återställ', exact: true }).click();
    assert.equal(await page.locator('#editor .doc-callout').count(), 1, 'Restoring snapshot must restore callout block');

    // 6c. Kalkyl Pro: XLOOKUP/XLETAUPP, IFERROR/OMFEL, TEXTJOIN+UNIQUE, SWITCH, DATEDIF, &, Named Ranges, Data Bars, Sparklines, Data Validation
    await page.evaluate(() => PapyraSuite.create('xlsx', true));
    await page.locator('#suiteGrid').waitFor({ state: 'visible' });
    const calcPro = await page.evaluate(async () => {
      const b = doc.layout.suite, s = b.sheets[0];
      b.namedRanges = { Moms: '0.25', Priser: 'B1:B3' };
      b.namedRangesEdited = true;
      s.cells = {
        A1: { value: 'Äpple', edited: true }, B1: { value: 20, edited: true },
        A2: { value: 'Päron', edited: true }, B2: { value: 35, edited: true },
        A3: { value: 'Äpple', edited: true }, B3: { value: 45, edited: true },
        C1: { formula: SheetCalc.normalize('XLETAUPP("Päron"; A1:A3; B1:B3; "Ej hittad")'), edited: true },
        C2: { formula: SheetCalc.normalize('OMFEL(1/0; "Säkert")'), edited: true },
        C3: { formula: SheetCalc.normalize('SAMMANFOGA(", "; SANT; UNIK(A1:A3))'), edited: true },
        C4: { formula: SheetCalc.normalize('VÄXLA(2; 1; "Ett"; 2; "Två"; "Annat")'), edited: true },
        C5: { formula: SheetCalc.normalize('DATEDIF("2024-01-01"; "2026-01-01"; "Y")'), edited: true },
        C6: { formula: SheetCalc.normalize('SUMMA(Priser)*Moms'), edited: true },
        C7: { formula: SheetCalc.normalize('"Tot: " & B1'), edited: true }
      };
      s.rules = [{ ref: 'B1:B3', op: 'databar', color: '#24a159', added: true }];
      s.sparklines = { D1: { ref: 'B1:B3', kind: 'line', color: '#1e8e4e' } };
      s.validations = { E1: { type: 'list', items: ['Klar', 'Pågår'] } };
      s.featureEdit = { ...(s.featureEdit || {}), rules: true, validations: true, sparklines: true };
      PapyraSuite.commit(b);
      const eng = SheetCalc.engine(b);
      const blob = await PapyraSuite.exportFile();
      const reread = await PapyraBook.read(await OfficePackage.load(blob), {});
      return {
        xlookup: eng(s, 'C1').value,
        iferror: eng(s, 'C2').value,
        textjoinUnique: eng(s, 'C3').value,
        sw: eng(s, 'C4').value,
        datedif: eng(s, 'C5').value,
        named: eng(s, 'C6').value,
        concat: eng(s, 'C7').value,
        savedNamed: reread.namedRanges
      };
    });
    assert.equal(calcPro.xlookup, 35);
    assert.equal(calcPro.iferror, 'Säkert');
    assert.equal(calcPro.textjoinUnique, 'Äpple, Päron');
    assert.equal(calcPro.sw, 'Två');
    assert.equal(calcPro.datedif, 2);
    assert.equal(calcPro.named, 25);
    assert.equal(calcPro.concat, 'Tot: 20');
    assert.equal(calcPro.savedNamed.Moms, '0.25');
    assert.ok(await page.locator('#suiteGrid td.has-databar').count() >= 3);
    assert.equal(await page.locator('#suiteGrid td[data-cell="D1"] svg.cell-sparkline').count(), 1);
    await page.locator('#suiteGrid td[data-cell="E1"] .cell-val-btn').click();
    await page.getByRole('menuitem', { name: 'Klar', exact: true }).click();
    assert.equal(await page.locator('#suiteGrid td[data-cell="E1"] .sheet-cell-text').innerText(), 'Klar');

    // 6d. Presentera Pro: Extended Shapes, Arrange/Style/Lock Inspector, Slide Footer & Numbers, Keynote Light Table, Enhanced Presenter View
    await page.evaluate(() => PapyraSuite.create('pptx', true));
    await page.locator('.slide-stage .slide-canvas').waitFor({ state: 'visible' });
    await page.locator('.office-menu-tabs').getByRole('button', { name: 'Infoga', exact: true }).click();
    await page.locator('.suite-ribbon select[aria-label="Figur"]').selectOption('roundRect');
    await page.locator('.slide-inspector .slide-arrange-grid').waitFor({ state: 'visible' });
    // Apply shadow & border & lock object
    await page.locator('.slide-inspector').getByRole('button', { name: 'Lägg till skugga', exact: true }).click();
    await page.locator('.slide-inspector select[aria-label="Kantlinje"]').selectOption('2');
    assert.ok(await page.locator('.slide-stage .selected-object').evaluate(el => !!el.style.boxShadow && el.style.border.includes('2px')));
    await page.locator('.slide-inspector .slide-arrange-grid').getByRole('button', { name: 'Lås', exact: true }).click();
    assert.equal(await page.locator('.slide-stage .selected-object.locked-object').count(), 1);
    assert.equal(await page.locator('.slide-stage .selected-object .resize-handle').count(), 0, 'Locked object must hide resize handles');

    // Slide Master footer & slide numbers
    await page.evaluate(() => SlideUI.masterDialog());
    await page.getByLabel('Sidfot på alla bilder').fill('Zagros Pro 21');
    await page.getByLabel('Bildnummer').selectOption('1');
    await page.locator('#dialog').getByRole('button', { name: 'Spara', exact: true }).click();
    assert.match(await page.locator('.slide-stage .slide-footer-bar').innerText(), /Zagros Pro 21/);

    // Keynote Light Table (Bildsorterare)
    await page.locator('.office-menu-tabs').getByRole('button', { name: 'Visa', exact: true }).click();
    await page.locator('.suite-ribbon').getByRole('button', { name: 'Bildsorterare', exact: true }).click();
    await page.locator('#slideLightTable').waitFor({ state: 'visible' });
    assert.ok(await page.locator('#slideLightTable .light-table-card').count() >= 2);
    await page.locator('#slideLightTable .light-table-card').first().dblclick();
    await page.locator('.slide-stage .slide-canvas').waitFor({ state: 'visible' });

    // Enhanced Presenter View: per-slide timer & A+ notes sizing
    await page.evaluate(() => SlideUI.presentFrom(0, { presenter: true, curtain: true, jump: true }));
    await page.locator('.presenter-slide-clock').waitFor({ state: 'visible' });
    const beforeSize = await page.locator('.presenter-notes p').evaluate(el => parseFloat(getComputedStyle(el).fontSize));
    await page.locator('.presenter-notes-head').getByRole('button', { name: 'A+', exact: true }).click();
    const afterSize = await page.locator('.presenter-notes p').evaluate(el => parseFloat(getComputedStyle(el).fontSize));
    assert.ok(afterSize > beforeSize, 'A+ should enlarge speaker notes font');
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !document.querySelector('.slide-show'));

    // 7. Zagros Office 22.0 Everyday Pro Features & Starter Templates
    // 7a. Workspace Hub Starter Templates -> launch Mötesprotokoll (Skriv)
    await page.locator('#suiteIdentity').click();
    await page.locator('#dialog .office-starters').waitFor({ state: 'visible' });
    assert.equal(await page.locator('#dialog .office-starters .starter-card').count(), 6, 'Should render 6 starter template cards');
    await page.locator('#dialog .office-starters .starter-card').filter({ hasText: 'Mötesprotokoll' }).click();
    await page.waitForFunction(() => document.body.dataset.office === 'word' && document.querySelectorAll('#editor table').length >= 1);
    assert.equal(await page.locator('#editor .doc-callout[data-tone="info"]').count(), 1);
    assert.equal(await page.locator('#editor .doc-checklist input[type=checkbox]').count(), 3);

    // 7b. Skriv 22.0: Contextual Table Toolbar, Symbol Picker, Watermark, Page Color, Multi-Column, Zoom Slider, Read Aloud
    const rowsBefore = await page.locator('#editor table tr').count();
    await page.locator('#editor table td').first().click();
    await page.locator('#writerTableBar').waitFor({ state: 'visible' });
    await page.locator('#writerTableBar button[aria-label="Tabellverktyg: Infoga rad nedanför"]').click();
    assert.equal(await page.locator('#editor table tr').count(), rowsBefore + 1, 'Table toolbar should add a row');
    await page.locator('#writerTableBar button[aria-label="Tabellverktyg: Växla zebraränder i tabellen"]').click();
    assert.equal(await page.locator('#editor table.zebra-table').count(), 0, 'Randig toggle should remove zebra-table class');
    await page.locator('#writerTableBar button[aria-label="Tabellverktyg: Växla zebraränder i tabellen"]').click();
    assert.equal(await page.locator('#editor table.zebra-table').count(), 1, 'Randig toggle should re-add zebra-table class');

    // Symbol picker
    await page.locator('#editor p').first().click();
    await page.evaluate(() => WriterPro.openSymbolPicker());
    await page.locator('#dialog .symbol-grid').waitFor({ state: 'visible' });
    await page.locator('#dialog .symbol-btn').filter({ hasText: '€' }).first().click();
    assert.ok(await page.evaluate(() => ed.innerText.includes('€')), 'Symbol picker should insert € into editor');

    // Watermark, Page Color, Multi-Column & Zoom Slider
    await page.evaluate(() => WriterPro.setColumns(2));
    await page.evaluate(() => WriterPro.openWatermarkDialog());
    await page.locator('#dialog .btn-chip').filter({ hasText: 'UTKAST' }).click();
    await page.locator('#dialog').getByRole('button', { name: 'Använd', exact: true }).click();
    await page.evaluate(() => WriterPro.openPageColorDialog());
    await page.locator('#dialog .btn-chip').filter({ hasText: 'Varmt papper' }).click();
    await page.locator('#dialog').getByRole('button', { name: 'Använd', exact: true }).click();
    assert.equal(await page.locator('#editor').getAttribute('data-cols'), '2');
    assert.equal(await page.locator('#paper').getAttribute('data-watermark'), 'UTKAST');
    assert.ok(await page.locator('#paper').evaluate(el => !!el.style.backgroundColor || !!el.style.getPropertyValue('--paper')));
    await page.locator('#zoomSlider').fill('125');
    await page.locator('#zoomSlider').dispatchEvent('input');
    assert.equal(await page.locator('#zoom').innerText(), '125 %');

    // Read Aloud floating bar
    await page.evaluate(() => {
      WriterPro.startReadAloud();
    });
    const readBarReady = await page.evaluate(() => !!document.getElementById('readAloudBar'));
    assert.equal(readBarReady, true);
    await page.evaluate(() => WriterPro.stopReadAloud());

    // 7c. Kalkyl 22.0: LETARAD/VLOOKUP, INDEX/PASSA, SUMMA.OM/ANTAL.OM/MEDEL.OM, IDAG/TODAY, Remove Duplicates, Text-to-Columns, Transpose, Paste Values, Cell Styles, Pivot Table
    await page.locator('#suiteIdentity').click();
    await page.locator('#dialog .office-starters .starter-card').filter({ hasText: 'Projektplan' }).click();
    await page.locator('#suiteGrid').waitFor({ state: 'visible' });
    assert.equal(await page.locator('#suiteGrid td[data-cell="C8"] .sheet-cell-text').innerText(), '2', 'Projektplan ANTAL.OM should count 2 Klar rows');

    const calc22 = await page.evaluate(() => {
      const b = doc.layout.suite, s = b.sheets[0];
      s.merges = [];
      s.cells = {
        A1: { value: 'Produkt', edited: true }, B1: { value: 'Region', edited: true }, C1: { value: 'Belopp', edited: true },
        A2: { value: 'Alpha', edited: true }, B2: { value: 'Nord', edited: true }, C2: { value: 100, edited: true },
        A3: { value: 'Beta', edited: true }, B3: { value: 'Syd', edited: true }, C3: { value: 250, edited: true },
        A4: { value: 'Gamma', edited: true }, B4: { value: 'Nord', edited: true }, C4: { value: 150, edited: true },
        A5: { value: 'Alpha', edited: true }, B5: { value: 'Nord', edited: true }, C5: { value: 100, edited: true },
        E1: { formula: SheetCalc.normalize('LETARAD("Beta"; A2:C4; 3; FALSKT)'), edited: true },
        E2: { formula: SheetCalc.normalize('INDEX(C2:C4; PASSA("Gamma"; A2:A4; 0))'), edited: true },
        E3: { formula: SheetCalc.normalize('SUMMA.OM(B2:B4; "Nord"; C2:C4)'), edited: true },
        E4: { formula: SheetCalc.normalize('ANTAL.OM(B2:B4; "Nord")'), edited: true },
        E5: { formula: SheetCalc.normalize('MEDEL.OM(B2:B4; "Nord"; C2:C4)'), edited: true },
        E6: { formula: SheetCalc.normalize('VERSALER(VÄNSTER("zagros"; 3))'), edited: true },
        E7: { formula: SheetCalc.normalize('CONCAT(A2; "-"; B2)'), edited: true },
        E8: { formula: SheetCalc.normalize('ÅR(IDAG())'), edited: true }
      };
      PapyraSuite.commit(b);
      const eng = SheetCalc.engine(b);
      return {
        vlookup: eng(s, 'E1').value,
        indexMatch: eng(s, 'E2').value,
        sumif: eng(s, 'E3').value,
        countif: eng(s, 'E4').value,
        avgif: eng(s, 'E5').value,
        textFn: eng(s, 'E6').value,
        concat: eng(s, 'E7').value,
        todayYear: eng(s, 'E8').value
      };
    });
    assert.equal(calc22.vlookup, 250);
    assert.equal(calc22.indexMatch, 150);
    assert.equal(calc22.sumif, 250);
    assert.equal(calc22.countif, 2);
    assert.equal(calc22.avgif, 125);
    assert.equal(calc22.textFn, 'ZAG');
    assert.equal(calc22.concat, 'Alpha-Nord');
    assert.equal(calc22.todayYear, new Date().getFullYear());

    // Remove Duplicates on A1:C5 (row 5 duplicates row 2 -> row 5 cleared)
    await page.evaluate(() => { const api = OfficeStudio.sheetApi(); api.go('A1:C5'); SheetCommands.create(api).removeDuplicates(); });
    await page.locator('#dialog').getByRole('button', { name: 'Ta bort dubbletter', exact: true }).click();
    assert.equal(await page.evaluate(() => doc.layout.suite.sheets[0].cells.A5?.value ?? null), null, 'Duplicate row 5 should be removed');

    // Text to Columns on G1 ("Stockholm;Sverige;42")
    await page.evaluate(() => {
      const api = OfficeStudio.sheetApi();
      api.updateCells({ G1: api.typeAt('G1', 'Stockholm;Sverige;42') });
      api.go('G1');
      SheetCommands.create(api).textToColumns();
    });
    await page.locator('#dialog').getByRole('button', { name: 'Dela upp', exact: true }).click();
    const splitRes = await page.evaluate(() => {
      const c = doc.layout.suite.sheets[0].cells;
      return [c.G1?.value, c.H1?.value, c.I1?.value];
    });
    assert.deepEqual(splitRes, ['Stockholm', 'Sverige', 42]);

    // Transpose G1:I1 -> G1:G3
    await page.evaluate(() => { const api = OfficeStudio.sheetApi(); api.go('G1:I1'); SheetCommands.create(api).transpose(); });
    const transRes = await page.evaluate(() => {
      const c = doc.layout.suite.sheets[0].cells;
      return [c.G1?.value, c.G2?.value, c.G3?.value, c.H1?.value];
    });
    assert.deepEqual(transRes, ['Stockholm', 'Sverige', 42, null]);

    // Paste Values (Ctrl+Shift+V via remembered copy of formula cell E1 = 250 -> paste into J1 as plain value 250)
    await page.evaluate(async () => {
      const api = OfficeStudio.sheetApi();
      api.go('E1');
      SheetCommands.rememberCopy('250', '250');
      api.go('J1');
      await SheetCommands.create(api).pasteValues();
    });
    const pastedVal = await page.evaluate(() => {
      const c = doc.layout.suite.sheets[0].cells.J1;
      return { value: c?.value, formula: c?.formula || null };
    });
    assert.deepEqual(pastedVal, { value: 250, formula: null });

    // Cell Styles preset
    await page.evaluate(() => { const api = OfficeStudio.sheetApi(); api.go('A1:C1'); SheetCommands.create(api).cellStyles(); });
    await page.locator('#dialog').getByRole('button', { name: /Tabellrubrik/ }).click();
    assert.equal(await page.evaluate(() => doc.layout.suite.sheets[0].cells.A1?.fmt?.bold), true);

    // Pivot Table creation on A1:C4 (Region x Belopp -> new sheet 'Pivot · ...')
    const sheetsBeforePivot = await page.evaluate(() => doc.layout.suite.sheets.length);
    await page.evaluate(() => { const api = OfficeStudio.sheetApi(); api.go('A1:C4'); SheetCommands.create(api).pivotTable(); });
    await page.locator('#dialog select').nth(0).selectOption('1'); // Region
    await page.locator('#dialog select').nth(1).selectOption('2'); // Belopp
    await page.locator('#dialog').getByRole('button', { name: 'Skapa pivottabell', exact: true }).click();
    const pivotCheck = await page.evaluate(() => {
      const b = doc.layout.suite, p = b.sheets[b.sheets.length - 1], eng = SheetCalc.engine(b);
      return {
        count: b.sheets.length,
        name: p.name,
        r1: p.cells.A2?.value,
        v1: eng(p, 'B2').value,
        r2: p.cells.A3?.value,
        v2: eng(p, 'B3').value,
        total: eng(p, 'B4').value
      };
    });
    assert.equal(pivotCheck.count, sheetsBeforePivot + 1);
    assert.match(pivotCheck.name, /^Pivot/);
    assert.equal(pivotCheck.r1, 'Nord');
    assert.equal(pivotCheck.v1, 250);
    assert.equal(pivotCheck.r2, 'Syd');
    assert.equal(pivotCheck.v2, 250);
    assert.equal(pivotCheck.total, 500);

    // 7d. Presentera 22.0: Företagspresentation template, Editable Slide Table + Inspector Row/Col + PPTX export, Alignment Grid, Keynote Quick Style Presets
    await page.locator('#suiteIdentity').click();
    await page.locator('#dialog .office-starters .starter-card').filter({ hasText: 'Företagspresentation' }).click();
    await page.locator('.slide-stage .slide-canvas').waitFor({ state: 'visible' });
    assert.equal(await page.evaluate(() => doc.layout.suite.slides.length), 4);

    // Jump to slide 3 (contains native slide table), verify table renders & edit + add row works
    await page.locator('.slides-index > button').nth(2).click();
    await page.locator('.slide-stage .slide-table-obj table.slide-table').waitFor({ state: 'visible' });
    await page.locator('.slide-stage .slide-table-obj').click({ position: { x: 4, y: 4 } });
    await page.locator('.slide-inspector').getByRole('button', { name: '+ Rad', exact: true }).click();
    assert.equal(await page.locator('.slide-stage table.slide-table tr').count(), 5, '+ Rad should grow slide table to 5 rows');

    // PPTX export with native slide table must succeed cleanly
    const pptxExportSize = await page.evaluate(async () => (await PapyraSuite.exportFile()).size);
    assert.ok(pptxExportSize > 5000, 'PPTX export with native slide table should produce valid file');

    // Alignment Grid toggle
    await page.locator('.office-menu-tabs').getByRole('button', { name: 'Visa', exact: true }).click();
    await page.locator('.suite-ribbon').getByRole('button', { name: 'Stödrutnät', exact: true }).click();
    assert.equal(await page.locator('.slide-stage .slide-canvas.show-grid').count(), 1, 'Alignment grid should activate');

    // Keynote Quick Object Style Preset on text object (slide 1 title)
    await page.locator('.slides-index > button').first().click();
    await page.locator('.slide-stage .canvas-object').first().click({ position: { x: 4, y: 4 } });
    await page.locator('.slide-inspector .slide-presets-grid').getByRole('button', { name: 'Accent', exact: true }).click();
    const presetCheck = await page.evaluate(() => {
      const o = doc.layout.suite.slides[0].objects[0];
      return { fill: o.fill, color: o.color, shadow: o.shadow };
    });
    assert.deepEqual(presetCheck, { fill: '#0071e3', color: '#ffffff', shadow: true });

    assert.deepEqual(errors, []);
    console.log('ALL 20.0 + 21.0 + 22.0 PRO IMPROVEMENTS VERIFIED: macOS design/themes/starters, Skriv (table toolbar, symbols, watermark, page color, columns, read aloud, zoom slider, floating bar, slash menu, checklists/callouts/code/TOC), Kalkyl (Pivot Table, VLOOKUP/LETARAD, INDEX/PASSA, SUMMA.OM/ANTAL.OM/MEDEL.OM, IDAG/TODAY, Remove Duplicates, Text-to-Columns, Transpose, Paste Values, Cell Styles, XLOOKUP/Named Ranges/databars/sparklines/validation), Presentera (editable slide tables + PPTX export, Keynote style presets, alignment grid, Light Table, Presenter View), Snapshots, Shortcuts, Command Palette & ZIP backup.');
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
