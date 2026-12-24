'use strict';
const assert=require('node:assert/strict');
const {chromium}=require(process.env.ZAGROS_PLAYWRIGHT||'playwright');
const {pathToFileURL}=require('node:url');
module.exports=async function verify255(){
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
  await page.evaluate(()=>{
    ed.innerHTML='<h1>Första</h1><p>Text A</p><h2>Andra</h2><p>Text B</p><h2>Sista</h2><p>Text C</p>';
    changed();getSelection().removeAllRanges();
  });
  await at('#tabs [data-tab=insert]').click();await btn('#insert','Bildspel från text').click();
  await at('.from255').waitFor();await fit();
  await btn('.items255','Andra').click();await btn('.from255','Upp').click();
  await at('.from255 .items255 input').last().uncheck();
  await at('.field255 input').fill('Nytt namn');await at('.field255 textarea').fill('Kort text');
  await at('.switch255 input').check();await btn('.palette255','Iris').click();
  assert.equal(await page.evaluate(()=>ed.querySelector('h2').textContent),'Andra');
  await at('.bottom255 .primary').click();await at('.slide-stage').waitFor();
  const slides=await page.evaluate(async()=>{
    const d=await PapyraDeck.read(await OfficePackage.load(await PapyraSuite.exportFile()),{});
    return d.slides.map(s=>[s.objects[0].text,s.objects[1].text,s.notes]);
  });
  assert.deepEqual(slides,[['Nytt namn','Kort text','Text B'],['Första','Text A','Text A']]);
  console.log('Skriv sections, selection, editing, order and PPTX notes passed');
  await page.evaluate(()=>PapyraSuite.create('xlsx','budget'));
  const style=async range=>{
    await at('#cellAddress').fill(range);await at('#cellAddress').press('Enter');
    await btn('.suite-ribbon .office-menu-tabs','Data').click();
    await btn('.suite-ribbon','Tabellstilar').click();
    await page.getByLabel('Lägg till summarad',{exact:true}).check();
  };
  await style('A3:F7');
  assert.ok(await at('.bottom255 .primary').isDisabled());
  assert.match(await at('.bottom255 [role=status]').textContent(),/A8/);await close();
  await style('A3:F9');await fit();await btn('.palette255','Iris').click();
  assert.ok(await at('.bottom255 .primary').isEnabled());
  await at('.bottom255 .primary').click();
  const book=await page.evaluate(async()=>{
    const b=await PapyraBook.read(await OfficePackage.load(await PapyraSuite.exportFile()),{});
    const s=b.sheets[0],cells=s.cells;
    return [b.styles[cells.A3.style].fill.toLowerCase(),cells.F4.formula,cells.A10.value,cells.B10.formula,SheetCalc.engine(b)(s,'B10').value];
  });
  assert.deepEqual(book,['#63449e','SUM(B4:E4)','Summa','SUM(B4:B9)',40000]);
  await at('#undo').click();
  assert.ok(await page.evaluate(()=>!OfficeStudio.sheetApi().sheet().cells.B10?.formula));
  console.log('Table styles, overwrite protection, XLSX formulas and undo passed');
  await page.evaluate(()=>PapyraSuite.create('pptx','projektvy'));
  await page.evaluate(()=>{SlideUI.toolsContext().deck().slides[1].hidden=true});
  await btn('.suite-ribbon .office-menu-tabs','Infoga').click();
  await btn('.suite-ribbon','Klickbar agenda').click();await fit();
  assert.equal(await at('.agenda255 .items255 input').count(),3);
  await at('.field255 input').fill('Innehåll');await at('.bottom255 .primary').click();
  const links=await page.evaluate(async()=>{
    const next=makeDoc('Kopia');
    await PapyraSuite.importInto(next,await PapyraSuite.exportFile(),'pptx');await addDoc(next);
    const d=SlideUI.toolsContext().deck();
    return d.slides[0].objects.filter(o=>o.jump24&&o.middle255).map(o=>d.slides.findIndex(s=>o.jump24===s.path));
  });
  assert.deepEqual(links,[1,3,4]);
  await page.evaluate(()=>SlideUI.presentFrom(0,{audience:{closed:true}}));
  await at('.slide-show .canvas-object[role=link]').last().click();
  assert.equal(await at('.show-controls>span').first().textContent(),'5 / 5');
  assert.deepEqual(errors,[]);
  console.log('Agenda, hidden slides, native PPTX links and navigation after reopening passed');
 }finally{await browser.close()}
};
if(require.main===module)module.exports().catch(e=>{console.error(e);process.exitCode=1});
