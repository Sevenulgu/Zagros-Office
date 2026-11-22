@echo off
setlocal EnableExtensions DisableDelayedExpansion
cd /d "%TEMP%"
set "source=%LOCALAPPDATA%\Programs\Zagros Office\Zagros Office.exe"
if not exist "%source%" exit /b 1
:maketemp
set "stage=%TEMP%\Zagros-Office-remove-%RANDOM%-%RANDOM%-%RANDOM%"
if exist "%stage%" goto maketemp
mkdir "%stage%" || exit /b 1
copy /y "%source%" "%stage%\Zagros Office.exe" >nul || exit /b 1
(
start "" /wait "%stage%\Zagros Office.exe" --uninstall
if errorlevel 1 (
    del /q "%stage%\Zagros Office.exe"
    rmdir "%stage%"
    exit /b 1
)
del /q "%stage%\Zagros Office.exe"
rmdir "%stage%"
exit /b 0
)
