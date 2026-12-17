# Run from any directory with pnpm 10.28.2 on PATH.
$ErrorActionPreference = 'Stop'
$env:TURBO_TELEMETRY_DISABLED = '1'
$env:TURBO_FORCE = 'true'
$root = Split-Path -Parent $PSScriptRoot
Push-Location -LiteralPath $root
try {
  $out = Join-Path $root 'apps/theme-sandbox/artifacts'
  $logs = Join-Path $root '.local/logs'
  [IO.Directory]::CreateDirectory($out) | Out-Null
  [IO.Directory]::CreateDirectory($logs) | Out-Null
  $summary = Join-Path $out 'checks.txt'
  $utf8 = [Text.UTF8Encoding]::new($false)
  [IO.File]::WriteAllText($summary, "$(Get-Date -Format o)   Node $(node --version)   pnpm $(pnpm --version)`n", $utf8)
  foreach ($task in 'install','build','typecheck','test','size','accept') {
    $log = Join-Path $logs "$task.log"
    Write-Host "pnpm $task"
    $ErrorActionPreference = 'Continue'
    & pnpm $task *> $log
    $code = $LASTEXITCODE
    $ErrorActionPreference = 'Stop'
    $lines = @(Get-Content -LiteralPath $log | Where-Object {
      $_ -match 'Done in |Tasks:|Cached:|Test Files +|Tests +[0-9]|Time: +[0-9]|Duration +[0-9]|"passed":|^Scope:|Lockfile is up to date|Already up to date|^Packages:'
    })
    $lines = @($lines | ForEach-Object { $_.TrimEnd() })
    $lines | ForEach-Object {Write-Host $_}
    [IO.File]::AppendAllText($summary, "pnpm $task   exit=$code`n$($lines -join [Environment]::NewLine)`n", $utf8)
    if ($code -ne 0) {
      Get-Content -LiteralPath $log -Tail 45
      throw "pnpm $task exited $code"
    }
  }
} finally { Pop-Location }
