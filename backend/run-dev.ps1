# 로컬 개발 서버 실행 (dev 프로파일 — Docker/MySQL/Redis/API 키 불필요)
#   사용: backend 폴더에서  .\run-dev.ps1
#   실제 Gemini 로 생성해 보려면 실행 전에  $env:GEMINI_API_KEY = "..."  를 설정한다.
if (-not $env:JAVA_HOME) {
    $jdk = Get-ChildItem "$env:USERPROFILE\.jdks" -Directory -ErrorAction SilentlyContinue |
        Where-Object { $_.Name -match '17' } | Select-Object -First 1
    if ($jdk) { $env:JAVA_HOME = $jdk.FullName }
}
& "$PSScriptRoot\gradlew.bat" -p $PSScriptRoot bootRun --args='--spring.profiles.active=dev'
