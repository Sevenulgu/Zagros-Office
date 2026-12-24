'use strict';
const assert=require('node:assert/strict');
const {chromium}=require(process.env.ZAGROS_PLAYWRIGHT||'playwright');
const {pathToFileURL}=require('node:url');
module.exports=async function verify253(){
 const browser=await chromium.launch({executablePath:process.env.PAPYRA_CHROMIUM||undefined});
 try{
  const page=await browser.newPage({viewport:{width:1536,height:900}});
  page.setDefaultTimeout(4800);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const at=s=>page.locator(s);
  await page.goto(pathToFileURL(require('node:path').resolve('build/Papyra.html')).href);
  await page.evaluate('editorReady');
  await at('#suiteHome').click();
  assert.equal(await at('.office-launchers .emblem253').count(),3);
  await page.keyboard.press('Escape');
  await page.evaluate(()=>{ed.innerHTML='<p>Behåll denna text</p>';changed()});
  await at('#tabs [data-tab=insert]').click();
  await at('#insert').getByRole('button',{name:'Försättsblad'}).first().click();
  await at('.cover253').getByLabel('Titel',{exact:true}).fill('Ekonomi & miljö');
  await at('.cover253').getByLabel('Författare').fill('Åsa <Test>');
  await at('.styles253 button').nth(1).click();
  assert.equal(await at('.styles253 [aria-pressed=true]').count(),1);
  assert.match(await at('.preview253').textContent(),/Åsa <Test>/);
  assert.ok(await at('.preview253 strong').first().evaluate(e=>getComputedStyle(e).color===getComputedStyle(e.parentElement).color));
  for(const width of [400,960,1536]){
    await page.setViewportSize({width,height:820});
    assert.ok(await at('#dialog').evaluate(el=>el.scrollWidth<=el.clientWidth+2),'Cover width '+width);
  }
  await at('.cover253 .primary').click();
  await at('#dialog').waitFor({state:'hidden'});
  const round=await page.evaluate(async()=>{
    const result=await Word.read(await Word.write(ed,'Rapport',doc.layout));
    return result.html;
  });
  assert.match(round,/Ekonomi &amp; miljö/);assert.match(round,/Åsa &lt;Test&gt;/);
  assert.match(round,/page-break.*Behåll denna text/s);
  await at('#undo').click();
  assert.equal(await page.evaluate(()=>ed.textContent),'Behåll denna text');
  console.log('Editable cover, DOCX and undo passed');
  await page.evaluate(()=>PapyraSuite.create('xlsx','budget'));
  const select=async r=>{await at('#cellAddress').fill(r);await at('#cellAddress').press('Enter')};
  const open=()=>at('#studioPanel').getByRole('button',{name:'Snabbanalys'}).click();
  await select('B4:E7');await open();
  assert.ok(await at('.analysis253 .primary').isDisabled());
  assert.match(await at('.hint253').textContent(),/B8/);
  await page.keyboard.press('Escape');
  await select('B4:E9');
  await at('.suite-ribbon .office-menu-tabs').getByRole('button',{name:'Data',exact:true}).click();
  await at('.suite-ribbon').getByRole('button',{name:'Snabbanalys'}).first().click();
  assert.equal(await at('.chart253>div').count(),4);
  for(const fn of ['AVERAGE','COUNT','MIN','MAX','SUM']){
    await at('.analysis253 select').first().selectOption(fn);
    assert.equal(await at('.chart253 code').first().textContent(),'='+fn+'(B4:B9)');
    assert.ok(await at('.analysis253 .primary').isEnabled());
  }
  await at('.analysis253 select').last().selectOption('right');
  assert.equal(await at('.chart253 code').first().textContent(),'=SUM(B4:E4)');
  assert.ok(await at('.analysis253 .primary').isDisabled());
  await at('.analysis253 select').last().selectOption('below');
  await at('.analysis253 .primary').click();
  const results=()=>page.evaluate(()=>{
    const a=OfficeStudio.sheetApi(),calc=SheetCalc.engine(a.model());
    return ['B10','C10','D10','E10'].map(k=>calc(a.sheet(),k).value);
  });
  assert.deepEqual(await results(),[40000,46700,34700,38500]);
  await at('#undo').click();
  assert.deepEqual(await results(),[null,null,null,null]);
  await page.evaluate(()=>{const a=OfficeStudio.sheetApi();a.updateCells({E10:a.typeAt('E10','0')})});
  await select('B4:E9');await open();
  assert.ok(await at('.analysis253 .primary').isDisabled());
  assert.match(await at('.hint253').textContent(),/E10/);
  await page.keyboard.press('Escape');
  assert.deepEqual(await results(),[null,null,null,0]);
  console.log('Formula preview, occupied cells, calculation and undo passed');
  await page.evaluate(()=>PapyraSuite.create('pptx','projektvy'));
  await page.evaluate(()=>{
    doc.layout.suite.slides[1].hidden=true;
    SlideUI.presentFrom(0,{audience:{closed:true}});
  });
  await page.keyboard.press('g');
  const search=at('.navigator253 input');
  await search.waitFor();
  assert.equal(await at('.slides253 button').count(),3);
  assert.ok(await at('.slides253 .slide-canvas').evaluateAll(nodes=>nodes.every(e=>e.clientWidth>=e.parentElement.clientWidth-24)));
  await search.fill('2');assert.equal(await at('.slides253 button').count(),0);
  await search.fill('vidare');assert.equal(await at('.slides253 button').count(),1);
  await search.press('Enter');assert.equal(await at('.show-controls>span').first().textContent(),'3 / 4');
  await page.keyboard.press('g');await search.press('Escape');
  assert.equal(await at('.navigator253').count(),0);
  assert.equal(await at('.show-controls>span').first().textContent(),'3 / 4');
  await page.keyboard.press('Escape');
  assert.equal(await at('.slide-show').count(),0);
  assert.deepEqual(errors,[]);
  console.log('Slide search, hidden slides, keyboard navigation and return passed');
 }finally{await browser.close()}
};
if(require.main===module)module.exports().catch(e=>{console.error(e);process.exitCode=1});
