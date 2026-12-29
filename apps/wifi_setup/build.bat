@echo off
rem Builds WifiSetup.exe with the C# compiler that ships with Windows (.NET Framework 4).
cd /d "%~dp0"
"%WINDIR%\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /optimize /out:WifiSetup.exe /r:System.Management.dll WifiSetup.cs ..\pc_link\LedLink.cs
