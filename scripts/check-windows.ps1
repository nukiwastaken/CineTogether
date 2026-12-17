# Run on a clean Windows profile only. The profile data is retained.
param([switch]$LaunchOnly)
$ErrorActionPreference = 'Stop'
$target = if ($env:CARGO_TARGET_DIR) { $env:CARGO_TARGET_DIR } else { "src-tauri/target" }
$version = (Get-Content src-tauri/tauri.conf.json -Raw | ConvertFrom-Json).version
$setup = @(Get-ChildItem "$target/release/bundle/nsis/CineTogether_${version}_*-setup.exe")
if ($setup.Count -ne 1) { throw 'Expected one NSIS setup' }
$dir = Join-Path (Resolve-Path $target) ("Тест установки " + [guid]::NewGuid())
$exe = Join-Path $dir 'cinetogether.exe'
$key = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\CineTogether'
$shortcut = Join-Path ([Environment]::GetFolderPath('Programs')) 'CineTogether.lnk'
$desktop = Join-Path ([Environment]::GetFolderPath('Desktop')) 'CineTogether.lnk'
$profilePath = Join-Path $env:APPDATA 'com.cinetogether.desktop'
function Test-WebView([string]$Scale) {
    $oldPath = $env:PATH
    $oldArgs = $env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS
    $env:PATH = "$env:SystemRoot\System32;$env:SystemRoot"
    $env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = "--force-renderer-accessibility --force-device-scale-factor=$Scale"
    Add-Type -AssemblyName UIAutomationClient
    Add-Type -AssemblyName UIAutomationTypes
    $app = Start-Process -FilePath $exe -PassThru -WindowStyle Hidden
    try {
        $login = [System.Windows.Automation.PropertyCondition]::new([System.Windows.Automation.AutomationElement]::NameProperty, 'Войти')
        for ($i = 0; $i -lt 40; $i++) {
            Start-Sleep -Milliseconds 500
            $app.Refresh()
            if ($app.HasExited) { throw "Early exit $($app.ExitCode)" }
            if (!$app.MainWindowHandle) { continue }
            $window = [System.Windows.Automation.AutomationElement]::FromHandle($app.MainWindowHandle)
            if ($window.FindFirst([System.Windows.Automation.TreeScope]::Descendants, $login)) { break }
        }
        if ($i -eq 40) { throw 'WebView login screen not detected' }
        $heading = $window.FindFirst([System.Windows.Automation.TreeScope]::Descendants, $login).Current.BoundingRectangle
        Write-Output "WebView scale $Scale, login element height $($heading.Height)"
        if ($heading.Height -le 0 -or $heading.Width -le 0) { throw "Invisible login" }
        $other = Start-Process -FilePath $exe -PassThru -WindowStyle Hidden
        if (!$other.WaitForExit(5000) -or $app.HasExited) { throw 'Single-instance check failed' }
        if (!$app.CloseMainWindow() -or !$app.WaitForExit(10000)) { throw 'Window did not close' }
        Write-Output "Closed with code $($app.ExitCode)"
    } finally {
        $env:PATH = $oldPath
        $env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = $oldArgs
        if (!$app.HasExited) { $null = $app.CloseMainWindow(); $null = $app.WaitForExit(5000) }
    }
}
if (Get-Process cinetogether -ErrorAction SilentlyContinue) { throw "Already running" }
if ($LaunchOnly) {
    $exe = (Resolve-Path "$target/release/cinetogether.exe").Path
    foreach ($scale in "1","1.25","1.5","1.75","2") { Test-WebView $scale }
    return
}
foreach ($existing in @($dir, $key, $shortcut, $desktop, $profilePath, "$env:LOCALAPPDATA\com.cinetogether.desktop", 'HKCU:\Software\cinetogether\CineTogether')) {
    if (Test-Path -LiteralPath $existing) { throw "Existing installation or data at $existing" }
}


function Install-TestPackage {
    $setupProcess = Start-Process -FilePath $setup[0].FullName -ArgumentList "/S /D=$dir" -WindowStyle Hidden -PassThru -Wait
    if ($setupProcess.ExitCode -ne 0 -or !(Test-Path $exe)) { throw 'NSIS install failed' }
    Write-Output "Installed $exe"
}
Install-TestPackage
try {
    if (!(Test-Path $key)) { throw 'Missing uninstall registration' }
    if (!(Test-Path $shortcut) -or !(Test-Path $desktop)) { throw "Shortcuts missing" }
    Write-Output "Start menu $(Test-Path $shortcut), desktop $(Test-Path $desktop)"
    Test-WebView "1"
    $state = Join-Path $profilePath '.window-state.json'
    $before = (Get-FileHash $state).Hash
    Install-TestPackage
    if ((Get-FileHash $state).Hash -ne $before) { throw 'Reinstall changed window state' }
    Write-Output 'Window state retained on reinstall'
} finally {
    if ((Test-Path "$dir\uninstall.exe") -and !(Get-Process cinetogether -ErrorAction SilentlyContinue)) {
        $uninstall = Start-Process -FilePath "$dir\uninstall.exe" -ArgumentList "/S" -PassThru -Wait -WindowStyle Hidden
        for ($i = 0; $i -lt 50 -and (Test-Path $dir); $i++) { Start-Sleep -Milliseconds 200 }
        if ($uninstall.ExitCode -or (Test-Path $dir) -or (Test-Path $exe) -or (Test-Path $key) -or (Test-Path $shortcut) -or (Test-Path $desktop)) { throw 'Uninstall failed' }
        Write-Output 'Uninstalled'
    }
}
