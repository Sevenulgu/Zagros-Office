"""Exercise the docked search at desktop and small sizes, across all three editors."""
import os
import re
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

root=Path(__file__).resolve().parents[1]
evidence=root/'build'/'desktop-verification'
evidence.mkdir(exist_ok=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('PAPYRA_CHROMIUM'))
    page=browser.new_page(viewport={'width':1280,'height':800})
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_default_timeout(6000)
    page.goto((root/'build/Papyra.html').as_uri())
    page.evaluate('editorReady')
    page.evaluate("""()=>{ed.innerHTML='<h1>Demokrati i Sverige</h1><p>Hur fattar riksdagen beslut?</p><p>'+('Ledamöterna debatterar förslaget. '.repeat(180))+'Sist röstar riksdagen om förslaget.</p>';changed();Edit.pick(ed.firstChild,true);}""")
    q=page.locator('#findQuery')
    status=page.locator('.find-status')
    def find(term,menu=None):
        if menu:page.get_by_role('button',name=menu,exact=True).filter(visible=True).first.click()
        else:page.keyboard.press('Control+f')
        expect(q).to_be_focused();q.fill(term)
        expect(page.locator('dialog[open]')).to_have_count(0)
    def visible_range():
        return page.evaluate("""()=>{const r=[...CSS.highlights.get('papyra-find-current')][0].getBoundingClientRect(),v=$('desk').getBoundingClientRect(),b=$('findBar').getBoundingClientRect(),el=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return r.top>=Math.max(b.bottom,v.top)-2&&r.bottom<=v.bottom+2&&ed.contains(el)}""")
    find('riksdagen')
    expect(status).to_have_text('Träff 1 av 2');assert visible_range()
    page.screenshot(path=evidence/'Sok-i-dokument.png')
    page.keyboard.press('Enter');expect(status).to_have_text('Träff 2 av 2');assert visible_range()
    page.set_viewport_size({'width':720,'height':575})
    page.keyboard.press('Shift+Enter');expect(status).to_have_text('Träff 1 av 2');assert visible_range()
    page.keyboard.press('F3');assert visible_range()
    page.keyboard.press('Escape');expect(page.locator('#editor')).to_be_focused()
    assert page.evaluate("getSelection().toString()")=='riksdagen'
    page.keyboard.press('Control+f');q.fill('riks');page.get_by_role('button',name='Sökalternativ').click()
    page.get_by_label('Endast hela ord').check();expect(status).to_have_text('Inga träffar.')
    q.fill('riksdagen');expect(status).to_have_text('Träff 1 av 2')
    page.keyboard.press('Escape')
    page.set_viewport_size({'width':1280,'height':800})
    page.evaluate("PapyraSuite.create('xlsx',true)")
    page.evaluate("""()=>{const m=doc.layout.suite,base=m.sheets[0];PapyraSuite.commit({...m,sheets:[base,{...base,added:true,path:'xl/worksheets/exempel.xml',name:'Resor',cells:{AZ99:{value:'Studiebesök'}}}]});}""")
    find('Studiebesök','Sök i arbetsboken');expect(status).to_have_text('Träff 1 av 2')
    page.keyboard.press('Enter');expect(q).to_be_focused()
    cell=page.locator('#suiteGrid [data-cell="AZ99"]')
    expect(page.locator('.desktop-status')).to_contain_text('Cell AZ99');expect(cell).to_be_in_viewport();expect(cell).to_have_class(re.compile('find-target'))
    expect(page.locator('.find-location')).to_have_text('Resor · AZ99')
    page.keyboard.press('Escape');expect(cell).to_be_focused()
    find('900')
    expect(page.locator('.find-location')).to_contain_text('D2')
    page.keyboard.press('Escape')
    page.evaluate("PapyraSuite.create('pptx',true)")
    page.evaluate("""()=>{const m=doc.layout.suite,slides=m.slides.slice();slides[2]={...slides[2],notes:'Diskutera beslutet i klassrummet.'};PapyraSuite.commit({...m,slides});}""")
    find('Lärandemål','Sök i presentationen')
    expect(status).to_have_text('Träff 1 av 1')
    expect(page.locator('.slide-stage .selected-object')).to_contain_text('Lärandemål')
    expect(q).to_be_focused()
    q.fill('beslutet');expect(page.locator('.search-note-preview mark')).to_have_text('beslutet')
    expect(page.locator('.find-location')).to_have_text('Bild 3 · Talaranteckningar')
    page.keyboard.press('Escape');expect(page.locator('#speakerNotes')).to_be_focused()
    page.keyboard.press('Control+Shift+Tab')
    expect(page.locator('body')).to_have_attribute('data-office','xlsx')
    page.keyboard.press('Control+Tab')
    expect(page.locator('body')).to_have_attribute('data-office','pptx')
    page.keyboard.press('Control+f')
    page.keyboard.press('F6')
    assert page.evaluate("!!document.activeElement.closest('.suite-surface')")
    page.keyboard.press('Shift+F6');expect(q).to_be_focused()
    page.keyboard.press('Escape')
    fold=page.locator('#suiteDocumentTools .ribbon-fold')
    page.keyboard.press('Control+F1');expect(fold).to_have_attribute('aria-expanded','false')
    page.keyboard.press('Control+F1');expect(fold).to_have_attribute('aria-expanded','true')
    assert not errors,errors
    print('Docked search passed in Writer, workbooks, slide objects and speaker notes. Keyboard focus and window-sized visibility checked.')

