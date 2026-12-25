from docx import Document
from pptx import Presentation
from openpyxl import load_workbook
import zipfile,xml.etree.ElementTree as ET
for lang in ['sv','da']:
  for i in range(12):
    for file in [f'build/{lang}word{i}.docx',f'build/{lang}xlsx{i}.xlsx',f'build/{lang}pptx{i}.pptx']:
        with zipfile.ZipFile(file) as z:
            assert not z.testzip()
            for f in z.namelist():
                if f.endswith(('.xml','.rels')):
                    ET.fromstring(z.read(f))
                    assert b':valg=' not in z.read(f)
    d=Document(f'build/{lang}word{i}.docx')
    assert len(d.tables)>=1 and len(d.tables[-1].rows)>=4
    w=load_workbook(f'build/{lang}xlsx{i}.xlsx').active
    assert w['E10'].data_type=='f' and len(w.merged_cells.ranges)==2
    p=Presentation(f'build/{lang}pptx{i}.pptx')
    assert len(p.slides)==4
    assert all(len(s.shapes)>=5 and s.has_notes_slide and s.notes_slide.notes_text_frame.text for s in p.slides)
    print(i, d.paragraphs[0].text,len(d.tables[0].rows),w['A1'].value,w['E10'].value, p.slides[0].shapes[0].text)
