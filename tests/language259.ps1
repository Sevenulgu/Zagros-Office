$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Windows.Forms
$exe=Get-Item 'build/Zagros Office.exe'
$assembly=[Reflection.Assembly]::LoadFile($exe.FullName)
$type=$assembly.GetType('Skrivrum')
$create=$type.GetMethod('LanguageDialog',[Reflection.BindingFlags]'Static,NonPublic')
foreach($lang in @('sv','da')){
  $form=$create.Invoke($null,@($lang))
  try {
    if($form.Tag -ne $lang -or !$form.Controls[$lang].Checked){throw 'Wrong default'}
    $other=if($lang -eq 'sv'){'da'}else{'sv'}
    $form.Controls[$other].Checked=$true
    if($form.Tag -ne $other -or $form.Controls[$lang].Checked){throw 'Choice not exclusive'}
    if($form.AcceptButton.DialogResult -ne 'OK' -or $form.CancelButton.DialogResult -ne 'Cancel'){throw 'Invalid dialog buttons'}
    if($other -eq 'da' -and $form.AcceptButton.Text -ne 'Installer'){throw 'Expected Danish'}
    if($other -eq 'sv' -and $form.AcceptButton.Text -ne 'Installera'){throw 'Expected Swedish'}
    Write-Output "LanguageDialog $lang -> $other passed"
  } finally {$form.Dispose()}
}
