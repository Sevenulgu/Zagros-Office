using System;
using System.IO;
using System.Text;
using System.Net;
using System.Security.Cryptography;
using System.Runtime.Serialization;
using System.Runtime.Serialization.Json;
using System.Diagnostics;
using System.Threading.Tasks;
using System.Reflection;
using System.Windows.Forms;
using System.Text.RegularExpressions;

// No document data or user-supplied URLs enter the update protocol.
internal static class OfficeUpdates {
    const string Api = "https://api.github.com/repos/Sevenulgu/Zagros-Office/releases/";
    const int MaxPackage = 128 * 1024 * 1024;
    internal static readonly string Folder = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Zagros Office","Updates");
    static readonly string Key = Path.Combine(Folder,"access.bin");
    static readonly string Off = Path.Combine(Folder,"disabled");
    static readonly Version Current = Assembly.GetExecutingAssembly().GetName().Version;
    static readonly object Gate = new object();
    static bool busy;
    static string outcome = "idle";
    static int revision;
    internal static event Action StateChanged;
    static string offered;
    static bool accessDenied;
    static void Publish() { var handler = StateChanged; if (handler != null) handler(); }
    static string pending, digest, status = Skrivrum.Ui("Ingen kontroll har slutförts ännu.","Der er endnu ikke udført en kontrol.");
    static System.Windows.Forms.Timer timer;
    static bool Enabled { get { return !File.Exists(Off); } }

    [DataContract] sealed class Release {
        [DataMember] public string tag_name { get; set; }
        [DataMember] public bool draft { get; set; }
        [DataMember] public bool prerelease { get; set; }
        [DataMember] public Asset[] assets { get; set; }
    }
    [DataContract] sealed class Asset {
        [DataMember] public long id { get; set; }
        [DataMember] public string name { get; set; }
        [DataMember] public string digest { get; set; }
        [DataMember] public long size { get; set; }
        [DataMember] public string state { get; set; }
    }
    static Asset SelectAsset(byte[] json, Version current, out Version version) {
        Release release;
        using (var stream = new MemoryStream(json))
            release = (Release)new DataContractJsonSerializer(typeof(Release)).ReadObject(stream);
        if (release == null || release.draft || release.prerelease ||
            !Regex.IsMatch(release.tag_name ?? "", @"\Av[0-9]+\.[0-9]+\.[0-9]+\z"))
            throw new InvalidDataException(Skrivrum.Ui("Ogiltig utgåva.","Ugyldig version."));
        var number = release.tag_name.Substring(1);
        version = new Version(number + ".0");
        if (version <= current) return null;
        var name = "Zagros-Office-" + number + "-Installera.exe";
        foreach (var asset in release.assets ?? new Asset[0]) {
            if (asset != null && asset.name == name && asset.id > 0 && asset.state == "uploaded" &&
                asset.size > 0 && asset.size <= MaxPackage &&
                Regex.IsMatch(asset.digest ?? "", @"\Asha256:[a-f0-9]{64}\z")) return asset;
        }
        throw new InvalidDataException(Skrivrum.Ui("Utgåvan saknar ett verifierbart Windows-paket.","Versionen mangler en Windows-pakke, som kan bekræftes."));
    }

    static void EnsureTls() {
        try {
            ServicePointManager.SecurityProtocol |= SecurityProtocolType.Tls12 | (SecurityProtocolType)12288;
        } catch {
            try { ServicePointManager.SecurityProtocol |= SecurityProtocolType.Tls12; } catch {}
        }
    }

    static bool IsRedirect(HttpStatusCode code) {
        int n = (int)code;
        return n == 301 || n == 302 || n == 303 || n == 307 || n == 308;
    }

