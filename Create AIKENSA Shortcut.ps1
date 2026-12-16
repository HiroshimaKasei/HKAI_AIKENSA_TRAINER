$ErrorActionPreference = 'Stop'
$launcher = Join-Path $PSScriptRoot 'Start AIKENSA Trainer.bat'
$pythonw = Join-Path $PSScriptRoot '.aikensa-venv-cpython\Scripts\pythonw.exe'
$icon = Join-Path $PSScriptRoot 'aikensa_trainer\favicon.ico'
if (-not (Test-Path -LiteralPath $icon -PathType Leaf)) {
    throw "Shortcut icon not found: $icon"
}
$desktop = [Environment]::GetFolderPath('Desktop')
$shortcutPath = Join-Path $desktop 'AIKENSA Trainer.lnk'
$shell = New-Object -ComObject WScript.Shell
$shortcut = $shell.CreateShortcut($shortcutPath)
if ((Test-Path -LiteralPath $shortcutPath) -and $shortcut.TargetPath -notin @($launcher, $pythonw)) {
    throw "Shortcut already exists and points elsewhere: $shortcutPath"
}
if (Test-Path -LiteralPath $pythonw -PathType Leaf) {
    # Opens the app window directly, without a console.
    $shortcut.TargetPath = $pythonw
    $shortcut.Arguments = '-m aikensa_trainer.app'
} else {
    # Not installed yet: the launcher installs everything on the first start.
    $shortcut.TargetPath = $launcher
    $shortcut.Arguments = ''
}
$shortcut.WorkingDirectory = $PSScriptRoot
$shortcut.Description = 'AIKENSA Trainer'
$shortcut.IconLocation = "$icon,0"
$shortcut.Save()
Write-Host "Saved $shortcutPath"
