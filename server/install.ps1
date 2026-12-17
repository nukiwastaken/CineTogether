$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot
try {
$zip = Join-Path $PSScriptRoot 'pocketbase.zip'
Invoke-WebRequest https://github.com/pocketbase/pocketbase/releases/download/v0.40.6/pocketbase_0.40.6_windows_amd64.zip -OutFile $zip
if ((Get-FileHash $zip).Hash -ne '33a2a1d255cadded77346fc7f5de37dca21ba4bad0d9cae0235a50b3b703d6d9') { throw 'PocketBase checksum mismatch' }
Expand-Archive $zip -DestinationPath bin -Force
./bin/pocketbase.exe --version
} finally { Pop-Location }