    static byte[] Download(string suffix, string token, bool binary, int limit) {
        EnsureTls();
        var url = new Uri(Api + suffix);
        for (int i=0; i<5; i++) {
            var req = (HttpWebRequest)WebRequest.Create(url);
            req.Method = "GET";
            req.UserAgent = "ZagrosOffice/" + Current;
            req.Accept = binary ? "application/octet-stream" : "application/vnd.github+json";
            if (!binary && i == 0) req.Headers["X-GitHub-Api-Version"] = "2022-11-28";
            req.AllowAutoRedirect = false;
            req.Timeout = 30000;
            req.ReadWriteTimeout = 60000;
            // Redirects use a signed download URL and never receive the GitHub credential.
            if (i == 0 && token.Length > 0) req.Headers["Authorization"] = "Bearer " + token;
            using (var response = (HttpWebResponse)req.GetResponse()) {
                if (IsRedirect(response.StatusCode) && !string.IsNullOrEmpty(response.Headers["Location"])) {
                    var next = new Uri(url,response.Headers["Location"]);
                    bool trustedHost = binary
                        ? (next.Host.EndsWith(".githubusercontent.com",StringComparison.OrdinalIgnoreCase) ||
                           next.Host.Equals("github.com",StringComparison.OrdinalIgnoreCase))
                        : next.Host.Equals("api.github.com",StringComparison.OrdinalIgnoreCase);
                    if (next.Scheme != "https" || !next.IsDefaultPort || next.UserInfo.Length != 0 || !trustedHost)
                        throw new InvalidDataException(Skrivrum.Ui("Okänd hämtningsadress.","Ukendt downloadadresse."));
                    url = next;
                    continue;
                }
                if (response.StatusCode != HttpStatusCode.OK || response.ContentLength > limit)
                    throw new InvalidDataException(Skrivrum.Ui("Felaktig paketstorlek.","Forkert pakkestørrelse."));
                using (var input = response.GetResponseStream())
                using (var data = new MemoryStream()) {
                    int n; var buf = new byte[65536];
                    while ((n=input.Read(buf,0,buf.Length))>0) {
                        if (data.Length + n > limit) throw new InvalidDataException(Skrivrum.Ui("För stort paket.","Pakken er for stor."));
                        data.Write(buf,0,n);
                    }
                    return data.ToArray();
                }
            }
        }
        throw new InvalidDataException(Skrivrum.Ui("För många omdirigeringar.","For mange omdirigeringer."));
    }

    static byte[] DownloadWithPublicFallback(string suffix, ref string token, bool binary, int limit) {
        try {
            return Download(suffix, token, binary, limit);
        } catch (WebException e) {
            var response = e.Response as HttpWebResponse;
            if (token.Length > 0 && response != null && ((int)response.StatusCode == 401 || (int)response.StatusCode == 403)) {
                try { response.Dispose(); } catch {}
                // Saved token may be expired or revoked while the public repository is readable without auth.
                token = "";
                return Download(suffix, "", binary, limit);
            }
            throw;
        }
    }

    static void Verify(Stream stream, string expected) {
        using (var sha = SHA256.Create()) {
            string hash = BitConverter.ToString(sha.ComputeHash(stream)).Replace("-","").ToLowerInvariant();
            if ("sha256:" + hash != expected) throw new InvalidDataException(Skrivrum.Ui("Kontrollsumman stämmer inte. Installationen har stoppats.","Kontrolsummen stemmer ikke. Installationen er stoppet."));
        }
    }

    static string ReadToken() {
        if (!File.Exists(Key)) return "";
        try {
            return Encoding.UTF8.GetString(ProtectedData.Unprotect(File.ReadAllBytes(Key),null,DataProtectionScope.CurrentUser)).Trim();
        } catch {
            try { File.Delete(Key); } catch {}
            return "";
        }
    }

    static void Clean() {
        if (!Directory.Exists(Folder)) return;
        foreach (string file in Directory.GetFiles(Folder,"*.exe"))
            if (Regex.IsMatch(Path.GetFileName(file),@"\A[a-f0-9]{32}\.exe\z") &&
                File.GetLastWriteTimeUtc(file) < DateTime.UtcNow.AddDays(-1)) {
                try { File.Delete(file); } catch (IOException) {} catch (UnauthorizedAccessException) {}
            }
    }

    static FileVersionInfo ReadVersionInfoRetry(string path) {
        for (int attempt = 0; attempt < 4; attempt++) {
            try {
                return FileVersionInfo.GetVersionInfo(path);
            } catch (IOException) {
                if (attempt == 3) throw;
                System.Threading.Thread.Sleep(250);
            } catch (UnauthorizedAccessException) {
                if (attempt == 3) throw;
                System.Threading.Thread.Sleep(250);
            }
        }
        return FileVersionInfo.GetVersionInfo(path);
    }

