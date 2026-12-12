"""Generate 100 variants per format and independently verify the edited exports.
Requires playwright, python-docx, openpyxl, python-pptx. No customer data."""
import base64
import io
import os
from pathlib import Path
from docx import Document
from pptx import Presentation
from openpyxl import Workbook,load_workbook
from openpyxl.styles import Font
from playwright.sync_api import sync_playwright

def example(ext,i):
    title=f'Övning {i} – Ålänningars öar'
    if ext=='docx':
        item=Document()
        item.add_heading(title,level=i%3+1)
        item.add_paragraph('Byt ord')
        for k in range(i%6):
            item.add_paragraph('Rad '+str(k)).runs[0].bold=bool(k%2)
        item.sections[0].header.paragraphs[0].text='Sidhuvud'
        item.add_table(1,i%4+1).cell(0,0).text='Kontroll'
    elif ext=='xlsx':
        item=Workbook()
        s=item.active
        s.title='Mått'
        s.append([title,2,'=B1*2'])
        s['A1'].font=Font(bold=True,size=11+i%6)
        for k in range(i%10+1):
            s.append(['Data',k*i])
        if i%2:
            s.merge_cells('D1:E1')
        item.create_sheet('Beräkning')['A1']="='Mått'!B1+1"
    else:
        item=Presentation()
        s=item.slides.add_slide(item.slide_layouts[1])
        s.shapes.title.text=title
        s.placeholders[1].text='Rad\n'*(1+i%4)+'Slut'
        s.notes_slide.notes_text_frame.text='Talarmanus '+str(i)
        if i%2:
            item.slides.add_slide(item.slide_layouts[6])
    data=io.BytesIO()
    item.save(data)
    return base64.b64encode(data.getvalue()).decode()

def check(ext,i,out):
    stream=io.BytesIO(base64.b64decode(out))
    if ext=='docx':
        doc=Document(stream)
        assert doc.paragraphs[1].text=='Ändrad'
        assert doc.sections[0].header.paragraphs[0].text=='Sidhuvud'
        assert doc.tables[0].cell(0,0).text=='Kontroll'
    elif ext=='xlsx':
        wb=load_workbook(stream)
        assert wb.active['B1'].value==1000+i and wb.active['C1'].value=='=B1*2'
        assert wb.active['A1'].font.bold and len(wb.worksheets)==2
        assert bool(wb.active.merged_cells.ranges)==bool(i%2)
        assert load_workbook(stream,data_only=True).active['C1'].value==2*(i+1000)
    else:
        slides=Presentation(stream).slides
        assert len(slides)==1+i%2 and slides[0].shapes.title.text=='Ändrad'
        assert slides[0].notes_slide.notes_text_frame.text=='Talarmanus '+str(i)

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('PAPYRA_CHROMIUM'))
    p=browser.new_page()
    p.goto(Path('build/Papyra.html').resolve().as_uri())
    p.evaluate('editorReady')
    for ext in ['docx','xlsx','pptx']:
        for i in range(int(os.getenv('ZAGROS_COUNT',100))):
            out=p.evaluate("""async ([ext,i,data])=>{
              const src=new Blob([Uint8Array.from(atob(data),c=>c.charCodeAt(0))]);
              let file;
              if(ext==='docx'){
                const d=await Word.read(src),root=node('div');root.innerHTML=d.html;
                const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
                while(walker.nextNode())if(walker.currentNode.data==='Byt ord')walker.currentNode.data='Ändrad';
                file=await PapyraFiles.patchOriginal(src,root,d.layout);
                if(!file)throw Error('Kunde inte bevara Word-originalet');
                if(!(await Word.read(file)).html.includes('Ändrad'))throw Error('DOCX');
              }else{
                const d=makeDoc();await PapyraSuite.importInto(d,src,ext);
                const m=d.layout.suite;
                if(m.sheets)m.sheets[0].cells.B1={value:i+1000,edited:true};
                else Object.assign(m.slides[0].objects[0],{text:'Ändrad',change:{text:true}});
                file=await PapyraSuite.exportFile(d);
                const verify=makeDoc();await PapyraSuite.importInto(verify,file,ext);
                const other=verify.layout.suite;
                if(m.sheets?other.sheets[0].cells.B1.value!==i+1000:other.slides[0].objects[0].text!=='Ändrad')throw Error(ext);
              }
              const reader=new FileReader();
              return new Promise(ok=>{reader.onload=()=>ok(reader.result.split(',')[1]);reader.readAsDataURL(file)});
            }""",[ext,i,example(ext,i)])
            check(ext,i,out)
        print(ext,i+1,'passed',flush=True)
    browser.close()
