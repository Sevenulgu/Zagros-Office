"""Exercise Writer's visible ribbon, native text selection and both table entry points."""
from pathlib import Path
import os

from playwright.sync_api import expect, sync_playwright


root = Path(__file__).resolve().parents[1]
proof = root / 'build' / 'writer-verification'
proof.mkdir(exist_ok=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get('PAPYRA_CHROMIUM'))
    page = browser.new_page(viewport={'width': 1440, 'height': 900})
    page.set_default_timeout(5000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto((root / 'build' / 'Papyra.html').as_uri())
    page.evaluate('editorReady')
    editor = page.locator('#editor')
    ribbon = page.locator('#format')
    for name in ['Urklipp', 'Tecken', 'Stycke', 'Formatmallar', 'Redigera', 'Skrivstöd']:
        expect(ribbon.get_by_role('group', name=name, exact=True)).to_be_in_viewport()
    expect(ribbon.locator('#font')).to_be_visible()
    expect(ribbon.locator('[data-cmd=justifyCenter]')).to_be_visible()
    expect(page.locator('#quick-tools-writer')).to_be_hidden()
    page.evaluate("""()=>{ed.innerHTML='<p>Första raden har text.</p><p>Andra raden fortsätter.</p>';changed();Edit.pick(ed.firstChild,true)}""")
    first, second = editor.locator('p').all()

    def at(paragraph, index):
        return paragraph.evaluate("""(p,i)=>{const r=document.createRange();r.setStart(p.firstChild,i);
            r.collapse(true);const b=r.getBoundingClientRect();return [b.x,b.y+b.height/2]}""", index)

    def drag(start, end):
        page.mouse.move(*start)
        page.mouse.down()
        page.mouse.move(*end, steps=14)
        page.mouse.up()

    selected = 'getSelection().toString()'
    a, b = at(first, 3), at(second, 5)
    for start, end in [(a, b), (b, a)]:
        drag(start, end)
        value = page.evaluate(selected)
        assert value.startswith('sta raden har text.') and value.endswith('Andra'), (value, start, end, page.evaluate("(points)=>points.map(([x,y])=>[document.elementFromPoint(x,y)?.outerHTML.slice(0,140), document.caretRangeFromPoint(x,y)?.startOffset])", [start,end]))
    left, y = at(first, 0)
    margin = [left - 12, y]
    assert page.evaluate('([x,y])=>document.elementFromPoint(x,y).id', margin) == 'paper'
    drag(margin, at(first, 6))
    assert page.evaluate(selected) == 'Första'
    drag(at(first, 6), margin)
    assert page.evaluate(selected) == 'Första'
    page.mouse.dblclick(*at(first, 2))
    assert page.evaluate(selected).strip() == 'Första'
    page.mouse.click(*at(first, 2), click_count=3)
    assert page.evaluate(selected).strip() == 'Första raden har text.'
    page.mouse.click(*at(second, 0))
    page.keyboard.down('Shift')
    page.mouse.click(*at(second, 5))
    page.keyboard.up('Shift')
    assert page.evaluate(selected) == 'Andra'
    ribbon.locator('[data-cmd=bold]').click()
    assert page.evaluate("document.queryCommandState('bold')") and page.evaluate(selected) == 'Andra'
    page.screenshot(path=proof / 'Start-i-skrivprogrammet.png')
    page.keyboard.press('ArrowRight')
    ribbon.get_by_role('button', name='Infoga tabell', exact=True).click()
    picker = page.get_by_role('group', name='Välj tabellstorlek')
    cell = picker.get_by_role('button', name='3 kolumner, 2 rader', exact=True)
    cell.hover()
    expect(picker.locator('.chosen')).to_have_count(6)
    expect(page.get_by_label('Rader', exact=True)).to_have_value('2')
    expect(page.get_by_label('Kolumner', exact=True)).to_have_value('3')
    page.screenshot(path=proof / 'Valj-tabellstorlek.png')
    cell.click()
    table = editor.locator('table').first
    expect(table.locator('tr')).to_have_count(2)
    expect(table.locator('th')).to_have_count(3)
    assert page.evaluate("ed.querySelector('th').contains(getSelection().focusNode)")
    page.keyboard.type('Rubrik')
    expect(table.locator('th').first).to_have_text('Rubrik')
    page.evaluate("Edit.pick(ed.lastElementChild,true)")
    page.locator('#tabs [data-tab=insert]').click()
    page.locator('#table').click()
    page.get_by_label('Rader', exact=True).fill('0')
    page.get_by_label('Kolumner', exact=True).fill('4')
    submit = page.get_by_role('dialog').get_by_role('button', name='Infoga', exact=True)
    submit.click()
    expect(page.get_by_role('dialog')).to_be_visible()
    page.get_by_label('Rader', exact=True).fill('8')
    page.get_by_label('Använd första raden som rubrikrad').uncheck()
    submit.click()
    second_table = editor.locator('table').nth(1)
    expect(second_table.locator('td')).to_have_count(32)
    expect(second_table.locator('th')).to_have_count(0)
    page.locator('#undo').click()
    expect(editor.locator('table')).to_have_count(1)
    expect(table.locator('th').first).to_have_text('Rubrik')
    page.locator('#tabs [data-tab=format]').click()
    for width in [720, 400]:
        page.set_viewport_size({'width': width, 'height': 650})
        for name in ['Urklipp', 'Tecken', 'Stycke']:
            group = ribbon.get_by_role('group', name=name, exact=True)
            expect(group).to_be_visible()
            assert group.locator('button').first.is_visible()
        assert ribbon.evaluate('n=>n.scrollWidth<=n.clientWidth+2')
    assert not errors, errors
    browser.close()
    print('Writer mouse gestures, formatting, inline groups, table grid, manual dimensions and undo passed.')

