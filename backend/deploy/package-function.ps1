$ErrorActionPreference = "Stop"

$Backend = Resolve-Path (Join-Path $PSScriptRoot "..")
$Build = Join-Path $Backend "build"
$Zip = Join-Path $Backend "function.zip"

if (Test-Path $Build) { Remove-Item $Build -Recurse -Force }
if (Test-Path $Zip) { Remove-Item $Zip -Force }

New-Item -ItemType Directory -Path $Build | Out-Null
Copy-Item (Join-Path $Backend "src") $Build -Recurse
Copy-Item (Join-Path $Backend "package.json") $Build

Push-Location $Build
try {
  npm install --omit=dev
  Compress-Archive -Path * -DestinationPath $Zip -Force
} finally {
  Pop-Location
}

Write-Host "Created backend/function.zip"
