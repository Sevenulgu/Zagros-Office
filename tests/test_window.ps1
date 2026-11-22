# Run in the Windows CI account. Exercise persisted form state without showing or installing the app.
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Windows.Forms
$root=(Resolve-Path '.').Path
foreach($dll in 'Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll'){
    [void][Reflection.Assembly]::LoadFrom((Join-Path "$root\windows\webview2" $dll))
}
$assembly=[Reflection.Assembly]::LoadFrom("$root\build\Zagros Office.exe")
$type=$assembly.GetType('EditorWindow',$true)
$flags=[Reflection.BindingFlags]'Instance,NonPublic'
$ctor=$type.GetConstructors($flags)[0]
$save=$type.GetMethod('SavePlacement',$flags)
$key='HKCU:\Software\Skrivrum\PapyraWindow'
# This test owns a new registry key in a disposable runner profile.
if(Test-Path $key){throw 'Use an isolated test account for window placement.'}
$first=$null
$second=$null
try{
    $first=$ctor.Invoke(@("$root\app",$env:TEMP,''))
    $first.WindowState='Normal'
    $work=[Windows.Forms.Screen]::PrimaryScreen.WorkingArea
    $first.Bounds=[Drawing.Rectangle]::new($work.Left+8,$work.Top+8,640,440)
    [void]$save.Invoke($first,@())
    $second=$ctor.Invoke(@("$root\app",$env:TEMP,''))
    if($second.WindowState -ne 'Normal' -or $second.Bounds -ne $first.Bounds){throw "Window placement mismatch $($second.Bounds) / $($first.Bounds)"}
    $second.Dispose();$second=$null
    Set-ItemProperty $key -Name X -Value 30000
    Set-ItemProperty $key -Name Y -Value 30000
    $second=$ctor.Invoke(@("$root\app",$env:TEMP,''))
    if(!([Windows.Forms.Screen]::FromRectangle($second.Bounds).WorkingArea.Contains($second.Bounds))){throw 'Restored off screen'}
    Write-Output 'Verified restored native bounds and return from a disconnected screen.'
}finally{
    if($null -ne $first){$first.Dispose()}
    if($null -ne $second){$second.Dispose()}
    if(Test-Path $key){Remove-Item $key}
}
