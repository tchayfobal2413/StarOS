; StarOS installer (Inno Setup 6). Built by GitHub Actions:
;   iscc /DAppVersion=0.2.0 /DSourceExe=..\bridge\target\release\staros-bridge.exe installer\staros.iss
; Installs StarOS for this PC, with a Start menu entry, an optional desktop shortcut, an optional
; start with Windows, and a firewall rule so the iPad can reach it on the home network (private
; networks only; an option turns the home network from Public to Private). Unofficial project, not
; affiliated with Cloud Imperium Games.

#ifndef AppVersion
  #define AppVersion "0.0.0"
#endif
#ifndef SourceExe
  #define SourceExe "..\bridge\target\release\staros-bridge.exe"
#endif
#define AppExe "StarOS.exe"

[Setup]
AppId={{6B0E3C1E-2F4D-4C8B-9A57-5A0C7E3D9F21}
AppName=StarOS
AppVersion={#AppVersion}
AppVerName=StarOS {#AppVersion}
AppPublisher=StarOS (projet non officiel)
AppComments=Relais entre Star Citizen et l'iPad. Projet non officiel, non affilié à Cloud Imperium Games.
DefaultDirName={autopf}\StarOS
DefaultGroupName=StarOS
DisableProgramGroupPage=yes
OutputDir=output
OutputBaseFilename=StarOS-Setup-{#AppVersion}
SetupIconFile=..\bridge\assets\staros.ico
UninstallDisplayIcon={app}\{#AppExe}
UninstallDisplayName=StarOS
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
; Admin rights: Program Files and the firewall rule.
PrivilegesRequired=admin
CloseApplications=force
MinVersion=10.0

[Languages]
Name: "french"; MessagesFile: "compiler:Languages\French.isl"

[Tasks]
Name: "autostart"; Description: "Démarrer StarOS avec Windows (dans la zone de notification)"
Name: "desktopicon"; Description: "Créer un raccourci sur le Bureau"; Flags: unchecked
Name: "privatenetwork"; Description: "Passer le réseau de ce PC (ta box) en réseau privé : nécessaire pour que l'iPad accède à StarOS"

[Files]
Source: "{#SourceExe}"; DestDir: "{app}"; DestName: "{#AppExe}"; Flags: ignoreversion
Source: "..\bridge\LICENSE-StarCitizen-SDK.txt"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\web\characters\LICENSE-ROCKETBOX.md"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{group}\StarOS"; Filename: "{app}\{#AppExe}"
Name: "{group}\Désinstaller StarOS"; Filename: "{uninstallexe}"
Name: "{autodesktop}\StarOS"; Filename: "{app}\{#AppExe}"; Tasks: desktopicon

[Registry]
; Same value as the app's own "Démarrer avec Windows" switch.
Root: HKCU; Subkey: "Software\Microsoft\Windows\CurrentVersion\Run"; ValueType: string; ValueName: "StarOS"; ValueData: """{app}\{#AppExe}"" --background"; Tasks: autostart

[Run]
Filename: "{sys}\netsh.exe"; Parameters: "advfirewall firewall delete rule name=""StarOS"""; Flags: runhidden waituntilterminated
Filename: "{sys}\netsh.exe"; Parameters: "advfirewall firewall add rule name=""StarOS"" dir=in action=allow program=""{app}\{#AppExe}"" enable=yes profile=private"; Flags: runhidden waituntilterminated; StatusMsg: "Autorisation de StarOS sur le réseau local…"
; Network profile: the firewall rule only covers private networks. Only the network that leads to
; the local network (the same route the app uses for its address), and only if it is Public: not
; VPNs, not a domain network.
Filename: "{sys}\WindowsPowerShell\v1.0\powershell.exe"; Parameters: "-NoProfile -NonInteractive -ExecutionPolicy Bypass -Command ""$i = (Find-NetRoute -RemoteIPAddress 192.0.2.1 -ErrorAction SilentlyContinue | Select-Object -First 1).InterfaceIndex; if ($i) {{ Get-NetConnectionProfile -InterfaceIndex $i -ErrorAction SilentlyContinue | Where-Object NetworkCategory -eq 'Public' | Set-NetConnectionProfile -NetworkCategory Private }"""; Flags: runhidden waituntilterminated; Tasks: privatenetwork; StatusMsg: "Passage du réseau local en réseau privé…"
Filename: "{app}\{#AppExe}"; Description: "Lancer StarOS"; Flags: nowait postinstall skipifsilent runasoriginaluser
; Update from the app (silent install): start StarOS again, in the notification area.
Filename: "{app}\{#AppExe}"; Parameters: "--background"; Flags: nowait runasoriginaluser; Check: WizardSilent

[UninstallRun]
Filename: "{sys}\taskkill.exe"; Parameters: "/f /im {#AppExe}"; Flags: runhidden waituntilterminated; RunOnceId: "StopStarOS"
Filename: "{sys}\netsh.exe"; Parameters: "advfirewall firewall delete rule name=""StarOS"""; Flags: runhidden waituntilterminated; RunOnceId: "RemoveFirewallRule"

[Code]
// Stop a running copy before files are replaced (update), and remove the start-with-Windows
// entry on uninstall even if it was set from the app.
function PrepareToInstall(var NeedsRestart: Boolean): String;
var
  ResultCode: Integer;
begin
  Exec(ExpandConstant('{sys}\taskkill.exe'), '/f /im {#AppExe}', '', SW_HIDE, ewWaitUntilTerminated, ResultCode);
  Result := '';
end;

procedure CurUninstallStepChanged(CurUninstallStep: TUninstallStep);
begin
  if CurUninstallStep = usPostUninstall then
    RegDeleteValue(HKEY_CURRENT_USER, 'Software\Microsoft\Windows\CurrentVersion\Run', 'StarOS');
end;
