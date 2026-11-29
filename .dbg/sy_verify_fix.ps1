$ErrorActionPreference = 'Stop'
$base = 'http://localhost:5100'

$loginBody = @{ identifier = '09123456789'; password = 'Password123!' } | ConvertTo-Json
$login = Invoke-RestMethod -Uri "$base/api/auth/login" -Method Post -ContentType 'application/json' -Body $loginBody -UseBasicParsing
$token = $login.token
$headers = @{ Authorization = "Bearer $token" }
Write-Host "Role=$($login.role) Name=$($login.firstName) $($login.lastName)"

$startDate = (Get-Date).ToUniversalTime().ToString('yyyy-MM-dd')
Write-Host "Sending date-only startDate = $startDate"

$body = @{
  careRecipientId = 8
  name            = 'VerifyFixMed'
  form            = 'Tablet'
  dosage          = '10mg'
  route           = 'Oral'
  frequencyType   = 0
  frequencyDetail = '08:00'
  startDate       = $startDate
  isPRN           = $false
  highAlert       = $false
  criticality     = 0
  gracePeriodMinutes = 30
  totalQuantity   = 10
  alertLimit      = 2
  doseQuantity    = 1
} | ConvertTo-Json

try {
  $r = Invoke-RestMethod -Uri "$base/api/medications" -Method Post -ContentType 'application/json' -Headers $headers -Body $body -UseBasicParsing
  Write-Host "SUCCESS id=$($r.id) startDate=$($r.startDate)"
} catch {
  $resp = $_.Exception.Response
  if ($resp) {
    $code = [int]$resp.StatusCode
    $sr = New-Object System.IO.StreamReader($resp.GetResponseStream())
    $txt = $sr.ReadToEnd()
    Write-Host "FAILED $code : $txt"
  } else {
    Write-Host "FAILED: $($_.Exception.Message)"
  }
}
