@echo off
cd /d "%~dp0"
if not exist .venv\Scripts\python.exe py -3.12 -m venv .venv
if not exist .venv\Scripts\python.exe py -3.11 -m venv .venv
if not exist .venv\Scripts\python.exe goto end
if not exist .venv\ready (
.venv\Scripts\python -m pip install -r requirements.txt
if errorlevel 1 goto end
echo OK>.venv\ready
)
.venv\Scripts\python server.py
:end
pause
