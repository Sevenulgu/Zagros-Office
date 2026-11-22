"""Exercise the public ribbon in the packaged, offline editor using Playwright."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get('PAPYRA_CHROMIUM'))
    page = browser.new_page(viewport={'width': 1440, 'height': 900})
    page.set_default_timeout(4500)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('dialog', lambda d: d.accept())
    page.goto(Path(os.environ.get('PAPYRA_HTML','build/Papyra.html')).resolve().as_uri())
    page.evaluate('editorReady')
    def btn(label):
        return page.get_by_role('button', name=label, exact=True)
    def start(label):
        if not btn(label).count():
            parents={'Rubrik 1':'Formatmallar','Utan avstånd':'Formatmallar','Texteffekter':'Tecken','Sök':'Redigera','Ersätt':'Redigera','Markera':'Redigera','Textgranskaren':'Skrivstöd','Tillägg':'Skrivstöd','Diktera':'Skrivstöd','Textfärg':'Tecken','Fetstil (Ctrl+B)':'Tecken'}
            parent=parents[label]
            if not btn(parent).count():btn('Formatering').click()
            btn(parent).click()
        btn(label).click()
    def choose_text(index=0):
        page.evaluate('(i)=>Edit.pick(ed.children[i])', index)
    def close():
        page.locator('#closeDialog').click()
    page.evaluate("""()=>{ed.innerHTML='<p>Exempel</p><p>Det det  finns.</p>';changed()}""")
    choose_text()
    start('Rubrik 1')
    assert page.locator('#editor h1').inner_text()=='Exempel'
    choose_text(1)
    start('Utan avstånd')
    assert page.locator('#editor p').evaluate("p=>p.style.lineHeight")=='1'
    choose_text(1)
    start('Fetstil (Ctrl+B)')
    assert page.locator('#editor b,#editor strong').count()
    choose_text(1)
    start('Texteffekter');btn('Skugga').click()
    assert page.locator('#editor [data-letter-effect=shadow]').count()
    start('Textfärg');page.locator('#inkPalette').get_by_role('button', name='Lila',exact=True).click()
    start('Sök');page.locator('#dialogBody input').fill('finns');assert '1 av 1' in page.locator('#dialogBody').inner_text();close()
    start('Ersätt');query,rep=page.locator('#dialogBody input').all();query.fill('finns');rep.fill('fungerar');page.locator('#dialogBody').get_by_text('Ersätt alla',exact=True).click();close()
    assert 'fungerar' in page.locator('#editor').inner_text()
    start('Textgranskaren');page.locator('#dialogBody button').filter(has_text='Upprepat ord').click()
    assert page.evaluate('getSelection().toString()')=='Det det'
    start('Markera');btn('Markera allt').click()
    assert 'Exempel' in page.evaluate('getSelection().toString()')
    btn('Min profil').click();page.locator('#dialogBody input').fill('Seven Test');btn('Spara').last.click()
    choose_text();btn('Kommentarer').first.click();btn('Ny kommentar').click()
    page.locator('#dialogBody textarea').fill('Förklara begreppet.');btn('Lägg till').click()
    btn('Kommentarer').first.click();assert 'Seven Test' in page.locator('#dialogBody').inner_text();close()
    btn('Dokumentläge').click();btn('Granskning – spåra inskriven och borttagen text').click();assert page.evaluate('doc.layout.trackText')
    btn('Dokumentläge').click();btn('Redigering').click();assert not page.evaluate('doc.layout.trackText')
    btn('Dokumentläge').click();btn('Läsning').click();assert page.locator('.reading-pane').count();close()
    page.locator('[data-tab=drawing]').click();btn('Rita eller redigera teckning').click()
    box=page.locator('canvas').bounding_box();page.mouse.move(box['x']+12,box['y']+12);page.mouse.down();page.mouse.move(box['x']+90,box['y']+60,steps=8);page.mouse.up()
    page.locator('#dialogBody input').last.fill('Tidslinje');btn('Infoga teckning').click()
    page.wait_for_selector('#editor img[data-papyra-ink]');assert page.locator('#editor img').first.get_attribute('alt')=='Tidslinje'
    page.locator('#editor img').first.click();btn('Rita eller redigera teckning').click()
    assert page.locator('#dialogTitle').inner_text()=='Redigera teckning';close()
    page.locator('[data-tab=format]').click();page.evaluate("()=>Edit.after(ed.lastElementChild)")
    start('Tillägg');page.get_by_label('Lärarrespons',exact=True).check();btn('Utveckla resonemanget').click()
    assert 'Ge ett konkret exempel' in page.locator('#editor').inner_text()
    start('Tillägg');page.locator('#dialogBody input[type=file]').set_input_files({'name':'kurs.json','mimeType':'application/json','buffer':'{"name":"Mitt ämne","items":[["Provfråga","Jämför två begrepp."]]}'.encode()})
    btn('Provfråga').click();assert 'Jämför två begrepp.' in page.locator('#editor').inner_text()
    btn('Dela').click()
    with page.expect_download() as download:
        btn('Spara delningskopia …').click()
    assert download.value.suggested_filename.endswith('.docx')
    from zipfile import ZipFile
    with ZipFile(download.value.path()) as z:
        assert 'word/document.xml' in z.namelist()
        xml=z.read('word/document.xml').decode()
        assert 'Papyra Ink ' in xml and '<w:shadow' in xml
    assert page.evaluate("""async()=>{const blob=await Word.write(ed,doc.name,doc.layout);const other=await Word.read(new File([blob],'prov.docx'));return other.html.includes('data-papyra-ink')&&other.html.includes('data-letter-effect="shadow"')}""")
    for tab, title in [('references','Referenser'),('mailings','Utskick'),('viewmenu','Visa'),('help','Hjälp')]:
        page.locator('[data-tab='+tab+']').click();assert page.locator('#'+tab+' button:visible').count()>=4,title
    page.locator('#tabs [data-tab=format]').click()
    btn('Dölj verktygsfältet').click();assert not page.locator('#format').is_visible()
    btn('Visa verktygsfältet').click();assert page.locator('#format').is_visible()
    page.locator('#more').click();assert page.locator('#dialogTitle').inner_text()=='Papyra '+page.evaluate('PapyraRelease.version')
    page.locator('#dialogBody button').filter(has_text='Nyheter i').click();assert 'Autospara' in page.locator('#dialogBody').inner_text();close()
    for width in (1920,1440,1280,1024,810,640,410,375):
        page.set_viewport_size({'width':width,'height':820})
        page.evaluate('()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))')
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth && $('ribbonMeta').scrollWidth<=$('ribbonMeta').clientWidth"),width
        assert page.evaluate("Math.abs($('workArea').getBoundingClientRect().top-$('tabs').getBoundingClientRect().bottom)<45")
        for label in ('Formatmallar','Redigera','Skrivstöd'):
            trigger=btn(label);trigger.focus();page.keyboard.press('ArrowDown')
            assert trigger.get_attribute('aria-expanded')=='true'
            assert page.locator('.compact-popup:visible').count()==1
            page.keyboard.press('Escape')
            assert trigger.evaluate('e=>document.activeElement===e')
        start('Diktera');assert 'Windows' in page.locator('#toast').inner_text()
        if width <=640:
            btn('Formatering').click();btn('Tecken').click();assert page.locator('#font').is_visible()
            page.keyboard.press('Escape')
            btn('Fler dokumentverktyg').click();btn('Dokumentläge').click()
            assert page.locator('#dialogTitle').inner_text()=='Dokumentläge';close()
    page.locator('[data-tab=references]').click();btn('Formatmallar').click()
    assert btn('Rubrik 2').is_visible();page.keyboard.press('Escape')
    assert not errors,errors
    print('Compact ribbon, all editing menus, accessible popovers, embedded tools, Word files and eight viewport widths passed.')
    browser.close()
