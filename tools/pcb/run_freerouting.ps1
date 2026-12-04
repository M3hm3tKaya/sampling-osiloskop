# Freerouting 2.6.0 (Java 25, taşınabilir JDK: tools/jdk) — ETS-2G DSN → SES
# GND sınıfı yok sayılır (dökümler bağlar), pede via yok, analitik kapalı.
param([int]$MaxPasses = 60, [int]$TimeoutSec = 2400, [string]$In = 'ETS-2G.dsn', [string]$Out = 'ETS-2G.ses', [string]$Ignore = 'GND', [string]$Log = 'fr26', [string]$Extra = '')
$root = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$java = Get-ChildItem "$root\tools\jdk" -Directory | Where-Object Name -like 'jdk-25*' | Select-Object -First 1
$j = Join-Path $java.FullName 'bin\java.exe'
$wd = Join-Path $root 'export\pcb'
Remove-Item "$wd\$Out" -ErrorAction SilentlyContinue
$args = @('-jar', "$root\tools\bin\freerouting-2.6.0.jar", '-de', $In, '-do', $Out, '-inc', $Ignore,
  "--router.autorouter.max_passes=$MaxPasses", '--router.max_threads=6', '--router.autorouter.via_in_pad=false',
  '--usage_and_diagnostic_data.disable_analytics=true', '--gui.enabled=false')
if ($Extra) { $args += $Extra.Split(' ') }
$t0 = Get-Date
$p = Start-Process -FilePath $j -ArgumentList $args -WorkingDirectory $wd -RedirectStandardOutput "$wd\$($Log)_out.log" -RedirectStandardError "$wd\$($Log)_err.log" -PassThru -WindowStyle Hidden
$ok = $p.WaitForExit($TimeoutSec * 1000)
if (-not $ok) { $p.Kill(); Write-Output 'KILLED' }
Write-Output ("exit={0} sure={1}s ses={2}" -f $p.ExitCode, [int]((Get-Date) - $t0).TotalSeconds, (Test-Path "$wd\$Out"))
