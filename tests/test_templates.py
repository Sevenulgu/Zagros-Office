"""Exercise templates, theme scope and slide deletion using the packaged editor."""
import os
from pathlib import Path
from tempfile import TemporaryDirectory
from pptx import Presentation
from playwright.sync_api import expect, sync_playwright

with TemporaryDirectory() as tmp, sync_playwright() as pw:
    folder=Path(tmp)
    browser=pw.chromium.launch(executable_path=os.environ.get('PAPYRA_CHROMIUM'))
    p=browser.new_page(viewport={'width':1440,'height':900})
    p.set_default_timeout(8000)
    errors=[]
    p.on('pageerror',lambda error:errors.append(str(error)))
    p.add_init_script('window.showSaveFilePicker=undefined;window.showOpenFilePicker=undefined')
    p.goto(Path(os.environ.get('PAPYRA_HTML','build/Papyra.html')).resolve().as_uri())
    p.evaluate('editorReady')
    thumbs=p.locator('.slides-index>button')
    def download(path):
        p.locator('#more').click()
        with p.expect_download() as f:p.get_by_role('button',name='Spara som …',exact=True).click()
        f.value.save_as(path)
        return Presentation(path)
    def select_template(label):
        p.locator('#new-pptx').click()
        p.get_by_role('button',name=label,exact=True).click()
        expect(thumbs).to_have_count(4)
        expect(p.locator('#title')).to_have_value(label)
    p.locator('#new-pptx').click()
    cards=p.locator('.slide-template-card')
    names=cards.evaluate_all('cards=>cards.map(c=>c.getAttribute("aria-label"))')
    assert len(names)==len(set(names))==21
    if os.environ.get('PAPYRA_TEMPLATE_SCREENSHOT'):
        p.locator('#dialog').screenshot(path=os.environ['PAPYRA_TEMPLATE_SCREENSHOT'])
    p.locator('#closeDialog').click()
    palettes=set()
    for idx,name in enumerate(names):
        select_template(name)
        color=p.locator('.slide-stage .slide-canvas').evaluate('el=>el.style.backgroundColor')
        palettes.add(color)
        heads=[]
        for i in range(4):
            thumbs.nth(i).click()
            heads.append(p.locator('.slide-stage .shape-copy').first.inner_text())
            clipped=p.locator('.slide-stage .canvas-object').evaluate_all('els=>els.filter(el=>el.scrollHeight>el.clientHeight+2 || el.scrollWidth>el.clientWidth+2).map(el=>el.innerText)')
            assert not clipped,(name,clipped)
        out=download(folder/(str(idx)+'.pptx'))
        assert len(out.slides)==4 and [s.shapes[0].text for s in out.slides]==heads
        assert all(s.background.fill.fore_color.rgb==out.slides[0].background.fill.fore_color.rgb for s in out.slides)
    assert len(palettes)==21
    # Reopen an exported deck. Right-click a slide other than the one currently selected.
    p.locator('#file').set_input_files(folder/(str(names.index('Begreppsverkstad'))+'.pptx'))
    expect(p.locator('#title')).to_have_value(str(names.index('Begreppsverkstad')))
    before=[x.inner_text() for x in thumbs.all()]
    thumbs.nth(2).click(button='right')
    menu=p.get_by_role('menuitem',name='Radera bild',exact=False)
    expect(p.get_by_role('menuitem',name='Ny bild',exact=True)).to_be_focused()
    p.keyboard.press('Escape')
    expect(thumbs.nth(2)).to_be_focused()
    thumbs.nth(2).press('Shift+F10')
    menu.click()
    p.locator('#dialog').get_by_role('button',name='Avbryt',exact=True).click()
    expect(thumbs).to_have_count(4)
    thumbs.nth(1).click(button='right')
    menu.click()
    p.locator('#dialog').get_by_role('button',name='Radera',exact=True).click()
    expect(thumbs).to_have_count(3)
    expect(thumbs.nth(1)).to_be_focused()
    assert before[2].split('\n')[0] in thumbs.nth(1).inner_text()
    saved=download(folder/'trimmed.pptx')
    assert [s.shapes[0].text for s in saved.slides]==['Vad är makt?','Pröva ett exempel','Förklara med egna ord']
    thumbs.nth(2).click()
    p.keyboard.press('Delete')
    p.locator('#dialog').get_by_role('button',name='Radera',exact=True).click()
    expect(thumbs).to_have_count(2)
    p.keyboard.press('Control+z')
    expect(thumbs).to_have_count(3)
    p.keyboard.press('Control+y')
    expect(thumbs).to_have_count(2)
    # Keyboard deletion inside text must affect only the character at the caret.
    thumbs.first.click()
    p.locator('.slide-stage [data-shape="2"]').click()
    inline=p.get_by_role('textbox',name='Text på presentationsbilden')
    inline.press('Home');inline.press('Delete')
    expect(inline).to_have_text('ad är makt?')
    expect(thumbs).to_have_count(2)
    # New themes can be applied per slide and to the entire presentation.
    bg=lambda:p.locator('.slide-stage .slide-canvas').evaluate('n=>n.style.backgroundColor')
    old=bg()
    p.get_by_role('button',name='Tema',exact=True).click()
    p.get_by_role('button',name='Biograf',exact=True).click()
    p.get_by_role('button',name='Använd på bilden',exact=True).click()
    assert bg()!=old
    thumbs.nth(1).click();assert bg()==old
    p.get_by_role('button',name='Tema',exact=True).click()
    p.get_by_role('button',name='Signalgrön',exact=True).click()
    p.get_by_role('button',name='Använd på alla bilder',exact=True).click();new=bg()
    thumbs.first.click();assert bg()==new
    p.get_by_role('button',name='Ny bild',exact=True).click();assert bg()==new
    out=download(folder/'theme.pptx')
    assert all(str(s.background.fill.fore_color.rgb)=='172E2C' for s in out.slides)
    while thumbs.count():
        count=thumbs.count();thumbs.first.click()
        p.keyboard.press('Delete')
        p.locator('#dialog').get_by_role('button',name='Radera',exact=True).click()
        if count==1:break
    expect(thumbs).to_have_count(1)
    expect(p.locator('.slide-stage .canvas-object')).to_have_count(0)
    persist=download(folder/'blank.pptx');assert len(persist.slides)==1 and not len(persist.slides[0].shapes)
    p.keyboard.press('Control+z');expect(p.locator('.slide-stage .canvas-object').first).to_be_visible()
    assert not errors,errors
    print('Passed: 21 templates, 84 slides, themes and PPTX export, right-click, focused Delete, cancellation, text editing, last-slide replacement, undo and redo.')
