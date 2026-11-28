Write-Output "=== Windows Development Environment Check (Tamil Matrimony) ==="

Write-Host "`n[Node.js & npm]" -ForegroundColor Cyan
node -v
npm -v

$nodeMajor = [int]((node -v).TrimStart('v').Split('.')[0])
if ($nodeMajor -ne 20) {
  Write-Warning "Cloud Functions target Node.js 20 LTS (detected $(node -v)). Recommend switching with nvm-windows: nvm install 20.18.0 && nvm use 20.18.0"
}

Write-Host "`n[Git]" -ForegroundColor Cyan
git --version

Write-Host "`n[Java JDK/JRE]" -ForegroundColor Cyan
$javaCmd = Get-Command java -ErrorAction SilentlyContinue
if ($javaCmd) {
  Write-Output "PATH java: $($javaCmd.Source)"
  java -version
} elseif ($env:JAVA_HOME -and (Test-Path "$env:JAVA_HOME\bin\java.exe")) {
  Write-Output "JAVA_HOME java: $env:JAVA_HOME\bin\java.exe"
  & "$env:JAVA_HOME\bin\java.exe" -version
} else {
  Write-Warning "Java is not on PATH and JAVA_HOME is not set. Install Eclipse Temurin JDK 21 LTS (recommended for Firebase Emulators)."
  if (Test-Path "C:\Program Files\Android\Android Studio\jbr\bin\java.exe") {
    Write-Output "Detected Android Studio bundled JBR at: C:\Program Files\Android\Android Studio\jbr"
  }
}

Write-Host "`n[Firebase CLI]" -ForegroundColor Cyan
$fbCmd = Get-Command firebase -ErrorAction SilentlyContinue
if ($fbCmd) {
  Write-Output "Firebase CLI: $($fbCmd.Source)"
  firebase --version
} else {
  Write-Warning "Firebase CLI not installed globally. Install with: npm install -g firebase-tools"
}
