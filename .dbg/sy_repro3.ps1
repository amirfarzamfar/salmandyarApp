$ErrorActionPreference = 'Stop'
$base = 'http://localhost:5100/api'

$login = Invoke-RestMethod -Method Post -Uri "$base/auth/login" -ContentType 'application/json' -Body '{"identifier":"09123456789","password":"Password123!"}'
$token = $login.token
if (-not $token) { $token = $login.accessToken }
$headers = @{ Authorization = "Bearer $token" }
Write-Host "LOGIN OK"

function Call($method, $path, $obj) {
  $body = ($obj | ConvertTo-Json -Compress -Depth 8)
  Write-Host "--> $method $path"
  try {
    $resp = Invoke-WebRequest -Method $method -Uri $base$path -Headers $headers -ContentType 'application/json' -Body $body -UseBasicParsing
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

$startIso = (Get-Date).ToUniversalTime().ToString('o')

$payload = @{
  careRecipientId = 8
  name = 'DebugMedA'
  form = 'Tablet'
  dosage = '10mg'
  route = 'Oral (PO)'
  frequencyType = 0
  frequencyDetail = '08:00,20:00'
  startDate = $startIso
  endDate = $null
  isPRN = $false
  highAlert = $false
  criticality = 0
  instructions = ''
  gracePeriodMinutes = 30
  notifyPatient = $false
  notifyNurse = $false
  notifySupervisor = $false
  notifyFamily = $false
  escalationEnabled = $false
  totalQuantity = 30
  alertLimit = 0
  doseQuantity = 1
  alertLowStockInAppEnabled = $true
  alertLowStockSmsEnabled = $false
  alertLowStockEmailEnabled = $false
  alertLowStockPatient = $false
  alertLowStockNurse = $false
  alertLowStockFamily = $false
  alertLowStockAdmin = $false
  alertLowStockCustomPhone = $null
  alertLowStockCustomEmail = $null
  createNotification = $false
  notifications = @()
}

Write-Host "=== TEST A: startDate ISO (Utc) ==="
Call 'POST' '/medications' $payload

Write-Host "=== TEST B: startDate date-only (Unspecified) ==="
$payload2 = $payload.Clone()
$payload2.name = 'DebugMedB'
$payload2.startDate = (Get-Date).ToUniversalTime().ToString('yyyy-MM-dd')
Call 'POST' '/medications' $payload2
