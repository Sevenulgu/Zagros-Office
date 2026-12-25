'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require(process.env.ZAGROS_PLAYWRIGHT || 'playwright');

async function test() {
  const browser=await chromium.launch({executablePath:process.env.PAPYRA_CHROMIUM || undefined});
  try {
    const page=await browser.newPage({viewport:{width:1440,height:920}});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto(pathToFileURL(path.resolve('build/Papyra.html')).href);
    await page.waitForFunction(()=>typeof doc!=='undefined'&&doc&&ed.isContentEditable);
    const button=name=>page.getByRole('button',{name,exact:true});
    const dialog=page.locator('#dialog');
    async function choose(name) {
      await dialog.getByRole('searchbox').fill(name);
      await dialog.locator('.library-list button').first().click();
    }
    async function checkCatalog() {
      assert.equal(await dialog.locator('.library-list .tool-open').count(),600);
    }
    const catalog=await page.evaluate(()=>[WriterProductivity,SheetProductivity,SlideProductivity].map(module=>
      module.entries.map(e=>({id:e.id,label:e.label,group:e.group}))));
    for(const entries of catalog) {
      assert.equal(new Set(entries.map(e=>e.id)).size,600);
      assert.equal(new Set(entries.map(e=>e.label)).size,600);
    }
    const screenDir=process.env.ZAGROS_SCREEN_DIR;
    if(screenDir){fs.mkdirSync(screenDir,{recursive:true});fs.writeFileSync(path.join(screenDir,'catalog.json'),JSON.stringify(catalog,null,2));}
    await page.evaluate('('+fs.readFileSync(path.join(__dirname,'productivity-fixtures.js'),'utf8')+')()');
    await page.evaluate('('+fs.readFileSync(path.join(__dirname,'workbench16-fixtures.js'),'utf8')+')()');
    await page.evaluate('('+fs.readFileSync(path.join(__dirname,'planning17-fixtures.js'),'utf8')+')()');
    await page.evaluate(()=>{ed.innerHTML='<p><br></p>';Edit.pick(ed.firstChild,true);changed();});
    await button('Granska').first().click();
    await button('Produktivitetsverktyg').click();
    await checkCatalog();
    await button('Nytt i 19.0').click();
    assert.equal(await dialog.locator('.tool-open').count(),300);
    await button('Nytt i 17.0').click();
    assert.equal(await dialog.locator('.tool-open').count(),100);
    await dialog.getByRole('searchbox').fill('poängen som saknas');
    const star=dialog.locator('.tool-favorite').first();await star.click();
    await button('Favoriter').click();assert.equal(await dialog.locator('.tool-open').count(),1);
    await dialog.getByRole('searchbox').fill('');await button('Alla').click();
    await choose('Dela frågepar');
    await dialog.locator('textarea').fill('Vem stiftar lagar? | Riksdagen\nVem styr riket? | Regeringen');
    await button('Infoga efter markeringen').click();
    assert.match(await page.locator('#editor').innerText(),/Facit[\s\S]*2\. Regeringen/);
    await page.evaluate(()=>{ed.innerHTML='<p>E-post: <b>test</b>@exempel.se</p>';Edit.pick(ed.firstChild);});
    await button('Produktivitetsverktyg').click();await choose('Maskera e-postadresser');
    assert.equal(await page.locator('#editor').innerText(),'E-post: [e-post]');
    await button('Produktivitetsverktyg').click();await choose('Gör lucktext och facit');
    await dialog.locator('textarea').fill('En {{motion}} är ett förslag.');
    await button('Infoga i dokumentet').click();
    assert.match(await page.locator('#editor').innerText(),/________ \(1\)[\s\S]*Facit[\s\S]*1\. motion/);
    assert.ok(await page.evaluate(async()=>{
      const blob=await Word.write(ed,'Prov',doc.layout),z=await OfficePackage.load(blob);
      return (await Word.read(blob)).html.includes('motion')&&(await z.file('docProps/app.xml').async('string')).includes('Zagros Office');
    }));
    await page.evaluate(()=>{ed.innerHTML='<h1>Lektionsplanering</h1><p>Vilka beslut fattas i riksdagen?</p>';changed();});
    await page.locator('#tabs [data-tab=format]').click();
    if(screenDir)await page.screenshot({path:path.join(screenDir,'text.png')});
    await page.evaluate(()=>PapyraSuite.create('xlsx'));
    await page.evaluate(()=>{
      const d=doc.layout.suite,s=d.sheets[0];
      PapyraSuite.commit({...d,sheets:[{...s,cells:{...s.cells,A1:SheetCalc.input('10'),A4:SheetCalc.input('40'),B1:SheetCalc.input('=A1+2')}}]});
    });
    const at=k=>page.locator('#suiteGrid td[data-cell="'+k+'"]');
    await at('A1').click();await at('A4').click({modifiers:['Shift']});
    await page.locator('.sheet-nav').getByRole('button',{name:'Data',exact:true}).click();
    await button('Produktivitetsverktyg').click();await checkCatalog();await choose('Interpolera');
    assert.deepEqual(await page.evaluate(()=>['A1','A2','A3','A4'].map(k=>doc.layout.suite.sheets[0].cells[k]?.value)),[10,20,30,40]);
    assert.equal(await page.evaluate(()=>doc.layout.suite.sheets[0].cells.B1.formula),'A1+2');
    assert.equal(await page.evaluate(async()=>{const d=doc.layout.suite;const buf=await(await PapyraSuite.exportFile()).arrayBuffer();const z=await OfficePackage.load(new Blob([buf]));const book=await PapyraBook.read(z);return book.sheets[0].cells.A3.value;}),30);
    await at('C1').click();await button('Produktivitetsverktyg').click();await choose('Räkna arbetstid');
    await dialog.locator('textarea').fill('Kväll | 21:30 | 06:15 | 30');
    assert.match(await dialog.locator('.planning-preview').innerText(),/495/);
    await button('Infoga vid C1').click();
    assert.ok(await page.evaluate(async()=>{
      const z=await OfficePackage.load(await PapyraSuite.exportFile()),book=await PapyraBook.read(z);
      return book.sheets[0].cells.D2.value===495&&book.sheets[0].cells.E2.value===8.25&&(await z.file('docProps/app.xml').async('string')).includes('Zagros Office');
    }));
    if(screenDir)await page.screenshot({path:path.join(screenDir,'kalkyl.png')});
    await page.evaluate(()=>PapyraSuite.create('pptx'));
    await button('Produktivitetsverktyg').click();await checkCatalog();await choose('Rita tidsplan');
    await dialog.locator('textarea').fill('Idé | 1 | 2\nTest | 3 | 4');
    await dialog.getByLabel('Rubrik (valfri)').fill('Projektets tidsplan');
    await button('Infoga objekt').click();
    assert.ok(await page.evaluate(()=>doc.layout.suite.slides[1].objects.some(o=>o.text==='3–6')));
    assert.ok(await page.evaluate(async()=>{const b=await(await PapyraSuite.exportFile()).arrayBuffer();const d=await PapyraDeck.read(await OfficePackage.load(new Blob([b])),{});return d.slides[1].objects.some(o=>o.text==='Test');}));
    await button('Produktivitetsverktyg').click();await choose('Fördela hela platser');
    await button('Visa exempel').click();await button('Skapa resultatbilder').click();
    assert.ok(await page.evaluate(async()=>{
      const z=await OfficePackage.load(await PapyraSuite.exportFile()),deck=await PapyraDeck.read(z,{});
      return deck.slides[2].objects.some(o=>o.text==='Tilldelade platser')&&(await z.file('docProps/app.xml').async('string')).includes('Zagros Office');
    }));
    if(screenDir)await page.screenshot({path:path.join(screenDir,'presentation.png')});
    await page.locator('#suiteIdentity').click();
    assert.equal(await page.locator('#dialogTitle').innerText(),'Zagros Office');
    assert.equal(await page.locator('.office-launchers .launcher').count(),3);
    assert.ok(await page.locator('.office-recents button').count()>=3);
    await dialog.getByRole('combobox',{name:'Filtyp'}).selectOption('pptx');
    assert.equal(await page.locator('.office-recents button').count(),1);
    await dialog.getByRole('searchbox',{name:'Sök bland dina dokument'}).fill('saknas-helt');
    assert.equal(await page.locator('.office-recents button').count(),0);
    await dialog.getByRole('button',{name:'Stäng',exact:true}).click();
    await page.setViewportSize({width:730,height:650});
    await button('Produktivitetsverktyg').click();await button('Nytt i 17.0').click();
    assert.equal(await dialog.locator('.tool-open').count(),100);
    assert.ok(await page.evaluate(()=>dialog.getBoundingClientRect().right<=innerWidth));
    if(screenDir)await page.screenshot({path:path.join(screenDir,'verktyg.png')});
    
    assert.deepEqual(errors,[]);
    console.log('1,800 catalog entries. Writer selection and answer key, spreadsheet interpolation and XLSX round trip, slide graphics and PPTX round trip passed.');
  } finally {await browser.close();}
}
test().catch(error=>{console.error(error);process.exitCode=1;});

