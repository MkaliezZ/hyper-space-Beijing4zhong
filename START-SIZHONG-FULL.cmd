@echo off
cd /d "%~dp0"
wsl.exe -d Ubuntu-22.04 -u root --cd "%~dp0." --exec bash scripts/run-sizhong-local.sh %*
if errorlevel 1 goto failed
if /i "%~1"=="account" pause
if not "%~1"=="" exit /b 0
start "" "http://127.0.0.1:6294/"
wsl.exe -d Ubuntu-22.04 -u root --cd "%~dp0." --exec bash scripts/run-sizhong-local.sh logs
exit /b
:failed
pause
exit /b 1
