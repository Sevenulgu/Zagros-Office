'use strict';
const assert=require('node:assert/strict');
const {chromium}=require(process.env.ZAGROS_PLAYWRIGHT||'playwright');
const {pathToFileURL}=require('node:url');
module.exports=async function verify25(){
  const browser=await chromium.launch({executablePath:process.env.PAPYRA_CHROMIUM || undefined});
  try {
    const page=await browser.newPage({viewport:{width:1440,height:850},colorScheme:'dark'});
    page.setDefaultTimeout(5000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>{
      window.chrome||={};
      const host=window.chrome.webview=new EventTarget();
      window.updateCalls=[];
      let on='1';
      host.postMessage=data=>{
        const [type,id,action]=data.split('|');
        if(type!=='updates')return;
        window.updateCalls.push(action);
        if(action==='off')on='0';
        if(action==='on')on='1';
        queueMicrotask(()=>host.dispatchEvent(new MessageEvent('message',{data:'updates|'+id+'|'+on+'|0|0|OK'})));
      };
    });
    await page.goto(pathToFileURL(require('path').resolve('build/Papyra.html')).href);
    await page.evaluate('editorReady');
    const at=s=>page.locator(s);
    assert.equal(await at('body').getAttribute('data-theme'),'light');
    for (const width of [1920,1440,1280,1180,960,720,400]){
      await page.setViewportSize({width,height:820});
      assert.ok(await at('#format').evaluate(e=>e.scrollWidth<=e.clientWidth+2),'Ribbon width '+width);
      assert.ok(await at('#format .style-sample').evaluateAll(nodes=>nodes.every(el=>{
        const g=el.closest('.rib-group').getBoundingClientRect(), b=el.getBoundingClientRect();
        return b.left>=g.left-1&&b.right<=g.right+1;
      })),'Style gallery '+width);
      if(width>=1180)assert.ok(await page.evaluate(()=>document.querySelector('.doc-ident').getBoundingClientRect().right<=document.querySelector('#workspaceSearch').getBoundingClientRect().left),'Title width '+width);
    }
    await page.setViewportSize({width:1440,height:850});
    await at('#officeUpdates').click();
    const toggle=at('#dialog input[type=checkbox]');
    await toggle.waitFor();
    assert.ok(await toggle.isChecked());
    await toggle.click();
    await toggle.click();
    await page.getByText('Sök och hämta nu',{exact:true}).click();
    assert.deepEqual(await page.evaluate(()=>window.updateCalls),['status','off','on','check']);
    await page.keyboard.press('Escape');
    await at('#dockThemeToggle').click();
    await page.reload();
    await page.evaluate('editorReady');
    assert.equal(await at('body').getAttribute('data-theme'),'dark');
    await at('#dockThemeToggle').click();
    for(const k of ['xlsx','pptx']){
      await page.evaluate(k=>PapyraSuite.create(k),k);
      assert.equal(await at('body').getAttribute('data-theme'),'light');
      assert.ok(await at(k==='xlsx'?'#suiteGrid':'.slides-index').isVisible());
    }
    assert.deepEqual(errors,[]);
    console.log('Light startup, saved palette, ribbon layout and update controls passed.');
  }finally{await browser.close()}
};
if(require.main===module)module.exports().catch(e=>{console.error(e);process.exitCode=1});
