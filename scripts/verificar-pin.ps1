# Verificacion del pin: tap para colocar destino, arrastre para moverlo y boton
# de confirmar. Todo por adb, con capturas y analisis de pixeles.
param([switch]$SaltarReinicio, [int]$TocarX = 540, [int]$TocarY = 1600)

Add-Type -AssemblyName System.Drawing
$ErrorActionPreference = 'Continue'
$TMP = 'C:\Users\leand\AppData\Local\Temp\opencode'
$PKG = 'com.anonymous.trujilloexpo'
$URL = 'exp+trujillorutasegura://expo-development-client/?url=http%3A%2F%2Flocalhost%3A8081'

function Foto([string]$nombre) {
  $ruta = Join-Path $TMP $nombre
  cmd /c "adb exec-out screencap -p > `"$ruta`"" | Out-Null
  return $ruta
}

# El pin se dibuja en azul mientras esta inactivo y en verde cuando queda
# confirmado, asi que hay que buscar los dos colores o se leeria como ausente.
function Get-Pin($ruta) {
  $bmp = New-Object System.Drawing.Bitmap $ruta
  $px = @(); $py = @()
  for ($y = 100; $y -lt 1820; $y++) {
    for ($x = 20; $x -lt 1060; $x++) {
      $p = $bmp.GetPixel($x, $y)
      $azul = [math]::Abs($p.R - 0x2F) -lt 20 -and [math]::Abs($p.G - 0x6F) -lt 20 -and [math]::Abs($p.B - 0xEB) -lt 20
      $verde = $p.R -lt 60 -and $p.G -gt 130 -and $p.G -lt 215 -and $p.B -gt 40 -and $p.B -lt 130
      if ($azul -or $verde) { $px += $x; $py += $y }
    }
  }
  $bmp.Dispose()
  if ($px.Count -eq 0) { return $null }
  $minX = ($px | Measure-Object -Min).Minimum
  $maxX = ($px | Measure-Object -Max).Maximum
  $minY = ($py | Measure-Object -Min).Minimum
  $maxY = ($py | Measure-Object -Max).Maximum
  return @{
    n = $px.Count; cx = [math]::Round(($minX + $maxX) / 2)
    left = $minX; right = $maxX; top = $minY; bot = $maxY
  }
}

function Get-Boton($ruta) {
  $bmp = New-Object System.Drawing.Bitmap $ruta
  $px = @(); $py = @()
  for ($y = 1820; $y -lt 2400; $y++) {
    for ($x = 20; $x -lt 1060; $x++) {
      $p = $bmp.GetPixel($x, $y)
      if ([math]::Abs($p.R - 0x2F) -lt 20 -and [math]::Abs($p.G - 0x6F) -lt 20 -and [math]::Abs($p.B - 0xEB) -lt 20) { $px += $x; $py += $y }
    }
  }
  $bmp.Dispose()
  if ($px.Count -eq 0) { return $null }
  $minX = ($px | Measure-Object -Min).Minimum
  $maxX = ($px | Measure-Object -Max).Maximum
  $minY = ($py | Measure-Object -Min).Minimum
  $maxY = ($py | Measure-Object -Max).Maximum
  return @{
    n = $px.Count; cx = [math]::Round(($minX + $maxX) / 2); cy = [math]::Round(($minY + $maxY) / 2)
    top = $minY; bot = $maxY
  }
}

function Get-Verde($ruta) {
  $bmp = New-Object System.Drawing.Bitmap $ruta
  $n = 0; $minX = 99999; $maxX = -1
  for ($y = 1820; $y -lt 2400; $y++) {
    for ($x = 20; $x -lt 1060; $x++) {
      $p = $bmp.GetPixel($x, $y)
      if ($p.R -lt 60 -and $p.G -gt 130 -and $p.G -lt 215 -and $p.B -gt 40 -and $p.B -lt 130) {
        $n++; if ($x -lt $minX) { $minX = $x }; if ($x -gt $maxX) { $maxX = $x }
      }
    }
  }
  $bmp.Dispose()
  if ($n -eq 0) { return $null }
  return @{ n = $n; left = $minX; right = $maxX }
}

function En-App {
  adb shell cmd statusbar collapse 2>&1 | Out-Null
  Start-Sleep -Milliseconds 700
  $f = adb shell dumpsys window 2>&1 | Select-String 'mCurrentFocus'
  if ("$f" -match 'trujilloexpo') { return $true }
  adb shell am start -a android.intent.action.VIEW -d $URL 2>&1 | Out-Null
  Start-Sleep -Seconds 8
  $f2 = adb shell dumpsys window 2>&1 | Select-String 'mCurrentFocus'
  return ("$f2" -match 'trujilloexpo')
}

if (-not $SaltarReinicio) {
  $base = (Get-Content .expo\dev\logs\start.log).Count
  adb shell am force-stop $PKG 2>&1 | Out-Null
  Start-Sleep -Seconds 3
  adb shell am start -a android.intent.action.VIEW -d $URL 2>&1 | Out-Null
  Write-Host 'esperando el bundle...'
  for ($i = 0; $i -lt 30; $i++) {
    Start-Sleep -Seconds 4
    $l = Get-Content .expo\dev\logs\start.log
    for ($j = $base; $j -lt $l.Count; $j++) { if ($l[$j] -match 'metro:bundling:done') { break } }
    if (($l[$base..($l.Count - 1)] | Where-Object { $_ -match 'metro:bundling:done' }).Count -gt 0) { break }
  }
  Write-Host 'bundle listo, esperando que el mapa y el GPS se asienten...'
  Start-Sleep -Seconds 15
}

Write-Host "app en foco: $(En-App)"

Write-Host ''
Write-Host "--- 1. tap en ($TocarX,$TocarY) para colocar destino ---"
# El panel de bienvenida de index.tsx se dibuja encima de la mitad de arriba
# del mapa, asi que el toque tiene que caer por debajo de el.
adb shell input tap $TocarX $TocarY
Start-Sleep -Seconds 4
$p1 = Get-Pin (Foto 'v-inicial.png')
if (-not $p1) { Write-Host '  SIN PIN'; exit 1 }
Write-Host "  pin: $($p1.n)px  X $($p1.left)..$($p1.right)  Y $($p1.top)..$($p1.bot)"
Write-Host "  centro X=$($p1.cx)  punta Y=$($p1.bot) (coordenada esperada ~$TocarX,$TocarY)"

Write-Host ''
Write-Host '--- 2. arrastre de -200,-200 px desde el pin medido ---'
# Hacia abajo el pin termina debajo de la tarjeta de confirmacion, que esta
# dibujada encima del mapa, y el detector lo leeria como ausente.
$origen = @($p1.cx, $p1.bot)
Write-Host "  origen medido: ($($origen[0]),$($origen[1]))"
Write-Host "  app en foco: $(En-App)"
adb shell input swipe $origen[0] $origen[1] ($origen[0] - 200) ($origen[1] - 200) 900
Start-Sleep -Seconds 4
$p2 = Get-Pin (Foto 'v-arrastre.png')
if ($p2) {
  Write-Host "  pin: $($p2.n)px  centro X=$($p2.cx)  punta Y=$($p2.bot)"
  Write-Host "  1er arrastre: dx=$($p2.cx - $p1.cx)  dy=$($p2.bot - $p1.bot)   (pedido -200 y -200)"
} else {
  Write-Host '  SIN PIN tras el arrastre'
  exit 1
}

Write-Host ''
Write-Host '--- 2b. segundo arrastre, misma sesion, de vuelta ---'
$origen2 = @($p2.cx, $p2.bot)
Write-Host "  origen medido: ($($origen2[0]),$($origen2[1]))"
Write-Host "  app en foco: $(En-App)"
adb shell input swipe $origen2[0] $origen2[1] ($origen2[0] + 200) ($origen2[1] + 200) 900
Start-Sleep -Seconds 4
$p3 = Get-Pin (Foto 'v-arrastre2.png')
if ($p3) {
  Write-Host "  pin: $($p3.n)px  centro X=$($p3.cx)  punta Y=$($p3.bot)"
  Write-Host "  2do arrastre: dx=$($p3.cx - $p2.cx)  dy=$($p3.bot - $p2.bot)   (pedido +200 y +200)"
} else {
  Write-Host '  SIN PIN tras el segundo arrastre'
}

Write-Host ''
Write-Host '--- 3. boton Confirmar ---'
$f3 = Foto 'v-antes-confirmar.png'
$b = Get-Boton $f3
if (-not $b) { Write-Host '  no se encuentra el boton'; exit }
Write-Host "  boton azul: $($b.n)px  centro ($($b.cx),$($b.cy))  Y $($b.top)..$($b.bot)"
Write-Host "  app en foco: $(En-App)"
adb shell input tap $b.cx $b.cy
Start-Sleep -Milliseconds 400
$medio = Foto 'v-confirmando.png'
$g1 = Get-Verde $medio
Write-Host "  a los 400ms, verde (estado listo): $($g1.n) px"
Start-Sleep -Seconds 3
$fin = Foto 'v-confirmado.png'
$g2 = Get-Verde $fin
if ($g2) {
  Write-Host "  al final, verde: $($g2.n)px  X $($g2.left)..$($g2.right)"
} else {
  Write-Host '  al final, sin verde: el boton no quedo confirmado'
}
