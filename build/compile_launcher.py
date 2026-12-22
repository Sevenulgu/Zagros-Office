"""Build the AnyCPU Windows launcher against .NET Framework 4.8 reference assemblies."""
import gzip
import os
import re
import tempfile
import subprocess
from pathlib import Path

def compile_launcher(base, payload):
    frameworks = Path(os.environ.get('ProgramFiles(x86)', '')) / 'Reference Assemblies/Microsoft/Framework/.NETFramework/v4.8'
    references = Path(os.environ.get('PAPYRA_NET48_REFERENCES', frameworks))
    names = ('mscorlib.dll', 'System.dll', 'System.Core.dll', 'System.Windows.Forms.dll', 'System.Drawing.dll', 'System.Security.dll', 'System.Runtime.Serialization.dll', 'System.Xml.dll')
    for name in names:
        if not (references / name).is_file():
            raise FileNotFoundError(f'Missing {name} in {references}. Set PAPYRA_NET48_REFERENCES to the Windows .NET Framework 4.8 reference directory.')
    default_csc = Path(os.environ.get('SystemRoot', '')) / 'Microsoft.NET/Framework/v4.0.30319/csc.exe'
    command = [os.environ.get('PAPYRA_CSC', str(default_csc)), '-noconfig', '-nostdlib+', '-target:winexe', '-platform:anycpu', '-optimize+']
    command.extend('-r:' + str((references / name).resolve()) for name in names)
    command.extend('-r:' + str(base/'windows/webview2'/name) for name in ['Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll'])
    for arch in ('arm64', 'x64', 'x86'):
        loader = base/'windows/webview2/runtimes'/('win-'+arch)/'native/WebView2Loader.dll'
        command.append('-resource:'+str(loader)+',Papyra.Loader.'+arch)
    command += ['-win32icon:' + str(base/'app/papyra.ico'), '-out:' + str(base/'build/Zagros Office.exe'),
                str(base/'build/Papyra.cs'), str(base/'windows/FileSession.cs'), str(base/'windows/EditorWindow.cs'), str(base/'windows/NativeLoader.cs'), str(base/'windows/ShellIdentity.cs'), str(base/'windows/OfficeUpdates.cs')]
    # The downloadable executable carries exactly the program files it installs.
    with tempfile.TemporaryDirectory() as folder:
        for name, data in payload.items():
            packed = Path(folder) / (name + '.gz')
            packed.write_bytes(gzip.compress(data, mtime=0))
            command.append('-resource:' + str(packed) + ',Papyra.Install.' + name)
        subprocess.run(command, check=True)
    thumbprint = os.environ.get('PAPYRA_SIGN_THUMBPRINT')
    if thumbprint:
        if not re.fullmatch(r'[0-9a-fA-F]{40}', thumbprint):
            raise ValueError('PAPYRA_SIGN_THUMBPRINT must be the signing certificate thumbprint.')
        tool = os.environ.get('PAPYRA_SIGNTOOL', 'signtool.exe')
        exe = str(base/'build/Zagros Office.exe')
        subprocess.run([tool,'sign','/sha1',thumbprint,'/fd','SHA256','/tr',
                        os.environ.get('PAPYRA_TIMESTAMP_URL','http://timestamp.digicert.com'),
                        '/td','SHA256',exe], check=True)
        subprocess.run([tool,'verify','/pa','/all',exe], check=True)
