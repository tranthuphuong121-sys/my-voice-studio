@echo off
cd /d "%~dp0"
set HF_HUB_DISABLE_XET=1
set HF_HUB_DOWNLOAD_TIMEOUT=180
if not exist .venv\Scripts\python.exe py -3.12 -m venv .venv
if not exist .venv\Scripts\python.exe py -3.11 -m venv .venv
.venv\Scripts\python -m pip install huggingface_hub || goto fail
if exist engine\ace-synth.exe goto models
if not exist ace-src git clone --no-checkout https://github.com/ServeurpersoCom/acestep.cpp.git ace-src
git -C ace-src checkout dea01b490beb0a58dfd6d4b8d37bfb8392236176 || goto fail
git -C ace-src submodule update --init --recursive || goto fail
cmake -S ace-src -B ace-src\build -G "Visual Studio 17 2022" -A x64 -DGGML_CUDA=OFF -DGGML_BLAS=OFF -DBUILD_SHARED_LIBS=OFF || goto fail
cmake --build ace-src\build --config Release --target ace-synth -j 4 || goto fail
if not exist engine mkdir engine
for /r ace-src\build %%f in (ace-synth.exe) do if exist "%%f" copy /y "%%f" engine\
if not exist engine\ace-synth.exe goto fail
:models
.venv\Scripts\python install_composer.py || goto fail
echo OK. Chay WiFi.bat hoac Music.bat
pause
exit /b 0
:fail
echo Loi cai dat. Xem HUONG_DAN.md
pause
exit /b 1
