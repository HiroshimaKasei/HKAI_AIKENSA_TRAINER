$ErrorActionPreference = 'Stop'
$launcher = Join-Path $PSScriptRoot 'Start AIKENSA Trainer.bat'
$desktop = [Environment]::GetFolderPath('Desktop')
$shortcutPath = Join-Path $desktop 'AIKENSA Trainer.lnk'
if (Test-Path -LiteralPath $shortcutPath) {
    throw "Shortcut already exists: $shortcutPath. Remove or rename it before creating another."
}
$shell = New-Object -ComObject WScript.Shell
$shortcut = $shell.CreateShortcut($shortcutPath)
$shortcut.TargetPath = $launcher
$shortcut.WorkingDirectory = $PSScriptRoot
$shortcut.Description = 'Start the local AIKENSA Trainer preview'
$shortcut.Save()
Write-Host "Created $shortcutPath"
