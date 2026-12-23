'use strict';
const assert=require('node:assert/strict');
const {chromium}=require(process.env.ZAGROS_PLAYWRIGHT||'playwright');
const {pathToFileURL}=require('node:url');
module.exports=async function verifyWorkspace(){
  const browser=await chromium.launch({executablePath:process.env.PAPYRA_CHROMIUM||undefined});
  try {
    const page=await browser.newPage({viewport:{width:1440,height:850}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(5000);
    const at=s=>page.locator(s);
    await page.goto(pathToFileURL(require('node:path').resolve('build/Papyra.html')).href);
    await page.evaluate('editorReady');
    async function checkHeader(){
      for(const width of [1180,1251,1400,1920,1440]){
        await page.setViewportSize({width,height:850});
        assert.ok(await page.evaluate(()=>{
          const bounds=s=>document.querySelector(s).getBoundingClientRect();
          return bounds('.doc-ident').right<bounds('#workspaceSearch').left&&
            bounds('#workspaceSearch').right<bounds('#proAssist').left;
        }),'Document header at '+width);
      }
    }
    await checkHeader();
    await at('#documentOptions').click();
    await at('#documentMenu button:focus').waitFor();
    await page.keyboard.press('ArrowDown');
    assert.match(await at('#documentMenu button:focus').innerText(),/Spara som/);
    await page.keyboard.press('Escape');
    await at('#documentMenu').waitFor({state:'hidden'});
    await at('#documentOptions').click();
    await at('#documentMenu').getByText('Byt namn').click();
    assert.ok(await at('#title').evaluate(t=>document.activeElement===t&&t.selectionEnd===t.value.length));
    const divider=at('.view-divider.resources');
    if(!await divider.isVisible())await at('#nav').click();
    const before=(await divider.boundingBox()).x;
    await divider.press('ArrowRight');
    assert.equal((await divider.boundingBox()).x,before+10);
    await divider.dblclick();
    assert.equal((await divider.boundingBox()).x,before);
    await page.evaluate(()=>PapyraSuite.create('xlsx','budget'));
    await checkHeader();
    const box=await divider.boundingBox();
    await page.mouse.move(box.x+3,box.y+55);
    await page.mouse.down();await page.mouse.move(box.x+43,box.y+55);await page.mouse.up();
    assert.equal((await divider.boundingBox()).x,box.x+40);
    const snapshot=()=>page.evaluate(()=>JSON.stringify(doc.layout.suite));
    const sheet=await snapshot();
    await at('.suite-view-tools [aria-label="Zooma in"]').click();
    assert.equal(await at('#suiteGrid').evaluate(t=>t.style.zoom),'1.1');
    assert.equal(await snapshot(),sheet);
    await at('.suite-view-tools button:last-child').click();
    assert.equal(await at('#suiteGrid').evaluate(t=>t.style.zoom),'1');
    await page.evaluate(()=>PapyraSuite.create('pptx','projektvy'));
    await checkHeader();
    const slides=await snapshot();
    const toggle=at('.suite-view-tools [aria-label="Talaranteckningar"]');
    await toggle.click();
    assert.ok(!await at('#speakerNotes').isVisible());
    await toggle.click();
    await at('#speakerNotes').waitFor();
    await at('.suite-view-tools [aria-label="Zooma in"]').click();
    await at('.zoomed-slide').waitFor();
    assert.equal(await snapshot(),slides);
    await at('#documentOptions').click();
    await at('#documentMenu').getByText('Budget och prognos').click();
    await at('#suiteGrid').waitFor();
    assert.equal((await divider.boundingBox()).x,box.x+40);
    await page.setViewportSize({width:530,height:770});
    assert.ok(!await divider.isVisible());
    assert.deepEqual(errors,[]);
    console.log('Document menu, panel sizes, view zoom and speaker notes passed.');
  }finally{await browser.close()}
};
