using System;
using System.Runtime.InteropServices;
using System.Runtime.InteropServices.ComTypes;

internal static class ShellIdentity {
    internal const string AppId = "Papyra.Skrivprogram.Desktop";
    [DllImport("shell32.dll", CharSet=CharSet.Unicode, ExactSpelling=true)]
    static extern int SetCurrentProcessExplicitAppUserModelID(string id);
    internal static void SetProcess() { Marshal.ThrowExceptionForHR(SetCurrentProcessExplicitAppUserModelID(AppId)); }

    [ComImport, Guid("00021401-0000-0000-C000-000000000046")] class ShellLink {}
    [StructLayout(LayoutKind.Sequential)] struct Key { internal Guid format; internal uint id; }
    [StructLayout(LayoutKind.Sequential)] struct Variant {
        internal ushort type, reserved1, reserved2, reserved3;
        internal IntPtr value, padding;
    }
    [ComImport, Guid("886D8EEB-8CF2-4446-8D02-CDBA1DBDCF99"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IPropertyStore {
        void GetCount(out uint count);
        void GetAt(uint index,out Key key);
        void GetValue(ref Key key,out Variant value);
        void SetValue(ref Key key,ref Variant value);
        void Commit();
    }
    [DllImport("ole32.dll")] static extern int PropVariantClear(ref Variant value);
    static void VerifyShortcutId(string path,Key key) {
        object saved=new ShellLink();
        try {
            ((IPersistFile)saved).Load(path,0);
            Variant value;
            ((IPropertyStore)saved).GetValue(ref key,out value);
            try { if(value.type!=31||Marshal.PtrToStringUni(value.value)!=AppId)
                    throw new System.IO.IOException("Windows kunde inte verifiera Zagros Offices identitet i Start-menyn."); }
            finally { PropVariantClear(ref value); }
        } finally { Marshal.FinalReleaseComObject(saved); }
    }
    internal static void StampShortcut(string path) {
        object link=new ShellLink();
        Key key=new Key { format=new Guid("9F4C2855-9F79-4B39-A8D0-E1D42DE1D5F3"),id=5 };
        try {
            IPersistFile file=(IPersistFile)link;
            file.Load(path,2);
            Variant value=new Variant {type=31,value=Marshal.StringToCoTaskMemUni(AppId)};
            try { IPropertyStore props=(IPropertyStore)link;props.SetValue(ref key,ref value);props.Commit();file.Save(path,true); }
            finally { Marshal.FreeCoTaskMem(value.value); }
        } finally { Marshal.FinalReleaseComObject(link); }
        VerifyShortcutId(path,key);
    }
}
