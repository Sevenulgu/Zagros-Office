'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const {pathToFileURL} = require('node:url');
const {chromium} = require(process.env.ZAGROS_PLAYWRIGHT || 'playwright');

(async () => {
  await require('./office2510.cjs')();
  const browser = await chromium.launch({executablePath: process.env.PAPYRA_CHROMIUM || undefined});
  try {
    const page = await browser.newPage({viewport:{width:1536,height:900}});
    page.setDefaultTimeout(7000);
    const errors=[];
    page.on('pageerror', e=>{errors.push(e.message); console.error(e.message);});
    await page.goto(pathToFileURL(path.resolve('build/Papyra.html')).href);
    const at = selector => page.locator(selector);
    const picture = async name => {
      if (!process.env.ZAGROS_SCREEN_DIR) return;
      fs.mkdirSync(process.env.ZAGROS_SCREEN_DIR,{recursive:true});
      await page.screenshot({path:path.join(process.env.ZAGROS_SCREEN_DIR,name+'.png')});
    };
    async function visible(selector) { await at(selector).first().waitFor({state:'visible'}); }
    async function fits(selector) {
      const box=await at(selector).boundingBox();
      assert.ok(box&&box.width>150&&box.x>=0&&box.x+box.width<=page.viewportSize().width+2,selector+' has an accessible workspace');
    }
    await visible('#editor');
    assert.equal(await at('#rail').isVisible(),false);
    assert.equal(await at('#studioPanel').isVisible(),false);
    await at('#nav').click();
    await at('.studio-dock [aria-label="Visa eller dölj arbetsstödet"]').click();
    await page.evaluate(()=>{
      $('title').value='Projektbeskrivning';$('title').dispatchEvent(new Event('input',{bubbles:true}));
      ed.innerHTML='<h1>En tryggare skolväg</h1><p>Vi undersöker hur elever tar sig till skolan och vilka platser som kan bli tryggare.</p><h2>Frågor att undersöka</h2><p>Var uppstår köer? Vilka övergångar är svåra att se? Jämför två platser och dokumentera vad ni hittar.</p><h2>Så gör vi</h2><p>Markera platserna på en karta. Besök dem i par och skriv ned era observationer.</p>';
      ed.dispatchEvent(new Event('input',{bubbles:true}));ed.blur();
    });
    await at('.outline-toggle').first().click();
    assert.equal(await at('.outline-row:visible').count(),1);
    await at('#headingSearch').fill('så gör');
    assert.equal(await at('.outline-row:visible').innerText(),'Så gör vi');
    await at('#headingSearch').press('Enter');
    await visible('.studio-links [aria-current=location]');
    assert.equal(await at('.studio-links [aria-current=location]').innerText(),'Så gör vi');
    assert.equal(await at('.outline-row:visible').count(),3);
    await page.setViewportSize({width:1100,height:720});
    assert.ok(await at('#save').evaluate(el=>{
      const r=el.getBoundingClientRect();
      return r.right<=innerWidth && el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    }));
    await at('#workspaceSearch').click();
    await at('.palette-scopes').getByText('Verktyg',{exact:true}).click();
    const search=at('.cmd-palette input');
    await search.press('ArrowUp');
    assert.ok(Number(await at('#workspaceResults [aria-selected=true]').getAttribute('aria-posinset'))>50);
    await at('.palette-scopes').getByText('Dokument',{exact:true}).click();
    await search.fill('Projektbeskrivning');
    await visible('#workspaceResults [aria-selected=true]');
    assert.match(await at('#workspaceResults').innerText(),/Projektbeskrivning/);
    await search.press('Escape');
    await page.setViewportSize({width:1536,height:900});
    await picture('Skriv');await fits('#desk');
    await at('#studioPanel').getByRole('button',{name:'Öppna kommentarer'}).click();
    await visible('#dialog[open]');await at('#closeDialog').click();
    await at('#new-xlsx').click();
    await at('#dialog').getByRole('button',{name:'Budget och prognos',exact:true}).click();
    await visible('#suiteGrid');
    await at('[data-cell="F9"]').click();
    assert.equal(await at('#studioCellRef').innerText(),'F9');
    assert.match(await at('[data-cell="F9"]').innerText(),/17\s?100/);
    await fits('#suiteScroll');await picture('Kalkyl');
    await at('#studioPanel').getByRole('button',{name:'Sammanfatta markeringen'}).click();
    await visible('#dialog[open]');await at('#closeDialog').click();
    const budget=await page.evaluate(async()=>{
      const {sheets}=await PapyraBook.read(await OfficePackage.load(await PapyraSuite.exportFile()),{});
      return [sheets[0].merges,sheets[0].cells.F9.formula,sheets[0].columnSizes[1],sheets[0].charts[0].title];
    });
    assert.deepEqual(budget,[['A1:F1'],'SUM(B9:E9)',25,'Intäkter och kostnader']);
    const stats=await page.evaluate(()=>{
      const api=OfficeStudio.sheetApi();
      api.updateCells({J1:api.typeAt('J1','5'),J3000:api.typeAt('J3000','=J1*3'),
        J2:api.typeAt('J2','Rubrik'),J3:api.typeAt('J3','=1/0')});
      api.go('J1:J3001');
      return api.selectionStats();
    });
    assert.deepEqual([stats.cells,stats.filled,stats.count,stats.sum,stats.median,stats.errors],[3001,4,2,20,10,1]);
    assert.equal(await at('#studioSheetMetrics strong').first().innerText(),'20');
    await page.evaluate(()=>{
      const api=OfficeStudio.sheetApi();
      api.updateCells({J1:api.typeAt('J1','6')});
      Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:t=>window.copiedStats=t}});
    });
    await at('#studioPanel').getByRole('button',{name:'Sammanfatta markeringen'}).click();
    await at('#dialog').getByText('Kopiera sammanställning').click();
    assert.match(await page.evaluate(()=>window.copiedStats),/Summa\t24\nMedelvärde\t12\nMedian\t12/);
    await page.evaluate(()=>{delete navigator.clipboard;});
    await at('#closeDialog').click();
    await at('#new-pptx').click();
    await at('#dialog').getByRole('button',{name:'Projektöversikt',exact:true}).click();
    await visible('.slide-stage .slide-canvas');await fits('.slide-stage>.slide-canvas');
    assert.equal(await at('.slides-index>button').count(),4);
    await at('#speakerNotes').fill('Bjud in gruppen att beskriva nästa steg.');
    await picture('Presentera');
    await at('.slides-index>button').nth(1).click();
    await at('.slides-index>button').first().click();
    assert.equal(await at('#speakerNotes').inputValue(),'Bjud in gruppen att beskriva nästa steg.');
    await at('#speakerNotes').fill('Ord '.repeat(120));
    await at('.slide-inspector').getByText('Kontrollera presentationen').click();
    assert.equal(await at('.review-slide').count(),4);
    const time=await at('.review-summary strong').innerText();
    await at('.review-summary select').selectOption('150');
    assert.notEqual(await at('.review-summary strong').innerText(),time);
    await at('.review-slide').nth(1).click();
    assert.equal(await at('#dialog').isVisible(),false);
    assert.ok(!(await at('#speakerNotes').inputValue()).includes('Ord Ord'));
    await page.setViewportSize({width:900,height:680});
    await fits('.slide-stage>.slide-canvas');
    assert.equal(await at('.slide-inspector').isVisible(),false);
    await at('.studio-dock [aria-label="Visa eller dölj arbetsstödet"]').click();
    await visible('.slide-inspector');await page.keyboard.press('Escape');
    await page.setViewportSize({width:540,height:640});
    await fits('.slide-stage>.slide-canvas');
    await at('.studio-dock [aria-label="Visa eller dölj översikten"]').click();
    await visible('.slides-index');await at('.slides-index>button').nth(2).click();
    await page.setViewportSize({width:1536,height:900});
    await at('.slide-inspector').getByRole('button',{name:'Starta bildspel här'}).click();
    await visible('.slide-show');await page.keyboard.press('Escape');
    await page.waitForFunction(()=>!document.fullscreenElement&&!document.querySelector('.slide-show'));
    assert.deepEqual(errors,[]);
    await require('./workspace23.cjs')();
    await require('./office25.cjs')();
    await require('./workspace25.cjs')();
    await require('./office252.cjs')();
    await require('./office253.cjs')();
    await require('./office254.cjs')();
    await require('./office255.cjs')();
    await require('./office256.cjs')();
    await require('./office257.cjs')();
    await require('./office258.cjs')();
    await require('./office259.cjs')();
    await require('./office2512.cjs')();
    console.log('Skriv, Kalkyl och Presentera: paneler, navigering, budgetexport, anteckningar, bildspel och smala fönster verifierade.');
  } finally { await browser.close(); }
})().catch(e=>{console.error(e); process.exitCode=1;});
