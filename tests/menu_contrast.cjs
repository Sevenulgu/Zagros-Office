'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require(process.env.ZAGROS_PLAYWRIGHT || 'playwright');

// Composite each layer so a transparent button is measured against its actual menu.
function renderedContrast(element) {
  const rgba = color => color.match(/[\d.]+/g).map(Number);
  function blend(foreground, background, opacity = 1) {
    const alpha = (foreground[3] ?? 1) * opacity;
    return background.map((channel, i) => foreground[i] * alpha + channel * (1 - alpha));
  }
  function luminance(rgb) {
    const linear = rgb.map(channel => channel / 255)
      .map(channel => channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4);
    return .2126 * linear[0] + .7152 * linear[1] + .0722 * linear[2];
  }
  const layers = [];
  for (let parent = element; parent; parent = parent.parentElement) layers.unshift(getComputedStyle(parent));
  let surface = [255, 255, 255];
  for (const layer of layers) surface = blend(rgba(layer.backgroundColor), surface);
  const style = getComputedStyle(element);
  const text = blend(rgba(style.color), surface, Number(style.opacity));
  const a = luminance(text), b = luminance(surface);
  return (Math.max(a,b) + .05) / (Math.min(a,b) + .05);
}

(async () => {
  const browser = await chromium.launch({executablePath:process.env.PAPYRA_CHROMIUM || undefined});
  try {
    const page = await browser.newPage({viewport:{width:1536, height:900}});
    page.setDefaultTimeout(7000);
    await page.goto(pathToFileURL(path.resolve('build/Papyra.html')).href);
    await page.waitForFunction(() => typeof doc !== 'undefined' && doc && ed.isContentEditable);
    async function readable(item, label) {
      const ratio = await item.evaluate(renderedContrast);
      assert.ok(ratio >= 4.5, label + ' contrast ' + ratio.toFixed(2));
    }
    for (const kind of ['docx', 'xlsx', 'pptx']) {
      if (kind !== 'docx') await page.evaluate(k => PapyraSuite.create(k), kind);
      const ribbon = page.locator(kind === 'docx' ? '.toolwrap' : '.suite-ribbon');
      const tabs = ribbon.locator('nav');
      const tab = tabs.getByRole('button', {name:'Infoga', exact:true});
      await tab.click();
      await readable(tab, kind + ' selected ribbon tab');
      await tabs.getByRole('button', {name:'Start', exact:true}).click();
      const toggle = tabs.getByRole('button', {name:'Snabbverktyg', exact:true});
      await toggle.click();
      const popup = ribbon.locator('.quick-command-menu:popover-open');
      const items = popup.getByRole('menuitem');
      for (const item of await items.all()) await readable(item, kind + ' menu ' + await item.innerText());
      const item = popup.locator('button:enabled').nth(1);
      await item.hover();
      await readable(item, kind + ' hover');
      await page.mouse.down();
      await readable(item, kind + ' pressed');
      await page.mouse.move(1, 1);
      await page.mouse.up();
      await toggle.focus();
      if (await popup.count()) await page.keyboard.press('Escape');
      await toggle.press('ArrowDown');
      await page.keyboard.press('ArrowDown');
      assert.ok(await item.evaluate(el => el.matches(':focus-visible') && getComputedStyle(el).outlineStyle === 'solid'));
      await readable(item, kind + ' keyboard focus');
      await page.keyboard.press('Escape');

      if (kind === 'docx') await ribbon.getByRole('button', {name:'Inklistringsalternativ', exact:true}).click();
      if (kind === 'xlsx') await ribbon.getByRole('button', {name:'Urklipp', exact:true}).click();
      if (kind === 'pptx') await page.getByRole('button', {name:'Dela', exact:true}).filter({visible:true}).first().click();
      const dialog = page.locator('#dialog[open]');
      await dialog.locator('.ribbon-menu-list').waitFor();
      const choice = dialog.locator('.ribbon-menu-list button:enabled').first();
      await readable(choice, kind + ' ribbon menu');
      await choice.hover();
      await readable(choice, kind + ' ribbon menu hover');
      await page.keyboard.press('Escape');

      const target = page.locator({docx:'#editor',xlsx:'[data-cell="A1"]',pptx:'.slides-index>button[aria-pressed=true]'}[kind]);
      await target.click({button:'right'});
      const context = page.locator('#contextMenu:visible');
      await context.waitFor();
      for (const row of await context.getByRole('menuitem').all()) await readable(row, kind + ' context menu');
      const row = context.locator('.menu-row:enabled').first();
      await row.hover();
      await readable(row, kind + ' context menu hover');
      await page.keyboard.press('Escape');
    }
    console.log('Menu contrast passed in Skriv, Kalkyl and Presentera.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
