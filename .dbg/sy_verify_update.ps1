$ErrorActionPreference = 'Stop'
$base = 'http://localhost:5100'

$loginBody = @{ identifier = '09123456789'; password = 'Password123!' } | ConvertTo-Json
$login = Invoke-RestMethod -Uri "$base/api/auth/login" -Method Post -ContentType 'application/json' -Body $loginBody -UseBasicParsing
$headers = @{ Authorization = "Bearer $($login.token)" }

$startDate = (Get-Date).ToUniversalTime().ToString('yyyy-MM-dd')
$endDate = (Get-Date).ToUniversalTime().AddDays(10).ToString('yyyy-MM-dd')
Write-Host "Updating id=16 with date-only startDate=$startDate endDate=$endDate"

$body = @{
  name            = 'VerifyFixMed'
  form            = 'Tablet'
  dosage          = '10mg'
  route           = 'Oral'
  frequencyType   = 0
  frequencyDetail = '08:00'
  startDate       = $startDate
  endDate         = $endDate
  isPRN           = $false
  highAlert       = $false
  criticality     = 0
  gracePeriodMinutes = 30
  totalQuantity   = 10
  alertLimit      = 2
  doseQuantity    = 1
} | ConvertTo-Json

try {
  $r = Invoke-RestMethod -Uri "$base/api/medications/16" -Method Put -ContentType 'application/json' -Headers $headers -Body $body -UseBasicParsing
  Write-Host "SUCCESS update startDate=$($r.startDate) endDate=$($r.endDate)"
} catch {
  $resp = $_.Exception.Response
  if ($resp) {
    $code = [int]$resp.StatusCode
    $sr = New-Object System.IO.StreamReader($resp.GetResponseStream())
    Write-Host "FAILED $code : $($sr.ReadToEnd())"
  } else {
    Write-Host "FAILED: $($_.Exception.Message)"
  }
}
