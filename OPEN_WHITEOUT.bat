@echo off
setlocal
cd /d "%~dp0"
if exist ".tools\node\node.exe" set "PATH=%~dp0.tools\node;%PATH%"
where node >nul 2>nul
if errorlevel 1 goto missing
if not exist "node_modules\vite\bin\vite.js" goto missing
node "whiteout-launcher.cjs"
if errorlevel 1 goto failed
exit /b 0
:missing
echo Node.js or WHITEOUT dependencies are missing. Install Node.js 22.12+ and run INSTALL_DEPENDENCIES.bat.
goto failed
:failed
echo WHITEOUT could not open. Check the message above.
pause
exit /b 1
