# Installs (or updates) Glide on Windows 10 or 11. In PowerShell:
#   irm https://raw.githubusercontent.com/xabiper/glide/main/install.ps1 | iex
# It downloads the newest installer from GitHub, checks it against the release's checksum, and runs it.
# No admin password needed. Your tabs and settings are kept.
& {
  $ErrorActionPreference = 'Stop'; $ProgressPreference = 'SilentlyContinue'
  [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
  $from = if ($env:GLIDE_FROM) { $env:GLIDE_FROM } else { 'https://github.com/xabiper/glide/releases/latest/download' }
  $dir = Join-Path ([IO.Path]::GetTempPath()) ('glide-' + [guid]::NewGuid()); New-Item -ItemType Directory -Path $dir | Out-Null
  try {
    Write-Host 'Downloading Glide...'
    $list = Join-Path $dir 'latest.json'; $exe = Join-Path $dir 'Glide-Setup.exe'
    Invoke-WebRequest "$from/latest.json" -OutFile $list -UseBasicParsing
    Invoke-WebRequest "$from/Glide-Setup.exe" -OutFile $exe -UseBasicParsing
    $want = ((Get-Content $list -Raw | ConvertFrom-Json).payload | ConvertFrom-Json).files.'win32-x64'.sha512
    if (-not $want -or (Get-FileHash $exe -Algorithm SHA512).Hash -ne $want) { throw "The download doesn't match the release, so nothing was installed. Please try again." }
    Write-Host 'Installing...'
    $p = Start-Process $exe -ArgumentList '/S' -PassThru -Wait
    if ($p.ExitCode -ne 0) { throw "The installer stopped with code $($p.ExitCode)." }
    $app = Join-Path $env:LOCALAPPDATA 'Programs\Glide\Glide.exe'
    if (-not (Test-Path $app)) { throw 'Windows did not let Glide install.' }
    Write-Host 'Installed Glide. It updates itself from now on.'
    if (-not $env:GLIDE_QUIET) { Start-Process $app }
  } finally { Remove-Item $dir -Recurse -Force -ErrorAction SilentlyContinue }
}
