"""Verify real Office media playback, on-page typing, and exported documents."""
import os
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile
from docx import Document
from pptx import Presentation
from pptx.util import Inches
from playwright.sync_api import sync_playwright, expect

with TemporaryDirectory() as tmp, sync_playwright() as pw:
    folder = Path(tmp)
    for ext,codec in [('mp4','libx264'),('webm','libvpx')]:
        subprocess.run(['ffmpeg','-v','error','-f','lavfi','-i','testsrc2=size=128x96:rate=15',
                        '-t','3','-threads','1','-c:v',codec,str(folder / ('film.'+ext))],check=True)
    deck=Presentation()
    first=deck.slides.add_slide(deck.slide_layouts[5])
    first.shapes.title.text='Diskutera'
    first.shapes.add_movie(str(folder/'film.mp4'), Inches(1), Inches(2), Inches(4), Inches(3),mime_type='video/mp4')
    deck.slides.add_slide(deck.slide_layouts[6])
    deck.save(folder/'Lektion.pptx')
    word=Document();word.add_paragraph('Rubrik på sidan');word.save(folder/'Uppgift.docx')
    browser=pw.chromium.launch(executable_path=os.environ.get('PAPYRA_CHROMIUM'))
    p=browser.new_page(viewport={'width':1440,'height':900})
    p.set_default_timeout(10000)
    errors=[];p.on('pageerror',lambda error: errors.append(str(error)))
    p.add_init_script('window.showOpenFilePicker=undefined;window.showSaveFilePicker=undefined;')
    p.goto(Path(os.environ.get('PAPYRA_HTML','build/Papyra.html')).resolve().as_uri())
    p.evaluate('editorReady')
    def button(label):return p.get_by_role('button',name=label,exact=True).filter(visible=True).last
    def load(file):p.locator('#file').set_input_files(folder/file)
    def save(file,label='Spara som …'):
        p.locator('#more').click()
        assert 'Seven Ülgü' in p.locator('#dialogBody').inner_text()
        with p.expect_download() as result:button(label).click()
        result.value.save_as(folder/file)
    def play(selector):
        movie=p.locator(selector)
        expect(movie).to_be_visible()
        movie.evaluate('(v)=>v.play()')
        p.wait_for_function("s=>document.querySelector(s)?.currentTime>.12",arg=selector)
        assert movie.evaluate('v=>v.videoWidth')==128
        return movie
    load('Uppgift.docx');expect(p.locator('#editor')).to_contain_text('Rubrik på sidan')
    p.locator('#editor p').click();p.keyboard.press('End');p.keyboard.insert_text(' – ändrad')
    save('Sparad.docx','Spara DOCX som …')
    assert Document(folder/'Sparad.docx').paragraphs[0].text=='Rubrik på sidan – ändrad'
    load('Lektion.pptx');p.locator('.slide-stage').wait_for()
    play('.slide-stage video').evaluate('v=>v.pause()')
    p.locator('.slide-stage [data-shape="2"]').click()
    inline=p.get_by_role('textbox',name='Text på presentationsbilden')
    expect(inline).to_be_focused()
    inline.press('Control+a');p.keyboard.insert_text('Demokrati');inline.press('Enter');p.keyboard.insert_text('i Sverige')
    expect(p.locator('#shapeText')).to_have_value('Demokrati\ni Sverige')
    inline.press('Home');inline.press('Delete')
    expect(p.locator('#shapeText')).to_have_value('Demokrati\n Sverige')
    p.locator('#shapeText').fill('Två frågor');expect(inline).to_have_text('Två frågor')
    button('Starta bildspel').click();movie=play('.slide-show video')
    movie.focus();movie.press('Space');expect(p.locator('.show-controls')).to_contain_text('1 / 2')
    button('Nästa').click();expect(movie).to_have_count(0);button('Avsluta').click()
    p.locator('.slides-index>button').nth(1).click()
    with p.expect_file_chooser() as chooser:button('Video från fil').click()
    chooser.value.set_files(folder/'film.webm')
    play('.slide-stage video')
    save('Uppdaterad.pptx')
    exported=Presentation(folder/'Uppdaterad.pptx')
    assert exported.slides[0].shapes.title.text=='Två frågor'
    shape=exported.slides[1].shapes[0]
    assert shape.media_format and shape.part.related_part(shape._element.xpath('.//a:videoFile')[0].get('{http://schemas.openxmlformats.org/officeDocument/2006/relationships}link')).blob==(folder/'film.webm').read_bytes()
    with ZipFile(folder/'Uppdaterad.pptx') as z:
        assert b'p:video' in z.read('ppt/slides/slide2.xml') and b'p14:media' in z.read('ppt/slides/slide2.xml')
    p.evaluate('saveDraft()');p.reload();p.locator('.slide-stage').wait_for()
    p.locator('.slides-index>button').nth(1).click();play('.slide-stage video')
    load('Uppdaterad.pptx');expect(p.locator('#title')).to_have_value('Uppdaterad')
    p.locator('.slides-index>button').nth(1).click();button('Starta bildspel').click();play('.slide-show video');button('Avsluta').click()
    p.locator('.slide-stage .slide-video').click(position={'x':2,'y':2})
    button('Ta bort objekt').click();save('Utan-webm.pptx')
    with ZipFile(folder/'Utan-webm.pptx') as cleaned:
        assert not any(name.endswith('.webm') for name in cleaned.namelist())
        assert any(name.endswith('.mp4') for name in cleaned.namelist())
    previous=os.environ.get('PAPYRA_PREVIOUS_HTML')
    if previous:
        # Open the actual previous editor at the same URL so its draft persists across the upgrade.
        import shutil
        staged=folder/'Papyra.html';shutil.copyfile(previous,staged)
        old=browser.new_page();old.goto(staged.as_uri());old.evaluate('editorReady')
        old.locator('#file').set_input_files(folder/'Lektion.pptx')
        old.locator('.slide-stage [data-shape="2"]').click()
        old.locator('#shapeText').fill('Mitt utkast från 12.0')
        assert old.locator('.slide-stage video').count()==0
        old.evaluate('saveDraft()');shutil.copyfile(Path(os.environ.get('PAPYRA_HTML','build/Papyra.html')),staged)
        old.reload();expect(old.locator('.slide-stage')).to_contain_text('Mitt utkast från 12.0')
        old.locator('.slide-stage video').evaluate('v=>v.play()')
        old.wait_for_function("s=>document.querySelector(s)?.currentTime>.12",arg='.slide-stage video')
        print('Passed: actual 12.0 draft upgraded with embedded video and prior text edits.')
    assert not errors,errors
    print('Passed: DOCX page edit, PPTX inline text and line breaks, MP4 playback, controls, WebM insertion, draft restore, Office file export and reopened slideshow playback.')
