"""Right-click targets, keyboard access and native slide-menu messages in the packaged page."""
import os
from pathlib import Path
from urllib.parse import unquote

from playwright.sync_api import expect, sync_playwright

url = Path(os.environ.get('PAPYRA_HTML', 'build/Papyra.html')).resolve().as_uri()
commands = ['Ny bild', 'Duplicera bild', 'Flytta upp', 'Flytta ned',
            'Bildlayout', 'Tema', 'Starta bildspel här', 'Radera bild']

def exercise(browser, native):
    page = browser.new_page(viewport={'width': 1200, 'height': 800})
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    if native:
        page.add_init_script("""window.papyraNativeSlideMenu=true;
          const host=new EventTarget();window.chrome||={};window.chrome.webview=host;
          window.selectNative=(token,index)=>host.dispatchEvent(new MessageEvent('message',
            {data:'slidemenu|'+token+'|'+index}));""")
    page.goto(url)
    page.evaluate('editorReady')
    page.locator('#nav').click()
    page.locator('#new-pptx').click()
    page.get_by_role('button', name='Lektionspresentation', exact=True).click()
    thumbs = page.locator('.slides-index>button')
    expect(thumbs).to_have_count(4)
    def titles(): return thumbs.evaluate_all('els=>els.map(b=>b.title)')
    original = titles()
    def open_menu(index,keyboard=False):
        if keyboard:
            thumbs.nth(index).focus()
            thumbs.nth(index).press('Shift+F10')
        else:
            thumbs.nth(index).click(button='right')
        if native:
            message = page.evaluate('SlideUI.takeNativeMenu()')
            assert message, 'Host could not retrieve the context menu'
            token, *fields = message.split('|')
            labels = [unquote(entry[1:]) for entry in fields]
            assert labels == commands
            assert (fields[2][0]=='1') == (index>0)
            assert (fields[3][0]=='1') == (index<thumbs.count()-1)
            assert page.evaluate('SlideUI.takeNativeMenu()') is None
            def choose(label):
                page.evaluate('([token,index])=>selectNative(token,index)',[token,labels.index(label)])
            return choose
        menu = page.locator('#contextMenu')
        items = menu.get_by_role('menuitem')
        expect(items).to_have_count(len(commands))
        assert items.locator('span').all_text_contents() == commands
        assert items.nth(2).is_enabled() == (index>0)
        assert items.nth(3).is_enabled() == (index<thumbs.count()-1)
        expect(items.first).to_be_focused()
        return lambda label:items.nth(commands.index(label)).click()
    open_menu(1)('Duplicera bild')
    expect(thumbs).to_have_count(5)
    assert titles()==[original[0],original[1],*original[1:]]
    open_menu(1)('Flytta upp')
    assert titles()[:3]==[original[1],original[0],original[1]]
    open_menu(0)('Flytta ned')
    assert titles()==[original[0],original[1],*original[1:]]
    open_menu(3)('Tema')
    expect(page.locator('#dialogTitle')).to_have_text('Välj tema')
    page.keyboard.press('Escape')
    open_menu(1)('Bildlayout')
    page.get_by_role('button',name='Fyrfältare',exact=True).click()
    page.get_by_role('button',name='Infoga bild',exact=True).click()
    expect(thumbs.nth(2)).to_have_attribute('title','Fyra perspektiv')
    open_menu(1)('Starta bildspel här')
    expect(page.locator('.show-controls')).to_contain_text('2 / 6')
    page.get_by_role('button',name='Avsluta',exact=True).click()
    open_menu(5)('Ny bild')
    expect(thumbs).to_have_count(7)
    choose=open_menu(2,keyboard=True)
    choose('Radera bild')
    page.locator('#dialog').get_by_role('button',name='Radera',exact=True).click()
    expect(thumbs).to_have_count(6)
    page.keyboard.press('Control+z')
    expect(thumbs.nth(2)).to_have_attribute('title','Fyra perspektiv')
    if native:
        old=open_menu(1)
        fresh=open_menu(3)
        old('Duplicera bild')
        expect(thumbs).to_have_count(7)
        fresh('Duplicera bild')
        expect(thumbs).to_have_count(8)
        # A click on ordinary content must leave only the platform's regular menu.
        page.locator('#title').click(button='right')
        assert page.evaluate('SlideUI.takeNativeMenu()') is None
    else:
        open_menu(1,keyboard=True)
        page.keyboard.press('End')
        expect(page.get_by_role('menuitem',name='Radera bild')).to_be_focused()
        page.keyboard.press('Escape')
        expect(thumbs.nth(1)).to_be_focused()
    assert not errors,errors
    page.close()

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('PAPYRA_CHROMIUM'))
    for native in (False,True):
        exercise(browser,native)
    browser.close()
    print('Eight menu actions, mouse and keyboard, slide targeting and simulated WebView2 command selection passed.')
