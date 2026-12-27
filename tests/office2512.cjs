'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require(process.env.ZAGROS_PLAYWRIGHT || 'playwright');

async function run() {
  const browser = await chromium.launch({ executablePath: process.env.PAPYRA_CHROMIUM || undefined });
  try {
    const page = await browser.newPage({ viewport: { width: 1536, height: 900 } });
    page.setDefaultTimeout(7000);
    const errors = [];
    page.on('pageerror', e => { errors.push(e.message); console.error(e.message); });
    await page.goto(pathToFileURL(path.resolve('build/Papyra.html')).href);
    await page.waitForFunction(() => typeof Zagros2512 !== 'undefined' && ed.isContentEditable);

    // 1. Backstage view (Arkiv-vy) in Skriv + properties edit
    await page.locator('#tabs button[data-tab="filemenu"]').click();
    await page.locator('#filemenu').getByRole('button', { name: 'Arkiv-vy', exact: true }).click();
    const bs = page.locator('#backstage2512[open]');
    await bs.waitFor({ state: 'visible' });
    assert.ok((await bs.locator('.bs-stats').innerText()).includes('Ord'));
    await bs.locator('.bs-nav').getByRole('button', { name: 'Exportera' }).click();
    assert.ok((await bs.locator('.bs-content').innerText()).includes('PDF'));
    await bs.locator('.bs-back').click();
    assert.equal(await bs.count(), 0);

    // 2. Word features: Web Layout, Drop Cap, Signature Line, Go To, Reviewing Pane (Track Changes)
    await page.evaluate(() => {
      ed.innerHTML = '<h1>Introduktion</h1><p>Detta är första stycket i dokumentet.</p><h2>Metod</h2><p>Här beskriver vi metoden.</p>';
      ed.dispatchEvent(new Event('input', { bubbles: true }));
    });
    // Web layout via status bar view switcher
    await page.locator('.statusbar .office-status-views button[aria-label="Webblayout"]').click();
    assert.ok(await page.evaluate(() => document.body.classList.contains('word-view-web')));
    await page.locator('.statusbar .office-status-views button[aria-label="Utskriftslayout"]').click();
    assert.ok(await page.evaluate(() => !document.body.classList.contains('word-view-web')));

    // Drop Cap
    await page.evaluate(() => {
      const p = ed.querySelector('p');
      const r = document.createRange();
      r.setStart(p.firstChild, 0);
      r.collapse(true);
      const sel = getSelection();
      sel.removeAllRanges();
      sel.addRange(r);
      Zagros2512.dropCap();
    });
    assert.equal(await page.locator('#editor .doc-dropcap').innerText(), 'D');
    await page.evaluate(() => Zagros2512.dropCap());
    assert.equal(await page.locator('#editor .doc-dropcap').count(), 0);

    // Signature Line
    await page.evaluate(() => Zagros2512.insertSignatureLine());
    await page.locator('#dialog[open]').waitFor();
    await page.locator('#dialog input').first().fill('Anna Lind');
    await page.locator('#dialog button.primary').click();
    assert.ok((await page.locator('#editor .doc-signature').innerText()).includes('Anna Lind'));

    // Go To (Ctrl+G)
    await page.evaluate(() => Zagros2512.goTo());
    await page.locator('#dialog[open] .goto-row2512').nth(1).click();
    assert.equal(await page.locator('#dialog[open]').count(), 0);

    // Reviewing Pane with tracked changes
    await page.evaluate(() => {
      const p = ed.querySelector('p');
      const ins = document.createElement('ins');
      ins.dataset.revision = 'r1';
      ins.dataset.author = 'Redaktör';
      ins.textContent = ' tillagt';
      p.append(ins);
      Zagros2512.reviewPane();
    });
    await page.locator('#dialog[open] .rev-item2512').waitFor();
    await page.locator('#dialog[open] .rev-acts button', { hasText: 'Acceptera' }).first().click();
    assert.equal(await page.locator('#editor ins[data-revision]').count(), 0);
    await page.locator('#closeDialog').click();

    // 3. Excel (Kalkyl) features: Direct B/I/U, Show Formulas, Trace Precedents/Dependents, Goal Seek, Multi-Sort, Subtotals, Sheet Views
    await page.locator('#nav').click();
    await page.locator('#new-xlsx').click();
    await page.locator('#dialog').getByRole('button', { name: 'Budget och prognos', exact: true }).click();
    await page.locator('#suiteGrid').waitFor();

    // Direct Kursiv & Understruken buttons on Start ribbon
    assert.ok(await page.locator('.suite-ribbon button[aria-label="Kursiv"]').isVisible());
    assert.ok(await page.locator('.suite-ribbon button[aria-label="Understruken"]').isVisible());

    // Sheet view switchers in status bar
    await page.locator('.office-status-views button[aria-label="Sidbrytningsvy"]').click();
    assert.ok(await page.evaluate(() => document.body.classList.contains('sheet-view-breaks')));
    await page.locator('.office-status-views button[aria-label="Normal vy"]').click();
    assert.ok(await page.evaluate(() => !document.body.classList.contains('sheet-view-breaks')));

    // Show Formulas & Trace Precedents on F9 (=SUM(B9:E9))
    await page.locator('[data-cell="F9"]').click();
    await page.evaluate(() => Zagros2512.toggleFormulas());
    assert.match(await page.locator('[data-cell="F9"]').innerText(), /^=SUM\(/);
    await page.evaluate(() => Zagros2512.toggleFormulas());
    assert.match(await page.locator('[data-cell="F9"]').innerText(), /17\s?100/);

    await page.evaluate(() => Zagros2512.tracePrecedents());
    assert.ok((await page.locator('#suiteScroll .audit-svg2512 line').count()) >= 1);
    assert.ok((await page.locator('#suiteGrid td.audit-ref2512').count()) >= 1);
    await page.evaluate(() => Zagros2512.clearAuditArrows());
    assert.equal(await page.locator('#suiteScroll .audit-svg2512').count(), 0);

    // Goal Seek: change B4 so F9 becomes 20100 (delta +3000 -> B4 goes from 15000 to 18000)
    await page.evaluate(() => Zagros2512.goalSeek());
    await page.locator('#dialog[open]').waitFor();
    await page.locator('#dialog input[aria-label="Ange cell (formel)"]').fill('F9');
    await page.locator('#dialog input[aria-label="Till värde"]').fill('20100');
    await page.locator('#dialog input[aria-label="Genom att ändra cell"]').fill('B4');
    await page.locator('#dialog').getByRole('button', { name: 'Beräkna lösning' }).click();
    await page.locator('#dialog').getByRole('button', { name: 'Använd värde' }).click();
    assert.match(await page.locator('[data-cell="F9"]').innerText(), /20\s?100/);

    // Multi-Level Sort & Subtotals on a fresh range
    await page.evaluate(() => {
      const api = OfficeStudio.sheetApi();
      api.updateCells({
        H1: api.typeAt('H1', 'Grupp'), I1: api.typeAt('I1', 'Belopp'),
        H2: api.typeAt('H2', 'B'), I2: api.typeAt('I2', '30'),
        H3: api.typeAt('H3', 'A'), I3: api.typeAt('I3', '50'),
        H4: api.typeAt('H4', 'A'), I4: api.typeAt('I4', '20'),
        H5: api.typeAt('H5', 'B'), I5: api.typeAt('I5', '10')
      });
      api.go('H1:I5');
      Zagros2512.multiSort(api);
    });
    await page.locator('#dialog[open]').waitFor();
    await page.locator('#dialog').getByRole('button', { name: 'Sortera' }).click();
    assert.equal(await page.locator('[data-cell="H2"]').innerText(), 'A');
    assert.equal(await page.locator('[data-cell="H4"]').innerText(), 'B');

    await page.evaluate(() => {
      const api = OfficeStudio.sheetApi();
      api.go('H1:I5');
      Zagros2512.subtotals(api);
    });
    await page.locator('#dialog[open]').waitFor();
    await page.locator('#dialog').getByRole('button', { name: 'Infoga delsummor' }).click();
    assert.ok((await page.locator('[data-cell="H4"]').innerText()).includes('Summa'));
    assert.equal(await page.locator('[data-cell="I4"]').innerText(), '70');

    // 4. PowerPoint (Presentera) features: SmartArt, Click-Step Animations, Slide Comments, Format Painter, Distribute
    await page.locator('#new-pptx').click();
    await page.locator('#dialog').getByRole('button', { name: 'Projektöversikt', exact: true }).click();
    await page.locator('.slide-stage .slide-canvas').waitFor();

    // SmartArt insertion
    const beforeObjs = await page.locator('.slide-stage .canvas-object').count();
    await page.evaluate(() => Zagros2512.smartArt());
    await page.locator('#dialog[open]').waitFor();
    await page.locator('#dialog').getByRole('button', { name: 'Infoga SmartArt' }).click();
    const afterObjs = await page.locator('.slide-stage .canvas-object').count();
    assert.ok(afterObjs > beforeObjs, 'SmartArt must insert editable slide objects');

    // Object Animations + click-step playback in slide show
    await page.evaluate(() => Zagros2512.animations());
    await page.locator('#dialog[open]').waitFor();
    await page.locator('#dialog').getByRole('button', { name: 'Tona in alla i ordning' }).click();
    await page.locator('#dialog').getByRole('button', { name: 'Spara animationer' }).click();
    assert.ok((await page.locator('.slide-stage .anim-badge2512').count()) >= 1);

    // Start slide show and verify click-step animation starts hidden and reveals on ArrowRight
    await page.locator('.office-status-views button[aria-label="Starta bildspel"]').click();
    await page.locator('.slide-show').waitFor({ state: 'visible' });
    const pendingBefore = await page.locator('.slide-show .anim-pending2512').count();
    assert.ok(pendingBefore >= 1, 'Animated objects should start pending before click');
    await page.keyboard.press('ArrowRight');
    const pendingAfter = await page.locator('.slide-show .anim-pending2512').count();
    assert.equal(pendingAfter, pendingBefore - 1, 'ArrowRight should reveal first click-step animation');
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !document.querySelector('.slide-show'));

    // Slide Comments
    await page.evaluate(() => Zagros2512.slideComments());
    await page.locator('#dialog[open]').waitFor();
    await page.locator('#dialog input').fill('Kontrollera siffrorna före mötet.');
    await page.locator('#dialog').getByRole('button', { name: 'Lägg till' }).click();
    await page.locator('#dialog').getByRole('button', { name: 'Spara' }).click();
    assert.ok((await page.locator('.slide-inspector').innerText()).includes('Bildkommentarer (1)'));

    // Backstage in PowerPoint
    await page.evaluate(() => Zagros2512.backstage('info'));
    await page.locator('#backstage2512[open]').waitFor();
    assert.ok((await page.locator('#backstage2512 .bs-stats').innerText()).includes('Animationer'));
    await page.locator('#backstage2512 .bs-back').click();

    assert.deepEqual(errors, []);
    console.log('Office 25.12: Backstage, Word Reviewing/GoTo/DropCap/Signature/WebView, Excel Audit/GoalSeek/MultiSort/Subtotals/Views, and PowerPoint SmartArt/Animations/Comments passed.');
  } finally {
    await browser.close();
  }
}

module.exports = run;
if (require.main === module) run().catch(e => { console.error(e); process.exitCode = 1; });
