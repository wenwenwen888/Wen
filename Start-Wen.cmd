@echo off
setlocal
cd /d "%~dp0"
set "PATH=%ProgramFiles%\nodejs;%PATH%"
if not exist "node_modules\.bin\vite.cmd" (
  call npm.cmd ci --registry=https://registry.npmjs.org --replace-registry-host=always --no-audit --no-fund
  if errorlevel 1 goto failed
)
call npm.cmd run mobile
if not errorlevel 1 exit /b 0
:failed
echo Wen could not start. See the error above.
pause
exit /b 1
