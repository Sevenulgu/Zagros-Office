"""Exercise 300 new tools and edit external ODT/ODS/ODP fixtures via the installed UI's file flow."""
from pathlib import Path
from shutil import copyfile
from tempfile import TemporaryDirectory
from zipfile import ZipFile, ZIP_STORED
from xml.etree import ElementTree as ET
import os
from threading import Thread
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from functools import partial

from odf import draw, office, presentation, table, text, style, teletype
from odf.opendocument import OpenDocumentText, OpenDocumentSpreadsheet, OpenDocumentPresentation, load
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
NS = dict(table="urn:oasis:names:tc:opendocument:xmlns:table:1.0",
          office="urn:oasis:names:tc:opendocument:xmlns:office:1.0",
          text="urn:oasis:names:tc:opendocument:xmlns:text:1.0")
def fixtures(path):
    doc = OpenDocumentText()
    bold = style.Style(name="StrongFixture", family="text")
    bold.addElement(style.TextProperties(fontweight="bold"))
    doc.styles.addElement(bold)
    doc.text.addElement(text.H(outlinelevel=1, text="Källkritik"))
    p = text.P()
    p.addElement(text.Span(stylename=bold, text="Oberoende källa"))
    doc.text.addElement(p)
    doc.save(str(path / "Exempel.odt"))
    sheet = OpenDocumentSpreadsheet()
    sh = table.Table(name="Resor")
    row = table.TableRow()
    for value in (3, 4):
        row.addElement(table.TableCell(valuetype="float", value=value))
    c = table.TableCell(valuetype="float", value=7, formula="of:=[.A1]+[.B1]")
    row.addElement(c)
    sh.addElement(row)
    sh.addElement(table.TableRow(numberrowsrepeated=1000))
    sheet.spreadsheet.addElement(sh)
    sheet.save(str(path / "Budget.ods"))
    deck = OpenDocumentPresentation()
    layout = style.PageLayout(name="pm1")
    layout.addElement(style.PageLayoutProperties(pagewidth="28cm", pageheight="16cm"))
    deck.automaticstyles.addElement(layout)
    master = style.MasterPage(name="Original", pagelayoutname=layout)
    deck.masterstyles.addElement(master)
    for title in ("Före", "Nästa bild"):
        pg = draw.Page(masterpagename=master, name=title)
        frame = draw.Frame(name="Rubrik", width="15cm", height="4cm", x="1cm", y="1cm")
        box = draw.TextBox()
        box.addElement(text.P(text=title))
        frame.addElement(box)
        pg.addElement(frame)
        deck.presentation.addElement(pg)
    deck.save(str(path / "Lektion.odp"))

