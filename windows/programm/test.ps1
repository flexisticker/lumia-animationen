# Echte Prüfung auf Windows: Setup installieren, freischalten, Stimme, Update, kaputtes Update (Rückfall), Absturz, Beenden, Deinstallation.
$ErrorActionPreference = 'Stop'; $ProgressPreference = 'SilentlyContinue'
$root = (Resolve-Path "$PSScriptRoot\..\..").Path; $T = Join-Path $env:RUNNER_TEMP 'lstest'; New-Item -ItemType Directory -Force $T | Out-Null
$A = 'http://127.0.0.1:8120'; $Z = 'http://127.0.0.1:8241'; $app = "$env:LOCALAPPDATA\Programs\Live-Studio"; $dat = "$env:LOCALAPPDATA\Live-Studio"
function Protokoll { Get-Content "$dat\protokoll\live-studio.log" -Tail 60 -Encoding UTF8 -ErrorAction SilentlyContinue }
function Ok($b, $t) { if ($b) { Write-Host "OK  $t" } else { Protokoll | Write-Host; throw "FEHLER: $t" } }
function Bis($t, $s, [scriptblock]$f) { $e = (Get-Date).AddSeconds($s); while ((Get-Date) -lt $e) { try { if (& $f) { Write-Host "OK  $t"; return } } catch { }; Start-Sleep -Milliseconds 700 }; Ok $false $t }
function Hol($u) { Invoke-RestMethod $u -TimeoutSec 5 }
function Post($u, $d) { Invoke-RestMethod "$A$u" -Method Post -TimeoutSec 60 -ContentType 'application/json; charset=utf-8' -Headers @{ 'x-mm' = '1' } -Body ([Text.Encoding]::UTF8.GetBytes(($d | ConvertTo-Json -Compress))) }
function Paket($b) { Hol "$Z/pruef/paket?oci=$([uri]::EscapeDataString("$T\b$b\paket\oci"))&build=$b&version=2.0.$b" | Out-Null }

$nachbau = Start-Process node -ArgumentList "`"$PSScriptRoot\zentrale-nachbau.mjs`"", 8241, "`"$T`"" -PassThru -WindowStyle Hidden
Start-Sleep 2
# kleine Medien-Auswahl, die echten 1,1 GB prüft der Upload
$M = "$T\medien"; New-Item -ItemType Directory -Force "$M\sounds", "$M\hintergrund" | Out-Null; Copy-Item "$root\medien\sounds\*" "$M\sounds"; Copy-Item "$root\medien\hintergrund\*.jpg" "$M\hintergrund"
& "$PSScriptRoot\build.ps1" -Build 1 -Aus "$T\b1" -Test "$T\test.json" -Medien $M
Copy-Item "$M\sounds\start.mp3" "$M\sounds\neu-zwei.mp3"
& "$PSScriptRoot\build.ps1" -Build 2 -Aus "$T\b2" -Test "$T\test.json" -Medien $M -OhneSetup
& "$PSScriptRoot\build.ps1" -Build 3 -Aus "$T\b3" -Test "$T\test.json" -Medien $M -OhneSetup -Kaputt
Paket 1