    static string Check(int ticket, out bool current) {
        current = false;
        string path = null;
        try {
            var token = ReadToken();
            Version next;
            var asset = SelectAsset(DownloadWithPublicFallback("latest",ref token,false,2*1024*1024),Current,out next);
            current = asset == null;
            if (current) return Skrivrum.Ui("Ingen nyare publicerad version finns.","Der findes ingen nyere udgivet version.");
            lock (Gate) {
                if (ticket != revision) return "";
                offered = next.ToString(3);
                status = Skrivrum.Ui("Hämtar version ","Henter version ") + offered + " …";
            }
            Publish();
            byte[] data = DownloadWithPublicFallback("assets/" + asset.id,ref token,true,(int)asset.size);
            if (data.Length != asset.size) throw new InvalidDataException(Skrivrum.Ui("Ofullständig hämtning.","Ufuldstændig download."));
            using (var stream = new MemoryStream(data)) Verify(stream,asset.digest);
            Directory.CreateDirectory(Folder);
            path = Path.Combine(Folder,Guid.NewGuid().ToString("N")+".exe");
            using (var stream = new FileStream(path,FileMode.CreateNew,FileAccess.Write,FileShare.None))
                stream.Write(data,0,data.Length);
            var info = ReadVersionInfoRetry(path);
            if (info.ProductName != "Zagros Office" || info.FileVersion != next.ToString())
                throw new InvalidDataException(Skrivrum.Ui("Installationsfilen har fel produktnamn eller version.","Installationsfilen har et forkert produktnavn eller versionsnummer."));
            lock (Gate) {
                if (ticket != revision || !Enabled) return "";
                pending = path; digest = asset.digest; path = null;
            }
            return "Version " + next.ToString(3) + Skrivrum.Ui(" är verifierad och installeras när du stänger Zagros Office."," er bekræftet og installeres, når du lukker Zagros Office.");
        } catch (WebException e) {
            var response = e.Response as HttpWebResponse;
            if (response != null) {
                using (response) {
                    int code = (int)response.StatusCode;
                    if (code == 403 && response.Headers["X-RateLimit-Remaining"] == "0") {
                        lock (Gate) { if (ticket == revision) accessDenied = true; }
                        return Skrivrum.Ui("GitHubs tillfälliga anropsgräns är nådd. Försök igen om en stund eller anslut GitHub.","GitHubs midlertidige forespørgselsgrænse er nået. Prøv igen lidt senere, eller forbind GitHub.");
                    }
                    if (code==401 || code==404 || code==403) {
                        lock (Gate) { if (ticket == revision) accessDenied = true; }
                        return Skrivrum.Ui("GitHub nekade åtkomst (HTTP "+code+"). Kontrollera läsbehörigheten för Zagros-Office eller försök senare.","GitHub afviste adgang (HTTP "+code+"). Kontrollér læseadgangen til Zagros-Office, eller prøv igen senere.");
                    }
                    return Skrivrum.Ui("GitHub svarade med felkod HTTP "+code+". Försök igen om en stund.","GitHub svarede med fejlkode HTTP "+code+". Prøv igen lidt senere.");
                }
            }
            return Skrivrum.Ui("Kunde inte nå GitHub ("+e.Status+"). Försök igen när du är ansluten.","Kunne ikke kontakte GitHub ("+e.Status+"). Prøv igen, når du har forbindelse.");
        } catch (InvalidDataException e) { return e.Message; }
        catch (Exception e) { return Skrivrum.Ui("Uppdateringen kunde inte verifieras eller sparas ("+e.GetType().Name+"). Den installerade versionen är kvar.","Opdateringen kunne ikke bekræftes eller gemmes ("+e.GetType().Name+"). Den installerede version er bevaret."); }
        finally { if (path != null) try { File.Delete(path); } catch {} }
    }

