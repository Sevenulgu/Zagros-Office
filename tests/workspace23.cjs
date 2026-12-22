'use strict';
const assert=require('node:assert/strict');
const {chromium}=require(process.env.ZAGROS_PLAYWRIGHT||'playwright');
const {pathToFileURL}=require('node:url');
async function run(){
 const browser=await chromium.launch({executablePath:process.env.PAPYRA_CHROMIUM||undefined});
 try{
   const p=await browser.newPage({viewport:{width:1440,height:900}});
   p.setDefaultTimeout(7500);
   const errors=[];
   p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
   const at=s=>p.locator(s);
   const choose=name=>at('#dialog').getByRole('button',{name,exact:true}).click();
   const assist=async text=>{
     await at('#proAssist').click();
     const input=at('.pro-box input');
     await input.fill(text);await input.press('Enter');
     await at('.pro-result').waitFor();
   };
   const verify=async()=>{
     await at('#more').click();await choose('Kontrollera Office-fil');
     await at('#dialog .pro-box h3').waitFor();
     assert.equal(await at('#dialog .pro-warn').count(),0,await at('#dialogBody').innerText());
     await at('#closeDialog').click();
   };
   await p.goto(pathToFileURL('build/Papyra.html').href);
   await p.evaluate(()=>editorReady);
   for(const theme of ['dark','light']){
     await p.evaluate(t=>ZagrosEnhancements.setTheme(t),theme);
     await at('#suiteHome').click();
     const ratio=await at('.pro-view').evaluate(el=>{
       function luminance(color){
         const channels=color.match(/[0-9]+/g).slice(0,3).map(n=>n/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
         return channels[0]*.2126+channels[1]*.7152+channels[2]*.0722;
       }
       const style=getComputedStyle(el),f=luminance(style.color),b=luminance(style.backgroundColor);
       return (Math.max(f,b)+.05)/(Math.min(f,b)+.05);
     });
     assert.ok(ratio>=4.5,theme+' view switch contrast '+ratio);
     await at('#closeDialog').click();
   }
   await at('#studioSettings').click();
   await at('#dialog select').nth(1).selectOption('roomy');
   await choose('Klart');
   assert.equal(await at('body').getAttribute('data-density'),'roomy');
   await p.evaluate(async()=>{
     ed.innerHTML='<h1>Skola</h1><p>Skolan utbildar elever.</p><h2>Demokrati</h2><p>Eleverna röstar i en viktig fråga.</p><h2>Rättigheter</h2><p>Alla människor har samma värde.</p>';
     changed();await saveDraft();
   });
   await at('#editor p').last().click();
   await p.keyboard.press('Alt+ArrowUp');
   await p.evaluate(()=>saveDraft());
   assert.equal(await at('#editor h2').last().innerText(),'Rättigheter');
   await p.keyboard.press('Alt+ArrowDown');
   await p.evaluate(()=>saveDraft());
   await p.evaluate(()=>ZagrosEnhancements.openSnapshots());
   await at('.recovery-row').first().waitFor();
   const originalId=await p.evaluate(()=>doc.id);
   await at('.recovery-row button').first().click();
   await p.waitForFunction(id=>doc.id!==id,originalId);
   assert.equal(await at('#editor h2').last().innerText(),'Rättigheter');
   await p.evaluate(id=>choose(id),originalId);
   assert.match(await at('#editor p').last().innerText(),/människor/);
   await p.evaluate(()=>{ed.querySelector('p').textContent='I syfte att pröva språkstödet.';changed()});
   await assist('Förenkla språket');
   await at('.pro-result input[type=checkbox]').first().check();
   await choose('Använd markerade');
   assert.match(await at('#editor p').first().innerText(),/^För att/);
   await p.keyboard.press('Control+z');
   assert.match(await at('#editor p').first().innerText(),/^I syfte/);
   await p.evaluate(()=>{ed.querySelector('p').textContent='Skolan utbildar elever.';changed()});
   await verify();
   await assist('Gör ett quiz');
   assert.match(await at('.pro-result').innerText(),/Facit/);
   await at('#closeDialog').click();
   await assist('Sammanfatta');
   assert.match(await at('.pro-result').innerText(),/Skolan/);
   await at('#closeDialog').click();
   await assist('Skapa en presentation');
   await choose('Skapa presentation');
   await at('#speakerNotes').waitFor();
   assert.equal(await at('.slides-index>button').count(),3);
   assert.match(await at('#speakerNotes').inputValue(),/Skolan/);
   const slides=at('.slides-index>button');
   await slides.first().press('Control+ArrowDown');
   assert.match(await slides.nth(1).innerText(),/Skola/);
   await slides.nth(1).press('Control+d');
   assert.equal(await slides.count(),4);
   await verify();
   await assist('Samla manus');
   await choose('Öppna i Skriv');
   await p.waitForFunction(()=>!doc.layout.suite);
   assert.match(await at('#editor').innerText(),/Skolan utbildar/);
   await at('.doc-tab').first().hover();
   await at('.pro-peek').waitFor();
   await at('#nav').click();
   await at('#new-xlsx').click();
   await choose('Budget och prognos');
   const cell=at('[data-cell=B4]');
   await cell.click();
   await p.keyboard.press('Control+Shift+ArrowDown');
   assert.equal(await p.evaluate(()=>OfficeStudio.sheetApi().end()),'B9');
   await at('[data-cell=G2]').click();
   const input=at('#formulaValue');
   await input.fill('=B4');
   for(const expected of ['=$B$4','=B$4','=$B4','=B4']){
     await input.press('F4');assert.equal(await input.inputValue(),expected);
   }
   await input.press('Enter');
   await p.evaluate(()=>OfficeStudio.sheetApi().go('B9:E9'));
   await assist('hitta avvikelser');
   assert.match(await at('.pro-result').innerText(),/gräns/);
   await at('#closeDialog').click();
   await assist('sammanställ');
   await choose('Skapa rapportblad');
   assert.equal(await p.evaluate(()=>OfficeStudio.sheetApi().sheet().cells.B3.value),17100);
   await verify();
   const excel=await p.evaluate(async()=>{
     const z=await OfficePackage.load(await OfficePackage.blank('xlsx'));
     const path='xl/worksheets/sheet1.xml';
     const d=await OfficePackage.xml(z,path);
     const data=OfficePackage.one(d.documentElement,'sheetData');
     data.replaceChildren();
     for(const i of [1,2]){
       const row=OfficePackage.el(data,'s','row',{r:i});
       const c=OfficePackage.el(row,'s','c',{r:'A'+i});
       OfficePackage.el(c,'s','v').textContent=i;
       const b=OfficePackage.el(row,'s','c',{r:'B'+i});
       const f=OfficePackage.el(b,'s','f',{t:'shared',si:0});
       if(i===1){f.setAttribute('ref','B1:B2');f.textContent='A1+$A$1'}
       OfficePackage.el(b,'s','v').textContent=0;
     }
     OfficePackage.save(z,path,d);
     const book=await PapyraBook.read(z),s=book.sheets[0];
     s.cells.A2={value:9,edited:true};
     const result=await PapyraBook.read(await OfficePackage.load(await PapyraBook.write(z,book)));
     return [s.cells.B2.formula,SheetCalc.engine(book)(s,'B2').value,result.sheets[0].cells.B2.cached];
   });
   assert.deepEqual(excel,['A2+$A$1',10,10]);
   await at('#suiteHome').click();
   await at('.pro-view').click();
   await at('.office-recents:not(.pro-cards)').waitFor();
   await at('.pro-view').click();
   await at('.mini-word span').first().waitFor();
   await at('.mini-xlsx span').first().waitFor();
   await at('.mini-pptx span').first().waitFor();
   await at('.starter-card').filter({hasText:'Företagspresentation'}).click();
   await at('#speakerNotes').waitFor();
   const testTable=await p.evaluate(async()=>{
     const file=await PapyraSuite.exportFile();
     const d=makeDoc();await PapyraSuite.importInto(d,file,'pptx');
     const t=d.layout.suite.slides[2].objects.find(o=>o.kind==='table');
     t.rows[1][1]='Ny rad\nmed åäö';t.change={text:true};
     const copy=await PapyraSuite.exportFile(d);
     const another=makeDoc();await PapyraSuite.importInto(another,copy,'pptx');
     return another.layout.suite.slides[2].objects.find(o=>o.kind==='table').rows[1][1];
   });
   assert.equal(testTable,'Ny rad\nmed åäö');
   await verify();
   assert.deepEqual(errors,[]);
   console.log('Zagros 23: workspace, recovery, shortcuts, assistant, file checks, shared formulas and editable PPTX tables passed.');
 }finally{await browser.close()}
}
module.exports=run;
if(require.main===module)run().catch(e=>{console.error(e);process.exitCode=1});
