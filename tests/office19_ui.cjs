'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require(process.env.ZAGROS_PLAYWRIGHT||'playwright');

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.PAPYRA_CHROMIUM||undefined});
  try{
    const page=await browser.newPage({viewport:{width:1536,height:920}});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto(pathToFileURL(path.resolve('build/Papyra.html')).href);
    await page.waitForFunction(()=>typeof doc!=='undefined'&&doc&&ed.isContentEditable);
    await page.evaluate(()=>{
      for(const mod of [WriterProductivity,SheetProductivity,SlideProductivity]){
        for(const key of ['id','label'])if(new Set(mod.entries.map(e=>e[key])).size!==600)throw Error('Fel antal '+key);
        if(mod.entries.filter(e=>e.release===19).length!==300)throw Error('Fel antal nya verktyg');
      }
      const spec={fields:['Nyckel','Värde']};
      const parsed=Office19.parse(spec,'Nyckel\tVärde\nAda\t');
      if(parsed[1][0][1]!=='')throw Error('Tom sista kolumn tappades.');
      const original=[['Nyckel','Värde'],['Flera\nrader',4],['T,\tK',9]];
      if(Office19.parse(spec,'',original)[1][1][1]!==9)throw Error('Typade originalceller ändrades.');
      for(const e of OfficeFields19.entries){
        const r=OfficeFields19.calculate(e,e.fields,e.sample);if(!Number.isFinite(r[1].at(-1)))throw Error(e.label);
      }
      for(const e of OfficeTables19){
        const rows=e.run(e.fields,e.sample);
        if(!rows[0].length||rows.some(r=>r.length!==rows[0].length||r.some(v=>typeof v==='number'&&!Number.isFinite(v))))throw Error(e.label);
      }
      for(const e of OfficeText19.edits)if(e.run(e.sample)!==e.expected)throw Error(e.label);
      for(const e of OfficeText19.finds)if(![...e.sample.matchAll(e.regex)].length)throw Error(e.label);
    });
    const btn=(name,scope=page)=>scope.getByRole('button',{name,exact:true});
    const dlg=page.locator('#dialog');
    async function choose(label){
      await btn('Produktivitetsverktyg').click();await btn('Nytt i 19.0',dlg).click();
      assert.equal(await dlg.locator('.tool-open').count(),300);
      await dlg.getByRole('searchbox').fill(label);await btn(label,dlg).click();
    }
    await page.locator('#editor').fill('Underlag');await btn('Granska').first().click();
    await choose('Korstabell med summa');await btn('Visa exempel',dlg).click();
    await btn('Infoga i dokumentet',dlg).click();
    assert.deepEqual(await page.locator('#editor table tr').nth(1).locator('td').allTextContents(),['Nord','20','10']);
    assert.ok(await page.evaluate(async()=>{const file=await Word.write(ed,'Pivå',doc.layout);return (await Word.read(file)).html.includes('Nord');}));
    await page.evaluate(()=>PapyraSuite.create('xlsx'));
    await page.evaluate(()=>{
      const d=doc.layout.suite,s=d.sheets[0],cells={};
      ['Antal','Styckpris','Rabatt'].forEach((v,j)=>cells[SheetCalc.address(1,j+1)]=SheetCalc.input(v));
      [5,200,10].forEach((v,j)=>cells[SheetCalc.address(2,j+1)]=SheetCalc.input(String(v)));
      PapyraSuite.commit({...d,sheets:[{...s,cells}]});
    });
    const cell=k=>page.locator('#suiteGrid [data-cell="'+k+'"]');
    await cell('A1').click();await cell('C2').click({modifiers:['Shift']});
    await page.locator('.sheet-nav').getByRole('button',{name:'Data',exact:true}).click();
    await choose('Formelkolumn · Radbelopp efter rabatt');
    await btn('Infoga formelkolumn',dlg).click();
    const calc=await page.evaluate(async()=>{
      const book=await PapyraBook.read(await OfficePackage.load(await PapyraSuite.exportFile()),{}),sheet=book.sheets[0];
      const before=SheetCalc.engine(book)(sheet,'D2').value;sheet.cells.A2.value=10;
      return [sheet.cells.D2.formula,before,SheetCalc.engine(book)(sheet,'D2').value];
    });
    assert.deepEqual(calc,['A2*B2*(1-C2/100)',900,1800]);
    await choose('Formelkolumn · Radbelopp efter rabatt');await btn('Infoga formelkolumn',dlg).click();
    assert.match(await dlg.locator('.planning-state').innerText(),/innehåller redan/);
    await btn('Avbryt',dlg).click();
    await page.evaluate(()=>PapyraSuite.create('pptx'));
    await choose('Bildfält · Radbelopp efter rabatt');await btn('Visa exempel',dlg).click();
    await dlg.getByLabel('Valfri textmall per resultatrad').fill('Kostnad för {{1}} enheter: {{resultat}} kr');
    await btn('Skapa presentationsbilder',dlg).click();
    assert.ok(await page.evaluate(async()=>{
      const deck=await PapyraDeck.read(await OfficePackage.load(await PapyraSuite.exportFile()),{});
      return deck.slides[1].objects.some(o=>o.text==='Kostnad för 5 enheter: 900 kr');
    }));
    assert.deepEqual(errors,[]);console.log('600 verktyg per del, 900 nya katalogposter och filflöden för DOCX, XLSX och PPTX godkända.');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
