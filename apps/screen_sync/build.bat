@echo off
rem Builds ScreenSync.exe with the C# compiler that ships with Windows (.NET Framework 4).
cd /d "%~dp0"
"%WINDIR%\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /optimize /out:ScreenSync.exe /r:System.Management.dll /r:System.Windows.Forms.dll /r:System.Drawing.dll ScreenSync.cs Grabber.cs ..\pc_link\LedLink.cs
