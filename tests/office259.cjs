'use strict';
const assert=require('node:assert/strict');
const {chromium}=require(process.env.ZAGROS_PLAYWRIGHT||'playwright');
const {pathToFileURL}=require('node:url');
module.exports=async function verify259(){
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


  const ready=()=>page.evaluate('editorReady');
  const primary=at('#dialog .primary');
  await page.evaluate(()=>{ed.innerHTML='<h1>Välj din bild</h1><table><tr><th>Svenska</th><th>Antal</th></tr><tr><td>001</td><td>4,5</td></tr><tr><td>=1+1</td><td>8</td></tr></table>';changed()});
  await page.evaluate(()=>WriterProductivity.launch());
  await at('.tool-favorite').first().click();await close();
  await at('.lang259').click();await at('.language259 select').selectOption('da');await primary.click();
  await close();await page.evaluate(()=>saveDraft());await page.reload();await ready();
  assert.equal(await at('html').getAttribute('lang'),'da');
  assert.equal(await at('#editor h1').innerText(),'Välj din bild');
  assert.equal(await at('#editor th').first().innerText(),'Svenska');
  await page.evaluate(()=>WriterProductivity.launch());
  await btn('.library-modes','Favoritter').click();
  assert.equal(await at('.tool-favorite[aria-pressed=true]').count(),1);
  await close();
  await at('#suiteHome').click();await fit();
  await btn('.filters258','Vis alle 36').click();assert.equal(await at('.tile258').count(),36);
  await at('.filters258 select').selectOption({label:'Skole'});assert.equal(await at('.tile258').count(),13);
  await at('.find258').fill('Jorden');await at('[data-template=pptx6]').click();
  assert.match(await at('.detail258 .slide-canvas').innerText(),/Jorden fra rummet/);await close();
  await at('#tabs [data-tab=insert]').click();await btn('#insert','Tabel til Regneark').click();await fit();await primary.click();
  await at('#cellAddress').waitFor();
  const data=await page.evaluate(async()=>{
    const cells=(await PapyraBook.read(await OfficePackage.load(await PapyraSuite.exportFile()),{})).sheets[0].cells;
    return [cells.A2.value,cells.B2.value,cells.A3.value,!!cells.A3.formula];
  });
  assert.deepEqual(data,['001',4.5,'=1+1',false]);
  await at('#cellAddress').fill('A1:B3');await at('#cellAddress').press('Enter');
  await btn('.suite-ribbon .office-menu-tabs','Data').click();await btn('.suite-ribbon','Rapport til Skriv').click();
  assert.match(await at('.data259').innerText(),/4,5/);
  await at('.convert259 input[type=checkbox]').check();assert.equal(await at('.data259 tr').count(),2);
  await primary.click();await at('#editor table').waitFor();assert.equal(await at('#editor table tr').count(),2);
  await at('.apps257 [data-kind=pptx]').click();await at('[data-template=pptx7]').click();await primary.click();
  await page.waitForFunction(()=>doc.name==='Arkitektur');
  await page.evaluate(()=>{const d=SlideUI.toolsContext().deck();d.slides[1].hidden=true});
  await btn('.suite-ribbon .office-menu-tabs','Slideshow').click();await btn('.suite-ribbon','Talekort i Skriv').click();
  assert.equal(await at('.data259 tr').count(),4);await at('.convert259 input[type=checkbox]').check();
  assert.equal(await at('.data259 tr').count(),5);await at('.convert259 select').selectOption('90');
  await primary.click();await at('#editor table').waitFor();
  assert.match(await at('#editor').innerText(),/Rum til møder/);
  await at('.lang259').click();await at('.language259 select').selectOption('sv');await primary.click();await close();
  await page.evaluate(()=>saveDraft());await page.reload();await ready();
  assert.equal(await at('html').getAttribute('lang'),'sv');
  assert.match(await at('#editor').innerText(),/Rum til møder/);
  assert.deepEqual(errors,[]);
  console.log('Language switching, preserved content, Danish templates, text-safe XLSX, reports and speaker cards passed');
 }finally{await browser.close()}
};
if(require.main===module)module.exports().catch(e=>{console.error(e);process.exitCode=1});
