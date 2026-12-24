'use strict';
const assert=require('node:assert/strict');
const {chromium}=require(process.env.ZAGROS_PLAYWRIGHT||'playwright');
const {pathToFileURL}=require('node:url');
module.exports=async function verify254(){
 const browser=await chromium.launch({executablePath:process.env.PAPYRA_CHROMIUM||undefined});
 try{
  const page=await browser.newPage({viewport:{width:1536,height:900}});
  page.setDefaultTimeout(4800);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const at=s=>page.locator(s);
  await page.goto(pathToFileURL(require('node:path').resolve('build/Papyra.html')).href);
  await page.evaluate('editorReady');
  const btn=(root,name)=>at(root).getByRole('button',{name,exact:true}).first();
  const close=()=>page.keyboard.press('Escape');
  const fit=async()=>{
    for(const width of [400,960,1536]){
      await page.setViewportSize({width,height:820});
      assert.ok(await at('#dialog').evaluate(el=>el.clientWidth+2>=el.scrollWidth),'Window overflow at '+width);
    }
  };
  assert.ok(await at('#suiteHome img').evaluate(i=>i.complete&&i.naturalWidth>=256));
  await at('#suiteHome').click();
  await btn('.gallery254','Kalkyl').click();
  assert.ok(await at('.starter-card.xlsx:visible').count()>0);
  assert.equal(await at('.starter-card.word:visible').count(),0);
  await btn('.gallery254','Alla').click();await fit();await close();
  const original=await page.evaluate(()=>{
    ed.innerHTML='<h1>Plan</h1><h2>Start</h2><p>Text A</p><h3>Del</h3><table><tbody><tr><td>Tabell A</td></tr></tbody></table><h2>Slut</h2><p>Text B</p><h1>Bilaga</h1>';
    changed();return ed.innerHTML;
  });
  await at('#tabs [data-tab=references]').click();
  await btn('#references','Ordna avsnitt').click();await fit();
  await btn('.sections254','Start').click();
  assert.ok(await btn('.sections254','Flytta upp').isDisabled());
  await btn('.sections254','Flytta ned').click();
  assert.equal(await page.evaluate(()=>ed.innerHTML),original);
  assert.ok(await btn('.sections254','Flytta ned').isDisabled());
  await btn('.sections254','Använd ordning').click();
  assert.equal(await page.evaluate(()=>ed.textContent),'PlanSlutText BStartText ADelTabell ABilaga');
  await at('#undo').click();assert.equal(await page.evaluate(()=>ed.innerHTML),original);
  console.log('Gallery filter, responsive sections, nested content and undo passed');
  await page.evaluate(()=>PapyraSuite.create('xlsx','budget'));
  await at('#cellAddress').fill('A3:F7');await at('#cellAddress').press('Enter');
  await btn('.suite-ribbon .office-menu-tabs','Data').click();
  await btn('.suite-ribbon','Datakort').click();await fit();
  const field=k=>at('.fields254 [data-ref="'+k+'"]');
  assert.ok(await field('F4').evaluate(e=>e.readOnly));
  await field('B4').fill('18700');await btn('.records254','Nästa').click();
  await field('B5').fill('4500');
  await at('.records254 input[type=search]').fill('lön');
  assert.equal(await at('.recordlist254 button').count(),1);
  await btn('.records254','Spara ändringar').click();
  const result=async()=>page.evaluate(()=>{
    const a=OfficeStudio.sheetApi(),s=a.sheet();
    return [s.cells.B4.value,s.cells.B5.value,s.cells.F4.formula];
  });
  assert.deepEqual(await result(),[18700,4500,'SUM(B4:E4)']);
  const book=await page.evaluate(async()=>{
    const b=await PapyraBook.read(await OfficePackage.load(await PapyraSuite.exportFile()),{});
    return b.sheets[0].cells.B5.value;
  });
  assert.equal(book,4500);
  await at('#undo').click();assert.deepEqual(await result(),[15000,3000,'SUM(B4:E4)']);
  console.log('Data cards, filtering, formula protection, XLSX and undo passed');
  await page.evaluate(()=>PapyraSuite.create('pptx','projektvy'));
  await page.evaluate(()=>{
    const deck=SlideUI.toolsContext().deck();deck.slides[1].hidden=true;deck.slides[0].notes='Privat manus';
    window.print=()=>{
      window.dispatchEvent(new Event('beforeprint'));
      const out=document.querySelector('#suitePrint');
      window.printTest=[out.querySelectorAll('.sheet254').length,[...out.querySelectorAll('.tile254>small')].map(e=>e.textContent),
        out.querySelectorAll('.ruled254').length,out.textContent.includes('Privat manus')];
      window.dispatchEvent(new Event('afterprint'));
    };
  });
  await btn('.suite-ribbon .office-menu-tabs','Bildspel').click();
  await btn('.suite-ribbon','Åhörarkopior').click();await fit();
  for(const n of [6,4,3,2]){
    await btn('.handouts254',n+' bilder per sida').click();
    assert.equal(await at('.sample254 .slide-canvas').count(),Math.min(n,3));
    assert.ok(await at('.sample254 .slide-canvas').first().evaluate(el=>el.offsetWidth>50));
  }
  await btn('.handouts254','Nästa').click();
  assert.equal(await at('.sample254 .tile254>small').textContent(),'Bild 4');
  await btn('.handouts254','Skriv ut').click();
  assert.deepEqual(await page.evaluate(()=>window.printTest),[2,['Bild 1','Bild 3','Bild 4'],3,false]);
  assert.equal(await at('#suitePrint .sheet254').count(),0);
  await page.evaluate(()=>window.print());
  assert.equal(await page.evaluate(()=>window.printTest[0]),0);
  // Print hosts can request the actual page after window.print() has returned.
  await page.evaluate(()=>{window.print=()=>{};Zagros254.handouts()});
  await btn('.handouts254','2 bilder per sida').click();
  await btn('.handouts254','Skriv ut').click();
  const pdf=(await page.pdf({preferCSSPageSize:true,printBackground:true})).toString('latin1');
  const pages=[...pdf.matchAll(/\/MediaBox\s*\[0 0 ([\d.]+) ([\d.]+)\]/g)];
  assert.equal(pages.length,2);
  assert.ok(pages.every(m=>Math.abs(+m[1]-595)<2&&Math.abs(+m[2]-842)<2));
  assert.deepEqual(errors,[]);
  console.log('Handout preview, print layouts, hidden slides, private notes and cleanup passed');
 }finally{await browser.close()}
};
if(require.main===module)module.exports().catch(e=>{console.error(e);process.exitCode=1});
