# Run from a local checkout. No install or external registry is needed.
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$out = Join-Path $PSScriptRoot 'artifacts'
[IO.Directory]::CreateDirectory($out) | Out-Null
$utf8 = [Text.UTF8Encoding]::new($false)
$summary = Join-Path $out 'checks.txt'
[IO.File]::WriteAllText($summary, "$(Get-Date -Format o)   node $(node -v)`n", $utf8)
function Invoke-CoralCheck([string]$name, [string]$command, [string[]]$arguments) {
  $line = "$command $($arguments -join ' ')"
  $ErrorActionPreference = 'Continue'
  $result = & $command @arguments 2>&1
  $code = $LASTEXITCODE
  $ErrorActionPreference = 'Stop'
  $lines = ($result | ForEach-Object { $_.ToString() }) -join "`n"
  $lines = $lines -replace '\x1B\[[0-9;]*m', ''
  [IO.File]::WriteAllText((Join-Path $out "$name.txt"), "$line`n$lines`nexit=$code`n", $utf8)
  [IO.File]::AppendAllText($summary, "$line   exit=$code`n", $utf8)
  Write-Host "$line   exit=$code"
  if ($code -ne 0) { throw $lines }
}
Push-Location $root
try {
  if (Get-Command pnpm -ErrorAction SilentlyContinue) {
    foreach ($task in 'build','typecheck') {
      Invoke-CoralCheck $task 'pnpm' @('--filter','theme-coral',$task)
    }
  } else {
    [IO.File]::AppendAllText($summary, "pnpm unavailable on PATH. Running installed workspace binaries in apps/theme-coral.`n", $utf8)
    Push-Location $PSScriptRoot
    try {
      Invoke-CoralCheck 'build' '../../node_modules/.bin/vite.cmd' @('build')
      Invoke-CoralCheck 'typecheck' '../../node_modules/.bin/tsc.cmd' @('-p','tsconfig.json')
    } finally { Pop-Location }
  }
  Invoke-CoralCheck 'tests' 'node_modules/.bin/vitest.cmd' @('run','apps/theme-coral')
  Invoke-CoralCheck 'sizes' 'node' @('apps/theme-coral/size.mjs')
  Invoke-CoralCheck 'browser' 'node' @('apps/theme-coral/accept.mjs')
} finally { Pop-Location }
