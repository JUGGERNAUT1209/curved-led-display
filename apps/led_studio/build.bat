@echo off
rem Builds LedStudio.exe with the C# compiler that ships with Windows (.NET Framework 4).
rem Run again after changing index.html, worker.js or engine_core.js: they are packed inside the exe.
cd /d "%~dp0"
"%WINDIR%\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /optimize /target:winexe /out:LedStudio.exe ^
  /r:System.Management.dll /r:System.Windows.Forms.dll /r:System.Drawing.dll ^
  /resource:index.html,index.html /resource:worker.js,worker.js /resource:engine_core.js,engine_core.js ^
  LedStudio.cs ..\pc_link\LedLink.cs ..\music_sync\AudioBands.cs ..\screen_sync\Grabber.cs
