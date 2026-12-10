$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot

$python = Join-Path $PSScriptRoot '.aikensa-venv-cpython\Scripts\python.exe'
if (Test-Path -LiteralPath $python -PathType Leaf) {
    & $python -m aikensa_trainer.instance
    if ($LASTEXITCODE -eq 0) {
        exit 0
    }
}

function Warn-Update([string]$message) {
    Write-Warning $message
    Read-Host 'Press Enter to continue with the local version, or Ctrl+C to stop' | Out-Null
}

$git = Get-Command git -ErrorAction SilentlyContinue
if (-not $git) {
    Warn-Update 'Git is not installed. Automatic updates are unavailable.'
} else {
    # Native Git writes ordinary diagnostic messages to stderr in Windows PowerShell.
    $ErrorActionPreference = 'Continue'
    $top = & git rev-parse --show-toplevel 2>$null
    if ($LASTEXITCODE -ne 0 -or (Resolve-Path -LiteralPath $top).Path -ne $PSScriptRoot) {
        Warn-Update 'This folder is not a Git checkout. Automatic updates are unavailable.'
    } else {
        $remote = & git remote get-url origin 2>$null
        $allowed = @('https://github.com/HiroshimaKasei/HKAI_AIKENSA_TRAINER.git',
                     'https://github.com/HiroshimaKasei/HKAI_AIKENSA_TRAINER',
                     'git@github.com:HiroshimaKasei/HKAI_AIKENSA_TRAINER.git')
        $changes = & git status --porcelain --untracked-files=normal
        $statusCode = $LASTEXITCODE
        $upstream = & git rev-parse --abbrev-ref --symbolic-full-name '@{upstream}' 2>$null
        $upstreamCode = $LASTEXITCODE
        if ($remote -notin $allowed) {
            Warn-Update 'The origin is not the expected AIKENSA Trainer repository. No update was attempted.'
        } elseif ($statusCode -ne 0 -or $changes) {
            Warn-Update 'Local changes or untracked files were found. No update was attempted.'
        } elseif ($upstreamCode -ne 0 -or -not $upstream.StartsWith('origin/')) {
            Warn-Update 'The current branch has no origin upstream. No update was attempted.'
        } else {
            Write-Host 'Checking for updates (fast-forward only)...'
            & git -c credential.interactive=never pull --ff-only --no-rebase
            if ($LASTEXITCODE -ne 0) {
                Warn-Update 'Update failed or requires a merge. Local files were not reset.'
            }
            $ErrorActionPreference = 'Stop'
        }
    }
}

& (Join-Path $PSScriptRoot 'Run AIKENSA Trainer.bat')
exit $LASTEXITCODE
