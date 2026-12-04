# ETS-2G — yeni bilgisayarda tek komutla kurulum + Claude sohbetini taşıma
# Kullanım (PowerShell penceresinde):
#   $env:ETS2G_HEDEF="C:\Klasor\Yolu"; irm https://raw.githubusercontent.com/M3hm3tKaya/sampling-osiloskop/main/yeni-pc.ps1 | iex
# ETS2G_HEDEF verilmezse bulunduğunuz klasöre kurar.
# Yaptıkları: repoyu klasörün İÇİNE indirir (klasörde başka dosya olsa da; hiçbir dosyanın üzerine yazmaz, repo zaten
#             oradaysa günceller) → kurulum.ps1 (Freerouting + JDK indirir, Node/KiCad denetler) → sohbet geçmişi +
#             proje belleğini Claude'a tanıtır. Claude'u kendisi açmaz: açık Claude'da /resume yazmanız yeterli.
$repo = 'https://github.com/M3hm3tKaya/sampling-osiloskop.git'
$oturum = 'cebea320-f4ca-4f43-98e2-51e534cac539'
$hedef = if ($env:ETS2G_HEDEF) { $env:ETS2G_HEDEF } else { (Get-Location).Path }
$ProgressPreference = 'SilentlyContinue'   # Windows PowerShell 5.1'de ilerleme çubuğu indirmeyi çok yavaşlatır
Write-Host "== ETS-2G kurulumu -> $hedef" -ForegroundColor Cyan

# Eksik araçları winget ile kur (yönetici onayı penceresi çıkabilir); kurulumdan sonra PATH bu pencerede yenilenir
function Update-YolDegiskeni { $env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User') }
function Install-EksikArac($komut, $paket, $ad) {
  if (Get-Command $komut -ErrorAction SilentlyContinue) { return $true }
  if ($env:ETS2G_WINGET_ATLA -or -not (Get-Command winget -ErrorAction SilentlyContinue)) { return $false }
  Write-Host "$ad bulunamadı, kuruluyor (winget $paket)..." -ForegroundColor Yellow
  winget install --id $paket -e --source winget --accept-package-agreements --accept-source-agreements
  Update-YolDegiskeni
  return [bool](Get-Command $komut -ErrorAction SilentlyContinue)
}
$gitVar = Install-EksikArac 'git' 'Git.Git' 'Git'
if (-not (Install-EksikArac 'node' 'OpenJS.NodeJS.LTS' 'Node.js')) { Write-Host "Node.js kurulamadı. Elle kurun (https://nodejs.org veya: winget install OpenJS.NodeJS.LTS), PowerShell'i kapatıp açın ve komutu tekrar çalıştırın." -ForegroundColor Red; return }

# 1) repo — klasörün içine (git init + fetch + checkout: klasörde başka dosyalar olabilir, çakışan dosya varsa durur)
New-Item -ItemType Directory -Force -Path $hedef | Out-Null
if (-not $gitVar) {
  # Git yok ve kurulamadı: GitHub'dan zip olarak indir (sonraki güncellemeler için bu komutu yeniden çalıştırın)
  Write-Host "Git kullanılamıyor; proje zip olarak indiriliyor (~120 MB)..." -ForegroundColor Yellow
  $zip = Join-Path $env:TEMP 'ets2g-repo.zip'; $tmp = Join-Path $env:TEMP 'ets2g-repo'
  Remove-Item -Recurse -Force $tmp -ErrorAction SilentlyContinue
  Invoke-WebRequest -Uri 'https://codeload.github.com/M3hm3tKaya/sampling-osiloskop/zip/refs/heads/main' -OutFile $zip -UseBasicParsing
  Expand-Archive -Path $zip -DestinationPath $tmp -Force
  $kaynak = (Get-ChildItem -LiteralPath $tmp -Directory | Select-Object -First 1).FullName
  $cakisan = @(Get-ChildItem -LiteralPath $kaynak -Force | Where-Object { Test-Path -LiteralPath (Join-Path $hedef $_.Name) } | Where-Object { $_.Name -ne '.claude' })
  $guncelleme = Test-Path -LiteralPath (Join-Path $hedef 'claude-oturum\oturum.mjs')
  if ($cakisan.Count -and -not $guncelleme) { Write-Host "Klasörde aynı adlı dosyalar var ($($cakisan.Name -join ', ')); hiçbir dosya değiştirilmedi. Boş bir klasör deneyin." -ForegroundColor Red; return }
  Get-ChildItem -LiteralPath $kaynak -Force | ForEach-Object { Copy-Item -LiteralPath $_.FullName -Destination $hedef -Recurse -Force }
  Remove-Item -Recurse -Force $tmp, $zip -ErrorAction SilentlyContinue
} elseif (Test-Path (Join-Path $hedef '.git')) {
  Write-Host "Repo zaten var, güncelleniyor..."
  git -C "$hedef" pull --ff-only
} else {
  git -C "$hedef" init -q -b main
  git -C "$hedef" config core.autocrlf false
  git -C "$hedef" remote add origin $repo
  Write-Host "İndiriliyor (~160 MB)..."
  git -C "$hedef" fetch origin main
  if ($LASTEXITCODE -ne 0) { Write-Host "İndirme başarısız (internet bağlantısını kontrol edin)." -ForegroundColor Red; return }
  git -C "$hedef" checkout -q -b main --track origin/main
  if ($LASTEXITCODE -ne 0) { Write-Host "Klasördeki bazı dosyalar repodakilerle çakışıyor; hiçbir dosya değiştirilmedi. Boş bir klasör deneyin." -ForegroundColor Red; return }
}
Set-Location -LiteralPath $hedef
if (-not (Test-Path (Join-Path $hedef 'claude-oturum\oturum.mjs'))) { Write-Host "Repo dosyaları eksik görünüyor." -ForegroundColor Red; return }

# 2) araçlar (Freerouting 2.6.0 + JDK 25; Node/KiCad denetimi)
if (-not $env:ETS2G_KURULUM_ATLA) { powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $hedef 'kurulum.ps1') }

# 3) Claude sohbet geçmişi + proje belleği → ~/.claude/projects/<bu klasörün kimliği>/
node claude-oturum/oturum.mjs ice
if ($LASTEXITCODE -ne 0) { Write-Host "Oturum aktarımı başarısız." -ForegroundColor Red; return }

Write-Host ""
Write-Host "Hazır. Proje: $hedef" -ForegroundColor Green
Write-Host "Claude'da devam etmek için:" -ForegroundColor Cyan
Write-Host "  - Claude bu klasörde açıksa: /resume yazın ve listeden ETS-2G oturumunu seçin"
Write-Host "  - Değilse bu klasörde: claude --resume $oturum"
Write-Host "Web uygulaması: npm start  ->  http://localhost:5173"
