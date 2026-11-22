"""Exercise the 13.0 catalogs through the editors and reopen their Office exports."""
import json
import math
import os
from pathlib import Path
from tempfile import TemporaryDirectory

from openpyxl import load_workbook
from playwright.sync_api import sync_playwright
from pptx import Presentation

ROOT = Path(__file__).resolve().parents[1]
with TemporaryDirectory() as directory, sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get("PAPYRA_CHROMIUM"))
    page = browser.new_page(viewport={"width": 1500, "height": 950})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(Path(os.environ.get("PAPYRA_HTML", ROOT / "build/Papyra.html")).resolve().as_uri())
    page.evaluate("editorReady")
    result = page.evaluate("""() => [WriterTools13.entries,SlideTools13.entries,OfficeFormulas.entries]
      .map(rows=>[rows.length,new Set(rows.map(r=>r.id||r.name)).size])""")
    assert result == [[100, 100]] * 3, result
    def click(label):
        page.get_by_role("button", name=label, exact=True).filter(visible=True).last.click()
    def choose(term):
        page.get_by_label("Sök i verktygsbiblioteket").fill(term)
        page.locator(".library-list button").first.click()
    click("Granska")
    click("Skrivverktyg")
    choose("Hitta obalanserade parenteser")
    assert "Inga träffar" in page.locator("#dialogBody").inner_text()
    page.locator("#closeDialog").click()
    page.evaluate("""()=>{ed.innerHTML='<p>Avsnitt ...</p>'; Edit.pick(ed.firstChild);}""")
    click("Skrivverktyg")
    choose("Sätt typografiskt ellipstecken")
    assert page.locator("#editor p").first.inner_text() == "Avsnitt …"
    assert page.evaluate("""async()=>{const b=await Word.write(ed,doc.name,doc.layout);
      return (await Word.read(b)).html.includes('Avsnitt …');}""")
    page.evaluate("PapyraSuite.create('xlsx')")
    click("Formler")
    click("Formelbibliotek")
    choose("Median")
    page.get_by_label("Argument", exact=True).fill("2;5;9")
    click("Infoga formel")
    assert page.locator('#suiteGrid td[data-cell="A1"]').inner_text() == "5"
    calc_results = page.evaluate("""async()=>{
      const book=doc.layout.suite, sheet=book.sheets[0], cells={};
      for(let i=1;i<=5;i++){cells['A'+i]={value:i,edited:true};cells['B'+i]={value:2*i,edited:true};}
      OfficeFormulas.entries.forEach((e,i)=>{cells['C'+(i+1)]=SheetCalc.input('='+e.name+'('+e.sample+')');});
      const sh={...sheet,cells},newBook={...book,sheets:[sh]},calc=SheetCalc.engine(newBook);
      const results=OfficeFormulas.entries.map((e,i)=>calc(sh,'C'+(i+1)));
      const bytes=await(await PapyraSuite.exportFile(doc,newBook)).arrayBuffer();
      return [results,Array.from(new Uint8Array(bytes))];}""")
    assert all("error" not in item for item in calc_results[0]), calc_results[0]
    sheet_file = Path(directory) / "prov.xlsx"
    sheet_file.write_bytes(bytes(calc_results[1]))
    ws = load_workbook(sheet_file).active
    assert all(ws[f"C{i}"].data_type == "f" for i in range(1, 101))
    page.evaluate("PapyraSuite.create('pptx')")
    click("Presentationsverktyg")
    choose("Likbent triangel")
    click("Presentationsverktyg")
    choose("Redigera ett objekts alternativtext")
    page.get_by_label("Beskriv objektets innehåll eller syfte").fill("En grön triangel")
    click("Tillämpa")
    click("Presentationsverktyg")
    choose("Rotera objekt till valfri vinkel")
    page.get_by_label("Vinkel i grader").fill("45")
    click("Tillämpa")
    click("Presentationsverktyg")
    choose("Lägg objekt längst bak")
    click("Presentationsverktyg")
    choose("Dölj eller visa bild i bildspelet")
    deck_file = Path(directory) / "prov.pptx"
    deck_file.write_bytes(bytes(page.evaluate("async()=>Array.from(new Uint8Array(await (await PapyraSuite.exportFile()).arrayBuffer()))")))
    slide = Presentation(deck_file).slides[0]
    assert slide._element.get("show") == "0"
    shape = slide.shapes[0]
    assert shape.name == "Likbent triangel" and math.isclose(shape.rotation, 45)
    assert shape._element.xpath(".//p:cNvPr")[0].get("descr") == "En grön triangel"
    page.evaluate("addDoc(makeDoc('Katalogtest'))")
    smoke = page.evaluate((ROOT / "tests/office13-catalog.js").read_text(encoding="utf-8"))
    assert smoke == {"executed": 200, "errors": []}, smoke
    assert not errors, json.dumps(errors, ensure_ascii=False)
    browser.close()
print("Tre kataloger, 300 kommandon och DOCX/XLSX/PPTX kontrollerade.")