with TemporaryDirectory() as tmp, sync_playwright() as pw:
    path = Path(tmp)
    fixtures(path)
    browser = pw.chromium.launch(executable_path=os.environ.get("PAPYRA_CHROMIUM"))
    page = browser.new_page(viewport={"width": 1536, "height": 900})
    page.set_default_timeout(5000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.add_init_script("window.showOpenFilePicker=undefined;window.showSaveFilePicker=undefined")
    # Chromium supports writable origin-private files on localhost across Windows policies.
    app_path=Path(os.environ.get("PAPYRA_HTML", ROOT / "build/Papyra.html")).resolve()
    server=ThreadingHTTPServer(("127.0.0.1",0),partial(SimpleHTTPRequestHandler,directory=str(app_path.parent)))
    Thread(target=server.serve_forever,daemon=True).start()
    app_url="http://127.0.0.1:%d/%s"%(server.server_address[1],app_path.name)
    page.goto(app_url)
    page.evaluate("editorReady")
    page.locator('#nav').click()
    def click(name):
        page.get_by_role("button", name=name, exact=True).filter(visible=True).last.click()
    def open_file(name):
        page.locator("#file").set_input_files(path / name)
        try:
            mode={"odt":"word","ods":"xlsx","odp":"pptx"}[name.rsplit(".",1)[1]]
            expect(page.locator("body")).to_have_attribute("data-office",mode)
            expect(page.locator("#title")).to_have_value(Path(name).stem)
            for location in ["#docTabs .active .tab-label", "#draftList .current"]:
                expect(page.locator(location + " .file-kind-icon.kind-" + mode)).to_be_visible()
            page.evaluate("async()=>{while(switching)await new Promise(r=>setTimeout(r,10))}")
        except AssertionError:
            print(page.locator("#dialogBody").text_content(), flush=True)
            raise
    def save_copy(ext):
        with page.expect_download() as dl:
            page.evaluate("PapyraFiles.save(true)")
        assert dl.value.suggested_filename.endswith("." + ext)
        saved = path / ("Redigerad." + ext)
        dl.value.save_as(saved)
        with ZipFile(saved) as z:
            assert z.infolist()[0].filename == "mimetype"
            assert z.infolist()[0].compress_type == ZIP_STORED
            assert z.testzip() is None
        return saved
    counts = page.evaluate("()=>[WriterTools14,Formulas14,SlideTools14].map(c=>[c.entries.length,new Set(c.entries.map(r=>r.name||r.id)).size,new Set(c.entries.map(r=>r.label)).size])")
    assert counts == [[100, 100, 100]] * 3, counts
    page.evaluate("""()=>{for(const entry of WriterTools14.entries){
      ed.innerHTML='<p>Figur 1. Pris SEK 12, t.ex. 3 x 4. Varför?</p><table><tr><th>Tal</th></tr><tr><td>1</td></tr><tr><td>2</td></tr><tr><td>3</td></tr></table>';
      Edit.pick(ed.firstChild);const c=Edit.capture(ed.querySelector('td'),Edit.liveRange());c.cell=ed.querySelector('td');
      entry.run(c);if(dialog.open)dialog.close();
      if(entry.group==='Tabellanalys'&&ed.querySelectorAll('table').length!==2)throw Error(entry.label);
    }}""")
    page.evaluate("""()=>{const base=()=>({bg:'#fff',objects:[PapyraDeck.box(2,'Fråga?|Svar',10,10,30,20),PapyraDeck.box(3,'Figur 1',30,25,20,15)],notes:'Läs frågan.\\nDiskutera.'});
      for(const e of SlideTools14.entries){let sheet=base(),appended=[],pages=[];
        const a={slide:()=>sheet,item:()=>sheet.objects[0],deck:()=>({slides:[sheet,base()]}),index:()=>0,nextId:()=>4,title:s=>s.objects[0].text,patch:v=>Object.assign(sheet.objects[0],v),change:s=>sheet=s,append:os=>appended=os,insertSlides:s=>pages=s};
        e.run(a);if(e.group==='Datagrafik'){dialog.querySelector('button.primary').click();if(appended.length<2||!appended.every(o=>Number.isFinite(o.x)&&Number.isFinite(o.w)))throw Error(e.label);}
        if(dialog.open)dialog.close();
      }}""")
    page.evaluate("""()=>{const sh={name:'Blad',path:'one',cells:{}},book={sheets:[sh]};for(let i=1;i<=5;i++){sh.cells['A'+i]={value:i};sh.cells['B'+i]={value:2*i};}
      for(const e of Formulas14.entries){sh.cells.C1=SheetCalc.input('='+e.name+'('+e.sample+')');const res=SheetCalc.engine(book)(sh,'C1');if(res.error||res.value==null)throw Error(e.name+' '+JSON.stringify(res));}
      const get=f=>{sh.cells.C1=SheetCalc.input(f);return SheetCalc.engine(book)(sh,'C1').value;};
      if(get('=SUMIFS(A1:A5;A1:A5;">1";A1:A5;"<5")')!==9||get('=BASE(31;16)')!=='1F'||get('=BIN2HEX("1010")')!=='A'||get('=COUNTIF(A1:A5;">2")')!==3||get('=IMABS("3+4i")')!==5||Math.abs(get('=PMT(0.05;10;1000)')+129.504574965)>0.001)throw Error('Felaktigt beräkningsresultat');}""")
    click("Snabbverktyg")
    page.get_by_role("menuitem", name="Granska språk", exact=True).click()
    expect(page.locator("#dialogTitle")).to_have_text("Textanalys")
    page.locator("#closeDialog").click()
    open_file("Exempel.odt")
    expect(page.locator("#editor h1")).to_have_text("Källkritik")
    page.locator("#editor h1").click()
    page.keyboard.press("Home")
    page.keyboard.type("Ny ")
    word = save_copy("odt")
    result = load(str(word))
    assert teletype.extractText(result.text.getElementsByType(text.H)[0]) == "Ny Källkritik"
    assert any(s.getAttribute("stylename") == "StrongFixture" for s in result.text.getElementsByType(text.Span))
    open_file("Budget.ods")
    click("Snabbverktyg")
    page.get_by_role("menuitem", name="Ekonomifunktioner", exact=True).click()
    expect(page.locator("#dialogTitle")).to_have_text("Ekonomi")
    page.locator("#closeDialog").click()
    expect(page.locator('#suiteGrid [data-cell="C1"]')).to_have_text("7")
    page.locator('#suiteGrid [data-cell="B1"]').click()
    page.locator("#formulaValue").fill("8")
    page.locator("#formulaValue").press("Enter")
    expect(page.locator('#suiteGrid [data-cell="C1"]')).to_have_text("11")
    page.locator('#suiteGrid [data-cell="B4"]').click()
    page.locator("#formulaValue").fill("=A1+B1")
    page.locator("#formulaValue").press("Enter")
    sheet = save_copy("ods")
    res = load(str(sheet))
    assert res.spreadsheet.getElementsByType(table.Table)[0].getAttribute("name") == "Resor"
    with ZipFile(sheet) as z:
        el = ET.fromstring(z.read("content.xml"))
        cs = el.findall(".//table:table-cell", NS)
        assert any(c.get("{%s}value"%NS["office"]) == "8" for c in cs)
        assert sum(c.get("{%s}formula"%NS["table"]) == "of:=[.A1]+[.B1]" for c in cs) == 2
    open_file("Redigerad.ods")
    expect(page.locator('#suiteGrid [data-cell="B4"]')).to_have_text("11")
    open_file("Lektion.odp")
    click("Snabbverktyg")
    page.get_by_role("menuitem", name="Skapa datagrafik", exact=True).click()
    expect(page.locator("#dialogTitle")).to_have_text("Datagrafik")
    page.locator("#closeDialog").click()
    page.locator(".slide-stage [data-shape]").first.click()
    page.locator("#shapeText").fill("Efter redigering")
    click("Duplicera")
    deck = save_copy("odp")
    result = load(str(deck))
    pages = result.presentation.getElementsByType(draw.Page)
    assert len(pages) == 3
    assert [teletype.extractText(p.getElementsByType(text.P)[0]) for p in pages] == ["Efter redigering","Efter redigering","Nästa bild"]
    open_file("Redigerad.odp")
    expect(page.locator(".slide-stage")).to_contain_text("Efter redigering")
    open_file("Redigerad.odt")
    expect(page.locator("#editor h1")).to_have_text("Ny Källkritik")
    # Exercise Save to an existing file with a real browser filesystem handle.
    page.evaluate("""async()=>{const dir=await navigator.storage.getDirectory();
      const h=await dir.getFileHandle('Original.odt',{create:true}),writer=await h.createWritable();await writer.write(doc.odfSource);await writer.close();
      await PapyraFiles.open(await h.getFile(),{kind:'picker',handle:h});}""")
    page.locator("#editor h1").click()
    page.keyboard.press("End")
    page.keyboard.type("!")
    page.keyboard.press("Control+s")
    expect(page.locator("#saveStatus")).to_contain_text("Sparat")
    direct=page.evaluate("""async()=>{const f=await doc.binding.handle.getFile();const c=await OdfPackage.context(f,'odt');return OdfPackage.all(c.body,'text:h')[0].textContent;}""")
    assert direct == "Ny Källkritik!", direct
    evidence = ROOT / "build" / "odf-verification"
    evidence.mkdir(exist_ok=True)
    for file in (word, sheet, deck):
        copyfile(file, evidence / file.name)
    # New context shows a normal three-file workspace in the design evidence.
    page = browser.new_page(viewport={"width":1536, "height":900})
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(app_url)
    page.evaluate("editorReady")
    page.locator('#nav').click()
    for name,filename in [("Exempel.odt","Skrivprogram"),("Budget.ods","Kalkylblad"),("Lektion.odp","Presentation")]:
        open_file(name)
        page.screenshot(path=str(evidence / (filename + ".png")),clip={"x":0,"y":0,"width":1536,"height":340})
    assert not errors, errors
    print("300 distinct commands executed. ODT, ODS and ODP independently created, edited, saved, parsed and reopened.")

