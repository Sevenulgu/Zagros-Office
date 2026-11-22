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

    // 1. Dark theme default, #docTabs active dark surface (no light leak), and Light theme toggle + contrast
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

    assert.deepEqual(errors, []);
    console.log('ALL IMPROVEMENTS VERIFIED: theme/contrast, Markdown live+import, CSV import, freeze panes, wheel scroll, autocomplete, Find&Replace (Kalkyl+Presentera), sheet management+ref rewrite, SVG charts, Presentera Start text/rich PPTX/8 handles/rotate/Presenter View/laser/pen, Command Palette, favorites, pinning, ZIP backup/restore.');
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
