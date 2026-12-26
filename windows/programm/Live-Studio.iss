; Live-Studio – Windows-Setup (Inno Setup 6), gebaut von windows/programm/build.ps1. Installiert nur für den angemeldeten Benutzer, ohne Adminrechte
; (einzige Ausnahme: die Firewall-Freigabe fürs Tablet, dafür fragt Windows einmal nach). Programm: {localappdata}\Programs\Live-Studio, Daten: {localappdata}\Live-Studio.
[Setup]
AppId={{5D0E3C1B-6C0B-4C2E-9F7B-2A41D0B7E8C4}
AppName=Micha’s Saugut Live
AppVersion={#AppVersion}
AppVerName=Micha’s Saugut Live {#AppVersion}
AppPublisher=Flexisticker
VersionInfoVersion={#AppVersion}
VersionInfoDescription=Micha’s Saugut Live Setup
DefaultDirName={localappdata}\Programs\Live-Studio
DisableDirPage=yes
DisableProgramGroupPage=yes
OutputDir={#Ausgabe}
OutputBaseFilename=Live-Studio-Setup-{#AppVersion}
SetupIconFile=live-studio.ico
UninstallDisplayIcon={app}\Live-Studio.exe
UninstallDisplayName=Micha’s Saugut Live
WizardImageFile=setup-bild.bmp
WizardSmallImageFile=setup-klein.bmp
Compression=lzma2/max
SolidCompression=yes
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
PrivilegesRequired=lowest
MinVersion=10.0
WizardStyle=modern
CloseApplications=no
RestartApplications=no

[Languages]
Name: "de"; MessagesFile: "compiler:Languages\German.isl"

[Tasks]
Name: "firewall"; Description: "Zugriff vom Tablet oder Handy im Heimnetz erlauben (Windows fragt dafür einmal nach)"
Name: "desktopicon"; Description: "Verknüpfung auf dem Desktop anlegen"
Name: "autostart"; Description: "Mit Windows starten"; Flags: unchecked

[Files]
Source: "{#Paket}\versionen\{#Build}\*"; DestDir: "{app}\versionen\{#Build}"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "{#Paket}\versionen\{#Build}\Live-Studio.exe"; DestDir: "{app}"; Flags: ignoreversion

; Verknüpfungen mit dem früheren Namen wegräumen
[InstallDelete]
Type: files; Name: "{autoprograms}\Live-Studio.lnk"
Type: files; Name: "{autodesktop}\Live-Studio.lnk"
Type: files; Name: "{autoprograms}\Micha’s Live Studio.lnk"
Type: files; Name: "{autodesktop}\Micha’s Live Studio.lnk"

[Icons]
Name: "{autoprograms}\Micha’s Saugut Live"; Filename: "{app}\Live-Studio.exe"
Name: "{autodesktop}\Micha’s Saugut Live"; Filename: "{app}\Live-Studio.exe"; Tasks: desktopicon

[Registry]
Root: HKCU; Subkey: "Software\Microsoft\Windows\CurrentVersion\Run"; ValueType: string; ValueName: "Live-Studio"; ValueData: """{app}\Live-Studio.exe"" --autostart"; Flags: uninsdeletevalue; Tasks: autostart

[Run]
Filename: "{sys}\netsh.exe"; Parameters: "advfirewall firewall add rule name=""Live-Studio"" dir=in action=allow protocol=TCP localport=8120 profile=private"; Verb: runas; Flags: shellexec waituntilterminated runhidden skipifsilent; Tasks: firewall; Check: RegelFehlt
Filename: "{app}\Live-Studio.exe"; Description: "Micha’s Saugut Live jetzt starten und einrichten"; Flags: nowait postinstall skipifsilent

[UninstallRun]
Filename: "{app}\Live-Studio.exe"; Parameters: "--beenden"; Flags: runhidden; RunOnceId: "Beenden"

[UninstallDelete]
Type: filesandordirs; Name: "{app}\versionen"
Type: files; Name: "{app}\*.txt"
Type: files; Name: "{app}\Live-Studio.alt.exe"
Type: files; Name: "{app}\Live-Studio.exe"
Type: filesandordirs; Name: "{localappdata}\Live-Studio\medien"
Type: filesandordirs; Name: "{localappdata}\Live-Studio\laden"

[Code]
function RegelFehlt: Boolean;
var Code: Integer;
begin
  Result := not (Exec(ExpandConstant('{sys}\netsh.exe'), 'advfirewall firewall show rule name="Live-Studio"', '', SW_HIDE, ewWaitUntilTerminated, Code) and (Code = 0));
end;

function PrepareToInstall(var NeedsRestart: Boolean): String;
var Code: Integer;
begin
  Result := '';
  if FileExists(ExpandConstant('{app}\Live-Studio.exe')) then
    if not Exec(ExpandConstant('{app}\Live-Studio.exe'), '--beenden', '', SW_HIDE, ewWaitUntilTerminated, Code) or (Code <> 0) then
      Result := 'Live-Studio läuft noch. Bitte über das Symbol neben der Uhr beenden und das Setup erneut starten.';
end;

procedure CurStepChanged(CurStep: TSetupStep);
begin
  if CurStep = ssPostInstall then begin
    DeleteFile(ExpandConstant('{app}\probe.txt'));
    DeleteFile(ExpandConstant('{app}\gesperrt.txt'));
    SaveStringToFile(ExpandConstant('{app}\aktuell.txt'), '{#Build}', False);
  end;
end;

procedure CurUninstallStepChanged(Step: TUninstallStep);
begin
  if Step = usPostUninstall then
    if not UninstallSilent then
      if MsgBox('Auch deine Einstellungen, eigenen Uploads und die Freischaltung löschen?' + #13#10#13#10 + 'Bei „Nein“ ist nach einer neuen Installation alles wieder da.', mbConfirmation, MB_YESNO or MB_DEFBUTTON2) = IDYES then
        DelTree(ExpandConstant('{localappdata}\Live-Studio'), True, True, True);
end;
