from pathlib import Path
from PIL import Image, ImageDraw
import shutil, zipfile, os, base64, re, hashlib, html, json, subprocess
base=Path(__file__).resolve().parents[1]
app=base/'app'
version=re.search(r"version:\s*'(\d+\.\d+(?:\.\d+)?)'", (app/'release.js').read_text()).group(1)
publisher=re.search(r"publisher:\s*'([^']+)'", (app/'release.js').read_text()).group(1)
assembly_version='.'.join((version.split('.')+['0','0'])[:4])
# Render Windows icon sizes from the same vector shapes used by the editor.
from xml.etree import ElementTree as ET
logo=ET.parse(app/'papyra-mark.svg').getroot()
scale=4
im=Image.new('RGBA',(256*scale,256*scale))
pen=ImageDraw.Draw(im)
for shape in logo:
    attr=shape.attrib
    if shape.tag.endswith('rect'):
        x,y,w,h,r=[int(attr[k]) for k in ('x','y','width','height','rx')]
        pen.rounded_rectangle((x*scale,y*scale,(x+w)*scale-1,(y+h)*scale-1),radius=r*scale,fill=attr['fill'])
    else:
        points=[tuple(int(n)*scale for n in pair.split(',')) for pair in attr['points'].split()]
        pen.polygon(points,fill=attr['fill'])
im.resize((384,384),Image.Resampling.LANCZOS).save(app/'papyra-mark.png')
sizes=[(s,s) for s in (16,20,24,28,32,36,40,48,56,64,72,80,96,128,256)]
im.resize((256,256),Image.Resampling.LANCZOS).save(app/'papyra.ico',sizes=sizes)
source=(app/'index.html').read_text()
scripts=[]
for path in re.findall(r'<script defer src="([^"]+)"></script>', source):
    script=(app/path).read_text().replace('</script','<\\/script')
    if path=='suite-xml.js':
        for ext in ('pptx','xlsx'):
            data=(app/'templates'/('blank.'+ext)).read_bytes()
            script=script.replace('__PAPYRA_'+ext.upper()+'__',base64.b64encode(data).decode('ascii'))
    scripts.append(script)
hashes=' '.join("'sha256-"+base64.b64encode(hashlib.sha256(script.encode()).digest()).decode()+"'" for script in scripts)
source=source.replace('src="papyra-mark.svg"','src="data:image/svg+xml;base64,'+base64.b64encode((app/'papyra-mark.svg').read_bytes()).decode()+'"')
source=re.sub(r'<script defer src="[^"]+"></script>','',source)
source=source.replace("script-src 'self'",'script-src '+hashes).replace("img-src 'self' data: blob:",'img-src data: blob:')
source=source.replace('href="papyra.ico"','href="data:image/x-icon;base64,'+base64.b64encode((app/'papyra.ico').read_bytes()).decode()+'"')
for stylesheet in ['style.css','studio-shell.css']:
    source=source.replace(f'<link rel="stylesheet" href="{stylesheet}">','<style>'+(app/stylesheet).read_text()+'</style>')
source=source.replace('</body>',''.join('<script>'+script+'</script>' for script in scripts)+'</body>')
(base/'build'/'Papyra.html').write_text(source)
readme="""Zagros Office __VERSION__ för Windows
Utgivare: __PUBLISHER__

Stäng tidigare versioner av Zagros Office. Extrahera installationspaketet och öppna
Zagros-Office-__VERSION__-Installera.exe. Programmet använder Windows WebView2.
Efter en uppdatering finns dina lokala utkast kvar i Mina dokument. Den äldre
Windows-profilen och filkopplingarnas interna identifierare används även nu.

PRODUKTIVITETSVERKTYG
Textdokument: Granska → Produktivitetsverktyg.
Kalkylblad: Data → Produktivitetsverktyg.
Presentationer: Start → Produktivitetsverktyg.
Skriv, Kalkyl och Presentera har vardera 600 produktivitetsverktyg. Välj Produktivitetsverktyg och Nytt i 19.0. Den bifogade guiden beskriver arbetsgången.
Stjärnmärk ett verktyg för att spara det som favorit.
Sök på ett verktyg eller välj en kategori. Verktyg för text och kalkylblad
utgår från markeringen. Grafik som skapas i en presentation kan redigeras.

Öppna och spara DOCX, TXT, XLSX, PPTX, ODT, ODS och ODP. Avancerade externa
dokument kan innehålla funktioner som programmet inte kan återskapa fullt ut.
"""
(base/'build'/'Las-mig.txt').write_text(readme.replace('__VERSION__',version).replace('__PUBLISHER__',publisher),encoding='utf-8-sig')
def batch(filename,contents):
    (base/'build'/filename).write_bytes((contents.strip().replace('\n','\r\n')+'\r\n').encode('ascii'))
for name in ['Installera.cmd','Avinstallera.cmd','Kontrollera-standardappar.cmd','Kontrollera-start.cmd']:
    batch(name,(base/'windows'/name).read_text())
carrier=(base/'windows'/'carrier.js').read_text().strip()
from json import dumps
cs=(base/'windows'/'Skrivrum.cs').read_text().replace('"__CARRIER_CODE__"',dumps(carrier)).replace('__ASSEMBLY_VERSION__',assembly_version).replace('__DISPLAY_VERSION__',version).replace('__PUBLISHER__',publisher)
(base/'build'/'Papyra.cs').write_text(cs,encoding='utf-8-sig')
feature_version='.'.join(version.split('.')[:2])
guide=(base/'docs'/f'Nyheter-{feature_version}.md').read_text(encoding='utf-8')
guide=re.sub(r'^#+ ', '', guide, flags=re.M).replace('**','')
(base/'build'/'Nya-funktioner.txt').write_bytes(guide.replace('\n','\r\n').encode('utf-8-sig'))
# Compile against the Windows target contract before packaging. A Mono runtime
# assembly can expose more overloads than the .NET Framework installed on Windows.
from compile_launcher import compile_launcher
sdk=base/'windows'/'webview2'
licenses='JSZip\n'+(app/'vendor'/'jszip-LICENSE.txt').read_text()+'\n\nLucide\n'+(app/'vendor'/'lucide-LICENSE.txt').read_text()+'\n\nMicrosoft WebView2 SDK\n'+(sdk/'LICENSE.txt').read_text()+'\n'+(sdk/'NOTICE.txt').read_text()
payload={
    'Zagros Office.html': (base/'build/Papyra.html').read_bytes(),
    'Zagros Office.exe.config': (base/'windows/Papyra.exe.config').read_bytes(),
    'Zagros Office.ico': (app/'papyra.ico').read_bytes(),
    'Avinstallera.cmd': (base/'build/Avinstallera.cmd').read_bytes(),
    'Licenser.txt': licenses.encode(),
}
for dll in ('Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll'):
    payload[dll]=(sdk/dll).read_bytes()
compile_launcher(base,payload)
(base/'out').mkdir(exist_ok=True)
setup=base/'out'/f'Zagros-Office-{version}-Installera.exe'
shutil.copyfile(base/'build/Zagros Office.exe',setup)
dest=base/'out'/f'Zagros-Office-{version}-Windows.zip'
with zipfile.ZipFile(dest,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=9) as z:
    z.write(setup,setup.name)
    z.write(base/'build/Las-mig.txt','Las-mig.txt')
    z.write(base/'build/Nya-funktioner.txt','Nya-funktioner.txt')
for artifact in (setup,dest):
    print(artifact,artifact.stat().st_size,hashlib.sha256(artifact.read_bytes()).hexdigest())
