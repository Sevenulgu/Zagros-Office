$ErrorActionPreference = 'Stop'
$flags=[Reflection.BindingFlags]'Static,NonPublic'
$asm=[Reflection.Assembly]::LoadFile((Resolve-Path 'build/Zagros Office.exe').Path)
$check=$asm.GetType('Skrivrum').GetMethod('VerifyEditor',$flags)
if (!$check) { throw 'Editor verification missing' }
$dir=New-Item -ItemType Directory -Path (Join-Path $env:TEMP ('Zagros-test-'+[guid]::NewGuid()))
$file=Join-Path $dir.FullName 'Zagros Office.html'
try {
    foreach ($case in 'missing','original','changed') {
        if ($case -eq 'original') { Copy-Item -LiteralPath 'build/Papyra.html' -Destination $file }
        if ($case -eq 'changed') { Add-Content -LiteralPath $file -Value 'test' }
        $rejected=$false
        try { $check.Invoke($null,@($dir.FullName)) }
        catch { if ($_.Exception.GetBaseException() -isnot [IO.InvalidDataException]) {throw};$rejected=$true }
        if ($rejected -eq ($case -eq 'original')) { throw "Editor integrity check failed for $case" }
    }
    Write-Output 'Missing, original and changed editor verified'
} finally {
    if (Test-Path -LiteralPath $file) { Remove-Item -LiteralPath $file }
    Remove-Item -LiteralPath $dir.FullName
}