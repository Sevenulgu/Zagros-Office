'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const {pathToFileURL} = require('node:url');
const {chromium} = require(process.env.ZAGROS_PLAYWRIGHT || 'playwright');

(async () => {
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
    await page.evaluate(()=>{
      $('title').value='Projektbeskrivning';$('title').dispatchEvent(new Event('input',{bubbles:true}));
      ed.innerHTML='<h1>En tryggare skolväg</h1><p>Vi undersöker hur elever tar sig till skolan och vilka platser som kan bli tryggare.</p><h2>Frågor att undersöka</h2><p>Var uppstår köer? Vilka övergångar är svåra att se? Jämför två platser och dokumentera vad ni hittar.</p><h2>Så gör vi</h2><p>Markera platserna på en karta. Besök dem i par och skriv ned era observationer.</p>';
      ed.dispatchEvent(new Event('input',{bubbles:true}));ed.blur();
    });
    await at('.studio-links').getByRole('button',{name:'Så gör vi'}).click();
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
    await at('#new-pptx').click();
    await at('#dialog').getByRole('button',{name:'Projektöversikt',exact:true}).click();
    await visible('.slide-stage .slide-canvas');await fits('.slide-stage>.slide-canvas');
    assert.equal(await at('.slides-index>button').count(),4);
    await at('#speakerNotes').fill('Bjud in gruppen att beskriva nästa steg.');
    await picture('Presentera');
    await at('.slides-index>button').nth(1).click();
    await at('.slides-index>button').first().click();
    assert.equal(await at('#speakerNotes').inputValue(),'Bjud in gruppen att beskriva nästa steg.');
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
    console.log('Skriv, Kalkyl och Presentera: paneler, navigering, budgetexport, anteckningar, bildspel och smala fönster verifierade.');
  } finally { await browser.close(); }
})().catch(e=>{console.error(e); process.exitCode=1;});
