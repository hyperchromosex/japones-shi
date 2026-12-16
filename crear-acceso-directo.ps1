# Crea un acceso directo "Japonés" en el escritorio.
#   -Web  abre la versión de GitHub Pages en una ventana de Edge sin barras
#   (sin -Web) abre la copia local con abrir-japones.bat (trae cambios con git pull)
param([switch]$Web)

$desktop = [Environment]::GetFolderPath('Desktop')
$lnkPath = Join-Path $desktop 'Japonés.lnk'
$shell = New-Object -ComObject WScript.Shell
$lnk = $shell.CreateShortcut($lnkPath)

$edge = (Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\msedge.exe' -ErrorAction SilentlyContinue).'(default)'
if (-not $edge) { $edge = "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe" }

if ($Web) {
  $lnk.TargetPath = $edge
  $lnk.Arguments = '--app=https://hyperchromosex.github.io/japones-shi/'
  $lnk.IconLocation = "$edge,0"
} else {
  $lnk.TargetPath = Join-Path $PSScriptRoot 'abrir-japones.bat'
  $lnk.WorkingDirectory = $PSScriptRoot
  $lnk.WindowStyle = 7  # minimizado, para que no se vea la consola
  $lnk.IconLocation = "$edge,0"
}
$lnk.Description = 'japonés-shi'
$lnk.Save()
Write-Host "Acceso directo creado en: $lnkPath"
