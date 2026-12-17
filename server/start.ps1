$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot
try {
    if (!(Test-Path ./bin/pocketbase.exe)) { ./install.ps1 }
    ./bin/pocketbase.exe serve --http=127.0.0.1:8090 --dir=pb_data --hooksDir=pb_hooks --migrationsDir=pb_migrations --hooksWatch=false --origins=http://tauri.localhost,https://tauri.localhost,http://127.0.0.1:1420,http://localhost:3000,http://127.0.0.1:3000
} finally {
    Pop-Location
}
