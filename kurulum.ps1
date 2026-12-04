# ETS-2G — yeni bilgisayarda kurulum
#   powershell -ExecutionPolicy Bypass -File kurulum.ps1
# Repoda olmayan büyük araçları indirir (Freerouting 2.6.0 + taşınabilir JDK 25) ve gerekli programları denetler.
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'   # Windows PowerShell 5.1'de ilerleme çubuğu indirmeyi çok yavaşlatır
$root = $PSScriptRoot
Write-Host "== ETS-2G kurulum ($root)"

# 1) Node.js (web uygulaması + derleme zinciri)
$node = Get-Command node -ErrorAction SilentlyContinue
if ($node) { Write-Host "[ok] Node.js $(node --version)" } else { Write-Host "[EKSİK] Node.js 20+ kurun: winget install OpenJS.NodeJS.LTS" -ForegroundColor Yellow }

# 2) KiCad 10 (ERC/DRC/netlist/Gerber/3B, pcbnew Python)
$kdir = if ($env:KICAD_DIR) { $env:KICAD_DIR } else { Join-Path $env:LOCALAPPDATA 'Programs\KiCad\10.0' }
if (Test-Path (Join-Path $kdir 'bin\kicad-cli.exe')) { Write-Host "[ok] KiCad: $kdir" }
else { Write-Host "[EKSİK] KiCad 10 bulunamadı ($kdir). Kurun (kullanıcı kurulumu) veya KICAD_DIR ortam değişkenini KiCad klasörüne ayarlayın. 3B modeller için kurulumda '3D models' seçili olsun." -ForegroundColor Yellow }

# 3) Freerouting 2.6.0 (yalnız 'npm run all:route' için)
$bin = Join-Path $root 'tools\bin'; New-Item -ItemType Directory -Force $bin | Out-Null
$jar = Join-Path $bin 'freerouting-2.6.0.jar'
if (Test-Path $jar) { Write-Host "[ok] Freerouting 2.6.0 mevcut" }
else {
  Write-Host "Freerouting 2.6.0 indiriliyor..."
  Invoke-WebRequest -Uri 'https://github.com/freerouting/freerouting/releases/download/v2.6.0/freerouting-2.6.0.jar' -OutFile $jar -UseBasicParsing
  Write-Host "[ok] $jar"
}

# 4) Taşınabilir JDK 25 (Freerouting 2.6.0 Java 25 ister)
$jdkDir = Join-Path $root 'tools\jdk'; New-Item -ItemType Directory -Force $jdkDir | Out-Null
if (Get-ChildItem $jdkDir -Directory -ErrorAction SilentlyContinue | Where-Object Name -like 'jdk-25*') { Write-Host "[ok] JDK 25 mevcut" }
else {
  Write-Host "Temurin JDK 25 indiriliyor (~190 MB)..."
  $zip = Join-Path $env:TEMP 'ets2g-jdk25.zip'
  Invoke-WebRequest -Uri 'https://api.adoptium.net/v3/binary/latest/25/ga/windows/x64/jdk/hotspot/normal/eclipse' -OutFile $zip -UseBasicParsing
  Expand-Archive -Path $zip -DestinationPath $jdkDir -Force
  Remove-Item $zip -Force
  Write-Host "[ok] JDK: $((Get-ChildItem $jdkDir -Directory | Select-Object -First 1).FullName)"
}

# 5) EasyEDA Pro (isteğe bağlı: derlemedeki EasyEDA dönüştürme testi; kurulu değilse adım atlanır)
if (Test-Path (Join-Path $env:LOCALAPPDATA 'Programs\easyeda-pro')) { Write-Host "[ok] EasyEDA Pro kurulu" } else { Write-Host "[bilgi] EasyEDA Pro kurulu değil — dönüştürme testi atlanır" }

Write-Host ""
Write-Host "Sonraki adımlar:"
Write-Host "  npm start            # http://localhost:5173"
Write-Host "  npm run all          # şema → KiCad → ERC → PCB → DRC → Gerber → 3B → EasyEDA (mevcut yönlendirmeyle)"
Write-Host "  node claude-oturum/oturum.mjs ice     # Claude sohbet geçmişini bu bilgisayara taşı"
