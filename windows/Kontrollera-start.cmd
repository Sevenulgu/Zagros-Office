@echo off
setlocal DisableDelayedExpansion
if not exist "%LOCALAPPDATA%\Programs\Zagros Office\Zagros Office.exe" goto missing
start "" "%LOCALAPPDATA%\Programs\Zagros Office\Zagros Office.exe" --startkontroll
exit /b 0
:missing
echo Installera Zagros Office innan du kontrollerar starten.
pause
exit /b 1
