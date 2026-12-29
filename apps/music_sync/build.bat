@echo off
rem Builds MusicSync.exe with the C# compiler that ships with Windows (.NET Framework 4).
cd /d "%~dp0"
"%WINDIR%\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /optimize /out:MusicSync.exe /r:System.Management.dll MusicSync.cs AudioBands.cs ..\pc_link\LedLink.cs
