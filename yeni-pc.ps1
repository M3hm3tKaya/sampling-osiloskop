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
Write-Host "== ETS-2G kurulumu -> $hedef" -ForegroundColor Cyan

if (-not (Get-Command git -ErrorAction SilentlyContinue)) { Write-Host "Git yok. Kurun: winget install Git.Git  (sonra PowerShell'i kapatıp açın ve komutu tekrar çalıştırın)" -ForegroundColor Red; return }
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { Write-Host "Node.js yok. Kurun: winget install OpenJS.NodeJS.LTS  (sonra PowerShell'i kapatıp açın ve komutu tekrar çalıştırın)" -ForegroundColor Red; return }

# 1) repo — klasörün içine (git init + fetch + checkout: klasörde başka dosyalar olabilir, çakışan dosya varsa durur)
New-Item -ItemType Directory -Force -Path $hedef | Out-Null
if (Test-Path (Join-Path $hedef '.git')) {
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
