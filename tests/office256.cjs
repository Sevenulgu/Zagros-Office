'use strict';
const assert=require('node:assert/strict');
const {chromium}=require(process.env.ZAGROS_PLAYWRIGHT||'playwright');
const {pathToFileURL}=require('node:url');
module.exports=async function verify256(){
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
  await page.evaluate(async()=>{
    await addDoc(makeDoc('Utkast före','<p>Före</p><p>Text A.</p>'));
    await addDoc(makeDoc('Utkast nu','<p>Efter</p><p>Text B.</p>'));
  });
  await at('#tabs [data-tab=review]').click();await btn('#review','Jämför texter').click();
  await at('.compare256 select').selectOption({label:'Utkast före'});
  await at('.diff256 del').first().waitFor();await fit();
  assert.equal(await at('.change256').count(),2);
  assert.equal(await at('.change256').last().locator('ins').textContent(),'B');
  await btn('.compare256','Nästa').click();
  assert.match(await at('.focus256').textContent(),/Text B/);
  await at('.compare256 select').selectOption('paste');
  await at('.compare256 textarea').fill('EFTER\nText B.');
  await at('.compare256 .switch256 input').last().check();
  assert.ok(await at('.foot256 .primary').isDisabled());
  await at('.compare256 textarea').fill('Efter\n<img src=x> blå text.');
  assert.equal(await at('.diff256 img').count(),0);
  await at('.compare256 .foot256 .primary').click();
  await page.waitForFunction(()=>doc.name.startsWith('Ändringar i'));
  assert.ok(await page.evaluate(()=>ed.innerText.includes('<img src=x>')&&!ed.querySelector('img')));
  await page.evaluate(()=>saveDraft());
  await at('.studio-dock [aria-label="Visa eller dölj arbetsstödet"]').click();
  await btn('#studioPanel .segment256','Filer').click();
  await btn('#studioPanel .recent256','Fäst Utkast nu').click();
  await btn('#studioPanel .segment256','Verktyg').click();
  await btn('#studioPanel .segment256','Filer').click();
  assert.equal(await at('#studioPanel .recent256 h3').first().textContent(),'Fästa');
  await at('#studioPanel .files256 input').fill('före');
  assert.equal(await at('#studioPanel .file256').count(),1);
  await at('#studioPanel .files256 input').fill('utkast nu');
  await at('#studioPanel .file256 button').first().click();
  await page.waitForFunction(()=>doc.name==='Utkast nu');
  assert.equal(await page.evaluate(()=>ed.textContent),'EfterText B.');
  console.log('Word comparison, report, escaping, pinned files and original document passed');
  await page.evaluate(()=>PapyraSuite.create('xlsx','budget'));
  await page.evaluate(()=>{
    const a=OfficeStudio.sheetApi();
    a.updateCells({H1:a.typeAt('H1','Resa'),H2:a.typeAt('H2','Buss'),H3:{value:' BUSS ',edited:true},
      H5:a.typeAt('H5','Cykel'),H6:a.typeAt('H6','=1/0'),H7:a.typeAt('H7','Buss'),H8:{value:'=A1',edited:true}});
  });
  const profile=async()=>{
    await at('#cellAddress').fill('H1:H8');await at('#cellAddress').press('Enter');
    await btn('.suite-ribbon .office-menu-tabs','Data').click();
    await btn('.suite-ribbon','Kolumnöversikt').click();
    for(const box of await at('.profile256 .switch256 input').all())await box.check();
  };
  await profile();await fit();
  assert.deepEqual(await at('.stats256 strong').allTextContents(),['7','3','1','1']);
  assert.equal(await at('.bar256 b').first().textContent(),'3');
  await at('.filters256 select').selectOption('2');
  await at('.bar256').click();assert.equal(await at('#cellAddress').inputValue(),'H4');
  await profile();await at('.foot256 .primary').click();
  const data=await page.evaluate(async()=>{
    const b=await PapyraBook.read(await OfficePackage.load(await PapyraSuite.exportFile()),{});
    const report=b.sheets.at(-1),cells=report.cells;
    return [report.name,cells.A2.value,cells.B2.value,Math.round(cells.C2.value*100),b.sheets[0].cells.H6.formula,
      Object.values(cells).some(c=>!c.formula&&c.value==='=A1')];
  });
  assert.deepEqual(data,['Kolumnrapport','Buss',3,43,'1/0',true]);
  console.log('Column profile, blanks, normalization, errors and XLSX report passed');
  await page.evaluate(()=>PapyraSuite.create('pptx','projektvy'));
  await btn('.suite-ribbon .office-menu-tabs','Bildspel').click();await btn('.suite-ribbon','Nedräkning').click();await fit();
  await page.getByLabel('Minuter',{exact:true}).fill('0');await page.getByLabel('Sekunder',{exact:true}).fill('60');
  assert.ok(await at('.foot256 .primary').isDisabled());
  await page.getByLabel('Sekunder',{exact:true}).fill('2');
  await page.getByLabel('Text till publiken').fill('Tänk själv');
  await at('.foot256 .primary').click();
  await btn('.timer256','Pausa').click();await page.waitForTimeout(1050);
  assert.equal(await at('.face256 strong').textContent(),'00:02');
  await btn('.timer256','Börja om').click();await page.keyboard.press('Escape');
  assert.equal(await at('.timer256').count(),0);assert.equal(await at('.slide-show').count(),1);
  await page.keyboard.press('ArrowRight');await page.keyboard.press('t');
  await at('.timer256').waitFor();
  await page.waitForFunction(()=>document.querySelector('.face256 strong')?.textContent==='00:00');
  await btn('.timer256','Tillbaka till bilden').click();
  assert.match(await at('.show-controls>span').first().textContent(),/^2 \//);
  await page.evaluate(()=>SlideUI.endShow());
  await page.evaluate(()=>Zagros256.timerSetup());
  await at('.timerSetup256 input[type=checkbox]').check();await page.getByLabel('Sekunder',{exact:true}).fill('1');
  await at('.foot256 .primary').click();await at('.timer256').waitFor();
  await at('.timer256').waitFor({state:'detached'});
  await page.evaluate(()=>SlideUI.endShow());
  await page.evaluate(()=>{
    const frame=document.createElement('iframe');document.body.append(frame);window.timerFrame=frame;
    SlideUI.presentFrom(0,{audience:frame.contentWindow,presenter:true});
  });
  await page.keyboard.press('t');
  assert.equal(await page.evaluate(()=>timerFrame.contentDocument.querySelector('.face256 span')?.textContent),'Tänk själv');
  await page.evaluate(()=>SlideUI.endShow());
  assert.equal(await page.evaluate(()=>timerFrame.contentDocument.querySelectorAll('.timer256').length),0);
  assert.deepEqual(errors,[]);
  console.log('Timer validation, pause, restart, return, auto-resume, audience and cleanup passed');
 }finally{await browser.close()}
};
if(require.main===module)module.exports().catch(e=>{console.error(e);process.exitCode=1});
