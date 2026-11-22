"""Round-trip real Office files through Papyra. Requires playwright, python-pptx and openpyxl."""
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile
from PIL import Image
from pptx import Presentation
from pptx.util import Inches
from openpyxl import Workbook, load_workbook
from openpyxl.styles import Font
from openpyxl.chart import BarChart,Reference
from playwright.sync_api import sync_playwright
import os

with TemporaryDirectory() as directory,sync_playwright() as pw:
    temp=Path(directory)
    w=Workbook();s=w.active;s.title='Ekonomi';s.append(['Post','Pris']);s.append(['Buss',25]);s.append(['Tåg',50]);s['B4']='=SUM(B2:B3)';s['A1'].font=Font(bold=True,name='Georgia')
    ref=w.create_sheet('Priser');ref['A1']="='Ekonomi'!B2*2";ref['A2']='=VLOOKUP(A1,A5:B8,2,0)';s.merge_cells('D1:E1');s['D1']='Rubrik';w.save(temp/'Test.xlsx')
    d=Presentation();sl=d.slides.add_slide(d.slide_layouts[1]);sl.shapes.title.text='Lektion';sl.placeholders[1].text='En fråga';sl.notes_slide.notes_text_frame.text='Fråga klassen'
    im=temp/'foto.png';Image.new('RGB',(80,50),'#ace0e1').save(im);sl.shapes.add_picture(str(im),Inches(1),Inches(4),width=Inches(1))
    g=sl.shapes.add_group_shape();g.shapes.add_textbox(Inches(1),Inches(4),Inches(2),Inches(1)).text='Grupperad text';d.save(temp/'Test.pptx')
    b=pw.chromium.launch(executable_path=os.environ.get('PAPYRA_CHROMIUM'));p=b.new_page(viewport={'width':1450,'height':850})
    p.set_default_timeout(6500);errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.on('dialog',lambda dg:dg.accept());p.add_init_script('window.showSaveFilePicker=undefined;window.showOpenFilePicker=undefined')
    p.goto(Path(os.environ.get('PAPYRA_HTML','build/Papyra.html')).resolve().as_uri());p.evaluate('editorReady')
    def click(name):
        p.get_by_role('button',name=name,exact=True).filter(visible=True).last.click()
    def open_file(name):
        p.locator('#file').set_input_files(str(temp/name))
        p.locator('body[data-office="'+name.split('.')[-1]+'"]').wait_for()
    def export(name):
        p.locator('#more').click()
        with p.expect_download() as dl:click('Spara som …')
        dl.value.save_as(temp/name);assert dl.value.suggested_filename.lower().endswith('.'+name.split('.')[-1]),dl.value.suggested_filename
    def cell(k):return p.locator('#suiteGrid td[data-cell="'+k+'"]')
    open_file('Test.xlsx');assert cell('B4').inner_text()=='75'
    assert p.evaluate("SheetCalc.normalize('SUMMA(1,5;2,5)')")=='SUM(1.5,2.5)'
    assert p.evaluate("SheetCalc.normalize('SUM(1,2)')")=='SUM(1,2)'
    cell('B2').dblclick();cell('B2').locator('input').fill('35');cell('B2').locator('input').press('Enter');assert cell('B4').inner_text()=='85'
    cell('B3').click();p.locator('#formulaValue').fill('=SUMMA(3;4)*5');p.locator('#formulaValue').press('Enter');assert cell('B4').inner_text()=='70'
    click('Priser');assert cell('A1').inner_text()=='70';click('Ekonomi')
    p.locator('#cellAddress').fill('A1:B3');p.locator('#cellAddress').press('Enter');click('Diagram')
    p.get_by_label('Diagramrubrik').fill('Reskostnader');click('Infoga diagram');click('Klar')
    p.locator('#cellAddress').fill('A1');p.locator('#cellAddress').press('Enter');click('Lägg till blad');p.get_by_label('Bladnamn').fill('Uppföljning');click('Skapa')
    p.locator('#formulaValue').fill('Närvaro');p.locator('#formulaValue').press('Enter')
    click('Ekonomi');export('Sparad.xlsx')
    wb=load_workbook(temp/'Sparad.xlsx');assert wb.sheetnames==['Ekonomi','Priser','Uppföljning'];assert wb['Ekonomi']['B2'].value==35 and wb['Ekonomi']['B3'].value=='=SUM(3,4)*5'
    assert len(wb['Ekonomi']._charts)==1 and wb['Ekonomi']._charts[0].series[0].val.numRef.f=="'Ekonomi'!$B$2:$B$3"
    assert wb['Ekonomi']['A1'].font.bold and 'D1:E1' in wb['Ekonomi'].merged_cells and wb['Priser']['A2'].value=='=VLOOKUP(A1,A5:B8,2,0)'
    cached=load_workbook(temp/'Sparad.xlsx',data_only=True);assert cached['Ekonomi']['B4'].value==70 and cached['Priser']['A1'].value==70
    p.reload();p.locator('#suiteGrid').wait_for();click('Ekonomi');assert cell('B2').inner_text()=='35'
    open_file('Test.pptx');p.locator('.slide-stage [data-shape="2"]').click();p.locator('#shapeText').fill('Demokrati');p.locator('#speakerNotes').fill('Ställ en fråga.')
    p.get_by_label('Övergång',exact=True).select_option('fade');click('Duplicera');click('Flytta upp');click('Ny bild');click('Textruta');p.locator('#shapeText').fill('Exitfråga')
    click('Starta bildspel');p.locator('.slide-show').wait_for();p.keyboard.press('ArrowRight');assert '3 / 3' in p.locator('.show-controls').inner_text();click('Avsluta')
    export('Sparad.pptx')
    deck=Presentation(temp/'Sparad.pptx');assert len(deck.slides)==3
    assert deck.slides[0].shapes.title.text=='Demokrati' and deck.slides[2].notes_slide.notes_text_frame.text=='Ställ en fråga.'
    assert any(sh.text=='Exitfråga' for sh in deck.slides[1].shapes if sh.has_text_frame)
    assert any(sh.shape_type==6 for sh in deck.slides[0].shapes)
    with ZipFile(temp/'Test.pptx') as a,ZipFile(temp/'Sparad.pptx') as z:
        assert z.read('ppt/media/image1.png')==a.read('ppt/media/image1.png')
        assert z.read('ppt/slideMasters/slideMaster1.xml')==a.read('ppt/slideMasters/slideMaster1.xml')
        assert b'fade' in z.read('ppt/slides/slide1.xml')
    p.locator('#docTabs button.tab-label').filter(has_text='Test').first.click()
    assert not errors,errors
    print('PPTX/XLSX import, edit, formulas, cached dependencies, chart links, slides, notes, presentation, persistence, independent Office readers and preserved parts passed.')
