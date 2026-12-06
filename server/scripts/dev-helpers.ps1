# Load in a new PowerShell terminal from the bingo folder:
#   . .\server\scripts\dev-helpers.ps1
$base = 'http://localhost:4000'

function Login-As($phone) {
  $r = Invoke-RestMethod -Method Post -Uri "$base/auth/login" -ContentType 'application/json' `
    -Body (@{ phone = $phone; password = 'password123' } | ConvertTo-Json)
  @{ Authorization = "Bearer $($r.token)" }
}

$rh = Login-As '0241234567'   # resident
$h  = Login-As '0201112222'   # collector (Kojo)

# Kojo's location goes stale after 2 minutes, so refresh it before dispatch tests
function Refresh-Kojo {
  Invoke-RestMethod -Method Patch -Uri "$base/collectors/me/status" -Headers $h `
    -ContentType 'application/json' -Body '{"isOnline":true,"latitude":4.8845,"longitude":-1.7554}' | Out-Null
}

# Move a job forward as the collector (uses the $id variable)
function Update-JobStatus($status) {
  Invoke-RestMethod -Method Post -Uri "$base/requests/$id/status" -Headers $h `
    -ContentType 'application/json' -Body (@{ status = $status } | ConvertTo-Json)
}

Write-Host 'Dev helpers loaded.'
