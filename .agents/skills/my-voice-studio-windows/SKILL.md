---
name: my-voice-studio-windows
description: >-
  Use this skill when installing, launching, testing, or troubleshooting
  My Voice Studio 1.8 on Windows (fixing MoStudio.bat opening Notepad,
  starting the 127.0.0.1:8765 local server, pre-warming AI models, or running
  Playwright tests).
---

# My Voice Studio 1.8 — Windows Runbook

## 1. Setup Python Environment & Dependencies
1. Create a Python 3.12 venv: `py -3.12 -m venv .venv`.
2. Install dependencies:
   - `.venv\Scripts\python.exe -m pip install -r music-requirements.txt`
   - `.venv\Scripts\python.exe -m pip install torch==2.8.0 torchaudio==2.8.0 --index-url https://download.pytorch.org/whl/cpu`
3. Create readiness marker files `.venv\ready`, `.venv\music-ready-14`, `.venv\wifi-ready-16`.
4. Pre-warm `faster-whisper small` and `VieNeu-TTS-v3-Turbo` with `HF_HUB_DISABLE_XET=1` so first-use requests do not stall.

## 2. Launch & Browser Troubleshooting
- **Notepad opens from `MoStudio.bat`**: Windows `.html` association may point to `NOTEPAD.EXE`. Ensure `MoStudio.bat` launches Chrome or Edge directly before falling back to `start "" "%~dp0dist\index.html"`.
- **`http://127.0.0.1:8765/` unreachable**: Verify whether port `8765` is listening; start `.venv\Scripts\python.exe server.py` (or `Music.bat` / `AI.bat`) and keep it running.

## 3. Running Automated Tests on Windows
1. Ensure `playwright` + Chromium are installed in `.venv` and `ffmpeg` is on `PATH`.
2. Run `test_music.py` and `test_arrange.py` with `.venv\Scripts\python.exe`.
3. Before running `test_qr.py`, stop any server already bound to port `8765` and set `AI_PYTHON` to the full path of `.venv\Scripts\python.exe`.
   - Note: `test_qr.py` line 57 (`Sai mã`) may fail on Windows Chromium due to `local-network-access` differences from Linux.

## 4. Git & GitHub
- Keep `.venv/`, `node_modules/`, `__pycache__/`, `ace-src/`, `engine/`, and `models/` ignored in `.gitignore` before committing or pushing.
