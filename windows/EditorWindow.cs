using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Threading;
using System.Runtime.InteropServices;
using System.Threading.Tasks;
using Microsoft.Win32;
using System.Windows.Forms;

internal sealed class EditorWindow : Form {
    readonly WebView2 view = new WebView2();
    readonly string entry, profile, fragment, iconPath;
    Icon displayIcon;
    readonly List<FileSession> sessions = new List<FileSession>();
    readonly List<string> pendingExternalFiles = new List<string>();
    readonly Dictionary<string,CoreWebView2ContextMenuItem> slideItems = new Dictionary<string,CoreWebView2ContextMenuItem>();
    CoreWebView2ContextMenuItem slideDivider;
    string slideMenuToken;
    bool allowClose, closing, webReady;
    string closeTicket;
    TaskCompletionSource<bool> closeDraft;
    const string FilePaths=@"Software\Skrivrum\PapyraFilkopplingar";
    internal EditorWindow(string folder,string userData,string file) {
        string oldFolder=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Programs","Skrivrum");
        entry=Path.GetFullPath(Skrivrum.EditorEntry(folder,oldFolder));profile=userData;
        Text="Zagros Office";Name="Zagros Office";ShowInTaskbar=true;ShowIcon=true;
        iconPath=Path.Combine(folder,"Zagros Office.ico");
        AutoScaleDimensions=new SizeF(96F,96F);AutoScaleMode=AutoScaleMode.Dpi;
        StartPosition=FormStartPosition.CenterScreen;MinimumSize=new Size(640,440);
        Size=new Size(1240,840);WindowState=FormWindowState.Maximized;
        RestorePlacement();view.Dock=DockStyle.Fill;Controls.Add(view);
        fragment=String.IsNullOrEmpty(file)?"":Serve(file,false).Fragment;
        Shown+=StartEditor;FormClosing+=ClosingEditor;
    }
    internal void QueueExternalFiles(string[] files) {
        if (files == null) return;
        foreach (string f in files) {
            if (!String.IsNullOrEmpty(f)) pendingExternalFiles.Add(f);
        }
    }
    internal void OpenExternalFile(string path) {
        if (IsDisposed) return;
        if (InvokeRequired) {
            try { BeginInvoke((Action<string>)OpenExternalFile, path); } catch (InvalidOperationException) {}
            return;
        }
        if (WindowState == FormWindowState.Minimized) WindowState = FormWindowState.Normal;
        Activate();
        if (String.IsNullOrEmpty(path)) return;
        if (!webReady || view.CoreWebView2 == null) {
            pendingExternalFiles.Add(path);
            return;
        }
        try {
            var session = Serve(path, false);
            view.CoreWebView2.PostWebMessageAsString("openfile|" + session.Fragment);
        } catch (Exception ex) {
            MessageBox.Show(this, ex.Message, "Zagros Office", MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
    }
    const string PlacementKey=@"Software\Skrivrum\PapyraWindow";
    void RestorePlacement() {
        try {
            using(var key=Registry.CurrentUser.OpenSubKey(PlacementKey)){
                if(key==null)return;
                var saved=new Rectangle((int)key.GetValue("X",0),(int)key.GetValue("Y",0),
                    (int)key.GetValue("Width",0),(int)key.GetValue("Height",0));
                if(saved.Width<MinimumSize.Width||saved.Height<MinimumSize.Height)return;
                var work=Screen.FromRectangle(saved).WorkingArea;
                int width=Math.Min(work.Width,saved.Width),height=Math.Min(work.Height,saved.Height);
                var bounds=new Rectangle(Math.Max(work.Left,Math.Min(work.Right-width,saved.Left)),
                    Math.Max(work.Top,Math.Min(work.Bottom-height,saved.Top)),width,height);
                WindowState=FormWindowState.Normal;StartPosition=FormStartPosition.Manual;Bounds=bounds;
                if((int)key.GetValue("Maximized",0)==1)WindowState=FormWindowState.Maximized;
            }
        }catch(System.Security.SecurityException){}catch(UnauthorizedAccessException){}catch(IOException){}catch(InvalidCastException){}
    }
    void SavePlacement() {
        if(WindowState==FormWindowState.Minimized)return;
        var b=WindowState==FormWindowState.Normal?Bounds:RestoreBounds;
        if(b.Width<MinimumSize.Width||b.Height<MinimumSize.Height)return;
        try {
            using(var key=Registry.CurrentUser.CreateSubKey(PlacementKey)){
                key.SetValue("X",b.Left);key.SetValue("Y",b.Top);key.SetValue("Width",b.Width);key.SetValue("Height",b.Height);
                key.SetValue("Maximized",WindowState==FormWindowState.Maximized?1:0);
            }
        }catch(System.Security.SecurityException){}catch(UnauthorizedAccessException){}catch(IOException){}
    }
    void RefreshWindowIcon(int dpi) {
        if (String.IsNullOrEmpty(iconPath)) return;
        int pixels=Math.Max(16,(int)Math.Round(32.0*dpi/96.0));
        Icon previous=displayIcon;
        displayIcon=new Icon(iconPath,pixels,pixels);
        Icon=displayIcon;
        if (previous!=null) previous.Dispose();
    }
    protected override void OnHandleCreated(EventArgs e) {
        base.OnHandleCreated(e);
        RefreshWindowIcon(DeviceDpi);
    }
    protected override void OnDpiChanged(DpiChangedEventArgs e) {
        base.OnDpiChanged(e);
        RefreshWindowIcon(e.DeviceDpiNew);
    }
    void SendUpdateStatus() {
        if (webReady && !IsDisposed && view.CoreWebView2 != null && OwnPage(view.CoreWebView2.Source))
            view.CoreWebView2.PostWebMessageAsString("updateState|" + OfficeUpdates.Command(this, "status"));
    }
    void UpdateChanged() {
        // The download completes on a worker thread. The window can close before dispatch.
        try { if (IsHandleCreated && !IsDisposed) BeginInvoke(new Action(SendUpdateStatus)); }
        catch (InvalidOperationException) {}
    }
    protected override void Dispose(bool disposing) {
        if (disposing) OfficeUpdates.StateChanged -= UpdateChanged;
        base.Dispose(disposing);
        if (disposing && displayIcon!=null) {displayIcon.Dispose();displayIcon=null;}
    }
    FileSession Serve(string path,bool create) {
        var host=new FileSession(path,create);sessions.Add(host);
        try { using(var key=Registry.CurrentUser.CreateSubKey(FilePaths))key.SetValue(host.Identity,Path.GetFullPath(path)); }
        catch(UnauthorizedAccessException) {} catch(System.Security.SecurityException) {} catch(IOException) {}
        var worker=new Thread(host.Run);worker.IsBackground=true;worker.Start();return host;
    }
    internal static void MigrateProfile(string data) {
        string old=Path.Combine(data,"Default"),dest=Path.Combine(data,"EBWebView","Default");
        if(!Directory.Exists(old)||Directory.Exists(dest))return;
        using(Mutex m=new Mutex(false,@"Local\Papyra.WebView2.Migration")) {
            bool held=false;
            try { try {held=m.WaitOne(15000);}catch(AbandonedMutexException){held=true;}
                if(!held)throw new IOException(Skrivrum.Ui("En annan Zagros Office-start förbereder utkasten. Försök igen.","En anden forekomst af Zagros Office forbereder kladderne. Prøv igen."));
                if(Directory.Exists(dest))return;
                string stage=Path.Combine(data,"papyra-import-"+Guid.NewGuid().ToString("N"));
                try {
                    Directory.CreateDirectory(stage);
                    foreach(string name in new[]{"IndexedDB","Local Storage","File System","Session Storage","blob_storage"}){
                        string src=Path.Combine(old,name);if(Directory.Exists(src))CopyStore(src,Path.Combine(stage,name));
                    }
                    Directory.CreateDirectory(Path.GetDirectoryName(dest));Directory.Move(stage,dest);
                }finally{if(Directory.Exists(stage))Directory.Delete(stage,true);}
            }finally{if(held)m.ReleaseMutex();}
        }
    }
    static void CopyStore(string from,string to) {
        if((File.GetAttributes(from)&FileAttributes.ReparsePoint)!=0)return;
        Directory.CreateDirectory(to);
        foreach(string f in Directory.GetFiles(from))if(Path.GetFileName(f)!="LOCK"&&(File.GetAttributes(f)&FileAttributes.ReparsePoint)==0)File.Copy(f,Path.Combine(to,Path.GetFileName(f)));
        foreach(string d in Directory.GetDirectories(from))CopyStore(d,Path.Combine(to,Path.GetFileName(d)));
    }
    bool OwnPage(string uri) {
        Uri u;return Uri.TryCreate(uri,UriKind.Absolute,out u)&&u.IsFile&&String.Equals(Path.GetFullPath(u.LocalPath),entry,StringComparison.OrdinalIgnoreCase);
    }
    static void External(string link) {
        Uri u;if(Uri.TryCreate(link,UriKind.Absolute,out u)&&(u.Scheme=="https"||u.Scheme=="http"||u.Scheme=="mailto"))
            Process.Start(new ProcessStartInfo(u.AbsoluteUri){UseShellExecute=true});
    }
    internal static void ConfigureLoader(string folder) {
        string verified=NativeLoader.Activate(folder);
        CoreWebView2Environment.SetLoaderDllFolderPath(verified);
    }
    internal static string StartupReport(string folder) {
        string version=typeof(EditorWindow).Assembly.GetName().Version.ToString(3);
        string report="Zagros Office "+version+"\n";string verified;
        try {
            verified=NativeLoader.Activate(folder);
            CoreWebView2Environment.SetLoaderDllFolderPath(verified);
            report+=Skrivrum.Ui("WebView2Loader.dll: laddad från ","WebView2Loader.dll: indlæst fra ")+(verified==folder?Skrivrum.Ui("programmappen","programmappen"):Skrivrum.Ui("Zagros Offices reservkopia","Zagros Offices sikkerhedskopi"))+".\n";
        }catch(Exception ex){return report+Skrivrum.Ui("Laddningsfel: ","Indlæsningsfejl: ")+ex.Message;}
        try {return report+"WebView2 Runtime: "+CoreWebView2Environment.GetAvailableBrowserVersionString(null);}
        catch(WebView2RuntimeNotFoundException){return report+Skrivrum.Ui("WebView2 Runtime: hittades inte. Starta Zagros Office för att öppna Microsofts nedladdningssida.","WebView2 Runtime blev ikke fundet. Start Zagros Office for at åbne Microsofts downloadside.");}
        catch(Exception ex){return report+"WebView2 Runtime: "+ex.Message+" (0x"+ex.HResult.ToString("X8")+")";}
    }
    async void StartEditor(object sender,EventArgs e) {
        try {
            MigrateProfile(profile);
            var env=await CoreWebView2Environment.CreateAsync(null,profile);
            if(IsDisposed)return;
            await view.EnsureCoreWebView2Async(env);if(IsDisposed)return;
            var core=view.CoreWebView2;
            core.Settings.AreBrowserAcceleratorKeysEnabled=false;
            core.DocumentTitleChanged+=(s,a)=>{var t=core.DocumentTitle;Text=String.IsNullOrWhiteSpace(t)?"Zagros Office":t;};
            core.NavigationStarting+=(s,a)=>{if(OwnPage(a.Uri))return;a.Cancel=true;
                if(a.IsUserInitiated&&a.Uri.StartsWith("ms-settings:defaultapps",StringComparison.OrdinalIgnoreCase))Process.Start(new ProcessStartInfo("ms-settings:defaultapps?registeredAppUser=Zagros%20Office"){UseShellExecute=true});
                else if(a.IsUserInitiated)External(a.Uri);
            };
            core.NavigationCompleted+=(s,a)=>{
                if(!a.IsSuccess||!OwnPage(core.Source))return;
                webReady=true;
                SendUpdateStatus();
                if(pendingExternalFiles.Count>0){
                    var queued=pendingExternalFiles.ToArray();
                    pendingExternalFiles.Clear();
                    foreach(string p in queued)OpenExternalFile(p);
                }
            };
            core.NewWindowRequested+=async (s,a)=>{
                a.Handled=true;
                if(!a.IsUserInitiated)return;
                if(a.Uri!="about:blank" || !OwnPage(core.Source)){External(a.Uri);return;}
                // Audience-only surface. No host file bridge or navigation.
                using(var hold=a.GetDeferral()){
                    Form audience=null;
                    try{
                        audience=new Form { Text=Skrivrum.Ui("Zagros Office – Publik","Zagros Office – Publikum"), Width=1024, Height=640,
                            StartPosition=FormStartPosition.Manual, BackColor=Color.Black };
                        Screen target=Screen.FromControl(this);
                        foreach(var screen in Screen.AllScreens)if(screen.DeviceName!=target.DeviceName){
                            target=screen;audience.FormBorderStyle=FormBorderStyle.None;break;
                        }
                        audience.Bounds=audience.FormBorderStyle==FormBorderStyle.None?target.Bounds:target.WorkingArea;
                        var display=new WebView2 { Dock=DockStyle.Fill };
                        audience.Controls.Add(display);audience.Show(this);
                        await display.EnsureCoreWebView2Async(env);
                        if(audience.IsDisposed||IsDisposed)return;
                        var child=display.CoreWebView2;
                        child.NavigationStarting+=(o,popupArgs)=>{if(popupArgs.Uri!="about:blank")popupArgs.Cancel=true;};
                        child.NewWindowRequested+=(o,popupArgs)=>{popupArgs.Handled=true;};
                        child.WindowCloseRequested+=(o,popupArgs)=>{if(!audience.IsDisposed)audience.BeginInvoke(new Action(audience.Close));};
                        a.NewWindow=child;
                        Activate();
                    }catch(Exception){if(audience!=null&&!audience.IsDisposed)audience.Close();}
                }
            };
            try {
                core.ContextMenuRequested+=SlideContextMenu;
                await core.AddScriptToExecuteOnDocumentCreatedAsync("if(window===top)window.papyraNativeSlideMenu=true");
            }catch(NotImplementedException){} // Older runtimes use the in-page slide menu.
            await core.AddScriptToExecuteOnDocumentCreatedAsync("if(window===top)window.zagrosLanguage='"+Skrivrum.Language()+"';");
            core.WebMessageReceived+=RequestFile;
            OfficeUpdates.StateChanged += UpdateChanged;
            core.Navigate(new Uri(entry).AbsoluteUri+fragment);
        }catch(WebView2RuntimeNotFoundException){
            if(IsDisposed)return;
            if(MessageBox.Show(this,Skrivrum.Ui("Laddningsfilen fungerar, men Microsoft Edge WebView2 Runtime hittades inte. Vill du öppna Microsofts nedladdningssida? Starta Zagros Office igen efter installationen.","Microsoft Edge WebView2 Runtime blev ikke fundet. Vil du åbne Microsofts downloadside? Start Zagros Office igen efter installationen."),"Zagros Office",MessageBoxButtons.YesNo,MessageBoxIcon.Information)==DialogResult.Yes)
                External("https://developer.microsoft.com/microsoft-edge/webview2/#download");
            allowClose=true;Close();
        }catch(Exception ex){if(IsDisposed)return;MessageBox.Show(this,Skrivrum.Ui("Zagros Office kunde inte öppna skrivfönstret.\n\n","Zagros Office kunne ikke åbne skrivevinduet.\n\n")+ex.Message,"Zagros Office",MessageBoxButtons.OK,MessageBoxIcon.Error);allowClose=true;Close();}
    }
    async void SlideContextMenu(object sender,CoreWebView2ContextMenuRequestedEventArgs e) {
        slideMenuToken=null;
        if(!e.ContextMenuTarget.IsRequestedForMainFrame||!OwnPage(e.ContextMenuTarget.PageUri))return;
        var core=(CoreWebView2)sender;
        using(var deferral=e.GetDeferral()){
            try {
                string reply=await core.ExecuteScriptAsync("typeof SlideUI==='undefined'?null:SlideUI.takeNativeMenu()");
                if(IsDisposed||reply.Length<2||reply[0]!='"'||reply[reply.Length-1]!='"')return;
                string[] fields=reply.Substring(1,reply.Length-2).Split('|');
                Guid token;
                if(fields.Length<2||!Guid.TryParse(fields[0],out token))return;
                slideMenuToken=token.ToString();
                if(e.MenuItems.Count>0){
                    if(slideDivider==null)slideDivider=core.Environment.CreateContextMenuItem("",null,CoreWebView2ContextMenuItemKind.Separator);
                    e.MenuItems.Insert(0,slideDivider);
                }
                for(int i=1;i<fields.Length;i++){
                    string label=Uri.UnescapeDataString(fields[i].Substring(1));
                    CoreWebView2ContextMenuItem item;
                    if(!slideItems.TryGetValue(label,out item)){
                        item=core.Environment.CreateContextMenuItem(label,null,CoreWebView2ContextMenuItemKind.Command);
                        int index=i-1;
                        item.CustomItemSelected+=(s,a)=>{
                            if(slideMenuToken==null||IsDisposed||!OwnPage(core.Source))return;
                            core.PostWebMessageAsString("slidemenu|"+slideMenuToken+"|"+index);
                            slideMenuToken=null;
                        };
                        slideItems.Add(label,item);
                    }
                    item.IsEnabled=fields[i][0]=='1';
                    e.MenuItems.Insert(i-1,item);
                }
            }catch(InvalidOperationException){}catch(COMException){}
        }
    }
    [StructLayout(LayoutKind.Sequential)]
    struct KeyboardInput { internal ushort key, scan; internal uint flags, time; internal UIntPtr extra; }
    [StructLayout(LayoutKind.Sequential)]
    struct MouseInput { internal int x, y; internal uint data, flags, time; internal UIntPtr extra; }
    [StructLayout(LayoutKind.Explicit)]
    struct InputData { [FieldOffset(0)] internal KeyboardInput keyboard; [FieldOffset(0)] internal MouseInput mouse; }
    [StructLayout(LayoutKind.Sequential)]
    struct SystemInput { internal uint kind; internal InputData data; }
    [DllImport("user32.dll", SetLastError=true)]
    static extern uint SendInput(uint count, SystemInput[] inputs, int size);
    [DllImport("user32.dll")]
    static extern IntPtr GetForegroundWindow();
    static SystemInput Key(ushort code, bool up) {
        return new SystemInput { kind=1, data=new InputData {keyboard=new KeyboardInput {key=code,flags=(up?2u:0u)|(code==0x5B?1u:0u)}} };
    }
    void StartVoiceTyping() {
        if(GetForegroundWindow()!=Handle)return;
        var keys=new SystemInput[]{Key(0x5B,false),Key(0x48,false),Key(0x48,true),Key(0x5B,true)};
        if(SendInput((uint)keys.Length,keys,Marshal.SizeOf(typeof(SystemInput)))!=keys.Length){
            var release=new SystemInput[]{Key(0x48,true),Key(0x5B,true)};
            SendInput((uint)release.Length,release,Marshal.SizeOf(typeof(SystemInput)));
            MessageBox.Show(this,Skrivrum.Ui("Placera markören i dokumentet och tryck Windows + H för att diktera.","Placer markøren i dokumentet, og tryk på Windows + H for at diktere."),"Zagros Office");
        }
    }
    void CopyDocumentFile(string payload) {
        int cut=payload.IndexOf('|');
        if(cut<0||cut>650||payload.Length-cut>56*1024*1024)throw new IOException(Skrivrum.Ui("Dokumentet är för stort att kopiera.","Dokumentet er for stort til at kopiere."));
        string name=Path.GetFileName(Uri.UnescapeDataString(payload.Substring(0,cut)));
        if(name.Length<6||name.Length>160||!name.EndsWith(".docx",StringComparison.OrdinalIgnoreCase)||name.IndexOfAny(Path.GetInvalidFileNameChars())>=0)throw new IOException(Skrivrum.Ui("Ogiltigt dokumentnamn.","Ugyldigt dokumentnavn."));
        byte[] data=Convert.FromBase64String(payload.Substring(cut+1));
        if(data.Length<4||data[0]!=80||data[1]!=75||data[2]!=3||data[3]!=4)throw new IOException(Skrivrum.Ui("Ogiltig dokumentkopia.","Ugyldig dokumentkopi."));
        var cache=Directory.CreateDirectory(Path.Combine(Path.GetTempPath(),"Zagros Office-Delning"));
        foreach(var old in cache.GetDirectories()){
            Guid stamp;
            if(!Guid.TryParseExact(old.Name,"N",out stamp)||(old.Attributes&FileAttributes.ReparsePoint)!=0||old.LastWriteTimeUtc>DateTime.UtcNow.AddDays(-7))continue;
            try{foreach(var file in old.GetFiles("*.docx"))file.Delete();old.Delete(false);}catch(IOException){}catch(UnauthorizedAccessException){}
        }
        var folder=cache.CreateSubdirectory(Guid.NewGuid().ToString("N"));
        string path=Path.Combine(folder.FullName,name);
        try{
            File.WriteAllBytes(path,data);
            var files=new System.Collections.Specialized.StringCollection();files.Add(path);
            Clipboard.SetFileDropList(files);
        }catch{try{File.Delete(path);folder.Delete(false);}catch(IOException){}throw;}
    }
    async void RequestFile(object sender,CoreWebView2WebMessageReceivedEventArgs e){
        if(!OwnPage(e.Source))return;
        string[] a;try{a=e.TryGetWebMessageAsString().Split(new char[]{'|'},3);}catch{return;}
        Guid id;if(a.Length!=3||!Guid.TryParse(a[1],out id))return;
        string reply="cancel";try{
            if(a[0]=="language"&&(a[2]=="sv"||a[2]=="da")){
                Skrivrum.SaveLanguage(a[2]);
                view.CoreWebView2.PostWebMessageAsString("language|"+a[1]+"|"+Skrivrum.Language());
                return;
            }
            if(a[0]=="updates"){
                var status=OfficeUpdates.Command(this,a[2]);
                if(!IsDisposed&&view.CoreWebView2!=null&&OwnPage(view.CoreWebView2.Source))
                    view.CoreWebView2.PostWebMessageAsString("updates|"+a[1]+"|"+status);
                return;
            }
            if(a[0]=="proofcheck"||a[0]=="proofsuggest"){
                string wordsPayload=a[2],lang="sv-SE";
                int langSep=wordsPayload.IndexOf('|');
                if(langSep>=0){
                    string candidate=wordsPayload.Substring(langSep+1);
                    wordsPayload=wordsPayload.Substring(0,langSep);
                    if(System.Text.RegularExpressions.Regex.IsMatch(candidate,"^[a-zA-Z]{2,3}(-[a-zA-Z0-9]{2,8})*$"))lang=candidate;
                }
                string result;
                try{result=await Task.Run(()=>WindowsSpelling.Lookup(lang,wordsPayload,a[0]=="proofsuggest"));}catch(Exception){result="-";}
                if(!IsDisposed&&view.CoreWebView2!=null&&OwnPage(view.CoreWebView2.Source))view.CoreWebView2.PostWebMessageAsString("proof|"+id+"|"+result);
                return;
            }
            if(a[0]=="exportpdf"){
                using(var picker=new SaveFileDialog()){
                    var suggested=Path.GetFileName(Uri.UnescapeDataString(a[2]));
                    if(String.IsNullOrEmpty(suggested)||!suggested.EndsWith(".pdf",StringComparison.OrdinalIgnoreCase))suggested="Dokument.pdf";
                    picker.Filter="PDF-dokument (*.pdf)|*.pdf";
                    picker.Title=Skrivrum.Ui("Exportera som PDF i Zagros Office","Eksportér som PDF i Zagros Office");
                    picker.FileName=suggested;picker.AddExtension=true;picker.DefaultExt="pdf";
                    if(picker.ShowDialog(this)==DialogResult.OK){
                        bool ok=await view.CoreWebView2.PrintToPdfAsync(picker.FileName,null);
                        reply=ok?"pdfsaved|"+Uri.EscapeDataString(Path.GetFileName(picker.FileName)):"error|"+Uri.EscapeDataString(Skrivrum.Ui("PDF-filen kunde inte skapas.","PDF-filen kunne ikke oprettes."));
                    }
                }
                if(!IsDisposed&&view.CoreWebView2!=null&&OwnPage(view.CoreWebView2.Source))view.CoreWebView2.PostWebMessageAsString(id.ToString()+"|"+reply);
                return;
            }
            if(a[0]=="copydocx"){CopyDocumentFile(a[2]);view.CoreWebView2.PostWebMessageAsString(id.ToString()+"|copied");return;}
            if(a[0]=="dictate"){StartVoiceTyping();return;}
            if(a[0]=="draftready"){if(closeDraft!=null&&a[1]==closeTicket)closeDraft.TrySetResult(a[2]=="ok");return;}
            if(a[0]=="resume"){
                string known=null;
                if(System.Text.RegularExpressions.Regex.IsMatch(a[2],"^[a-f0-9]{64}$"))
                    using(var key=Registry.CurrentUser.OpenSubKey(FilePaths))if(key!=null)known=key.GetValue(a[2]) as string;
                if(!String.IsNullOrEmpty(known)&&File.Exists(known)){
                    var session=Serve(known,false);
                    if(session.Identity==a[2])reply=session.Fragment+"|"+Uri.EscapeDataString(Path.GetFileName(known));
                }
                view.CoreWebView2.PostWebMessageAsString(id.ToString()+"|"+reply);return;
            }
            if(a[0]!="open"&&a[0]!="save")return;
            bool save=a[0]=="save";using(FileDialog picker=save?(FileDialog)new SaveFileDialog():new OpenFileDialog()){
                var suggested=Path.GetFileName(Uri.UnescapeDataString(a[2]));
                string ext=Path.GetExtension(suggested).ToLowerInvariant();
                if(ext!=".txt"&&ext!=".md"&&ext!=".csv"&&ext!=".pptx"&&ext!=".xlsx"&&ext!=".odt"&&ext!=".ods"&&ext!=".odp")ext=".docx";
                picker.Filter=save?"Zagros Office (*"+ext+")|*"+ext:"Dokument (*.docx;*.txt;*.md;*.csv;*.pptx;*.xlsx;*.odt;*.ods;*.odp)|*.docx;*.txt;*.md;*.csv;*.pptx;*.xlsx;*.odt;*.ods;*.odp";
                picker.Title=save?Skrivrum.Ui("Spara dokument i Zagros Office","Gem dokument i Zagros Office"):Skrivrum.Ui("Öppna i Zagros Office","Åbn i Zagros Office");if(save){picker.FileName=suggested;picker.AddExtension=true;picker.DefaultExt=ext.Substring(1);}
                if(picker.ShowDialog(this)==DialogResult.OK){var session=Serve(picker.FileName,save);reply=session.Fragment+"|"+Uri.EscapeDataString(Path.GetFileName(picker.FileName));}
            }
        }catch(Exception ex){reply="error|"+Uri.EscapeDataString(ex.Message);}
        view.CoreWebView2.PostWebMessageAsString(id.ToString()+"|"+reply);
    }
    async void ClosingEditor(object sender,FormClosingEventArgs e) {
        if(allowClose||view.CoreWebView2==null||e.CloseReason==CloseReason.WindowsShutDown)return;
        e.Cancel=true;if(closing)return;closing=true;
        try {string result=await view.CoreWebView2.ExecuteScriptAsync("typeof writing==='undefined'?0:writing?2:(dirty||!!(doc&&doc.binding&&version!==fileRevision))?1:0");
            if(result=="2"){MessageBox.Show(this,Skrivrum.Ui("Zagros Office sparar filen. Stäng fönstret när sparandet är klart.","Zagros Office gemmer filen. Luk vinduet, når filen er gemt."),"Zagros Office");return;}
            if(result=="1"){
                closeTicket=Guid.NewGuid().ToString();closeDraft=new TaskCompletionSource<bool>();
                string prefix="draftready|"+closeTicket+"|";
                await view.CoreWebView2.ExecuteScriptAsync("Ribbon.flush().then(()=>saveDraft()).then(()=>chrome.webview.postMessage('"+prefix+"'+(dirty?'error':'ok')),()=>chrome.webview.postMessage('"+prefix+"error'))");
                var completed=await Task.WhenAny(closeDraft.Task,Task.Delay(6000));
                bool saved=completed==closeDraft.Task&&closeDraft.Task.Result;
                string pending=await view.CoreWebView2.ExecuteScriptAsync("!!(doc&&doc.binding&&version!==fileRevision)");
                string notice=!saved?Skrivrum.Ui("Utkastet kunde inte sparas. Stäng ändå?","Kladden kunne ikke gemmes. Luk alligevel?"):pending=="true"?Skrivrum.Ui("Dina ändringar finns i Zagros Offices utkast. Stäng utan att spara dem i originalfilen?","Dine ændringer er gemt i en kladde i Zagros Office. Luk uden at gemme i den oprindelige fil?"):null;
                if(notice!=null&&MessageBox.Show(this,notice,"Zagros Office",MessageBoxButtons.YesNo,MessageBoxIcon.Question)!=DialogResult.Yes)return;
            }
            allowClose=true;BeginInvoke((Action)Close);
        }catch{allowClose=MessageBox.Show(this,Skrivrum.Ui("Vill du stänga Zagros Office?","Vil du lukke Zagros Office?"),"Zagros Office",MessageBoxButtons.YesNo)==DialogResult.Yes;if(allowClose)BeginInvoke((Action)Close);}
        finally {closeDraft=null;closing=false;}
    }
    protected override void OnFormClosed(FormClosedEventArgs e){SavePlacement();foreach(var session in sessions)session.Stop();base.OnFormClosed(e);}
}

// Windows Spell Checking API. Every call stays on the machine.
internal static class WindowsSpelling {
    [ComImport, Guid("8e018a9d-2415-4677-bf08-794ea61f94bb"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IFactory {
        void Languages(out System.Runtime.InteropServices.ComTypes.IEnumString languages);
        void IsSupported([MarshalAs(UnmanagedType.LPWStr)] string language, out int supported);
        void Create([MarshalAs(UnmanagedType.LPWStr)] string language, out IChecker checker);
    }
    [ComImport, Guid("b6fd0b71-e2bc-4653-8d05-f197e412770b"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IChecker {
        void Language([MarshalAs(UnmanagedType.LPWStr)] out string tag);
        void Check([MarshalAs(UnmanagedType.LPWStr)] string text, out IErrors errors);
        void Suggest([MarshalAs(UnmanagedType.LPWStr)] string word, out System.Runtime.InteropServices.ComTypes.IEnumString suggestions);
    }
    [ComImport, Guid("803e3bd4-2828-4410-8290-418d1d73c762"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IErrors {
        [PreserveSig] int Next([MarshalAs(UnmanagedType.IUnknown)] out object error);
    }
    static void Release(object item){if(item!=null&&Marshal.IsComObject(item))Marshal.ReleaseComObject(item);}
    internal static string Lookup(string language, string payload, bool suggestions){
        if(payload.Length>16384)return "-";
        string[] words=payload.Split(',');
        if(words.Length>64||(suggestions&&words.Length!=1))return "-";
        for(int i=0;i<words.Length;i++){words[i]=Uri.UnescapeDataString(words[i]);if(words[i].Length<1||words[i].Length>64)return "-";}
        IFactory factory=null;IChecker checker=null;
        try{
            var type=Type.GetTypeFromCLSID(new Guid("7ab36653-1796-484b-bdfa-e74f1db7c1dc"));
            factory=(IFactory)Activator.CreateInstance(type);
            int supported;factory.IsSupported(language,out supported);if(supported==0)return "-";
            factory.Create(language,out checker);
            if(suggestions){
                System.Runtime.InteropServices.ComTypes.IEnumString items=null;
                try{
                    checker.Suggest(words[0],out items);var result=new List<string>();var item=new string[1];
                    while(result.Count<6&&items!=null&&items.Next(1,item,IntPtr.Zero)==0)
                        result.Add(Uri.EscapeDataString(item[0]));
                    return String.Join(",",result);
                }finally{Release(items);}
            }
            var flags=new System.Text.StringBuilder();
            foreach(string word in words){
                IErrors errors=null;object first=null;
                try{checker.Check(word,out errors);int hr=errors.Next(out first);if(hr<0)Marshal.ThrowExceptionForHR(hr);flags.Append(hr==0&&first!=null?'1':'0');}
                finally{Release(first);Release(errors);}
            }
            return flags.ToString();
        }catch(COMException){return "-";}catch(InvalidCastException){return "-";}
        finally{Release(checker);Release(factory);}
    }
}
