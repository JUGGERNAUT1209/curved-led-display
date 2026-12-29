@echo off
rem Builds all four Windows apps. Nothing to install: it uses the C# compiler that is part of Windows.
cd /d "%~dp0"
set BAD=0
for %%A in (wifi_setup led_studio music_sync screen_sync) do (
  call "%~dp0%%A\build.bat"
  if errorlevel 1 set BAD=1
)
echo.
if "%BAD%"=="0" (echo All four apps are ready. Start with wifi_setup\WifiSetup.exe or led_studio\LedStudio.exe) else (echo Something went wrong. The messages above say which app.)
if not "%1"=="--no-pause" pause
exit /b %BAD%