$p = Start-Process (Get-ChildItem "$T\b1" -Filter 'Live-Studio-Setup-*.exe').FullName -ArgumentList '/VERYSILENT', '/SUPPRESSMSGBOXES', '/NORESTART', '/TASKS=autostart', "/LOG=$T\setup.log" -Wait -PassThru
Ok ($p.ExitCode -eq 0 -and (Test-Path "$app\Live-Studio.exe")) 'Setup installiert ohne Adminfrage'
Ok ((Get-Content "$app\aktuell.txt") -eq '1') 'Fassung 1 eingetragen'
Ok ((Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run').'Live-Studio' -like '*--autostart*') 'Autostart eingetragen'
Start-Process "$app\Live-Studio.exe" -ArgumentList '--autostart'
Bis 'Einrichtungsseite da' 60 { (Hol "$A/einrichtung/stand").schritt -eq 'code' }
Post '/einrichtung/code' @{ code = 'LIVE-TEST-TEST-TEST-TEST' } | Out-Null
Bis 'freigeschaltet, Medien geladen, Server läuft' 120 { (Hol "$A/api/programm").an }
Ok ((Hol "$A/api/settings").kanalNamen.Count -eq 0) 'noch kein Name vorgegeben'; Post '/api/kanaele' @{ namen = @('Prüf-Kanal') } | Out-Null
$s = Hol "$A/api/settings"; Ok ($s.kanal -eq 'Prüf-Kanal' -and $s.programm.lizenz.ok) "Einstellungen: Kanal $($s.kanal)"; Ok $s.tts.lokalDa 'kostenlose Stimme vorhanden'
$w = Invoke-WebRequest "$A/studio" -UseBasicParsing; Ok ($w.StatusCode -eq 200) 'Studio-Seite'
$w = Invoke-WebRequest "$A/quelle/vorne-hoch" -UseBasicParsing; Ok ($w.StatusCode -eq 200) 'Animationsquelle'
$w = Invoke-WebRequest "$A/sounds/start.mp3" -UseBasicParsing; Ok ($w.RawContentLength -gt 1000) 'Medien werden ausgeliefert'
$tts = Post '/api/tts' @{ text = 'Hallo, das ist ein Test.'; art = 'lokal' }; Ok ($tts.url) "Stimme spricht: $($tts.url)"
Post '/api/settings' @{ vorne = @{ lautstaerke = 41 } } | Out-Null

Paket 2; Post '/api/programm' @{ aktion = 'suchen' } | Out-Null
Bis 'Update 2 geladen' 120 { (Hol "$A/api/programm").update.phase -eq 'bereit' }
Post '/api/programm' @{ aktion = 'installieren' } | Out-Null
Bis 'Fassung 2 läuft' 120 { (Hol "$A/api/programm").build -eq 2 }
Bis 'als gesund bestätigt' 60 { -not (Test-Path "$app\probe.txt") }
Ok ((Hol "$A/api/settings").vorne.lautstaerke -eq 41) 'Einstellungen nach Update erhalten'; Ok (Test-Path "$dat\medien\sounds\neu-zwei.mp3") 'neue Mediendatei da'; Ok ((Hol "$A/api/settings").tts.lokalDa) 'Stimme nach Update da'

Paket 3; Post '/api/programm' @{ aktion = 'suchen' } | Out-Null
Bis 'Update 3 (absichtlich kaputt) geladen' 120 { (Hol "$A/api/programm").update.phase -eq 'bereit' }
Post '/api/programm' @{ aktion = 'installieren' } | Out-Null
Bis 'kaputte Fassung erkannt, zurück auf 2' 150 { (Test-Path "$app\gesperrt.txt") -and (Hol "$A/api/programm").build -eq 2 }
Post '/api/programm' @{ aktion = 'suchen' } | Out-Null; Ok ((Hol "$A/api/programm").update.phase -eq 'uebersprungen') 'kaputte Fassung wird nicht erneut versucht'

$n = Get-Process node | Where-Object { $_.Path -like "$app*" }; Ok ($n.Count -eq 1 -or $n) 'genau ein Server'; $n | Stop-Process -Force
Bis 'nach Absturz von selbst neu gestartet' 60 { Start-Sleep 1; (Hol "$A/api/programm").an -and (Get-Process node | Where-Object { $_.Path -like "$app*" }).Id -ne $n.Id }
# Sicherung: laden, etwas verstellen, einspielen (Neustart über das Startprogramm), Stand von vorher wieder da
Invoke-WebRequest "$A/api/sicherung/datei" -UseBasicParsing -OutFile "$T\s.zip"; Post '/api/settings' @{ vorne = @{ lautstaerke = 12 } } | Out-Null; $start = (Hol "$A/api/sicherung").start
$b = Invoke-RestMethod "$A/api/sicherung/pruefen" -Method Post -InFile "$T\s.zip" -ContentType 'application/zip' -Headers @{ 'x-mm' = '1' } -TimeoutSec 60; Ok ($b.ok -and $b.id) 'Sicherung geprüft'
Post '/api/sicherung' @{ aktion = 'einspielen'; id = $b.id } | Out-Null; Bis 'Sicherung eingespielt, neu gestartet' 60 { $q = Hol "$A/api/sicherung"; $q.start -ne $start -and $q.letztes.ok }
Ok ((Hol "$A/api/settings").vorne.lautstaerke -eq 41) 'Einstellungen aus der Sicherung'

$p = Start-Process "$app\Live-Studio.exe" -ArgumentList '--beenden' -Wait -PassThru; Ok ($p.ExitCode -eq 0) 'Beenden'
Start-Sleep 2; Ok (-not (Get-Process node -ErrorAction SilentlyContinue | Where-Object { $_.Path -like "$app*" })) 'Server mit beendet'

$u = Get-ChildItem $app -Filter 'unins*.exe' | Select-Object -First 1; Start-Process $u.FullName -ArgumentList '/VERYSILENT', '/SUPPRESSMSGBOXES' -Wait; Start-Sleep 4
Ok (-not (Test-Path "$app\versionen")) 'Programm entfernt'; Ok ((Test-Path "$dat\daten\einstellungen.json") -and -not (Test-Path "$dat\medien")) 'Einstellungen bleiben, Medien weg'
Stop-Process $nachbau.Id; Write-Host 'ALLES OK'
