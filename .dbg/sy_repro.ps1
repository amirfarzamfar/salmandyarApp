$ErrorActionPreference = 'Stop'
$base = 'http://localhost:5100/api'

$login = Invoke-RestMethod -Method Post -Uri "$base/auth/login" -ContentType 'application/json' -Body '{"identifier":"09123456789","password":"Password123!"}'
$token = $login.token
if (-not $token) { $token = $login.accessToken }
Write-Host "LOGIN OK. token length=$($token.Length)"

$headers = @{ Authorization = "Bearer $token" }
$takenAt = (Get-Date).ToUniversalTime().ToString('o')
$body = (@{ status = 3; takenAt = $takenAt; notes = 'debug test' } | ConvertTo-Json -Compress)
Write-Host "BODY: $body"

try {
    $resp = Invoke-WebRequest -Method Post -Uri "$base/medications/doses/482/log" -Headers $headers -ContentType 'application/json' -Body $body
    Write-Host "LOG OK status=$($resp.StatusCode)"
    Write-Host $resp.Content
} catch {
    $r = $_.Exception.Response
    if ($r) {
        $status = [int]$r.StatusCode
        $reader = New-Object System.IO.StreamReader($r.GetResponseStream())
        $text = $reader.ReadToEnd()
        Write-Host "LOG FAILED status=$status"
        Write-Host $text
    } else {
        Write-Host "LOG EXCEPTION: $($_.Exception.Message)"
    }
}
