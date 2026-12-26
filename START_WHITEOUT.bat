@echo off
setlocal
cd /d "%~dp0"
if exist "%~dp0.tools\node\node.exe" set "PATH=%~dp0.tools\node;%PATH%"
where node >nul 2>nul
if errorlevel 1 goto missing
where npm.cmd >nul 2>nul
if errorlevel 1 goto missing
if not exist "node_modules\.bin\vite.cmd" goto missing
echo WHITEOUT local development server
echo Open http://127.0.0.1:5173 in desktop Chrome or Edge.
echo Press Ctrl+C to stop the server.
call npm.cmd run dev
if errorlevel 1 goto failed
exit /b 0
:missing
echo Prerequisites or dependencies are missing. Run INSTALL_DEPENDENCIES.bat first.
goto failed
:failed
echo WHITEOUT could not start. Check the message above. Port 5173 must be free.
pause
exit /b 1
