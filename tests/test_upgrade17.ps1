$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
$zipFile = Join-Path $repo 'out\Zagros-Office-18.0-Windows.zip'
$tempRoot = Join-Path ([IO.Path]::GetTempPath()) ('Zagros-verifiering-' + [guid]::NewGuid().ToString('N'))
$old = Join-Path $tempRoot 'Programs\Skrivrum'
$new = Join-Path $tempRoot 'Programs\Zagros Office'
[void](New-Item -ItemType Directory -Path $old -Force)
try {
    Expand-Archive -LiteralPath $zipFile -DestinationPath $tempRoot
    $installer = Join-Path $tempRoot 'Zagros-Office-18.0-Installera.exe'
    $metadata = [Diagnostics.FileVersionInfo]::GetVersionInfo($installer)
    if ($metadata.ProductName -ne 'Zagros Office' -or $metadata.FileVersion -ne '18.0.0.0') {
        throw 'Fel produktnamn eller versionsnummer i installationsfilen.'
    }
    # InstallFiles reads its own disk image. LoadFrom supplies its real path.
    $assembly = [Reflection.Assembly]::LoadFrom($installer)
    $app = $assembly.GetType('Skrivrum', $true)
    $flags = [Reflection.BindingFlags]'NonPublic, Static'
    $unpack = $app.GetMethod('InstallFiles', $flags)
    $migrate = $app.GetMethod('UpgradeLegacyFiles', $flags)
    $entry = $app.GetMethod('EditorEntry', $flags)
    $unpack.Invoke($null, [string[]]@($new))
    foreach ($filename in @('Zagros Office.exe', 'Zagros Office.exe.config', 'Zagros Office.html', 'Zagros Office.ico', 'Microsoft.Web.WebView2.Core.dll', 'Microsoft.Web.WebView2.WinForms.dll', 'WebView2Loader.dll', 'Licenser.txt', 'Avinstallera.cmd')) {
        if (!(Test-Path -LiteralPath (Join-Path $new $filename) -PathType Leaf)) { throw "Saknar $filename" }
    }
    $html = Join-Path $new 'Zagros Office.html'
    if ((Get-FileHash $html).Hash -ne (Get-FileHash (Join-Path $repo 'build\Papyra.html')).Hash) { throw 'Fel HTML i installationen.' }
    if ($entry.Invoke($null, [string[]]@($new, $old)) -ne $html) { throw 'Fel sida vid nyinstallation.' }
    $legacyPage = Join-Path $old 'Skrivrum.html'
    [IO.File]::WriteAllText($legacyPage, 'Gammal startsida')
    $draft = Join-Path $old 'Eget utkast.txt'
    [IO.File]::WriteAllText($draft, 'Lärarens arbetsblad')
    Copy-Item -LiteralPath $installer -Destination (Join-Path $old 'Papyra.exe')
    $migrate.Invoke($null, [string[]]@($old, $new))
    if ($entry.Invoke($null, [string[]]@($new, $old)) -ne $legacyPage) { throw 'Äldre utkast får fel filadress.' }
    if ((Get-FileHash $html).Hash -ne (Get-FileHash $legacyPage).Hash) { throw 'Fel sida vid uppgradering.' }
    if ([IO.File]::ReadAllText($draft) -ne 'Lärarens arbetsblad') { throw 'Ändrat användardokument.' }
    $migrate.Invoke($null, [string[]]@($old, $new))
    if ((Get-FileHash (Join-Path $old 'Papyra.exe')).Hash -ne (Get-FileHash $installer).Hash) { throw 'Genvägar använder fel programfil.' }
    $guide = [IO.File]::ReadAllText((Join-Path $tempRoot 'Nya-funktioner.txt'))
    if ($guide -notmatch 'Kalkylstöd' -or $guide -notmatch 'Projektöversikt') { throw 'Funktionsguiden är ofullständig.' }
    Write-Output 'Zagros Office 18.0. Paket, programnamn, nyinstallation, upprepad uppgradering och arbetsyteguiden verifierade.'
} finally {
    if ((Split-Path -Leaf $tempRoot) -match '^Zagros-verifiering-[a-f0-9]{32}$' -and [IO.Path]::GetDirectoryName($tempRoot).TrimEnd('\') -eq [IO.Path]::GetTempPath().TrimEnd('\')) {
        Get-ChildItem -LiteralPath $tempRoot -Force | Where-Object FullName -ne (Join-Path $tempRoot 'Zagros-Office-18.0-Installera.exe') | Remove-Item -Recurse -Force
        # Windows PowerShell holds the reflected installer open until this test process exits.
        try { Remove-Item -LiteralPath (Join-Path $tempRoot 'Zagros-Office-18.0-Installera.exe') -Force; Remove-Item -LiteralPath $tempRoot } catch [IO.IOException] {} catch [UnauthorizedAccessException] {}
    }
}
