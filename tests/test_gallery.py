"""Compare visual theme/layout previews with inserted slides in the editor and the exported PPTX."""
from pathlib import Path
from tempfile import TemporaryDirectory
import os
from playwright.sync_api import sync_playwright, expect
from pptx import Presentation

with TemporaryDirectory() as tmp, sync_playwright() as pw:
    p=pw.chromium.launch(executable_path=os.environ.get('PAPYRA_CHROMIUM')).new_page(viewport={'width':1440,'height':900})
    p.set_default_timeout(7000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.add_init_script('window.showSaveFilePicker=undefined;window.showOpenFilePicker=undefined;')
    p.goto(Path(os.environ.get('PAPYRA_HTML','build/Papyra.html')).resolve().as_uri())
    p.evaluate('editorReady')
    def button(label):return p.get_by_role('button',name=label,exact=True).filter(visible=True).last
    def canvas(selector):return p.locator(selector).evaluate('''s=>[s.style.backgroundColor,...[...s.querySelectorAll('.canvas-object')].map(o=>[o.textContent,o.style.left,o.style.top,o.style.width,o.style.height,o.style.backgroundColor,o.style.color,o.style.fontFamily])]''')
    def screenshot(name):
        dest=os.environ.get('PAPYRA_GALLERY_SCREENS')
        if dest:p.locator('#dialog').screenshot(path=str(Path(dest)/name))
    where='.slide-stage>.slide-canvas'
    peek='.chooser-stage>.slide-canvas'
    p.locator('#new-pptx').click();button('AI och källkontroll').click()
    expect(p.locator('#title')).to_have_value('AI och källkontroll')
    baseline=canvas(where)
    button('Tema').click()
    choices=p.locator('.chooser-card')
    themes=choices.evaluate_all('els=>els.map(e=>e.getAttribute("aria-label"))')
    assert len(set(themes))==23
    expect(p.locator('.chooser-card .theme-specimen')).to_have_count(23)
    for theme in themes:
        button(theme).click();expect(p.locator('.chooser-detail h3')).to_have_text(theme)
        assert canvas(peek)[1][0]==baseline[1][0]
        assert button(theme).get_attribute('aria-pressed')=='true'
    screenshot('themes.png')
    p.keyboard.press('Escape');assert canvas(where)==baseline
    button('Tema').click();button('Solros').focus();p.keyboard.press('Enter');yellow=canvas(peek)
    button('Använd på alla bilder').click();assert canvas(where)==yellow
    assert p.locator('.slides-index .slide-canvas').evaluate_all('els=>new Set(els.map(x=>x.style.backgroundColor)).size')==1
    button('Bildlayout').click();layouts=choices.evaluate_all('els=>els.map(e=>e.getAttribute("aria-label"))')
    assert len(set(layouts))==13
    expect(p.locator('.chooser-card .slide-canvas')).to_have_count(13)
    button('Fyrfältare').click();screenshot('layouts.png')
    p.locator('#closeDialog').click();expect(p.locator('.slides-index>button')).to_have_count(4)
    slides=[]
    for i,name in enumerate(layouts):
        button('Bildlayout').click();button(name).click()
        expected=canvas(peek);button('Infoga bild').click()
        assert canvas(where)==expected,name
        expect(p.locator('.slides-index>button')).to_have_count(5+i)
        slides.append([o[0] for o in expected[1:]])
    p.locator('#more').click()
    with p.expect_download() as dl:button('Spara som …').click()
    path=Path(tmp)/'Layouter.pptx';dl.value.save_as(path)
    file=Presentation(path);assert len(file.slides)==17
    for i,texts in enumerate(slides):
        assert [o.text for o in file.slides[i+1].shapes]==texts
    p.locator('#file').set_input_files(path);expect(p.locator('#title')).to_have_value('Layouter')
    for i,texts in enumerate(slides):
        p.locator('.slides-index>button').nth(i+1).click()
        assert [o[0] for o in canvas(where)[1:]]==texts
    # Check a compact viewport and a portrait Office file as well.
    p.set_viewport_size({'width':390,'height':650})
    button('Tema').click();button('Solros').click()
    assert p.locator('#dialog').evaluate('d=>d.scrollWidth<=d.clientWidth+2')
    assert button('Använd på alla bilder').bounding_box()['y']<650
    button('Använd på bilden').click()
    portrait=Presentation();portrait.slide_width,portrait.slide_height=portrait.slide_height,portrait.slide_width
    portrait.slides.add_slide(portrait.slide_layouts[6]);portrait.save(Path(tmp)/'Porträtt.pptx')
    p.locator('#file').set_input_files(Path(tmp)/'Porträtt.pptx');expect(p.locator('#title')).to_have_value('Porträtt')
    button('Bildlayout').click();button('Tre kort').click()
    assert p.locator(peek).evaluate('e=>e.clientHeight>e.clientWidth')
    assert p.locator('.chooser-thumb .slide-canvas').first.evaluate('e=>e.getBoundingClientRect().height<=e.parentElement.clientHeight+2')
    before=canvas(peek);button('Infoga bild').click();assert canvas(where)==before
    assert not errors,errors
    print('Passed: visual previews of all 23 themes and 13 layouts, cancellation, both scopes, keyboard, PPTX round-trip, narrow screen and portrait.')
