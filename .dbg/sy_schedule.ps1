$ErrorActionPreference = 'Stop'
$base = 'http://localhost:5100'
$loginBody = @{ identifier = '09123456789'; password = 'Password123!' } | ConvertTo-Json
$login = Invoke-RestMethod -Uri "$base/api/auth/login" -Method Post -ContentType 'application/json' -Body $loginBody -UseBasicParsing
$headers = @{ Authorization = "Bearer $($login.token)" }

foreach ($pat in 3, 8, 1, 4) {
  $url = "$base/api/medications/patient/$pat/schedule?date=2026-11-29"
  try {
    $r = Invoke-RestMethod -Uri $url -Headers $headers -UseBasicParsing
    Write-Host "patient $pat => OK  doses=$(@($r).Count)"
  } catch {
    $resp = $_.Exception.Response
    if ($resp) {
      $code = [int]$resp.StatusCode
      $sr = New-Object System.IO.StreamReader($resp.GetResponseStream())
      Write-Host "patient $pat => $code : $($sr.ReadToEnd())"
    } else {
      Write-Host "patient $pat => FAILED: $($_.Exception.Message)"
    }
  }
}
