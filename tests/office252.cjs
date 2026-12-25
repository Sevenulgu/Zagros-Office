'use strict';
const assert=require('node:assert/strict');
const {chromium}=require(process.env.ZAGROS_PLAYWRIGHT||'playwright');
const {pathToFileURL}=require('node:url');
module.exports=async function verify252(){
 const browser=await chromium.launch({executablePath:process.env.PAPYRA_CHROMIUM||undefined});
 try{
  const page=await browser.newPage({viewport:{width:1536,height:900}});
  page.setDefaultTimeout(5000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const at=s=>page.locator(s);
  await page.addInitScript(()=>{
    window.chrome||={};
    const host=window.chrome.webview=new EventTarget();
    window.signalUpdate=s=>host.dispatchEvent(new MessageEvent('message',{data:'updateState|'+s}));
    host.postMessage=data=>{
      if(!data.startsWith('updates|'))return;
      const [,id,action]=data.split('|');
      const status=action==='off'?'0|1|0|Avstängd||idle':'1|1|0|Klar|999.1.0|ready';
      queueMicrotask(()=>host.dispatchEvent(new MessageEvent('message',{data:'updates|'+id+'|'+status})));
    };
  });
  await page.goto(pathToFileURL(require('node:path').resolve('build/Papyra.html')).href);
  await page.evaluate('editorReady');
  const notice=at('#releaseNotice');
  const signal=s=>page.evaluate(s=>window.signalUpdate(s),s);
  assert.ok(await notice.isVisible());
  await signal('1|1|0|Inget nytt|25.1.0|idle');assert.ok(await notice.isVisible());
  const version=await page.evaluate(()=>PapyraRelease.version);
  await signal('1|1|0|Inget nytt|'+version+'|idle');assert.ok(await notice.isVisible());
  for(const [phase,label] of [['checking','Söker'],['current','senaste'],['failed','misslyckades']]){
    await signal('1|1|0|Test||'+phase);
    assert.equal(await notice.getAttribute('data-phase'),phase);
    assert.ok((await notice.getAttribute('title')).includes(label));
  }
  await signal('1|0|0|Nekad||access');assert.match(await notice.getAttribute('title'),/Anslut GitHub/);
  await signal('1|1|1|Hämtar|999.1.0|checking');assert.match(await notice.getAttribute('title'),/Hämtar/);
  await signal('1|1|0|Klar|999.1.0|ready');assert.match(await notice.getAttribute('title'),/999.1.0/);
  async function checkNotice(){
    for(const width of [400,530,720,960,1140,1180,1280,1370,1400,1440,1536,1750,1920,2110,1536]){
      await page.setViewportSize({width,height:900});
      const result=await page.evaluate(()=>{
        const rect=s=>document.querySelector(s).getBoundingClientRect();
        const b=rect('#releaseNotice');
        const hit=document.elementFromPoint(b.left+b.width/2,b.top+b.height/2);
        return [document.body.dataset.office,innerWidth,b.right<=innerWidth&&b.right>innerWidth*.7&&b.top<65&&hit?.closest('button')?.id==='releaseNotice',
          innerWidth<1180||rect('#workspaceSearch').right<=rect('#proAssist').left,
          innerWidth<1370||rect('.mac-quick').right<=rect('.doc-ident').left];
      });
      assert.ok(result.slice(2).every(Boolean),JSON.stringify(result));
    }
  }
  await checkNotice();
  await notice.click();await at('#updateCard2511').waitFor();await at('#dialog input[type=checkbox]').click();
  assert.equal(await notice.getAttribute('data-phase'),'off');await page.keyboard.press('Escape');
  await at('.mac-quick button:last-child').click();
  await at('.quick-list input[value=theme]').check();
  await at('.quick-list input[value=open]').uncheck();
  await page.keyboard.press('Escape');
  assert.ok(await at('.mac-quick [data-shortcut=theme]').isVisible());
  await at('#editor').fill('Ett stycke text för att testa läsning och olika avstånd. '.repeat(30));
  const original=await at('#editor').innerHTML();
  await at('.mac-quick [data-shortcut=main]').click();
  await at('#reader252 .read-window').waitFor();
  await page.waitForFunction(()=>document.querySelector('.read-window').offsetHeight>0);
  await at('#reader252 select[aria-label=Radfokus]').selectOption('1');
  await page.waitForFunction(()=>document.querySelector('.read-steps span').innerText.startsWith('Rad 1 av'));
  await at('#reader252 [aria-label="Nästa rad"]').click();
  assert.match(await at('.read-steps span').innerText(),/Rad 2 av/);
  await at('#reader252 select[aria-label=Pappersfärg]').selectOption('night');
  assert.equal(await at('#reader252').getAttribute('data-tone'),'night');
  await page.keyboard.press('Escape');await at('#reader252').waitFor({state:'hidden'});
  assert.equal(await at('#editor').innerHTML(),original);
  await page.evaluate(()=>PapyraSuite.create('xlsx','budget'));
  await signal('1|1|0|Klar|999.1.0|ready');
  await checkNotice();
  await at('[data-cell="D5"]').click();
  const book=()=>page.evaluate(()=>JSON.stringify(doc.layout.suite));
  const saved=await book();
  await at('.mac-quick [data-shortcut=main]').click();
  for(const key of ['D2','A5','F5'])assert.equal(await at('.cross-cell[data-cell="'+key+'"]').count(),1,key);
  assert.equal(await at('.cross-cell[data-cell="B6"]').count(),0);
  await at('.suite-ribbon nav').getByText('Visa',{exact:true}).click();
  await at('select[aria-label="Färg för fokuscell"]').selectOption('violet');
  await at('[data-cell="E6"]').click();
  assert.equal(await at('body').getAttribute('data-cross'),'violet');
  assert.equal(await at('.cross-cell[data-cell="D5"]').count(),0);
  assert.equal(await book(),saved);
  await page.evaluate(()=>PapyraSuite.create('pptx','projektvy'));
  await checkNotice();
  const before=await book();
  await at('.mac-quick [data-shortcut=main]').click();
  await at('.slide-show').waitFor();
  await page.keyboard.press('z');
  const stage=at('.show-stage-wrap');
  await at('.present-pan').waitFor();
  assert.equal(await stage.locator('.slide-canvas').evaluate(el=>el.style.scale),'2');
  const box=await stage.boundingBox();
  await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
  await page.mouse.down();await page.mouse.move(box.x+box.width/3,box.y+box.height/3);await page.mouse.up();
  assert.notEqual(await stage.locator('.slide-canvas').evaluate(el=>el.style.transformOrigin),'50% 50%');
  await page.keyboard.press('ArrowRight');assert.ok(await at('.present-pan').isHidden());
  await page.keyboard.press('Escape');await at('.slide-show').waitFor({state:'hidden'});
  assert.equal(await book(),before);
  assert.deepEqual(errors,[]);
  console.log('Update notice, shortcuts, reading view, cell focus and show zoom passed.');
 }finally{await browser.close()}
};
if(require.main===module)module.exports().catch(e=>{console.error(e);process.exitCode=1});
