@echo off
setlocal
cd /d "%~dp0"
rem Installs what is missing, then opens the app window. The desktop shortcut opens the window directly.
if not exist ".aikensa-venv-cpython\Scripts\python.exe" (
  echo Creating AIKENSA virtual environment...
  py -3.10 -c "import sys; assert 'Anaconda' not in sys.version" >nul 2>&1
  if errorlevel 1 (
    py -3 -c "import sys; assert 'Anaconda' not in sys.version and sys.version_info >= (3, 10)" >nul 2>&1
    if errorlevel 1 (
      echo Standard Python 3.10 or newer is required. Install Python from python.org with the Windows launcher.
      goto failed
    )
    py -3 -m venv ".aikensa-venv-cpython"
  ) else (
    py -3.10 -m venv ".aikensa-venv-cpython"
  )
  if errorlevel 1 goto failed
)
".aikensa-venv-cpython\Scripts\python.exe" -c "import torch, torchvision; assert torch.version.cuda is not None" >nul 2>&1
if errorlevel 1 (
  echo Installing CUDA-enabled PyTorch. This download can be several gigabytes.
  ".aikensa-venv-cpython\Scripts\python.exe" -m pip install --upgrade pip
  if errorlevel 1 goto failed
  ".aikensa-venv-cpython\Scripts\python.exe" -m pip install torch torchvision --index-url https://download.pytorch.org/whl/cu128
  if errorlevel 1 goto failed
)
".aikensa-venv-cpython\Scripts\python.exe" -c "import PIL, yaml, sahi, filelock, psutil, albumentations, webview; from clip import load, tokenize; from aikensa_trainer.update import missing_packages; assert not missing_packages()" >nul 2>&1
if errorlevel 1 (
  echo Installing AIKENSA modules. An internet connection is required.
  ".aikensa-venv-cpython\Scripts\python.exe" -m pip install -r "aikensa_trainer\requirements.txt"
  if errorlevel 1 goto failed
)
start "" ".aikensa-venv-cpython\Scripts\pythonw.exe" -m aikensa_trainer.app --no-update --after-setup
exit /b 0
:failed
echo.
echo Startup failed. Check the messages above.
pause
exit /b 1
