# Release gate: install the freshly built Amplite silently, open it, and make sure
# it starts, stays running and shows a window. Saves a screenshot either way.
# Exits non-zero (which stops the release) if the app crashes, hangs or shows no window.
$ErrorActionPreference = 'Stop'
$shot = Join-Path $PWD 'launch-check.png'

function Save-Screenshot {
  try {
    Add-Type -AssemblyName System.Windows.Forms, System.Drawing
    $b = [System.Windows.Forms.SystemInformation]::VirtualScreen
    $bmp = New-Object System.Drawing.Bitmap $b.Width, $b.Height
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.CopyFromScreen($b.Left, $b.Top, 0, 0, $bmp.Size)
    $bmp.Save($shot, [System.Drawing.Imaging.ImageFormat]::Png)
    $g.Dispose(); $bmp.Dispose()
    Write-Host "Screenshot saved: $shot"
  } catch { Write-Host "Could not take screenshot: $_" }
}

function Stop-Amplite {
  Get-Process -Name 'Amplite', 'librespot' -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
}

$setup = Get-ChildItem dist -Filter 'Amplite-Setup-*.exe' | Select-Object -First 1
if (-not $setup) { Write-Error 'Installer not found in dist/'; exit 1 }

Write-Host "Installing $($setup.Name) silently..."
$inst = Start-Process -FilePath $setup.FullName -ArgumentList '/S' -Wait -PassThru
if ($inst.ExitCode -ne 0) { Write-Error "Installer exited with code $($inst.ExitCode)"; exit 1 }

$exe = Join-Path $env:LOCALAPPDATA 'Programs\Amplite\Amplite.exe'
if (-not (Test-Path $exe)) {
  $found = Get-ChildItem (Join-Path $env:LOCALAPPDATA 'Programs') -Recurse -Filter 'Amplite.exe' -ErrorAction SilentlyContinue | Select-Object -First 1
  if (-not $found) { Write-Error 'Amplite.exe not found after install'; exit 1 }
  $exe = $found.FullName
}

Stop-Amplite   # the installer must not leave an old copy running
Write-Host "Opening $exe"
$app = Start-Process -FilePath $exe -PassThru

# Wait up to 45 s for a visible window, failing early if the app quits.
$win = $null
for ($i = 0; $i -lt 45 -and -not $win; $i++) {
  Start-Sleep -Seconds 1
  if ($app.HasExited) { Save-Screenshot; Write-Error "Amplite quit during startup (exit code $($app.ExitCode))"; exit 1 }
  $win = Get-Process -Name 'Amplite' -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 } | Select-Object -First 1
}
if (-not $win) { Save-Screenshot; Stop-Amplite; Write-Error 'Amplite started but showed no window within 45 s'; exit 1 }
Write-Host "Window found: '$($win.MainWindowTitle)'"

# Let it settle, then make sure it's still alive and answering.
Start-Sleep -Seconds 8
Save-Screenshot
$win.Refresh()
if ($app.HasExited -or $win.HasExited) { Write-Error 'Amplite closed a few seconds after opening'; exit 1 }
if (-not $win.Responding) { Stop-Amplite; Write-Error 'Amplite window is not responding (hung)'; exit 1 }

# Memory: let it settle a little longer, then add up every Amplite process the way Task Manager's
# Memory column does (private working set). Reported only; it doesn't stop a release.
Start-Sleep -Seconds 20
try {
  $ids = @(Get-Process -Name 'Amplite', 'librespot' -ErrorAction SilentlyContinue | ForEach-Object { $_.Id })
  $rows = Get-CimInstance Win32_PerfFormattedData_PerfProc_Process | Where-Object { $ids -contains [int]$_.IDProcess }
  $total = 0
  foreach ($r in $rows) {
    $p = Get-Process -Id $r.IDProcess -ErrorAction SilentlyContinue
    $kind = ''
    try { $cl = (Get-CimInstance Win32_Process -Filter "ProcessId=$($r.IDProcess)").CommandLine; if ($cl -match '--type=([\w-]+)') { $kind = $Matches[1] } elseif ($cl -match '--utility-sub-type=([\w.]+)') { $kind = $Matches[1] } else { $kind = 'main' } } catch {}
    $mb = [math]::Round($r.WorkingSetPrivate / 1MB, 1)
    $total += $r.WorkingSetPrivate
    Write-Host ("  {0,-10} {1,-22} {2,7} MB private   {3,7} MB working set" -f $r.Name, $kind, $mb, [math]::Round($p.WorkingSet64 / 1MB, 1))
  }
  $line = "Memory (Task Manager style, idle, signed out): {0} MB across {1} processes" -f [math]::Round($total / 1MB, 1), @($rows).Count
  Write-Host $line
  if ($env:GITHUB_STEP_SUMMARY) { Add-Content $env:GITHUB_STEP_SUMMARY $line }
} catch { Write-Host "Could not measure memory: $_" }

Write-Host 'Launch check passed: Amplite opened, showed its window and kept running.'
Stop-Amplite
exit 0
