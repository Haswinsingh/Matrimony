param(
  [string]$ProjectAlias = "staging"
)

$ErrorActionPreference = "Stop"
$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot "..")
$FirebaseConfig = Join-Path $RepoRoot "firebase\firebase.json"

Write-Output "Checking prerequisites for Firebase Emulator Suite..."

$javaCmd = Get-Command java -ErrorAction SilentlyContinue
if (-not $javaCmd) {
  if ($env:JAVA_HOME -and (Test-Path "$env:JAVA_HOME\bin\java.exe")) {
    $env:PATH = "$env:JAVA_HOME\bin;$env:PATH"
  } else {
    Write-Error "Java JDK 11+ (recommended Eclipse Temurin 21 LTS) is required on PATH or JAVA_HOME to start Firebase Emulators."
    exit 1
  }
}

$fbCmd = Get-Command firebase -ErrorAction SilentlyContinue
if (-not $fbCmd) {
  Write-Error "Firebase CLI is not installed. Run: npm install -g firebase-tools"
  exit 1
}

Push-Location (Join-Path $RepoRoot "functions")
npm run build
Pop-Location

Write-Output "Starting Authentication, Functions, Firestore, Storage & Hosting Emulators..."
firebase emulators:start --config $FirebaseConfig --only auth,functions,firestore,storage,hosting
