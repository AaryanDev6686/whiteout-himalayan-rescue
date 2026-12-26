@echo off
setlocal
cd /d "%~dp0"
if exist "%~dp0.tools\node\node.exe" set "PATH=%~dp0.tools\node;%PATH%"
where node >nul 2>nul
if errorlevel 1 goto missing
where npm.cmd >nul 2>nul
if errorlevel 1 goto missing
for /f %%V in ('node -p "Number(process.versions.node.split('.')[0])*100+Number(process.versions.node.split('.')[1])"') do if %%V LSS 2212 goto old
echo Installing WHITEOUT dependencies in this project...
call npm.cmd ci --ignore-scripts --no-audit --no-fund
if errorlevel 1 goto failed
echo Dependencies installed successfully.
pause
exit /b 0
:missing
echo Node.js and npm are required. Install Node.js 22.12 or newer from https://nodejs.org/
goto failed
:old
echo Node.js 22.12 or newer is required.
goto failed
:failed
echo Installation did not complete. Check the error above and your network connection.
pause
exit /b 1
