@echo off
setlocal EnableExtensions DisableDelayedExpansion
if not exist "%~dp0Program\Zagros Office.exe" goto unpack
start "" /wait "%~dp0Program\Zagros Office.exe" --install "%~dp0."
if errorlevel 1 (
 echo Installationen kunde inte slutforas.
 pause
 exit /b 1
)
exit /b 0
:unpack
echo Packa upp hela ZIP-filen och starta sedan Installera.cmd igen.
pause
exit /b 1
