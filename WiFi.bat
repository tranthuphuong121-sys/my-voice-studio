@echo off
cd /d "%~dp0"
if not exist .venv\Scripts\python.exe py -3.12 -m venv .venv
if not exist .venv\Scripts\python.exe py -3.11 -m venv .venv
if not exist .venv\Scripts\python.exe goto end
if not exist .venv\wifi-ready-16 (
.venv\Scripts\python -m pip install -r music-requirements.txt
if errorlevel 1 goto end
.venv\Scripts\python -m pip install torch==2.8.0 torchaudio==2.8.0 --index-url https://download.pytorch.org/whl/cpu
if errorlevel 1 goto end
echo OK>.venv\wifi-ready-16
)
.venv\Scripts\python phone_server.py
:end
pause
