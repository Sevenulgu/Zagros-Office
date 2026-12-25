'use strict';
const assert=require('node:assert/strict');
const {chromium}=require(process.env.ZAGROS_PLAYWRIGHT||'playwright');
const {pathToFileURL}=require('node:url');
module.exports=async function verify258(){
 const browser=await chromium.launch({executablePath:process.env.PAPYRA_CHROMIUM||undefined});
 try{
  const page=await browser.newPage({viewport:{width:1536,height:900}});
  page.setDefaultTimeout(9000);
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

  const create=async id=>{
    await at('[data-template='+id+']').click();
    await at('.detail258 .primary').click();
    await at('#dialog').waitFor({state:'hidden'});
    await page.waitForFunction(id=>doc.name===ZagrosLibrary258.catalog.find(t=>t.id===id).name,id);
  };
  await at('#suiteHome').click();await fit();
  await btn('.filters258','Visa alla 36').click();assert.equal(await at('.tile258').count(),36);
  await at('.filters258 select').selectOption('Skola');assert.equal(await at('.tile258').count(),13);
  await at('.find258').fill('Källkritik');await at('.tile258:has([data-template=pptx0]) .star258').click();
  await close();await at('#suiteHome').click();await at('.filters258 select').selectOption('stars');
  assert.equal(await at('.tile258').count(),1);
  await at('[data-template=pptx0]').click();await fit();await btn('.detail258','Bild 3').click();
  await btn('.detail258','Lund').click();
  assert.match(await at('.detail258 .slide-canvas').textContent(),/Granska tillsammans/);await close();
  for(const [id,kind] of [['new-xlsx','xlsx'],['new-pptx','pptx'],['new','word']]){
    await at('#'+id).evaluate(el=>el.click());
    assert.equal(await at('.entry258 .preview258.'+kind).count(),6);
    await at('.entry258 button').first().click();assert.equal(await at('.tile258').count(),12);
    if(kind!=='word')await close();
  }
  await create('word5');
  await at('#tabs [data-tab=insert]').click();await btn('#insert','Fyll i fält').click();await fit();
  await at('.fill258 input[aria-label=Projektledare]').fill('Kim <em>');
  await at('.fill258 .primary').click();
  assert.equal(await at('#editor em').count(),0);
  assert.equal((await at('#editor').textContent()).split('Kim <em>').length,3);
  assert.match(await at('#editor').textContent(),/\[Beställare\]/);
  await at('#undo').click();assert.equal((await at('#editor').textContent()).split('[Projektledare]').length,3);
  console.log('New-file menus, filters, favorites, preview, repeated fields and undo passed');
  await at('.apps257 [data-kind=xlsx]').click();await create('xlsx0');
  await btn('.suite-ribbon .office-menu-tabs','Data').click();await btn('.suite-ribbon','Jämför scenarier').click();
  await fit();
  const opts=at('.what258 input').last(),apply=at('.what258 .primary');
  await opts.fill('32; 40; 45,5');
  assert.equal(await at('.what258 .surface256 button').nth(1).locator('span').nth(2).textContent(),'880');
  await at('.what258 .surface256 button').nth(1).click();
  assert.equal(await page.evaluate(()=>OfficeStudio.sheetApi().sheet().cells.B5.value),38);
  await opts.fill('fel');assert.ok(await apply.isDisabled());
  await opts.fill('40');await at('.what258 .surface256 button').click();await apply.click();
  const val=()=>page.evaluate(()=>OfficeStudio.sheetApi().sheet().cells.B5.value);
  assert.equal(await val(),40);await at('#undo').click();assert.equal(await val(),38);
  await page.evaluate(()=>{
    const L=ZagrosLibrary258;
    for(const t of L.catalog.filter(t=>t.kind==='xlsx')){
      const s=L.sheet(t,t.palette),engine=SheetCalc.engine({sheets:[s]});
      for(const [k,c] of Object.entries(s.cells))if(c.formula&&!Number.isFinite(engine(s,k).value))throw Error(t.name+' '+k);
    }
  });
  console.log('All six spreadsheets calculate, scenario preview, input validation, apply and undo passed');
  await at('.apps257 [data-kind=pptx]').click();await create('pptx0');
  await btn('.suite-ribbon .office-menu-tabs','Infoga').click();await btn('.suite-ribbon','Bilder från mall').click();
  await fit();await at('.insert258 select').selectOption('2');
  await at('.insert258 .surface256 button').nth(2).click();await at('.insert258 .surface256 button').first().click();
  await at('.insert258 .primary').click();
  const result=await page.evaluate(async()=>{
    const deck=await PapyraDeck.read(await OfficePackage.load(await PapyraSuite.exportFile()),{});
    return [deck.slides.length,new Set(deck.slides.map(s=>s.path)).size,deck.slides[1].objects[0].text,deck.slides[2].objects[0].text,deck.slides.every(s=>!!s.notes)];
  });
  assert.deepEqual(result,[6,6,'Livet i skogen','Tre platser att utforska',true]);
  await at('#undo').click();assert.equal(await page.evaluate(()=>SlideUI.toolsContext().deck().slides.length),4);
  assert.deepEqual(errors,[]);
  console.log('Reusing slides, ordering, notes and PPTX round trip passed');
 }finally{await browser.close()}
};
if(require.main===module)module.exports().catch(e=>{console.error(e);process.exitCode=1});
