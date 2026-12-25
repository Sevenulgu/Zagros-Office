'use strict';
const assert=require('node:assert/strict');
const {chromium}=require(process.env.ZAGROS_PLAYWRIGHT||'playwright');
const {pathToFileURL}=require('node:url');
async function run(browser,lang){
 const page=await browser.newPage({viewport:{width:1536,height:900}});
 const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack?.slice(0,420))});
 page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,144))});
 page.setDefaultTimeout(11000);
 await page.addInitScript(v=>window.zagrosLanguage=v,lang);
 await page.goto(pathToFileURL(require('node:path').resolve('build/Papyra.html')).href);
 await page.evaluate('editorReady');
 if(errors.length)throw Error(errors.slice(0,4).join(' / '));
 const at=s=>page.locator(s);
 const dk=lang==='da';
 const create=async id=>page.evaluate(async id=>{
   const L=ZagrosLibrary258,t=L.catalog.find(x=>x.id===id);
   await L.create(t,t.palette,t.name);
 },id);
 const ok=at('.review2510 .primary');
 const rows=at('.review2510 .item2510');
 const fit=async()=>{
   for(const width of [400,1024,1536]){
     await page.setViewportSize({width,height:840});
     assert.ok(await at('#dialog').evaluate(el=>el.clientWidth+2>=el.scrollWidth),'Window overflow at '+width);
   }
 };
 await at('#suiteHome').click();
 await at('.filters258 select').selectOption('recent');
 assert.equal(await at('.tile258').count(),9);
 await page.keyboard.press('Escape');
 await create('word9');
 await page.evaluate(()=>Zagros2510.reading());
 await fit();assert.equal(await rows.count(),4);
 assert.equal(await rows.first().locator('strong').innerText(),dk?'Indledning':'Inledning');
 await at('.review2510 select').first().selectOption('1');assert.equal(await rows.count(),2);
 await ok.click();await at('#editor table').waitFor();
 assert.equal(await at('#editor tr').count(),3);
 assert.match(await at('#editor').innerText(),dk?/Læseplan/:/Läsplan/);
 await create('xlsx9');await at('#cellAddress').waitFor();
 await at('#cellAddress').fill('C4:C9');await at('#cellAddress').press('Enter');
 await page.evaluate(()=>Zagros2510.duplicates());
 await fit();assert.equal(await rows.count(),1);assert.match(await rows.innerText(),/4×/);
 await ok.click();await at('#editor table').waitFor();
 assert.match(await at('#editor').innerText(),/5, 6, 8, 9/);
 await create('pptx9');
 await page.evaluate(()=>Zagros2510.chapters());
 await fit();assert.equal(await rows.count(),4);
 await rows.nth(1).locator('input[type=checkbox]').check();
 await rows.nth(1).locator('input[type=text]').fill('K1 <demo>');
 await ok.click();await page.waitForFunction(()=>SlideUI.toolsContext().deck().slides.length===5);
 const result=await page.evaluate(async()=>{
    const deck=await PapyraDeck.read(await OfficePackage.load(await PapyraSuite.exportFile()),{});
    return [deck.slides.length,deck.slides[1].objects[0].text,deck.slides[1].notes];
 });
 assert.deepEqual(result,[5,'K1 <demo>','K1 <demo>']);
 assert.deepEqual(errors,[]);
 console.log(lang,'Reading, duplicate report and chapter export passed.');
 await page.close();
}
async function gallery(browser,language){
 const page=await browser.newPage({viewport:{width:1536,height:900}});
 await page.addInitScript(v=>window.zagrosLanguage=v,language);
 const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack?.slice(0,420))});
 page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,144))});
 await page.goto(pathToFileURL(require('node:path').resolve('build/Papyra.html')).href);
 await page.evaluate('editorReady');
 if(errors.length)throw Error(errors.slice(0,4).join(' / '));
 const catalog=await page.evaluate(()=>ZagrosLibrary258.catalog.map(t=>t.id));
 assert.equal(new Set(catalog).size,36);
 for(const id of catalog){

    await page.evaluate(async id=>{
      const L=ZagrosLibrary258,t=L.catalog.find(t=>t.id===id);
      await L.create(t,t.palette,t.name);
      if(t.kind==='pptx'){
        for(let i=0;i<4;i++){
          const slide=SlideUI.toolsContext().deck().slides[i],board=SlideUI.board(slide,'preview',SlideUI.toolsContext().deck());
          Object.assign(board.style,{width:'1200px',maxWidth:'none',height:'675px',position:'fixed',left:'0',top:'0'});
          document.body.append(board);
          for(const obj of board.querySelectorAll('.canvas-object')){
            if(obj.innerText.trim()&&(obj.scrollWidth>obj.clientWidth+4||obj.scrollHeight>obj.clientHeight+4))throw Error(t.name+' overflow '+i+' '+obj.innerText+' '+obj.scrollWidth+'/'+obj.clientWidth+' '+obj.scrollHeight+'/'+obj.clientHeight);
          }
          board.remove();
        }
      }
    },id);
    const ext=id.startsWith('word')?'docx':id.slice(0,4);
    const file=language+id+'.'+ext;
    const bytes=await page.evaluate(async ext=>Array.from(new Uint8Array(await (await (ext==='docx'?Word.write(ed.cloneNode(true),doc.name,doc.layout):PapyraSuite.exportFile())).arrayBuffer())),ext);
    require('node:fs').writeFileSync('build/'+file,Buffer.from(bytes));
    console.log(file,await page.evaluate(async({bytes,file})=>{
      const blob=new Blob([new Uint8Array(bytes)]),L=ZagrosLibrary258,t=L.catalog.find(x=>x.id===file.slice(2).split('.')[0]);
      if(t.kind==='word'){
        const {html}=await Word.read(blob),area=document.createElement('div');area.innerHTML=html;
        if(!area.textContent.includes(t.data[3])||!area.querySelector('table')||!area.textContent.includes('['))throw Error(file);
        return 'text and table';
      }
      const zip=await OfficePackage.load(blob);
      if(t.kind==='xlsx'){
        const book=await PapyraBook.read(zip,{}),sheet=book.sheets[0],calc=SheetCalc.engine(book),s=L.sheet(t,t.palette),expected=SheetCalc.engine({sheets:[s]});
        for(const [k,c] of Object.entries(s.cells))if(c.formula&&(calc(sheet,k).error||!sheet.cells[k].formula||expected(s,k).value!==calc(sheet,k).value))throw Error(file+' '+k);
        return calc(sheet,'E10').value;
      }
      const d=await PapyraDeck.read(zip,{});
      d.slides.forEach((s,i)=>{
        const o=L.slide(t,t.palette,i);
        if(o.objects.length!==s.objects.length||!s.notes||o.objects.some((v,j)=>v.text!==s.objects[j].text||(v.fill&&v.fill.toUpperCase()!==s.objects[j].fill?.toUpperCase())))throw Error(file+' '+i);
      });
      return d.slides.length+' slides, notes, text, fills';
    },{file,bytes}));
  }
  assert.deepEqual(errors,[]);

 await page.close();
}
module.exports=async function verify2510(){
 const browser=await chromium.launch({executablePath:process.env.PAPYRA_CHROMIUM||undefined});
 try{
   const issues=[];
   for(const lang of ['sv','da'])for(const check of [run,gallery]){
     try{await check(browser,lang)}catch(e){console.error(lang,check.name,e);issues.push(e)}
   }
   if(issues.length)throw new AggregateError(issues,'25.10 checks failed');
 }finally{await browser.close()}
};
if(require.main===module)module.exports().catch(e=>{console.error(e);process.exitCode=1});
