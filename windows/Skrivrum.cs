using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.IO.Pipes;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: AssemblyCompany("__PUBLISHER__")]
[assembly: AssemblyTitle("Zagros Office")]
[assembly: AssemblyProduct("Zagros Office")]
[assembly: AssemblyDescription("Texter, presentationer och kalkylblad med lärarverktyg")]
[assembly: AssemblyVersion("__ASSEMBLY_VERSION__")]
[assembly: AssemblyFileVersion("__ASSEMBLY_VERSION__")]

internal static class Skrivrum {
    const string App = "Zagros Office";
    const string Classes = @"Software\Classes\";
    const string Capabilities = @"Software\Skrivrum\Capabilities";
    const string Registered = @"Software\RegisteredApplications";
    const string UninstallKey = @"Software\Microsoft\Windows\CurrentVersion\Uninstall\SkrivrumEditor";
    const string AppKey = @"Applications\Zagros Office.exe";
    const string Settings = "ms-settings:defaultapps?registeredAppUser=Zagros%20Office";
    static readonly string Local = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
    static readonly string Dest = Path.Combine(Local, "Programs", "Zagros Office");
    static readonly string InstalledExe = Path.Combine(Dest, "Zagros Office.exe");
    static readonly string LegacyFolder = Path.Combine(Local, "Programs", "Skrivrum");
    static readonly string Inbox = Path.Combine(Dest, "Inkorg");
    static readonly string Menu = Environment.GetFolderPath(Environment.SpecialFolder.Programs);
    static readonly string[] Types = {".docx", ".txt", ".pptx", ".xlsx", ".odt", ".ods", ".odp"};
    static readonly string[] Files = {"Zagros Office.exe.config", "Zagros Office.html", "Zagros Office.ico", "Licenser.txt", "Avinstallera.cmd", "Microsoft.Web.WebView2.Core.dll", "Microsoft.Web.WebView2.WinForms.dll"};

