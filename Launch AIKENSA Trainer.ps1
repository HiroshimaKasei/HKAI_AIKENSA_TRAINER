$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot

# The app window checks for updates and missing packages itself (aikensa_trainer\app.py).
$pythonw = Join-Path $PSScriptRoot '.aikensa-venv-cpython\Scripts\pythonw.exe'
if (Test-Path -LiteralPath $pythonw -PathType Leaf) {
    Start-Process -FilePath $pythonw -ArgumentList '-m', 'aikensa_trainer.app' -WorkingDirectory $PSScriptRoot
    exit 0
}

# First start on this PC: create the environment in this console, then open the window.
& (Join-Path $PSScriptRoot 'Run AIKENSA Trainer.bat')
exit $LASTEXITCODE
