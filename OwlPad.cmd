@echo off
cd /d "%~dp0"
set PORT=4173
set OWLPAD_TEST=
node server.mjs --open
if errorlevel 1 pause
