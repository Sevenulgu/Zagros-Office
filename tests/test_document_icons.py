"""Exercise the same three file-type badges in tabs and the saved document list."""
import os
import re
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get('PAPYRA_CHROMIUM'))
    page = browser.new_page(viewport={'width': 1440, 'height': 850})
    page.set_default_timeout(6000)
    page.goto((root / 'build/Papyra.html').as_uri())
    page.evaluate('editorReady')
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    tabs = page.locator('#docTabs')
    drafts = page.locator('#draftList')
    entries = [('Lektionsplan','word','Textdokument'), ('Budget','xlsx','Kalkylblad'), ('Lektionsbilder','pptx','Presentation')]

    def rename(name):
        page.locator('#title').fill(name)
        page.evaluate('saveDraft()')

    def check(entry, scope):
        name, kind, label = entry
        button = scope.get_by_role('button',name=name,exact=True)
        expect(button).to_have_attribute('aria-description', label)
        expect(button).to_have_attribute('title', re.compile(label + ' · '))
        badge = button.locator('.file-kind-icon.kind-' + kind)
        expect(badge).to_be_visible()
        assert badge.locator('path,rect').count()
        width = badge.bounding_box()['width']
        assert 16 <= width <= 24
        return badge.evaluate("n=>[getComputedStyle(n).color, getComputedStyle(n).backgroundColor]")

    def check_all():
        colors = []
        for entry in entries:
            paint = check(entry, tabs)
            assert check(entry, drafts) == paint
            colors.append(tuple(paint))
        assert len(set(colors)) == 3

    rename(entries[0][0])
    for name, kind, _ in entries[1:]:
        page.evaluate('kind=>PapyraSuite.create(kind)', kind)
        rename(name)
    check_all()
    output = root/'build'/'writer-verification'
    output.mkdir(exist_ok=True)
    page.screenshot(path=output/'Filtyper.png')
    page.locator('#draftSearch').fill('Budget')
    expect(drafts.locator('.draft')).to_have_count(1)
    check(entries[1], drafts)
    page.locator('#draftSearch').fill('')
    tabs.get_by_role('button',name='Budget',exact=True).click()
    expect(page.locator('#title')).to_have_value('Budget')
    expect(tabs.get_by_role('button',name='Budget',exact=True)).to_have_attribute('aria-current','page')
    rename('Budget för klassen')
    entries[1] = ('Budget för klassen','xlsx','Kalkylblad')
    check_all()

    # Recreate a 14.4 index, including drafts without filenames. Keep the actual documents intact.
    page.evaluate("""()=>new Promise((ok,fail)=>{
      const t=db.transaction('index','readwrite'), cursor=t.objectStore('index').openCursor();
      cursor.onsuccess=()=>{const c=cursor.result;if(!c)return;const meta=c.value;delete meta.fileKind;c.update(meta);c.continue()};
      t.oncomplete=ok;t.onabort=()=>fail(t.error);
    })""")
    page.reload()
    page.evaluate('editorReady')
    check_all()
    assert sorted(page.evaluate("async()=>(await all()).map(x=>x.fileKind)")) == ['pptx','word','xlsx']
    page.set_viewport_size({'width':530,'height':700})
    for entry in entries:
        check(entry, tabs)
    tabs.get_by_role('button',name='Stäng fliken Lektionsbilder',exact=True).click()
    expect(tabs.get_by_role('button',name='Lektionsbilder',exact=True)).to_have_count(0)
    if not drafts.is_visible():
        page.locator('#nav').click()
    drafts.get_by_role('button',name='Lektionsbilder',exact=True).click()
    expect(page.locator('body')).to_have_attribute('data-office','pptx')
    check(entries[2], tabs)
    assert not errors, errors
    browser.close()