    static string Prog(string ext) { if (ext == ".odt" || ext == ".ods" || ext == ".odp") return "Papyra.OpenDocument." + ext.Substring(1); return "Skrivrum" + (ext == ".docx" ? ".WordDocument" : ext == ".xlsx" ? ".Workbook" : ext == ".pptx" ? ".Presentation" : ".TextDocument"); }
    static string Q(string value) { return "\"" + value + "\""; }
    static string Hex(byte[] data) { return BitConverter.ToString(data).Replace("-","").ToLowerInvariant(); }
    static string InstancePipeName() {
        using (SHA256 sha = SHA256.Create()) {
            return "ZagrosOffice.Instance." + Hex(sha.ComputeHash(Encoding.UTF8.GetBytes(Environment.UserDomainName + "\\" + Environment.UserName))).Substring(0, 24);
        }
    }
    static bool ForwardToRunningInstance(string[] files) {
        try {
            using (var client = new NamedPipeClientStream(".", InstancePipeName(), PipeDirection.Out, PipeOptions.None)) {
                client.Connect(350);
                using (var writer = new StreamWriter(client, new UTF8Encoding(false))) {
                    if (files == null || files.Length == 0) writer.WriteLine("");
                    else foreach (string f in files) writer.WriteLine(f ?? "");
                    writer.Flush();
                }
                return true;
            }
        } catch (TimeoutException) { return false; }
          catch (IOException) { return false; }
          catch (UnauthorizedAccessException) { return false; }
    }
    [DllImport("shell32.dll")] static extern void SHChangeNotify(int eventID, uint flags, IntPtr item1, IntPtr item2);
    [DllImport("Shlwapi.dll", CharSet=CharSet.Unicode)] static extern uint AssocQueryString(uint flags, uint query, string ext, string verb, StringBuilder output, ref uint length);
    static string GetDefault(string ext) {
        uint size=0;
        AssocQueryString(0, 2, ext, "open", null, ref size);
        if(size==0 || size>32768)return "";
        StringBuilder result=new StringBuilder((int)size);
        return AssocQueryString(0, 2, ext, "open", result, ref size)==0 ? result.ToString() : "";
    }
    static void Set(string path, string name, string value) {
        using (RegistryKey k=Registry.CurrentUser.CreateSubKey(path)) { k.SetValue(name,value,RegistryValueKind.String); }
    }
    static string Read(string path,string name) {
        using(RegistryKey k=Registry.CurrentUser.OpenSubKey(path)){return k==null?"":Convert.ToString(k.GetValue(name,""));}
    }
    static void RemoveValue(string path,string name) {using(RegistryKey k=Registry.CurrentUser.OpenSubKey(path,true)){if(k!=null)k.DeleteValue(name,false);}}
    static void DeleteKey(string path) {Registry.CurrentUser.DeleteSubKeyTree(path,false);}
    [System.Runtime.CompilerServices.MethodImpl(System.Runtime.CompilerServices.MethodImplOptions.NoInlining)]
    static void Launch(string[] files) {
        if (ForwardToRunningInstance(files)) return;
        ShellIdentity.SetProcess();
        Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);
        VerifyEditor(Dest);
        EditorWindow.ConfigureLoader(Dest);
        string first = (files != null && files.Length > 0) ? files[0] : "";
        bool stopPipe = false;
        string pipeName = InstancePipeName();
        using (var editor = new EditorWindow(Dest, Path.Combine(Local, @"Skrivrum\Webbprofil"), first)) {
            if (files != null && files.Length > 1) {
                string[] extra = new string[files.Length - 1];
                Array.Copy(files, 1, extra, 0, extra.Length);
                editor.QueueExternalFiles(extra);
            }
            var listener = new Thread(() => {
                while (!stopPipe) {
                    try {
                        using (var server = new NamedPipeServerStream(pipeName, PipeDirection.In, 1, PipeTransmissionMode.Byte, PipeOptions.Asynchronous)) {
                            var ar = server.BeginWaitForConnection(null, null);
                            while (!ar.IsCompleted && !stopPipe) ar.AsyncWaitHandle.WaitOne(200);
                            if (stopPipe) break;
                            server.EndWaitForConnection(ar);
                            using (var reader = new StreamReader(server, Encoding.UTF8)) {
                                string line;
                                while ((line = reader.ReadLine()) != null) editor.OpenExternalFile(line);
                            }
                        }
                    } catch (IOException) {} catch (ObjectDisposedException) { break; } catch (UnauthorizedAccessException) { break; }
                }
            });
            listener.IsBackground = true;
            listener.Start();
            OfficeUpdates.Start();
            try { Application.Run(editor); } finally { stopPipe = true; }
            OfficeUpdates.OnExit();
        }
    }
    [System.Runtime.CompilerServices.MethodImpl(System.Runtime.CompilerServices.MethodImplOptions.NoInlining)]
    static void CheckStartup(){MessageBox.Show(EditorWindow.StartupReport(Dest),Skrivrum.Ui("Zagros Offices startkontroll","Startkontrol af Zagros Office"),MessageBoxButtons.OK,MessageBoxIcon.Information);}
    static void OpenSettings(){Process.Start(new ProcessStartInfo(Settings){UseShellExecute=true});}
    static bool Yes(string s){return MessageBox.Show(s,App,MessageBoxButtons.YesNo,MessageBoxIcon.Question)==DialogResult.Yes;}
    static void Shortcut(string name,string args){
        Type type=Type.GetTypeFromProgID("WScript.Shell",true);
        object shell=Activator.CreateInstance(type),link=null;
        try{string path=Path.Combine(Menu,name+".lnk");link=type.InvokeMember("CreateShortcut",BindingFlags.InvokeMethod,null,shell,new object[]{path});
            Type l=link.GetType();
            foreach(var kv in new Dictionary<string,string>{{"TargetPath",InstalledExe},{"Arguments",args},{"IconLocation",Path.Combine(Dest,"Zagros Office.ico")+",0"},{"WorkingDirectory",Dest},{"Description",name}})l.InvokeMember(kv.Key,BindingFlags.SetProperty,null,link,new object[]{kv.Value});
            l.InvokeMember("Save",BindingFlags.InvokeMethod,null,link,null);
            if(name==App)ShellIdentity.StampShortcut(path);
        }finally{if(link!=null)Marshal.FinalReleaseComObject(link);Marshal.FinalReleaseComObject(shell);}
    }
    static void Register() {
        string icon=Q(Path.Combine(Dest,"Zagros Office.ico"))+",0",command=Q(InstalledExe)+" \"%1\"";
        Set(Capabilities,"ApplicationName",App);Set(Capabilities,"ApplicationDescription",Skrivrum.Ui("Redigerare för dokument, presentationer och kalkylblad","Redigeringsværktøjer til dokumenter, præsentationer og regneark"));Set(Capabilities,"ApplicationIcon",icon);
        Set(Classes+AppKey,"FriendlyAppName",App);Set(Classes+AppKey+@"\shell\open\command","",command);
        foreach(string ext in Types){
            string id=Prog(ext),root=Classes+id;
            Set(root,"",ext==".odt"||ext==".ods"||ext==".odp"?"OpenDocument i Zagros Office":ext==".docx"?"Word-dokument i Zagros Office":ext==".xlsx"?"Kalkylblad i Zagros Office":ext==".pptx"?"Presentation i Zagros Office":"Textdokument i Zagros Office");
            Set(root+@"\Application","ApplicationName",App);Set(root+@"\Application","ApplicationIcon",icon);
            Set(root+@"\DefaultIcon","",icon);Set(root+@"\shell","","open");Set(root+@"\shell\open\command","",command);
            Set(Capabilities+@"\FileAssociations",ext,id);Set(Classes+AppKey+@"\SupportedTypes",ext,"");
            using(RegistryKey k=Registry.CurrentUser.CreateSubKey(Classes+ext+@"\OpenWithProgids"))k.SetValue(id,new byte[0],RegistryValueKind.None);
        }
        Set(Classes+"zagros-office-open","",Skrivrum.Ui("URL:Zagros Office – öppna dokument","URL:Zagros Office – åbn dokumenter"));
        Set(Classes+"zagros-office-open","URL Protocol","");
        Set(Classes+@"zagros-office-open\shell\open\command","",Q(InstalledExe)+" --valj-fil");
        if(Read(Classes+"papyra-open","").StartsWith("URL:",StringComparison.OrdinalIgnoreCase))Set(Classes+@"papyra-open\shell\open\command","",Q(InstalledExe)+" --valj-fil");
        Set(Registered,App,Capabilities);
        Set(UninstallKey,"Publisher","__PUBLISHER__");Set(UninstallKey,"DisplayName",App);Set(UninstallKey,"DisplayVersion","__DISPLAY_VERSION__");Set(UninstallKey,"DisplayIcon",icon);
        Set(UninstallKey,"InstallLocation",Dest);Set(UninstallKey,"UninstallString",Q(Path.Combine(Environment.SystemDirectory,"cmd.exe"))+" /d /c "+Q(Q(Path.Combine(Dest,"Avinstallera.cmd"))));
        SHChangeNotify(0x08000000,0,IntPtr.Zero,IntPtr.Zero);
        foreach(string ext in Types)if(Read(Registered,App)!=Capabilities||Read(Capabilities+@"\FileAssociations",ext)!=Prog(ext)||Read(Classes+Prog(ext)+@"\shell\open\command","")!=command||!File.Exists(InstalledExe))throw new IOException(Skrivrum.Ui("Windows kunde inte verifiera registreringen för ","Windows kunne ikke bekræfte registreringen af ")+ext+".");
    }
    static void StageFile(string name, string stage, string destination) {
        if(name==NativeLoader.Name){File.Copy(NativeLoader.ForInstall(stage),destination);return;}
        if(name=="Zagros Office.exe"||name=="Skrivrum.exe"){
            File.Copy(Assembly.GetExecutingAssembly().Location,destination);return;
        }
        using(var resource=Assembly.GetExecutingAssembly().GetManifestResourceStream("Papyra.Install."+name)){
            if(resource==null)throw new InvalidDataException(Skrivrum.Ui("Installationsfilen saknar ","Installationsfilen mangler ")+name+Skrivrum.Ui(". Hämta Zagros Office på nytt.",". Hent Zagros Office igen."));
            using(var data=new GZipStream(resource,CompressionMode.Decompress))
            using(var output=new FileStream(destination,FileMode.CreateNew,FileAccess.Write,FileShare.None)){
                data.CopyTo(output);output.Flush(true);
            }
        }
    }
    // Do not load an incomplete or modified editor, even after an interrupted upgrade.
    static void VerifyEditor(string folder) {
        string path=Path.Combine(folder,"Zagros Office.html");
        if(File.Exists(path)) {
            using(var file=File.OpenRead(path))
            using(var sha=SHA256.Create())
                if(String.Equals(Hex(sha.ComputeHash(file)),"__EDITOR_SHA256__",StringComparison.OrdinalIgnoreCase))return;
        }
        throw new InvalidDataException(Ui("Redigerarfilen saknas eller har ändrats. Kontrollera Skyddshistorik i Windows-säkerhet innan du fortsätter.","Editorfilen mangler eller er ændret. Tjek Beskyttelsesoversigt i Windows Sikkerhed, før du fortsætter."));
    }
    static string FailureMessage(Exception ex) {
        int code=ex.HResult & 65535;
        if(code!=225 && code!=226)return ex.Message;
        return Ui("Windows blockerade en programfil. Låt den ligga i karantän. Öppna Windows-säkerhet → Virus- och hotskydd → Skyddshistorik och kontrollera hotnamn och filnamn.",
                  "Windows blokerede en programfil. Lad den blive i karantæne. Åbn Windows Sikkerhed → Virus- og trusselsbeskyttelse → Beskyttelsesoversigt, og tjek truslens navn og filnavnet.");
    }
    static void InstallFiles(string target) {
        Directory.CreateDirectory(target);
        string stage=Path.Combine(target,".install-"+Guid.NewGuid().ToString("N"));
        var files=new List<string>(Files);files.Add(NativeLoader.Name);files.Add("Zagros Office.exe");
        if(File.Exists(Path.Combine(target,"Skrivrum.exe")))files.Add("Skrivrum.exe");
        var previous=new List<bool>();bool cleanup=true;
        Directory.CreateDirectory(stage);
        try {
            for(int i=0;i<files.Count;i++){
                StageFile(files[i],stage,Path.Combine(stage,files[i]));
            }
            VerifyEditor(stage);
            for(int i=0;i<files.Count;i++){
                string to=Path.Combine(target,files[i]),temp=Path.Combine(stage,files[i]);
                Directory.CreateDirectory(Path.GetDirectoryName(to));bool existed=File.Exists(to);
                if(existed)File.Replace(temp,to,Path.Combine(stage,"old"+i));else File.Move(temp,to);
                previous.Add(existed);
            }
            VerifyEditor(target);
        }catch{
            try {for(int i=previous.Count-1;i>=0;i--){
                string to=Path.Combine(target,files[i]);
                if(previous[i])File.Replace(Path.Combine(stage,"old"+i),to,null);else File.Delete(to);
            }}catch{cleanup=false;throw new IOException(Skrivrum.Ui("Uppdateringen avbröts. Tidigare programfiler finns i ","Opdateringen blev afbrudt. De tidligere programfiler ligger i ")+stage+".");}
            throw;
        }finally{
            // The runtime can keep the probed WebView2 loader mapped on Windows on ARM.
            // A locked temporary file must not interrupt registration or mask a rollback.
            if(cleanup && Directory.Exists(stage)){
                try { Directory.Delete(stage,true); }
                catch(IOException ex){ Debug.WriteLine(ex.Message); }
                catch(UnauthorizedAccessException ex){ Debug.WriteLine(ex.Message); }
            }
        }
    }
    static bool OwnedLegacyLauncher(string path) {
        if(!File.Exists(path))return false;
        string product=FileVersionInfo.GetVersionInfo(path).ProductName;
        return product==App || product=="Papyra" || product=="Skrivrum";
    }
    // Keep old shortcuts and the exact file URL used by the WebView draft database working.
    static void UpgradeLegacyFiles(string oldFolder,string installedFolder) {
        var replacements=new Dictionary<string,string>();
        foreach(string previousName in new[]{"Papyra.exe","Skrivrum.exe"}){
            string path=Path.Combine(oldFolder,previousName);
            if(OwnedLegacyLauncher(path))replacements.Add(path,Path.Combine(installedFolder,"Zagros Office.exe"));
        }
        if(replacements.Count==0)return;
        string page=Path.Combine(oldFolder,"Skrivrum.html");
        if(File.Exists(page))replacements.Add(page,Path.Combine(installedFolder,"Zagros Office.html"));
        foreach(string icon in new[]{"skrivrum.ico","papyra.ico"}){
            string path=Path.Combine(oldFolder,icon);
            if(File.Exists(path))replacements.Add(path,Path.Combine(installedFolder,"Zagros Office.ico"));
        }
        string stage=Path.Combine(oldFolder,".zagros-"+Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(stage);
        var replaced=new List<string>();bool cleanup=true;
        try{
            foreach(var item in replacements){
                int i=replaced.Count;
                string temp=Path.Combine(stage,"next"+i);
                File.Copy(item.Value,temp);
                File.Replace(temp,item.Key,Path.Combine(stage,"old"+i));
                replaced.Add(item.Key);
            }
        }catch{
            try{for(int i=replaced.Count-1;i>=0;i--)File.Replace(Path.Combine(stage,"old"+i),replaced[i],null);}
            catch{cleanup=false;throw new IOException(Skrivrum.Ui("Tidigare programfiler finns i ","De tidligere programfiler ligger i ")+stage+".");}
            throw new IOException(Skrivrum.Ui("Stäng den tidigare versionen av Zagros Office och kör installationen igen.","Luk den tidligere version af Zagros Office, og kør installationen igen."));
        }finally{if(cleanup)Directory.Delete(stage,true);}
    }
    internal static string EditorEntry(string folder,string oldFolder){
        string installed=Path.Combine(folder,"Zagros Office.html"),previous=Path.Combine(oldFolder,"Skrivrum.html");
        if(File.Exists(previous)&&File.Exists(installed)&&new FileInfo(previous).Length==new FileInfo(installed).Length){
            using(var hash=SHA256.Create())
            using(var oldPage=File.OpenRead(previous))
            using(var currentPage=File.OpenRead(installed))
                if(Hex(hash.ComputeHash(oldPage))==Hex(hash.ComputeHash(currentPage)))return previous;
        }
        return installed;
    }
    const string LanguageKey = @"Software\Skrivrum\ZagrosOffice";
    static string setupLanguage;
    internal static string Language() {
        if(setupLanguage!=null)return setupLanguage;
        return Read(LanguageKey,"Language")=="da" ? "da" : "sv";
    }
    internal static void SaveLanguage(string value) {
        if(value!="da" && value!="sv") throw new ArgumentException("Language");
        Set(LanguageKey,"Language",value);
    }
    internal static string Ui(string sv,string da) { return Language()=="da" ? da : sv; }
    internal static Form LanguageDialog(string current) {
        var form = new Form { Text=App+"  ·  __DISPLAY_VERSION__", StartPosition=FormStartPosition.CenterScreen,
            FormBorderStyle=FormBorderStyle.FixedDialog, MaximizeBox=false, MinimizeBox=false,
            AutoScaleMode=AutoScaleMode.Font, BackColor=System.Drawing.Color.White,
            Font=new System.Drawing.Font("Segoe UI",10), ClientSize=new System.Drawing.Size(486,295) };
        form.Icon=System.Drawing.Icon.ExtractAssociatedIcon(Assembly.GetExecutingAssembly().Location);
        var logo=new PictureBox {Left=29,Top=16,Width=44,Height=44,SizeMode=PictureBoxSizeMode.Zoom};
        using(var artwork=new System.Drawing.Icon(form.Icon,48,48))logo.Image=artwork.ToBitmap();
        form.Disposed+=delegate {logo.Image.Dispose();};
        var title=new Label {Text="Zagros Office", Left=82,Top=17,Width=360,Height=46,
            Font=new System.Drawing.Font("Segoe UI",19,System.Drawing.FontStyle.Bold),ForeColor=System.Drawing.Color.FromArgb(22,61,125)};
        var note=new Label {Text="Välj språk  /  Vælg sprog",Left=30,Top=69,Width=426,Height=30};
        var sv=new RadioButton {Name="sv",Text="Svenska",Left=30,Top=103,Width=196,Height=40};
        var da=new RadioButton {Name="da",Text="Dansk",Left=240,Top=103,Width=196,Height=40};
        var details=new Label {Left=30,Top=155,Width=434,Height=60};
        var cancel=new Button {Left=192,Top=230,Width=120,Height=39,DialogResult=DialogResult.Cancel};
        var install=new Button {Left=322,Top=230,Width=134,Height=39,DialogResult=DialogResult.OK,
            FlatStyle=FlatStyle.Flat,BackColor=System.Drawing.Color.FromArgb(19,91,188),ForeColor=System.Drawing.Color.White};
        form.Controls.AddRange(new Control[]{logo,title,note,sv,da,details,cancel,install});
        form.AcceptButton=install;form.CancelButton=cancel;
        EventHandler change=delegate {
            form.Tag=da.Checked?"da":"sv";
            install.Text=da.Checked?"Installer":"Installera";
            cancel.Text=da.Checked?"Annuller":"Avbryt";
            details.Text=da.Checked?"Installer eller opdater Zagros Office for din Windows-konto. Du kan ændre sproget senere.":"Installera eller uppdatera Zagros Office för ditt Windows-konto. Du kan byta språk senare.";
        };
        da.CheckedChanged+=change;sv.CheckedChanged+=change;
        if(current=="da")da.Checked=true;else sv.Checked=true;
        return form;
    }
    static void Install(string parentId=null){
        bool automatic=parentId!=null;
        string language=null;
        if(!automatic)using(var chooser=LanguageDialog(Language())){
            if(chooser.ShowDialog()!=DialogResult.OK)return;
            language=setupLanguage=(string)chooser.Tag;
        }
        Directory.CreateDirectory(Menu);
        using(Mutex mutex=new Mutex(false,@"Local\Skrivrum.Install.v2")){
            bool locked=false;try{try{locked=mutex.WaitOne(5000);}catch(AbandonedMutexException){locked=true;}if(!locked)throw new IOException(Skrivrum.Ui("En annan installation pågår.","En anden installation er i gang."));
                if(automatic && !OfficeUpdates.CanInstall(InstalledExe,parentId))return;
                InstallFiles(Dest);
                UpgradeLegacyFiles(LegacyFolder,Dest);
                if(automatic){
                    Set(UninstallKey,"DisplayVersion","__DISPLAY_VERSION__");
                    return;
                }
                SaveLanguage(language);
                Register();
                if(Read(Classes+@"Applications\Papyra.exe","FriendlyAppName")=="Papyra"||Read(Classes+@"Applications\Papyra.exe","FriendlyAppName")==App)DeleteKey(Classes+@"Applications\Papyra.exe");
                if(Read(Registered,"Papyra")==Capabilities)RemoveValue(Registered,"Papyra");
                if(Read(Registered,"Skrivrum")==Capabilities)RemoveValue(Registered,"Skrivrum");
                Shortcut(App,"");Shortcut("Zagros Office – standardappar","--standardappar");
                foreach(string oldLink in new[]{"Skrivrum","Skrivrum – standardappar","Papyra","Papyra – standardappar"})File.Delete(Path.Combine(Menu,oldLink+".lnk"));
            }finally{if(locked)mutex.ReleaseMutex();}
        }
        if(Yes(Skrivrum.Ui("Zagros Office är installerat. Vill du välja Zagros Office för Office- och OpenDocument-filer i Windows Standardappar nu?","Zagros Office er installeret. Vil du vælge Zagros Office til Office- og OpenDocument-filer i Windows nu?")))OpenSettings();
        else Process.Start(new ProcessStartInfo(InstalledExe){UseShellExecute=true});
    }
    static void Uninstall(){
        if(!Yes(Skrivrum.Ui("Avinstallera Zagros Office? Dina utkast och sparade dokument finns kvar.","Vil du afinstallere Zagros Office? Dine kladder og gemte dokumenter bevares.")))return;
        OfficeUpdates.Forget();
        foreach(string ext in Types){RemoveValue(Classes+ext+@"\OpenWithProgids",Prog(ext));DeleteKey(Classes+Prog(ext));}
        RemoveValue(Registered,App);DeleteKey(Classes+"papyra-open");DeleteKey(Classes+"zagros-office-open");DeleteKey(Capabilities);DeleteKey(Classes+AppKey);DeleteKey(UninstallKey);
        foreach(string name in new[]{App,"Zagros Office – standardappar"})File.Delete(Path.Combine(Menu,name+".lnk"));
        foreach(string name in Files)File.Delete(Path.Combine(Dest,name));
        File.Delete(Path.Combine(Dest,NativeLoader.Name));
        foreach(string arch in new[]{"arm64","x64","x86"}) {
            string runtime=Path.Combine(Dest,"runtimes","win-"+arch),native=Path.Combine(runtime,"native");
            if(Directory.Exists(native))File.Delete(Path.Combine(native,NativeLoader.Name));
            foreach(string d in new[]{native,runtime})if(Directory.Exists(d)&&Directory.GetFileSystemEntries(d).Length==0)Directory.Delete(d);
        }
        string runtimes=Path.Combine(Dest,"runtimes");if(Directory.Exists(runtimes)&&Directory.GetFileSystemEntries(runtimes).Length==0)Directory.Delete(runtimes);
        File.Delete(InstalledExe);File.Delete(Path.Combine(Dest,"Skrivrum.exe"));File.Delete(Path.Combine(Dest,"skrivrum.ico"));DeleteKey(Classes+@"Applications\Skrivrum.exe");CleanInbox(TimeSpan.Zero);if(Directory.Exists(Inbox)&&Directory.GetFileSystemEntries(Inbox).Length==0)Directory.Delete(Inbox);
        if(Directory.Exists(Dest)&&Directory.GetFileSystemEntries(Dest).Length==0)Directory.Delete(Dest);
        string cache=Path.Combine(Local,@"Skrivrum\Filpass");
        if(Directory.Exists(cache)){foreach(string f in Directory.GetFiles(cache,"*.exe")){try{File.Delete(f);}catch(IOException){}catch(UnauthorizedAccessException){}}if(Directory.GetFileSystemEntries(cache).Length==0)Directory.Delete(cache);}
        SHChangeNotify(0x08000000,0,IntPtr.Zero,IntPtr.Zero);
    }
    static void CleanInbox(TimeSpan age){
        if(!Directory.Exists(Inbox))return;
        foreach(string f in Directory.EnumerateFiles(Inbox,"*.html")){
            Guid id;if(!Guid.TryParseExact(Path.GetFileNameWithoutExtension(f),"N",out id))continue;
            try{if(DateTime.UtcNow-File.GetLastWriteTimeUtc(f)>age)File.Delete(f);}catch(IOException){}catch(UnauthorizedAccessException){}
        }
    }
    [DllImport("user32.dll")]
    static extern bool SetProcessDpiAwarenessContext(IntPtr value);

    [STAThread] static int Main(string[] args) {
        try{
            SetProcessDpiAwarenessContext(new IntPtr(-4)); // Per-monitor V2, before creating any windows.
            if(String.Equals(Path.GetDirectoryName(Assembly.GetExecutingAssembly().Location),LegacyFolder,StringComparison.OrdinalIgnoreCase)
                    &&File.Exists(InstalledExe)){
                Process.Start(new ProcessStartInfo(InstalledExe,String.Join(" ",Array.ConvertAll(args,Q))){UseShellExecute=false});
                return 0;
            }
            if(args.Length==2&&args[0]=="--apply-update"){Install(args[1]);return 0;}
            if((args.Length==1||args.Length==2)&&args[0]=="--install"){Install();return 0;}
            if(args.Length==1&&args[0]=="--uninstall"){Uninstall();return 0;}
            if(args.Length==1&&args[0]=="--standardappar"){OpenSettings();return 0;}
            if(args.Length==1&&args[0]=="--startkontroll"){CheckStartup();return 0;}
            if(args.Length==1&&args[0]=="--kontroll"){
                StringBuilder info=new StringBuilder();
                foreach(string ext in Types){string result=GetDefault(ext);info.AppendLine(ext+"  ·  "+(String.Equals(result,InstalledExe,StringComparison.OrdinalIgnoreCase)?"Zagros Office":(String.IsNullOrEmpty(result)?Skrivrum.Ui("Inget bekräftat program","Intet bekræftet program"):Path.GetFileName(result))));}
                MessageBox.Show(info.ToString(),Skrivrum.Ui("Valda standardprogram","Valgte standardapps"),MessageBoxButtons.OK,MessageBoxIcon.Information);return 0;
            }
            if(args.Length==1&&args[0]=="--valj-fil"){
                using (OpenFileDialog pick = new OpenFileDialog()) {
                    pick.Title = Skrivrum.Ui("Öppna dokument i Zagros Office","Åbn dokumenter i Zagros Office"); pick.Multiselect = true;
                    pick.Filter="Dokument (*.docx;*.txt;*.md;*.csv;*.pptx;*.xlsx;*.odt;*.ods;*.odp)|*.docx;*.txt;*.md;*.csv;*.pptx;*.xlsx;*.odt;*.ods;*.odp";
                    if(pick.ShowDialog()==DialogResult.OK)Launch(pick.FileNames);
                }
                return 0;
            }
            if(args.Length==0&&!String.Equals(Path.GetDirectoryName(Assembly.GetExecutingAssembly().Location),Dest,StringComparison.OrdinalIgnoreCase)){Install();return 0;}
            if(args.Length==0){CleanInbox(TimeSpan.FromMinutes(15));Launch(new string[0]);return 0;}
            string[] resolved = new string[args.Length];
            for(int i=0;i<args.Length;i++) resolved[i] = Path.GetFullPath(args[i]);
            Launch(resolved);return 0;
        }catch(Exception ex){MessageBox.Show(FailureMessage(ex),App,MessageBoxButtons.OK,MessageBoxIcon.Error);return 1;}
    }
}

