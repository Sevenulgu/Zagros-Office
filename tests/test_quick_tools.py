"""Check the top row and contextual quick menus, including upgrading an existing profile."""
import os
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get('PAPYRA_CHROMIUM'))
    page = browser.new_page(viewport={'width': 1440, 'height': 850})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.set_default_timeout(6000)
    page.add_init_script("""for(const k of ['writer','sheet','slides']) localStorage.setItem('sr-quick-tools-'+k,'true')""")
    page.goto(Path(os.environ.get('PAPYRA_HTML','build/Papyra.html')).resolve().as_uri())
    page.evaluate('editorReady')
    top = page.locator('.top-actions')
    trigger = page.get_by_role('button', name='Snabbverktyg', exact=True)
    undo = page.locator('#undo')

    def check_top(expected):
        visible = top.locator('.ribbon-meta:visible')
        expect(visible).to_have_count(1)
        expect(visible.get_by_role('switch')).to_be_visible()
        a, b = undo.bounding_box(), visible.bounding_box()
        assert abs((a['y'] + a['height']/2) - (b['y'] + b['height']/2)) <= 2
        assert visible.get_by_role('button').all() and b['x'] >= a['x'] + a['width']
        for label in expected:
            expect(visible.get_by_role('button', name=label, exact=True)).to_be_visible()
        expect(page.locator('.toolwrap .auto-toggle, .suite-ribbon .auto-toggle')).to_have_count(0)

    def check_menu(kind):
        menu = page.locator('#quick-tools-' + kind)
        expect(menu).to_be_hidden()
        expect(trigger).to_have_attribute('aria-expanded', 'false')
        h = page.locator('#docTabs').bounding_box()['height']
        host = page.locator('.suite-ribbon' if kind != 'writer' else '.toolwrap')
        surface = host.bounding_box()
        trigger.focus()
        page.keyboard.press('ArrowDown')
        expect(menu).to_be_visible()
        expect(menu.get_by_role('menuitem').first).to_be_focused()
        assert host.bounding_box() == surface and page.locator('#docTabs').bounding_box()['height'] == h
        page.keyboard.press('End')
        expect(menu.get_by_role('menuitem').last).to_be_focused()
        page.keyboard.press('Escape')
        expect(menu).to_be_hidden()
        expect(trigger).to_be_focused()
        trigger.click()
        expect(menu).to_be_visible()
        trigger.click()
        expect(menu).to_be_hidden()
        return menu

    check_top(['Kommentarer','Dokumentläge','Dela','Min profil','Dölj verktygsfältet'])
    menu = check_menu('writer')
    expect(page.locator('#format #font')).to_be_in_viewport()
    trigger.click()
    assert menu.get_by_role('menuitem').all_text_contents() == ['Bearbeta text','Analysera tabell','Stavningskontroll','Granska språk','Visa dokumentöversikt']
    menu.get_by_role('menuitem',name='Granska språk').click()
    expect(page.locator('#dialogTitle')).to_have_text('Textanalys')
    page.keyboard.press('Escape')
    expect(menu).to_be_hidden()
    page.locator('#tabs [data-tab=insert]').click()
    expect(trigger).to_have_count(0)
    page.locator('#tabs [data-tab=format]').click()
    expect(menu).to_be_hidden()
    for kind, ext, controls in [('sheet','xlsx',['Kommentarer','Senaste ändringar','Redigering','Dela','Lokal profil','Fäll ihop menyfält']),
                                ('slides','pptx',['Starta bildspel','Dela','Fäll ihop menyfält'])]:
        page.evaluate("ext=>PapyraSuite.create(ext,true)", ext)
        check_top(controls)
        menu = check_menu(kind)
        trigger.click()
        page.locator('#title').click()
        expect(menu).to_be_hidden()
        page.keyboard.press('Control+F1')
        expect(trigger).to_have_count(0)
        expect(top.get_by_role('button',name='Visa menyfält')).to_be_visible()
        page.keyboard.press('Control+F1')
        expect(menu).to_be_hidden()
    page.set_viewport_size({'width': 530, 'height': 650})
    expect(trigger).to_be_in_viewport()
    trigger.click()
    expect(menu.get_by_role('menuitem').last).to_be_in_viewport()
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1')
    page.evaluate('saveDraft()')
    page.reload()
    page.evaluate('editorReady')
    expect(menu).to_be_hidden()
    page.get_by_role('navigation',name='Öppna dokument').get_by_role('button',name='Namnlöst dokument',exact=True).click()
    check_top(['Min profil','Dokumentläge'])
    expect(page.locator('#quick-tools-writer')).to_be_hidden()
    assert not errors, errors
    browser.close()

