using System;
using System.Collections.Generic;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Text;
using System.Threading;

// One Explorer launch authorizes access to this specific document.
internal sealed class FileSession {
    readonly string path, ticket, identity;
    readonly long limit;
    readonly TcpListener server;
    static readonly char[] LineEnd = { '\r' };
    static readonly char[] RequestSeparator = { ' ' };
    volatile bool stopped;
    bool newFile;
    public void Stop() { stopped=true; }

    static string Digest(byte[] data) {
        using (SHA256 sha = SHA256.Create()) return BitConverter.ToString(sha.ComputeHash(data)).Replace("-", "").ToLowerInvariant();
    }
    public FileSession(string source):this(source,false) {}
    public FileSession(string source,bool allowCreate) {
        path = new FileInfo(source).FullName;
        string ext = Path.GetExtension(path).ToLowerInvariant();
        if (ext != ".txt" && ext != ".md" && ext != ".csv" && ext != ".docx" && ext != ".xlsx" && ext != ".pptx" && ext != ".ods" && ext != ".odt" && ext != ".odp") throw new IOException("Välj DOCX, XLSX, PPTX, ODT, ODS, ODP, TXT, MD eller CSV.");
        limit = ((ext == ".txt" || ext == ".md" || ext == ".csv") ? 8L : (ext == ".pptx" || ext == ".odp") ? 150L : 40L) * 1024 * 1024;
        newFile=allowCreate&&!File.Exists(path);
        if(!newFile)ReadCurrent();
        identity = Digest(Encoding.UTF8.GetBytes(path.ToUpperInvariant()));
        byte[] secret = new byte[32];
        using (RandomNumberGenerator rng = RandomNumberGenerator.Create()) rng.GetBytes(secret);
        ticket = BitConverter.ToString(secret).Replace("-", "").ToLowerInvariant();
        server = new TcpListener(IPAddress.Loopback, 0);
        server.Start(8);
    }
    byte[] ReadCurrent() {
        using (FileStream input = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.Read)) {
            if (input.Length > limit) throw new IOException("Dokumentet är för stort.");
            using (MemoryStream result = new MemoryStream()) { input.CopyTo(result); return result.ToArray(); }
        }
    }
    internal string Identity { get { return identity; } }
    public string Fragment {
        get { return "#fil=" + ((IPEndPoint)server.LocalEndpoint).Port + "." + ticket + "." + identity; }
    }
    public void Run() {
        try {
            while (!stopped) {
                if (!server.Pending()) { Thread.Sleep(175); continue; }
                using (TcpClient client = server.AcceptTcpClient()) {
                    client.ReceiveTimeout = 20000; client.SendTimeout = 20000;
                    try { Serve(client.GetStream()); } catch (IOException) {} catch (SocketException) {}
                }
            }
        } finally { server.Stop(); }
    }
    static string ReadLine(Stream input, ref int budget) {
        var data = new List<byte>();
        while (--budget > 0) { int b = input.ReadByte(); if (b < 0) throw new EndOfStreamException();
            if (b == 10) return Encoding.ASCII.GetString(data.ToArray()).TrimEnd(LineEnd);
            data.Add((byte)b);
        }
        throw new IOException("För långa huvuden.");
    }
    void Serve(NetworkStream stream) {
        int budget = 16384;
        string[] start = ReadLine(stream, ref budget).Split(RequestSeparator);
        if (start.Length != 3 || start[1] != "/dokument") return;
        var headers = new Dictionary<string,string>(StringComparer.OrdinalIgnoreCase);
        string line;
        while ((line = ReadLine(stream, ref budget)).Length != 0) {
            int i = line.IndexOf(':'); if (i < 1) return;
            headers[line.Substring(0,i)] = line.Substring(i+1).Trim();
        }
        string host, origin, key;
        if (!headers.TryGetValue("Host",out host) || host != "127.0.0.1:" + ((IPEndPoint)server.LocalEndpoint).Port ||
            !headers.TryGetValue("Origin",out origin) || origin != "null") return;
        if (start[0] == "OPTIONS") { Reply(stream,204,null,null); return; }
        if (!headers.TryGetValue("X-Papyra-Key",out key) || key != ticket) { Reply(stream,403,null,null); return; }
        try {
            if (start[0] == "DELETE") { stopped = true; Reply(stream,204,null,null); return; }
            if (start[0] == "GET") {
                byte[] data = newFile ? new byte[0] : ReadCurrent(); Reply(stream,200,data,Digest(data)); return;
            }
            if (start[0] != "PUT") { Reply(stream,405,null,null); return; }
            string raw, expected; int length;
            if (!headers.TryGetValue("Content-Length",out raw) || !Int32.TryParse(raw,out length) || length < 0 || length > limit ||
                !headers.TryGetValue("X-Papyra-Version",out expected)) { Reply(stream,400,null,null); return; }
            byte[] bytes = new byte[length]; int offset = 0;
            while (offset < length) { int n = stream.Read(bytes,offset,length-offset); if (n == 0) return; offset += n; }
            // Serialize the check and replacement across separate windows for the same file.
            using (Mutex mutex = new Mutex(false, "Local\\Papyra.Doc." + identity)) {
                bool locked = false;
                try {
                    try { locked = mutex.WaitOne(5000); } catch (AbandonedMutexException) { locked = true; }
                    if (!locked) { Reply(stream,423,null,null); return; }
                    string tmp = Path.Combine(Path.GetDirectoryName(path), ".papyra-" + Guid.NewGuid().ToString("N") + ".tmp");
                    try {
                        using (FileStream output = new FileStream(tmp, FileMode.CreateNew, FileAccess.Write, FileShare.None)) { output.Write(bytes,0,bytes.Length); output.Flush(true); }
                        if(newFile){
                            if(File.Exists(path)||expected!=Digest(new byte[0])){Reply(stream,409,null,null);return;}
                            File.Move(tmp,path);newFile=false;
                        }else using (FileStream current = new FileStream(path,FileMode.Open,FileAccess.Read,FileShare.Read | FileShare.Delete))
                        using (SHA256 sha = SHA256.Create()) {
                            if (current.Length>limit || BitConverter.ToString(sha.ComputeHash(current)).Replace("-","").ToLowerInvariant()!=expected) { Reply(stream,409,null,null); return; }
                            File.Replace(tmp,path,null);
                        }
                    } finally { if (File.Exists(tmp)) File.Delete(tmp); }
                    Reply(stream,200,null,Digest(bytes));
                } finally { if (locked) mutex.ReleaseMutex(); }
            }
        } catch (FileNotFoundException) { Reply(stream,404,null,null); }
          catch (UnauthorizedAccessException) { Reply(stream,403,null,null); }
          catch (IOException) { Reply(stream,423,null,null); }
    }
    void Reply(Stream stream,int status,byte[] data,string version) {
        string name = Convert.ToBase64String(Encoding.UTF8.GetBytes(Path.GetFileName(path)));
        string header = "HTTP/1.1 " + status + " " + (status < 300 ? "OK" : "Error") + "\r\nConnection: close\r\nCache-Control: no-store\r\n" +
            "Access-Control-Allow-Origin: null\r\nAccess-Control-Allow-Private-Network: true\r\nAccess-Control-Allow-Methods: GET, PUT, DELETE, OPTIONS\r\n" +
            "Access-Control-Allow-Headers: X-Papyra-Key, X-Papyra-Version, Content-Type\r\nAccess-Control-Expose-Headers: X-Papyra-Name, X-Papyra-Version\r\n" +
            "Content-Type: application/octet-stream\r\nContent-Length: " + (data == null ? 0 : data.Length) + "\r\n" +
            (version == null ? "" : "X-Papyra-Version: " + version + "\r\nX-Papyra-Name: " + name + "\r\n") + "\r\n";
        byte[] head = Encoding.ASCII.GetBytes(header); stream.Write(head,0,head.Length);
        if (data != null) stream.Write(data,0,data.Length);
    }
}

