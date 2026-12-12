@echo off
setlocal
cd /d "%~dp0"
powershell.exe -NoProfile -Command "$ErrorActionPreference='Stop'; $path=Join-Path ([Environment]::GetFolderPath('DesktopDirectory')) 'OwlPad.lnk'; if(Test-Path -LiteralPath $path){throw 'An OwlPad shortcut already exists.'}; $link=(New-Object -ComObject WScript.Shell).CreateShortcut($path); $link.TargetPath=(Get-Command node.exe).Source; $link.Arguments='server.mjs --open'; $link.WorkingDirectory=(Get-Location).Path; $link.IconLocation=(Join-Path $link.WorkingDirectory 'OwlPad-Angular.ico')+',0'; $link.WindowStyle=7; $link.Description='Launch OwlPad'; $link.Save()"
if errorlevel 1 pause
