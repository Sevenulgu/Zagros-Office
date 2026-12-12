'use strict';
const assert=require('node:assert/strict');
const {chromium}=require(process.env.ZAGROS_PLAYWRIGHT||'playwright');
const {pathToFileURL}=require('node:url');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.PAPYRA_CHROMIUM||undefined});
 try{
  const p=await b.newPage({viewport:{width:1440,height:940}});
  const errors=[],network=[];
  p.setDefaultTimeout(5000);
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  p.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,200))});
  const go=fn=>p.evaluate(fn),at=s=>p.locator(s),click=name=>at('#dialog').getByRole('button',{name,exact:true}).click();
  const close=()=>at('#closeDialog').click(),open=()=>at('#work24').click();
  await p.route(/^https?:/,route=>{network.push(route.request().url());route.fulfill({json:{choices:[{message:{content:'Ett förslag'}}]}})});
  await p.goto(pathToFileURL('build/Papyra.html').href);await go(()=>editorReady);
  await go(async()=>{ed.innerHTML='<h1>Demokrati</h1><p>Medborgarna väljer sina politiska representanter. Regeringen styr landet tillsammans med sina ministrar.</p><h2>Riksdagen</h2><p>Riksdagen beslutar om lagar i Sverige.</p>';changed();await saveDraft()});
  await open();await at('.w24card').filter({hasText:'Spåra'}).click();await click('Börja spåra');
  await go(()=>{ed.querySelector('p').textContent='Ny text';ed.append(node('p','Senaste stycket'));changed()});
  await go(()=>Tools24.track());await at('.w24 select').nth(1).selectOption('no');await click('Tillämpa och avsluta spårning');
  assert.match(await at('#editor').innerText(),/Medborgarna[\s\S]*Senaste/);
  await go(()=>Tools24.language());assert.match(await at('.w24').innerText(),/LIX/);await close();
  await go(()=>Tools24.education());await click('Skapa undervisningspaket');await at('.w24list .w24row').first().waitFor();
  assert.equal(await go(()=>library.filter(x=>x.project===short($('title').value)).length),10);
  assert.equal(await go(async()=>{const d=await fetchDoc(library.find(i=>i.name==='Prov – elevkopia').id);return d.html.includes('Facit')}),false);
  await close();
  assert.equal(await go(async()=>{
   const p='test12345678',z=await ZagrosEnhancements.exportBackupZip({blob:true});
   const encrypted=await Work24.crypt(z,p);let rejected=false;
   try{await Work24.crypt(encrypted,p+'!',true)}catch{rejected=true}
   const restored=await Work24.crypt(encrypted,p,true);
   const count=library.length;
   await ZagrosEnhancements.restoreBackupBlob(restored);
   return rejected&&library.length===count*2;
  }),true);
  await go(()=>PapyraSuite.create('xlsx',true));
  await go(()=>{OfficeStudio.sheetApi().go('D2:D3');Tools24.formula()});
  await at('.w24 input').nth(1).fill('E5');await click('Infoga formeln');
  assert.equal(await go(()=>{let a=OfficeStudio.sheetApi();return SheetCalc.engine(a.model())(a.sheet(),'E5').value}),1140);
  assert.ok(await go(()=>{const a=OfficeStudio.sheetApi();return Math.abs(Tools24.solve(a.model(),a.sheet(),'B2','D2',450,20)-10)<.00001}));
  await go(()=>{OfficeStudio.sheetApi().go('D2:D3');Tools24.analysis()});await click('Skapa rapport med formler');
  assert.equal(await go(()=>{let a=OfficeStudio.sheetApi();return SheetCalc.engine(a.model())(a.sheet(),'B1').value}),1140);
  await go(()=>addDoc(makeDoc('Test')));
  for(const mode of ['word','pptx']){
    if(mode==='pptx')await go(()=>PapyraSuite.create('pptx',true));
    await go(()=>Tools24.links());
    await at('.w24 select').first().selectOption({label:'Lektionsbudget'});
    await at('.w24 input').fill('A1:B3');await click('Förhandsvisa');await click('Infoga kopplat diagram');
    await at('#dialog').waitFor({state:'hidden'});
    assert.equal(await go(()=>doc.layout.links24.length),1);
    await go(()=>Tools24.links());await at('.w24 button').filter({hasText:'Granska uppdatering'}).click();await click('Uppdatera diagrammet');
    assert.equal(await go(()=>doc.layout.links24.length),1);
    assert.deepEqual(await go(async()=>{const r=await ZagrosPro.checkExport(doc,ed,'Test');return r.checks.filter(r=>!r.ok)}),[]);
  }
  await go(()=>Tools24.design());await click('Atlasblå');
  await go(()=>Tools24.inspect());await close();
  await go(()=>Tools24.present());await click('Repetera från början');
  await p.keyboard.press('ArrowRight');await p.keyboard.press('Escape');
  await at('.w24 pre').waitFor();assert.match(await at('.w24 pre').innerText(),/Bild 2/);await close();
  assert.equal(network.length,0);
  await go(()=>Tools24.assistant());await at('.w24 select').first().selectOption('local');
  await at('.w24 input').first().fill('test');await at('.w24 textarea').last().fill('Testtext');await click('Skicka till lokal modell');
  await at('.w24 pre').last().waitFor();assert.equal(await at('.w24 pre').last().innerText(),'Ett förslag');
  assert.equal(network.length,1);assert.deepEqual(errors,[]);
  console.log('Zagros Office 24 workspace tests passed');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
