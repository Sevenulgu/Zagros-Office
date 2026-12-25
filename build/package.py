from pathlib import Path
import shutil, zipfile, os, re, hashlib
from build_html import build_html
base=Path(__file__).resolve().parents[1]
app=base/'app'
version=re.search(r"version:\s*'(\d+\.\d+(?:\.\d+)?)'", (app/'release.js').read_text()).group(1)
publisher=re.search(r"publisher:\s*'([^']+)'", (app/'release.js').read_text()).group(1)
assembly_version='.'.join((version.split('.')+['0','0'])[:4])
build_html(base, force_icons=True)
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
Skriv, Kalkyl och Presentera har vardera 600 produktivitetsverktyg. Tryck Ctrl+K och välj Verktyg för att söka. Den bifogade guiden beskriver arbetsgången.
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
cs=(base/'windows'/'Skrivrum.cs').read_text().replace('"__CARRIER_CODE__"',dumps(carrier)).replace('__ASSEMBLY_VERSION__',assembly_version).replace('__DISPLAY_VERSION__',version).replace('__PUBLISHER__',publisher).replace('__EDITOR_SHA256__',hashlib.sha256((base/'build/Papyra.html').read_bytes()).hexdigest())
(base/'build'/'Papyra.cs').write_text(cs,encoding='utf-8-sig')
feature_version='.'.join(version.split('.')[:2])
guide_path=base/'docs'/f'Nyheter-{feature_version}.md'
if not guide_path.exists():
    guides=sorted((base/'docs').glob('Nyheter-*.md'),key=lambda p:[int(x) for x in re.findall(r'\d+',p.stem)])
    guide_path=guides[-1]
guide=guide_path.read_text(encoding='utf-8')
guide=re.sub(r'^#+ ', '', guide, flags=re.M).replace('**','')
(base/'build'/'Nya-funktioner.txt').write_bytes(guide.replace('\n','\r\n').encode('utf-8-sig'))
# Compile against the Windows target contract before packaging. A Mono runtime
# assembly can expose more overloads than the .NET Framework installed on Windows.
from compile_launcher import compile_launcher
sdk=base/'windows'/'webview2'
licenses='Formula.js\n'+(app/'vendor'/'formula-LICENSE.txt').read_text(encoding='utf-8')+'\n\nJSZip\n'+(app/'vendor'/'jszip-LICENSE.txt').read_text()+'\n\nLucide\n'+(app/'vendor'/'lucide-LICENSE.txt').read_text()+'\n\nMicrosoft WebView2 SDK\n'+(sdk/'LICENSE.txt').read_text()+'\n'+(sdk/'NOTICE.txt').read_text()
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
