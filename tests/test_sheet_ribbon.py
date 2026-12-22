"""Exercise workbook ribbon commands in the packaged application, then reopen the exported XLSX."""
import os
from pathlib import Path
from tempfile import TemporaryDirectory
from openpyxl import Workbook, load_workbook
from openpyxl.comments import Comment
from playwright.sync_api import expect, sync_playwright

with TemporaryDirectory() as tmp, sync_playwright() as pw:
    root=Path(tmp)
    w=Workbook();s=w.active;s.title='Resultat'
    for row in [('Namn','Poäng'),('Ali',7),('Mira',12),('Sam',15)]:s.append(row)
    s['F12'].comment=Comment('Tidigare kommentar','Karin');w.save(root/'Prov.xlsx')
    browser=pw.chromium.launch(executable_path=os.environ.get('PAPYRA_CHROMIUM'))
    p=browser.new_page(viewport={'width':1520,'height':880})
    p.set_default_timeout(4500);errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
    p.add_init_script('window.showSaveFilePicker=undefined;window.showOpenFilePicker=undefined')
    p.goto(Path(os.environ.get('PAPYRA_HTML','build/Papyra.html')).resolve().as_uri());p.evaluate('editorReady')
    p.locator('#file').set_input_files(root/'Prov.xlsx')
    expect(p.locator('#suiteGrid')).to_be_visible()
    def tab(n):p.locator('.sheet-nav').get_by_role('button',name=n,exact=True).click()
    def btn(n):return p.get_by_role('button',name=n,exact=True).filter(visible=True).last
    def click(n):btn(n).click()
    def go(ref):
        addr=p.locator('#cellAddress');addr.fill(ref);addr.press('Enter')
    def cell(key):return p.locator('[data-cell="'+key+'"]')
    def close():p.locator('#closeDialog').click()
    tabs=p.locator('.sheet-nav button:not(.material-toggle)').all_text_contents()
    assert tabs==['Arkiv','Start','Infoga','Rita','Sidlayout','Formler','Data','Granska','Visa','Automatisera','Hjälp']
    for name in tabs:
        tab(name);expect(p.locator('.sheet-group').first).to_be_visible()
    tab('Start')
    if os.environ.get('PAPYRA_SHEET_SCREEN'):p.screenshot(path=os.environ['PAPYRA_SHEET_SCREEN'])
    go('D8');cell('D8').click();p.locator('#formulaValue').fill('=B3*2');p.locator('#formulaValue').press('Enter')
    go('B3');click('Cellverktyg');click('Infoga celler');click('Infoga')
    assert cell('B4').inner_text()=='12';go('D8');expect(p.locator('#formulaValue')).to_have_value('=B4*2')
    go('B3');click('Cellverktyg');click('Ta bort celler');click('Fortsätt');p.locator('#dialog').get_by_role('button',name='Ta bort',exact=True).click()
    go('D8');expect(p.locator('#formulaValue')).to_have_value('=B3*2');cell('D8').press('Delete')
    go('H2');click('Tilläggsverktyg');click('Hantera Zagros Office-tillägg');p.get_by_label('Lektionsstart',exact=True).check();click('Startfråga')
    expect(cell('H2')).to_contain_text('Vad minns du')
    go('H3');p.locator('.formula-strip button[aria-label="Infoga funktion"]').click();p.get_by_label('Cellområde').fill('B2:B4');click('Infoga');assert cell('H3').inner_text()=='34'
    go('B2');click('Fet');p.get_by_label('Typsnitt',exact=True).filter(visible=True).select_option('Georgia');p.get_by_label('Textstorlek',exact=True).filter(visible=True).select_option('14')
    click('Valuta');click('Öka decimaler');assert 'kr' in cell('B2').inner_text()
    click('Kantlinjer');click('Alla kantlinjer');click('Radbryt text')
    click('Formatpensel');cell('B4').click();expect(cell('B4')).to_have_css('font-weight','700')
    go('B2:B4');click('Villkorsstyrd formatering');p.get_by_label('Värde',exact=True).fill('10');click('Skapa regel')
    expect(cell('B3')).to_have_css('background-color','rgb(253, 225, 174)')
    go('A1:B4');click('Formatera som tabell');click('Skapa tabell')
    go('D2:E2');click('Sammanfoga eller dela celler');assert cell('D2').get_attribute('colspan')=='2'
    go('B3');click('Kommentarer');p.get_by_label('Kommentar till B3').fill('Kontrollerad');click('Spara kommentar')
    go('D4');tab('Rita');click('Rita på bladet');pad=p.locator('.sheet-ink').bounding_box()
    p.mouse.move(pad['x']+20,pad['y']+20);p.mouse.down();p.mouse.move(pad['x']+85,pad['y']+50);p.mouse.up();click('Infoga teckning')
    go('B2:B4');tab('Formler');click('Autosumma');click('Medelvärde');assert cell('B5').inner_text().startswith('11')
    go('A1:B4');tab('Data');click('Sortera och filtrera');click('Filtrera rader');p.get_by_label('Visa exakt värde').fill('Mira');click('Filtrera');assert not cell('A2').is_visible() and cell('A3').is_visible()
    click('Sortera och filtrera');click('Ta bort filter');assert cell('A2').is_visible()
    click('Analysera data');expect(p.locator('.sheet-stats')).to_contain_text('Ifyllda celler');close()
    tab('Automatisera');click('Spela in formatering');tab('Start');go('D8');click('Fet');tab('Automatisera');click('Spara inspelning');go('E8');click('Kör formatering');expect(cell('E8')).to_have_css('font-weight','700')
    tab('Sidlayout');p.get_by_label('Utskriftsriktning').select_option('landscape')
    tab('Visa');click('Dölj rutnät');p.get_by_role('combobox',name='Zoom',exact=True).select_option('125')
    click('Öppna läsläge');assert p.locator('#formulaValue').is_editable()==False;tab('Start');assert btn('Fet').is_disabled();cell('A4').click();assert not p.locator('#formulaValue').is_editable()
    click('Visning');assert not btn('Fet').is_disabled()
    click('Senaste ändringar');expect(p.locator('.sheet-history')).to_contain_text('Skapade tabell');close()
    go('A1:B4');tab('Data');click('Sortera och filtrera');click('Filtrera rader');p.get_by_label('Visa exakt värde').fill('Mira');click('Filtrera')
    click('Dela')
    with p.expect_download() as dl:click('Spara delningskopia …')
    dl.value.save_as(root/'Resultat.xlsx')
    sh=load_workbook(root/'Resultat.xlsx').active
    assert sh['B2'].border.left.style=='thin' and sh['B2'].alignment.wrap_text and sh['B2'].font.name=='Georgia'
    assert sh['B4'].font.bold and sh['B2'].number_format=='#,##0.000 "kr"' and sh['B5'].value=='=AVERAGE(B2:B4)'
    assert sh.tables['ZagrosOfficeTabell1'].autoFilter.filterColumn[0].filters.filter==['Mira'] and sh.row_dimensions[2].hidden
    assert 'D2:E2' in sh.merged_cells and sh['B3'].comment.text=='Kontrollerad' and sh['F12'].comment.author=='Karin'
    assert sh.tables['ZagrosOfficeTabell1'].ref=='A1:B4' and len(sh.conditional_formatting)==1 and len(sh._images)==1
    assert sh.page_setup.orientation=='landscape' and sh.sheet_view.zoomScale==125 and not sh.sheet_view.showGridLines and sh['E8'].font.bold
    p.locator('#file').set_input_files(root/'Resultat.xlsx');expect(p.locator('#title')).to_have_value('Resultat')
    assert cell('D4').locator('img').count()==1 and cell('D2').get_attribute('colspan')=='2'
    expect(cell('B3')).to_have_css('background-color','rgb(253, 225, 174)')
    tab('Data');click('Sortera och filtrera');click('Ta bort filter');assert cell('A2').is_visible()
    p.set_viewport_size({'width':680,'height':650});click('Fäll ihop menyfält');assert p.locator('.sheet-controls').count()==0
    click('Visa menyfält');tab('Data');assert btn('Analysera data').is_visible()
    assert not errors,errors
    print('Passed: eleven workbook tabs, formatting, calculations, merge, drawing, comments, table, rules, filters, recording, mode, page layout, view settings, sharing and XLSX round-trip.')
