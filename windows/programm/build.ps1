# Baut die Windows-Fassung (GitHub Action, windows-latest).  Ergebnis: <Aus>\Live-Studio-Setup-<Version>.exe und <Aus>\paket\oci (Dateien für die Updates)
param([Parameter(Mandatory)][int]$Build, [Parameter(Mandatory)][string]$Aus, [string]$Test = '', [string]$Medien = '', [switch]$Kaputt, [switch]$OhneSetup)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path "$PSScriptRoot\..\..").Path; $version = "$((& node "$root\app\verlauf.mjs" --version).Trim()).$Build"; if ($version -notmatch '^\d+\.\d+\.\d+\.\d+$') { throw "Version nicht lesbar: $version" } $teile = Join-Path $root 'windows-teile'
New-Item -ItemType Directory -Force $Aus, $teile | Out-Null; $Aus = (Resolve-Path $Aus).Path

# Node.js wie im Docker-Image (Version 22), Mindestversion wegen Sicherheitskorrekturen
$node = (Get-Command node).Source; $ver = [version]((& $node -p 'process.versions.node').Trim())
if ($ver.Major -ne 22 -or $ver -lt [version]'22.23.5') { throw "Node.js $ver passt nicht" }

# Kostenlose Stimme: gleiche Dateien und Prüfsumme wie im Dockerfile
$stimme = Join-Path $teile 'stimme'
if (-not (Test-Path "$stimme\modell\tokens.txt")) {
  New-Item -ItemType Directory -Force $stimme | Out-Null
  Copy-Item "$root\app\stimme\package.json", "$root\app\stimme\package-lock.json" $stimme
  $a = Join-Path $teile 'm.tar.bz2'
  Invoke-WebRequest 'https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-piper-de_DE-thorsten-medium.tar.bz2' -OutFile $a -UseBasicParsing
  if ((Get-FileHash $a -Algorithm SHA256).Hash -ne '50487D9C95FDF2191F31D2588569381063BA1591DCD4C7D4BDD30F12B2191714') { throw 'Stimme: Prüfsumme stimmt nicht' }
  python -c "import sys,tarfile; tarfile.open(sys.argv[1]).extractall(sys.argv[2], filter='data')" $a $teile
  if ($LASTEXITCODE) { throw 'Stimme: Auspacken fehlgeschlagen' }
  Move-Item "$teile\vits-piper-de_DE-thorsten-medium" "$stimme\modell"
  Push-Location $stimme; npm ci --ignore-scripts --omit=dev --no-audit --no-fund; if ($LASTEXITCODE) { Pop-Location; throw 'npm ci fehlgeschlagen' }; Pop-Location
}

# Startprogramm mit dem C#-Übersetzer aus Windows
$exe = Join-Path $teile 'Live-Studio.exe'
if (-not (Test-Path $exe)) {
  & "$env:windir\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /codepage:65001 /target:winexe /platform:x64 /optimize+ "/win32icon:$PSScriptRoot\live-studio.ico" /r:System.Windows.Forms.dll /r:System.Drawing.dll "/out:$exe" "$PSScriptRoot\LiveStudio.cs"
  if ($LASTEXITCODE) { throw 'Startprogramm nicht übersetzt' }
}

$paket = Join-Path $Aus 'paket'
$arg = @("$PSScriptRoot\pakete.mjs", '--build', $Build, '--version', $version, '--node', $node, '--stimme', $stimme, '--exe', $exe, '--aus', $paket)
if ($Test) { $arg += '--test', $Test }; if ($Medien) { $arg += '--medien', $Medien }; if ($Kaputt) { $arg += '--kaputt' }
& $node @arg; if ($LASTEXITCODE) { throw 'Zusammenstellen fehlgeschlagen' }
if ($OhneSetup) { return }

$suche = { @("${env:ProgramFiles(x86)}\Inno Setup 6\ISCC.exe", "$env:ProgramFiles\Inno Setup 6\ISCC.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1 }
$iscc = & $suche; if (-not $iscc) { choco install innosetup -y --no-progress | Out-Null; $iscc = & $suche }
if (-not $iscc) { throw 'Inno Setup nicht gefunden' }
& $iscc /Qp "/DAppVersion=$version" "/DBuild=$Build" "/DPaket=$paket" "/DAusgabe=$Aus" "$PSScriptRoot\Live-Studio.iss"
if ($LASTEXITCODE) { throw 'Inno Setup fehlgeschlagen' }
Get-ChildItem $Aus -Filter *.exe | Format-Table Name, Length
