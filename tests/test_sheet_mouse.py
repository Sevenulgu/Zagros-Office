"""Exercise the spreadsheet's public mouse, menu and XLSX paths on the release UI."""
import os
from pathlib import Path
from tempfile import TemporaryDirectory

from openpyxl import Workbook, load_workbook
from playwright.sync_api import expect, sync_playwright


with TemporaryDirectory() as folder, sync_playwright() as pw:
    temp = Path(folder)
    wb = Workbook()
    sh = wb.active
    sh.title = 'Mus'
    sh['A1'], sh['A2'] = 2, 4
    sh['B1'] = '=A1+$A$1'
    sh['D1'] = 'Kolumnen anpassas efter hela texten'
    sh.column_dimensions['D'].width = 11
    sh.row_dimensions[7].height = 32
    wb.create_sheet('Översikt')['A1'] = '=Mus!A2'
    wb.save(temp / 'Mus.xlsx')

    browser = pw.chromium.launch(executable_path=os.environ.get('PAPYRA_CHROMIUM'))
    page = browser.new_page(viewport={'width': 1440, 'height': 960})
    page.set_default_timeout(6000)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.add_init_script('window.showSaveFilePicker=undefined;window.showOpenFilePicker=undefined')
    page.goto(Path(os.environ.get('PAPYRA_HTML', 'build/Papyra.html')).resolve().as_uri())
    page.evaluate('editorReady')
    page.locator('#file').set_input_files(temp / 'Mus.xlsx')
    grid = page.locator('#suiteGrid')
    name = page.locator('#cellAddress')
    handle = grid.locator('[data-fill-handle]')
    expect(grid).to_be_visible()

    def cell(key):
        return grid.locator(f'td[data-cell="{key}"]')

    def heading(axis, i):
        return grid.locator(f'th[data-{axis}="{i}"]')

    def point(el):
        box = el.bounding_box()
        return box['x'] + box['width'] / 2, box['y'] + box['height'] / 2

    def drag(start, end, ctrl=False):
        x, y = point(start)
        target = point(end) if not isinstance(end, tuple) else end
        page.mouse.move(x, y)
        if ctrl:
            page.keyboard.down('Control')
        page.mouse.down()
        page.mouse.move(*target, steps=10)
        page.mouse.up()
        if ctrl:
            page.keyboard.up('Control')

    def button(label):
        return page.get_by_role('button', name=label, exact=True).filter(visible=True).last

    def menu(label):
        return page.locator('#contextMenu').get_by_role('menuitem', name=label, exact=True)

    drag(cell('C5'), cell('A2'))
    expect(grid.locator('td.in-range')).to_have_count(12)
    cell('B3').click(button='right')
    expect(name).to_have_value('C5:A2')
    expect(menu('Infoga rader')).to_be_enabled()
    page.keyboard.press('Escape')
    drag(cell('A1'), cell('A2'))
    drag(handle, cell('A4'))
    expect(cell('A3')).to_have_text('6')
    expect(cell('A4')).to_have_text('8')
    drag(cell('A1'), cell('A2'))
    drag(handle, cell('A4'), ctrl=True)
    expect(cell('A3')).to_have_text('2')
    expect(cell('A4')).to_have_text('4')
    cell('B1').click()
    drag(handle, cell('B4'))
    expect(cell('B4')).to_have_text('6')
    cell('B4').click()
    expect(page.locator('#formulaValue')).to_have_value('=A4+$A$1')

    # Continue a drag past the last displayed column, then cancel without editing.
    cell('B4').click()
    cell('J3').scroll_into_view_if_needed()
    start_point = point(cell('J3'))
    right = grid.bounding_box()
    edge = min(right['x'] + right['width'], page.locator('#suiteScroll').evaluate('n=>n.getBoundingClientRect().left+n.clientWidth')) - 4
    page.mouse.move(*start_point)
    page.mouse.down()
    page.mouse.move(edge, start_point[1], steps=6)
    heading("col", 13).wait_for(state="attached")
    page.keyboard.press('Escape')
    page.mouse.up()
    expect(name).to_have_value('B4')
    name.fill('A1')
    name.press('Enter')

    # Multiple columns take the same width, independent of zoom and cell contents.
    drag(heading('col', 1), heading('col', 2))
    grip = heading('col', 2).locator('[data-resize]')
    x, y = point(grip)
    before = cell('B1').bounding_box()['width']
    drag(grip, (x + 31, y))
    for key in ('A1', 'B1'):
        assert abs(cell(key).bounding_box()['width'] - before - 31) <= 2
    old = cell('D1').bounding_box()['width']
    heading('col', 4).locator('[data-resize]').dblclick()
    assert cell('D1').bounding_box()['width'] > old + 50
    grip = heading('row', 1).locator('[data-resize]')
    x, y = point(grip)
    old = cell('A1').bounding_box()['height']
    drag(grip, (x, y + 20))
    assert abs(cell('A1').bounding_box()['height'] - old - 20) <= 2

    # Insert above two selected rows; workbook-wide formulas and dimensions follow.
    drag(heading('row', 2), heading('row', 3))
    heading('row', 2).click(button='right')
    menu('Infoga rader').click()
    expect(page.get_by_label('Antal', exact=True)).to_have_value('2')
    button('Infoga').click()
    expect(cell('A2')).to_have_text('')
    expect(cell('A4')).to_have_text('4')
    page.locator('.suite-ribbon nav').get_by_role('button', name='Infoga', exact=True).click()
    cell('C1').click()
    button('Infoga kolumner').click()
    page.get_by_label('Antal', exact=True).fill('2')
    button('Infoga').click()
    expect(cell('F1')).to_have_text('Kolumnen anpassas efter hela texten')

    drag(cell('A1'), cell('B2'))
    cell('B2').click(button='right')
    menu('Infoga celler').click()
    button('Infoga').click()
    expect(cell('A1')).to_have_text('')
    expect(cell('A3')).to_have_text('2')
    cell('A1').click()
    page.keyboard.press('Control+z')
    expect(cell('A1')).to_have_text('2')
    expect(cell('A3')).to_have_text('')

    page.locator('#suiteHeaderTools').get_by_role('button', name='Inställningar', exact=True).click()
    expect(page.locator('#dialogTitle')).to_have_text('Inställningar för kalkylblad')
    page.get_by_label('Fyllningshandtag', exact=True).select_option('off')
    button('Spara').click()
    expect(handle).to_have_count(0)
    button('Redigering').click()
    cell('B4').click(button='right')
    expect(menu('Infoga rader')).to_be_disabled()
    expect(menu('Kopiera')).to_be_enabled()
    page.keyboard.press('Escape')
    button('Visning').click()
    page.locator('#more').click()
    with page.expect_download() as dl:
        button('Spara som …').click()
    dl.value.save_as(temp / 'Resultat.xlsx')
    saved = load_workbook(temp / 'Resultat.xlsx')
    sh = saved['Mus']
    assert sh['A1'].value == 2 and sh['A4'].value == 4
    assert sh['B6'].value == '=A6+$A$1'
    assert saved['Översikt']['A1'].value == '=Mus!A4'
    assert abs(sh.row_dimensions[1].height - old * .75 - 15) < 2
    assert sh.row_dimensions[9].height == 32
    assert any(d.min <= 6 <= d.max and d.width > 20 for d in sh.column_dimensions.values())
    page.locator('#file').set_input_files(temp / 'Resultat.xlsx')
    expect(page.locator('#title')).to_have_value('Resultat')
    expect(cell('B6')).to_have_text('6')
    assert cell('F1').bounding_box()['width'] > 140
    assert not errors, errors
    print('Mouse ranges, header ranges, fill and series, dimensions, menus, insertion, undo, read-only and XLSX round trip passed.')

