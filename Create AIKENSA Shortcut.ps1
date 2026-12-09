$ErrorActionPreference = 'Stop'
$launcher = Join-Path $PSScriptRoot 'Start AIKENSA Trainer.bat'
$icon = Join-Path $PSScriptRoot 'aikensa_trainer\favicon.ico'
if (-not (Test-Path -LiteralPath $icon -PathType Leaf)) {
    throw "Shortcut icon not found: $icon"
}
$desktop = [Environment]::GetFolderPath('Desktop')
$shortcutPath = Join-Path $desktop 'AIKENSA Trainer.lnk'
$shell = New-Object -ComObject WScript.Shell
if (Test-Path -LiteralPath $shortcutPath) {
    $shortcut = $shell.CreateShortcut($shortcutPath)
    if (-not [string]::Equals($shortcut.TargetPath, $launcher, [StringComparison]::OrdinalIgnoreCase)) {
        throw "Shortcut already exists and points elsewhere: $shortcutPath"
    }
    $shortcut.IconLocation = "$icon,0"
    $shortcut.Save()
    Write-Host "Updated icon for $shortcutPath"
    exit
}
$shortcut = $shell.CreateShortcut($shortcutPath)
$shortcut.TargetPath = $launcher
$shortcut.WorkingDirectory = $PSScriptRoot
$shortcut.Description = 'Start the local AIKENSA Trainer preview'
$shortcut.IconLocation = "$icon,0"
$shortcut.Save()
Write-Host "Created $shortcutPath"
