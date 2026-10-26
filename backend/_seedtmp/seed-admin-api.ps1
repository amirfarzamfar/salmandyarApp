$ErrorActionPreference = "Stop"
$body = @{ identifier="amirrezafarzamfar@gmail.com"; password="@Amir1377" } | ConvertTo-Json
$r = Invoke-RestMethod -Uri "http://localhost:5021/api/auth/login" -Method POST -Body $body -ContentType "application/json"
$token = $r.token
$h = @{ Authorization="Bearer $token" }

# 1) Create Category
Write-Host "== Creating category: آموزش سالمندیار =="
try {
  $catBody = @{ name="آموزش سالمندیار"; slug="salmandyar-academy"; description="دسته‌بندی کلی آموزش‌های پرستاری سالمندی، کمک پرستار و مراقب سالمند"; isActive=$true; sortOrder=1 } | ConvertTo-Json
  $cat = Invoke-RestMethod -Uri "http://localhost:5021/api/academy/categories" -Method POST -Headers $h -Body $catBody -ContentType "application/json"
  Write-Host ("OK category Id=" + $cat.id)
} catch {
  if ($_.Exception.Response -and [int]$_.Exception.Response.StatusCode -eq 400) {
    Write-Host "Category probably exists. Fetching categories..."
    $list = Invoke-RestMethod -Uri "http://localhost:5021/api/academy/categories" -Headers $h -Method GET
    $existing = $list | Where-Object { $_.name -eq "آموزش سالمندیار" } | Select-Object -First 1
    if ($existing) { Write-Host ("Existing Id=" + $existing.id); $cat = $existing } else { Write-Host "ERROR: no category"; exit 1 }
  } else {
    if ($_.Exception.Response) { $s=$_.Exception.Response.GetResponseStream(); $sr=New-Object System.IO.StreamReader($s); $txt=$sr.ReadToEnd(); $sr.Close(); Write-Host "CAT FAIL: $txt" }
    exit 1
  }
}
$catId = [int]$cat.id

# 2) Create Training (metadata only, no content JSON for robust insert — Admin can edit later via AcademyTrainingForm block builder)
Write-Host "`n== Creating training: آموزش پایه مراقب سالمند (دوره جامع ۱۸ فصل) =="
try {
  $trainingBody = [ordered]@{
    title = "آموزش پایه مراقب سالمند (دوره جامع ۱۸ فصل)"
    slug  = "caregiver-basics-18-chapters"
    shortDescription = "دوره اجباری شروع همکاری (Onboarding) برای پرستار، کمک پرستار و کمک مراقب سالمند شامل ۱۸ فصل در حوزه کرامت، ارتباط، دمانس، ایمنی منزل، تغذیه، بهداشت، دارو، هشدارها، سوءرفتار، ثبت گزارش و مرزهای حرفه‌ای."
    coverImageUrl = $null
    categoryId    = $catId
    estimatedDurationMinutes = 360  # 6 hours
    allowedRoles = @("Nurse","AssistantNurse","ElderlyCareAssistant")
    assessmentFormId = $null
    isMandatory = $true
    mandatoryKind = 1  # Onboarding
    passingThresholdPercent = 80
    maxExamAttempts = 3
    scientificSource = "راهنمای ملی مراقبت از سالمند در منزل (نسخه ۱۴۰۵) + دستورالعمل‌های وزارت بهداشت در مورد استانداردهای مراقب روزمره و ایمنی دارویی"
    lastReviewedDate = "2026-10-05T00:00:00+03:30"
    approvedBy = "مریم رضایی – کارشناس ارشد پرستاری سالمندی / مدیرآموزش آکادمی"
    status = 1  # Published (Draft=0, Published=1, Archived=2)
    publishedAt = "2026-10-10T00:00:00+03:30"
    contentJson = "[]"
    contentHtml = $null
  } | ConvertTo-Json -Depth 5
  $t = Invoke-RestMethod -Uri "http://localhost:5021/api/academy/trainings" -Method POST -Headers $h -Body $trainingBody -ContentType "application/json"
  Write-Host ("OK training Id=" + $t.id + " Title=" + $t.title)
} catch {
  if ($_.Exception.Response) { $s=$_.Exception.Response.GetResponseStream(); $sr=New-Object System.IO.StreamReader($s); $txt=$sr.ReadToEnd(); $sr.Close(); Write-Host "TRAINING FAIL: $txt" }
  else { Write-Host $_.Exception.Message }
  exit 1
}

Write-Host "`n== Seed completed =="
