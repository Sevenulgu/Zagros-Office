using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Runtime.InteropServices;

internal static class NativeLoader {
    internal const string Name = "WebView2Loader.dll";
    // Restrict the native dependency search to the DLL's directory and Windows System32.
    const uint SafeSearch = 0x100 | 0x800;
    [DllImport("kernel32.dll", ExactSpelling=true, CharSet=CharSet.Unicode, SetLastError=true)]
    static extern IntPtr LoadLibraryExW(string path, IntPtr reserved, uint flags);
    [DllImport("kernel32.dll", ExactSpelling=true, CharSet=CharSet.Ansi, SetLastError=true)]
    static extern IntPtr GetProcAddress(IntPtr module, string name);
    [DllImport("kernel32.dll", ExactSpelling=true)] static extern bool FreeLibrary(IntPtr module);

    static string[] Candidates() {
        return IntPtr.Size == 4 ? new[]{"x86"} : new[]{"arm64","x64"};
    }
    static byte[] Resource(string arch) {
        var asm=typeof(NativeLoader).Assembly;
        using(var source=asm.GetManifestResourceStream("Papyra.Loader."+arch)){
            if(source==null)throw new InvalidDataException("Installationspaketet saknar laddningsfilen för "+arch+".");
            using(var bytes=new MemoryStream()){source.CopyTo(bytes);return bytes.ToArray();}
        }
    }
    static bool Matches(string path,byte[] expected) {
        var file=new FileInfo(path);
        return file.Exists && file.Length==expected.Length && File.ReadAllBytes(path).SequenceEqual(expected);
    }
    // A successful startup keeps one reference for the lifetime of the editor process.
    static bool TryLoad(string path,bool keep,out int code) {
        IntPtr module=LoadLibraryExW(Path.GetFullPath(path),IntPtr.Zero,SafeSearch);
        if(module==IntPtr.Zero){code=Marshal.GetLastWin32Error();return false;}
        bool usable=false;
        try {
            usable=GetProcAddress(module,"CreateCoreWebView2EnvironmentWithOptions")!=IntPtr.Zero
                &&GetProcAddress(module,"GetAvailableCoreWebView2BrowserVersionString")!=IntPtr.Zero;
            code=usable?0:127;return usable;
        }finally{if(!usable||!keep)FreeLibrary(module);}
    }
    static void Place(string path,byte[] bytes) {
        if(Matches(path,bytes))return;
        Directory.CreateDirectory(Path.GetDirectoryName(path));
        string temp=path+"."+Guid.NewGuid().ToString("N")+".tmp";
        try{
            File.WriteAllBytes(temp,bytes);
            try{if(File.Exists(path))File.Replace(temp,path,null);else File.Move(temp,path);}
            catch(IOException){if(!Matches(path,bytes))throw;}
        }finally{if(File.Exists(temp))File.Delete(temp);}
    }
    static string ExtractCompatible(string baseFolder,bool keep,List<string> details) {
        foreach(string arch in Candidates()){
            string path=Path.Combine(baseFolder,arch,Name);
            try{
                Place(path,Resource(arch));int error;
                if(TryLoad(path,keep,out error))return path;
                details.Add(arch+" ("+error+"): "+new Win32Exception(error).Message);
            }catch(IOException ex){details.Add(arch+": "+ex.Message);}
             catch(UnauthorizedAccessException ex){details.Add(arch+": "+ex.Message);}
        }
        throw new IOException("Windows kunde inte ladda Zagros Offices medföljande "+Name+".\n"+String.Join("\n",details.ToArray()));
    }
    internal static string ForInstall(string stage) {
        return ExtractCompatible(Path.Combine(stage,"skrivmotor"),false,new List<string>());
    }
    internal static string Activate(string folder) {
        var details=new List<string>();string installed=Path.Combine(folder,Name);
        try{
            if(Candidates().Any(arch=>Matches(installed,Resource(arch)))){
                int error;if(TryLoad(installed,true,out error))return folder;
                details.Add("Programmappen ("+error+"): "+new Win32Exception(error).Message);
            }
        }catch(IOException ex){details.Add(ex.Message);}
         catch(UnauthorizedAccessException ex){details.Add(ex.Message);}
        string cache=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "Skrivrum","Skrivmotor",typeof(NativeLoader).Assembly.GetName().Version.ToString());
        return Path.GetDirectoryName(ExtractCompatible(cache,true,details));
    }
}
