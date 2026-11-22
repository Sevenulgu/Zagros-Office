@echo off
setlocal DisableDelayedExpansion
if not exist "%LOCALAPPDATA%\Programs\Zagros Office\Zagros Office.exe" goto missing
start "" "%LOCALAPPDATA%\Programs\Zagros Office\Zagros Office.exe" --kontroll
exit /b 0
:missing
echo Installera Zagros Office innan du kontrollerar filkopplingarna.
pause
exit /b 1
