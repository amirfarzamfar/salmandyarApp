$ErrorActionPreference = 'Stop'
$base = 'http://localhost:5100/api'

$login = Invoke-RestMethod -Method Post -Uri "$base/auth/login" -ContentType 'application/json' -Body '{"identifier":"09123456789","password":"Password123!"}'
$token = $login.token
if (-not $token) { $token = $login.accessToken }
$headers = @{ Authorization = "Bearer $token" }
Write-Host "LOGIN OK"

function Call($path, $obj) {
  $body = ($obj | ConvertTo-Json -Compress)
  Write-Host "--> POST $path  BODY=$body"
  try {
    $resp = Invoke-WebRequest -Method Post -Uri $base$path -Headers $headers -ContentType 'application/json' -Body $body -UseBasicParsing
    Write-Host "    OK status=$($resp.StatusCode) body=$($resp.Content)"
  } catch {
    $r = $_.Exception.Response
    if ($r) {
      $status = [int]$r.StatusCode
      $reader = New-Object System.IO.StreamReader($r.GetResponseStream())
      $text = $reader.ReadToEnd()
      Write-Host "    FAILED status=$status body=$text"
    } else {
      Write-Host "    EXCEPTION: $($_.Exception.Message)"
    }
  }
}

$nowIso = (Get-Date).ToUniversalTime().ToString('o')

Call '/medications/doses/483/record-by-nurse' @{ outcome = 1; actualAdministrationAt = $nowIso; notes = 'test taken'; clinicalNotes = 'clin noted'; sideEffectSeverity = 0 }
Call '/medications/doses/484/record-by-nurse' @{ outcome = 2; notes = 'test missed'; clinicalNotes = 'clin noted'; missedReason = 'بیمار در دسترس نبود'; sideEffectSeverity = 0 }
Call '/medications/doses/485/record-by-nurse' @{ outcome = 3; notes = 'test skipped'; sideEffectSeverity = 0 }
