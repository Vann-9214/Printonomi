<#
.SYNOPSIS
  Builds the Printonomi offline Pi bundles on your Windows PC and deploys the app to your Raspberry Pi over SSH.

.EXAMPLE
  .\deploy\raspberry-pi\deploy-from-pc.ps1
  .\deploy\raspberry-pi\deploy-from-pc.ps1 -PiHost "192.168.1.16" -PiUser "pi"
#>
param(
  [string]$PiHost = "192.168.1.16",
  [string]$PiUser = "pi",
  [string]$RemoteDir = "/opt/printonomi"
)

$ErrorActionPreference = "Stop"
$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot "..\..")
$BundlePath = Join-Path $env:TEMP "printonomi-bundle.tar.gz"

Write-Host "==> [1/4] Building offline /web-ui bundle..." -ForegroundColor Cyan
Push-Location (Join-Path $RepoRoot "web-ui")
npm install
npm run build
Pop-Location

Write-Host "==> [2/4] Building offline /kiosk-ui bundle..." -ForegroundColor Cyan
Push-Location (Join-Path $RepoRoot "kiosk-ui")
npm install
npm run build
Pop-Location

Write-Host "==> [3/4] Packing deployment archive..." -ForegroundColor Cyan
if (Test-Path $BundlePath) { Remove-Item $BundlePath -Force }
Push-Location $RepoRoot
tar -czf $BundlePath backend/app backend/requirements.txt web-ui/dist kiosk-ui/dist deploy
Pop-Location

Write-Host "==> [4/4] Uploading and extracting to ${PiUser}@${PiHost}:${RemoteDir}..." -ForegroundColor Cyan
scp $BundlePath "${PiUser}@${PiHost}:/tmp/printonomi-bundle.tar.gz"
if ($LASTEXITCODE -ne 0) { throw "SCP upload failed." }
Remove-Item $BundlePath -Force

$RemoteCmd = "sudo mkdir -p ${RemoteDir} && sudo chown -R ${PiUser}:${PiUser} ${RemoteDir} && tar -xzf /tmp/printonomi-bundle.tar.gz -C ${RemoteDir} && rm -f /tmp/printonomi-bundle.tar.gz && sed -i 's/\r`$//' ${RemoteDir}/deploy/raspberry-pi/*.sh ${RemoteDir}/deploy/raspberry-pi/*.conf ${RemoteDir}/deploy/raspberry-pi/*.service && chmod +x ${RemoteDir}/deploy/raspberry-pi/*.sh"
ssh -t "${PiUser}@${PiHost}" $RemoteCmd
if ($LASTEXITCODE -ne 0) { throw "Remote extract failed." }

Write-Host ""
Write-Host "Upload complete! Next, SSH into your Raspberry Pi and run:" -ForegroundColor Green
Write-Host "  ssh ${PiUser}@${PiHost}" -ForegroundColor Yellow
Write-Host "  sudo APP_USER=${PiUser} bash ${RemoteDir}/deploy/raspberry-pi/setup-pi.sh" -ForegroundColor Yellow