    internal static void Start() {
        timer = new System.Windows.Forms.Timer { Interval=6*60*60*1000 };
        timer.Tick += (s,e)=>Begin();
        timer.Start();
        Task.Run(()=>{try { Clean(); } catch {}});
        Begin();
    }
    static void Begin() {
        lock (Gate) {
            if (busy || pending != null || !Enabled) return;
            int ticket = revision;
            busy = true; offered = null; accessDenied = false;
            status = Skrivrum.Ui("Söker efter nya utgåvor …","Søger efter nye versioner …");
            Publish();
            Task.Run(()=>{
                bool current;
                var result = Check(ticket, out current);
                lock (Gate) {
                    busy = false;
                    if (ticket == revision) { status = result; outcome = current ? "current" : pending != null ? "ready" : "failed"; }
                    else if (Enabled && File.Exists(Key)) Begin();
                }
                Publish();
            });
        }
    }
    static void Reset(string message) {
        lock (Gate) {
            revision++;
            outcome = "idle";
            pending = digest = offered = null; accessDenied = false;
            status = message;
        }
    }
    static bool Connect(Form owner) {
        using (var form=new Form { Text="GitHub • Zagros Office", StartPosition=FormStartPosition.CenterParent,
            FormBorderStyle=FormBorderStyle.FixedDialog, MaximizeBox=false, MinimizeBox=false,
            AutoScaleMode=AutoScaleMode.Font, ClientSize=new System.Drawing.Size(440,164) }) {
            var box=new TextBox { Left=16,Top=73,Width=408,UseSystemPasswordChar=true,MaxLength=512,AccessibleName="GitHub-token" };
            var ok=new Button { Left=298,Top=116,Width=126,Text=Skrivrum.Ui("Anslut","Opret forbindelse"),DialogResult=DialogResult.OK };
            var cancel=new Button { Left=188,Top=116,Width=100,Text=Skrivrum.Ui("Avbryt","Annuller"),DialogResult=DialogResult.Cancel };
            form.Controls.AddRange(new Control[]{new Label{Left=16,Top=14,Width=410,Height=55,
                Text=Skrivrum.Ui("Ange en personlig GitHub-token med endast läsrättighet för Contents i Sevenulgu/Zagros-Office. Windows krypterar den för ditt användarkonto.","Angiv et personligt GitHub-token med læseadgang til Contents i Sevenulgu/Zagros-Office. Windows krypterer det til din brugerkonto.")},box,ok,cancel});
            form.AcceptButton=ok; form.CancelButton=cancel;
            if (form.ShowDialog(owner)!=DialogResult.OK) return false;
            var value=box.Text.Trim();
            if (!Regex.IsMatch(value,@"\Agithub_pat_[a-zA-Z0-9_]{20,490}\z"))
                throw new InvalidDataException(Skrivrum.Ui("Ange en finmaskig GitHub-token (github_pat_…).","Angiv en GitHub-token med detaljerede tilladelser (github_pat_…)."));
            var bytes=ProtectedData.Protect(Encoding.UTF8.GetBytes(value),null,DataProtectionScope.CurrentUser);
            Directory.CreateDirectory(Folder);
            File.WriteAllBytes(Key,bytes);
            return true;
        }
    }
    internal static string Command(Form owner, string action) {
        string error = null;
        try {
            if (action=="connect" && Connect(owner)) { Reset("Ansluten."); Begin(); }
            if (action=="forget") { if (File.Exists(Key)) File.Delete(Key); Reset(Skrivrum.Ui("GitHub-åtkomsten har tagits bort.","Adgangen til GitHub er fjernet.")); }
            if (action=="off") {
                Directory.CreateDirectory(Folder);
                File.WriteAllText(Off,"off");
                Reset(Skrivrum.Ui("Automatiska uppdateringar är avstängda.","Automatiske opdateringer er slået fra."));
            }
            if (action=="on") { if (File.Exists(Off)) File.Delete(Off); Begin(); }
            if (action=="check") Begin();
        } catch (InvalidDataException e) { error=e.Message; }
        catch { error=Skrivrum.Ui("Det gick inte att spara inställningen på datorn.","Indstillingen kunne ikke gemmes på computeren."); }
        lock (Gate) return (Enabled?"1":"0")+"|"+(File.Exists(Key)?"1":"0")+"|"+(busy?"1":"0")+"|"+
            (error ?? (!Enabled ? Skrivrum.Ui("Automatiska uppdateringar är avstängda.","Automatiske opdateringer er slået fra.") : status))+"|"+offered+"|"+
            (pending != null ? "ready" : accessDenied ? "access" : busy ? "checking" : outcome);
    }

    // Only the in-memory result of this session's trusted API response may be launched.
    internal static void OnExit() {
        if (timer != null) timer.Dispose();
        lock (Gate) {
            if (!Enabled || pending == null) return;
            using (var file = File.Open(pending,FileMode.Open,FileAccess.Read,FileShare.Read)) {
                Verify(file,digest);
                Process.Start(new ProcessStartInfo(pending,"--apply-update "+Process.GetCurrentProcess().Id) {
                    UseShellExecute=false, WorkingDirectory=Folder
                });
            }
        }
    }
    internal static bool CanInstall(string installed, string parentId) {
        int id;
        if (!int.TryParse(parentId,out id) || id<=0 || !Enabled || !File.Exists(installed)) return false;
        string self = Assembly.GetExecutingAssembly().Location;
        if (!String.Equals(Path.GetDirectoryName(self),Folder,StringComparison.OrdinalIgnoreCase) ||
            !Regex.IsMatch(Path.GetFileName(self),@"\A[a-f0-9]{32}\.exe\z")) return false;
        try { using (var parent = Process.GetProcessById(id)) {
            if (!parent.WaitForExit(30000)) return false;
        }} catch (ArgumentException) {}
        var info = FileVersionInfo.GetVersionInfo(installed);
        return info.ProductName=="Zagros Office" && new Version(info.FileVersion)<Current && Enabled;
    }
    internal static void Forget() {
        if (File.Exists(Key)) File.Delete(Key);
        if (File.Exists(Off)) File.Delete(Off);
    }
}
