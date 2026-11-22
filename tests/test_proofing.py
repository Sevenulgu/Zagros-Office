"""Regression tests for focus while typing and spelling corrections in rich text."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get("PAPYRA_CHROMIUM"))
    page = browser.new_page(viewport={"width": 1440, "height": 900})
    page.set_default_timeout(6000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto((Path(__file__).resolve().parents[1] / "build/Papyra.html").as_uri())
    page.evaluate("editorReady")
    page.evaluate("""()=>{ed.innerHTML='<p><b>Dokum</b><i>ent</i> och dokument.</p><p><strong>Intre</strong><em>sant</em> idé. Det är intresant.</p>';changed();Edit.pick(ed.firstChild,true);}""")
    page.keyboard.press("Control+f")
    query = page.get_by_label("Sök efter", exact=True)
    for char in "dokument":
        page.keyboard.type(char)
        expect(query).to_be_focused()
    expect(query).to_have_value("dokument")
    expect(page.locator("#findBar .find-status")).to_have_text("Träff 1 av 2")
    page.keyboard.press("Enter")
    expect(query).to_be_focused()
    expect(page.locator("#findBar .find-status")).to_have_text("Träff 2 av 2")
    page.keyboard.press("Shift+Enter")
    expect(page.locator("#findBar .find-status")).to_have_text("Träff 1 av 2")
    page.keyboard.press("Escape")
    expect(page.locator("#dialog")).not_to_be_visible()
    page.keyboard.press("Control+h")
    query = page.get_by_label("Sök efter", exact=True)
    query.fill("dokument")
    page.get_by_label("Ersätt med", exact=True).fill("förslag")
    page.get_by_role("button",name="Ersätt alla",exact=True).click()
    expect(page.locator("#editor p").first).to_have_text("förslag och förslag.")
    page.keyboard.press("Escape")
    page.locator("#undo").click()
    expect(page.locator("#editor p").first).to_have_text("Dokument och dokument.")
    page.keyboard.press("F7")
    expect(page.locator("#dialogTitle")).to_have_text("Stavningskontroll")
    page.get_by_role("button",name="Intressant",exact=True).click()
    expect(page.locator("#editor p").nth(1)).to_have_text("Intressant idé. Det är intresant.")
    expect(page.locator("#editor strong")).to_have_text("Intre")
    expect(page.locator("#editor em")).to_have_text("ssant")
    page.get_by_role("button",name="Hoppa över",exact=True).click()
    expect(page.locator(".dlg-feedback")).to_contain_text("Genomgången")
    page.keyboard.press("Escape")
    # Right-click near the middle of the last word, outside the previous selection.
    xy=page.evaluate("""()=>{const t=ed.lastChild.lastChild,r=document.createRange();r.setStart(t,t.data.indexOf('intresant')+2);r.setEnd(t,t.data.indexOf('intresant')+3);const b=r.getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]}""")
    page.mouse.click(*xy,button="right")
    menu=page.locator("#contextMenu")
    expect(menu.get_by_role("menuitem",name="Kopiera",exact=False).first).to_be_visible()
    menu.get_by_role("menuitem",name="intressant",exact=True).click()
    expect(page.locator("#editor p").nth(1)).to_have_text("Intressant idé. Det är intressant.")
    page.locator("#undo").click()
    expect(page.locator("#editor p").nth(1)).to_have_text("Intressant idé. Det är intresant.")
    # A deliberately unchecked passage is skipped. A personal word survives reopening.
    page.evaluate("""()=>{ed.innerHTML='<p><span spellcheck="false">dokumment</span> ståppar</p>';changed();}""")
    page.keyboard.press("F7")
    expect(page.get_by_role("button",name="stoppar",exact=True)).to_be_visible()
    page.get_by_role("button",name="Lägg till i egen ordlista").click()
    expect(page.locator(".dlg-feedback")).to_contain_text("Genomgången")
    page.keyboard.press("Escape")
    page.keyboard.press("F7")
    expect(page.locator(".dlg-feedback")).to_contain_text("Genomgången")
    page.keyboard.press("Escape")
    # Exercise the same asynchronous messaging contract as the installed host.
    second=browser.new_page()
    second.add_init_script("""window.chrome=window.chrome||{};window.chrome.webview={
      handlers:[],addEventListener(t,h){this.handlers.push(h)},postMessage(msg){
        let [op,id,data]=msg.split('|');if(!['proofcheck','proofsuggest'].includes(op))return;
        const res=op==='proofcheck'?data.split(',').map(x=>decodeURIComponent(x)==='sjuksköterskka'?'1':'0').join(''):encodeURIComponent('sjuksköterska');
        setTimeout(()=>this.handlers.forEach(h=>h({data:'proof|'+id+'|'+res})),25);
      }};""")
    second.goto((Path(__file__).resolve().parents[1]/"build/Papyra.html").as_uri())
    second.evaluate("editorReady")
    second.evaluate("ed.innerHTML='<p>En sjuksköterskka.</p>';changed()")
    second.get_by_role("button",name="Snabbverktyg",exact=True).click()
    second.get_by_role("menuitem",name="Stavningskontroll",exact=True).filter(visible=True).first.click()
    second.get_by_role("button",name="sjuksköterska",exact=True).click()
    expect(second.locator("#editor")).to_have_text("En sjuksköterska.")
    assert not errors, errors
    print("Search retains focus for 8 keystrokes, Enter and Shift+Enter. Review, context correction, formatting, undo and personal dictionary passed.")

