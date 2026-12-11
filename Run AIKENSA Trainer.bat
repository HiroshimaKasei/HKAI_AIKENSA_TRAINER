@echo off
setlocal
cd /d "%~dp0"
if exist ".aikensa-venv-cpython\Scripts\python.exe" (
  ".aikensa-venv-cpython\Scripts\python.exe" -m aikensa_trainer.instance
  if not errorlevel 1 exit /b 0
)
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
".aikensa-venv-cpython\Scripts\python.exe" -c "import PIL, yaml, sahi, filelock, psutil, albumentations; from clip import load, tokenize; from importlib.metadata import version; from packaging.version import Version; assert Version(version('ultralytics')) >= Version('8.4.231') and Version(version('sahi')) >= Version('0.11.36')" >nul 2>&1
if errorlevel 1 (
  echo Installing AIKENSA modules. An internet connection is required.
  ".aikensa-venv-cpython\Scripts\python.exe" -m pip install -r "aikensa_trainer\requirements.txt"
  if errorlevel 1 goto failed
)
".aikensa-venv-cpython\Scripts\python.exe" -m aikensa_trainer.server
if errorlevel 1 goto failed
exit /b 0
:failed
echo.
echo Startup failed. Check the messages above.
pause
exit /b 1
