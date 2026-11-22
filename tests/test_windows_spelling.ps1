$ErrorActionPreference = 'Stop'
$exe = (Resolve-Path 'out/Zagros-Office-16.0-Installera.exe').Path
$assembly = [Reflection.Assembly]::LoadFrom($exe)
$type = $assembly.GetType('WindowsSpelling',$true)
$lookup = $type.GetMethod('Lookup',[Reflection.BindingFlags]'NonPublic,Static')
foreach ($sample in @(@('sv-SE','intresant','intressant'),@('en-US','speling','spelling'))) {
    $language,$wrong,$right = $sample
    $flags = $lookup.Invoke($null,@($language,($wrong+','+$right),$false))
    if ($flags -eq '-') { Write-Output "No installed $language Windows dictionary"; continue }
    if ($flags -ne '10') { throw "Unexpected check result for $language ($flags)" }
    $suggestions = $lookup.Invoke($null,@($language,$wrong,$true)).Split(',')
    if ($suggestions -notcontains $right) { throw "Expected $right among $language suggestions" }
    Write-Output "Windows spell checker verified for $language"
}
if ($lookup.Invoke($null,@('zz-ZZ','text',$false)) -ne '-') { throw 'Missing dictionary fallback failed' }
