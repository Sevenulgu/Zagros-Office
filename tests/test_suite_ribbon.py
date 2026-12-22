"""Compare the visible document chrome and exercise each suite ribbon at multiple widths."""
from pathlib import Path
import os

from playwright.sync_api import sync_playwright, expect

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('PAPYRA_CHROMIUM'))
    page=browser.new_page(viewport={'width':1920,'height':850})
    page.set_default_timeout(5000)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(Path(os.environ.get('PAPYRA_HTML','build/Papyra.html')).resolve().as_uri())
    page.evaluate('editorReady')
    page.locator('#nav').click()
    def shot(name):
        dest=os.environ.get('PAPYRA_RIBBON_SCREENS')
        if dest:page.screenshot(path=str(Path(dest)/(name+'.png')),clip={'x':0,'y':0,'width':page.viewport_size['width'],'height':230})
    def styles():
        page.mouse.move(0,0)
        return page.evaluate("""()=>['.topbar','#docTabs','.office-menu-tabs','.office-menu-tabs .selected','.top-actions .ribbon-meta','.auto-toggle','.share-action'].map(q=>{
          const n=[...document.querySelectorAll(q)].find(x=>x.getClientRects().length);
          const s=getComputedStyle(n);
          // Accent colors vary by editor. Controls share the same geometry and typography.
          return [s.fontSize,s.fontWeight,s.borderBottomWidth,s.borderRadius]
        })""")
    def click(label):page.get_by_role('button',name=label,exact=True).filter(visible=True).last.click()
    def tab(label):page.locator('.suite-ribbon nav').get_by_role('button',name=label,exact=True).click()
    def utility(name):return page.locator('.suite-common').get_by_role('button',name=name,exact=True)
    page.locator('#title').fill('Menykontroll')
    page.locator('#editor').fill('Test av dokumentets menyfält.')
    page.evaluate('saveDraft()')
    ref=styles();shot('doc')
    page.locator('#new-pptx').click();click('Lektionspresentation')
    expect(page.locator('.slide-stage')).to_be_visible()
    assert styles()==ref,(styles(),ref)
    assert page.locator('.suite-ribbon nav button:not(.material-toggle)').all_text_contents()==['Arkiv','Start','Infoga','Design','Bildspel','Visa','Hjälp']
    shot('slides')
    tab('Design');click('Tema');expect(page.locator('#dialogTitle')).to_have_text('Välj tema');page.keyboard.press('Escape')
    tab('Infoga');click('Textruta');page.locator('#shapeText').fill('Menytest')
    page.get_by_label('Figur',exact=True).select_option('ellipse')
    tab('Bildspel');page.locator('.slides-index>button').nth(1).click();click('Starta från början')
    expect(page.locator('.show-controls')).to_contain_text('1 / 4');click('Avsluta')
    click('Starta från aktuell bild');expect(page.locator('.show-controls')).to_contain_text('2 / 4');click('Avsluta')
    page.locator('.suite-ribbon .selected').focus();page.keyboard.press('ArrowRight');expect(page.locator('.suite-ribbon .selected')).to_have_text('Visa')
    click('Visa talaranteckningar');expect(page.locator('#speakerNotes')).to_be_focused()
    tab('Start');click('Fäll ihop menyfält');expect(page.locator('.suite-command-group')).to_have_count(0);utility('Dela').click()
    expect(page.locator('#dialogTitle')).to_have_text('Dela presentationen');page.keyboard.press('Escape')
    click('Visa menyfält');page.set_viewport_size({'width':530,'height':770});shot('slides-small')
    def check_overflow():
        scroll=page.locator('.suite-command-scroll')
        expect(page.get_by_role('button',name='Verktyg åt höger')).to_be_enabled()
        page.get_by_role('button',name='Verktyg åt höger').click()
        assert scroll.evaluate('n=>n.scrollLeft')>0
        page.get_by_role('button',name='Verktyg åt vänster').click()
        assert page.locator('.suite-ribbon').evaluate('e=>e.scrollWidth<=e.clientWidth+2')
    check_overflow()
    page.set_viewport_size({'width':1920,'height':850})
    page.locator('#new-xlsx').click();click('Lektionsbudget');expect(page.locator('#suiteGrid')).to_be_visible()
    assert styles()==ref,(styles(),ref)
    shot('sheet')
    for label in ['Data','Formler','Automatisera','Start']:tab(label)
    expect(page.locator('.top-actions').get_by_role('switch',name='Autospara')).to_be_visible()
    utility('Kommentarer').click();expect(page.locator('#dialogTitle')).to_have_text('Kommentarer');page.keyboard.press('Escape')
    click('Sök i arbetsboken');expect(page.get_by_role('search',name='Sök i arbetsboken')).to_be_visible();page.keyboard.press('Escape')
    page.set_viewport_size({'width':530,'height':770});check_overflow();shot('sheet-small')
    page.set_viewport_size({'width':1920,'height':850})
    page.locator('#docTabs button.tab-label').filter(has_text='Menykontroll').click();expect(page.locator('#tabs')).to_be_visible()
    assert styles()==ref
    expect(page.locator('#suiteHeaderTools')).not_to_be_visible()
    assert not errors,errors
    print('Matching header, tabs, selected tab, command row, autosave and sharing styles in all three editors; slide and sheet commands, keyboard, narrow layout and mode switches passed.')
