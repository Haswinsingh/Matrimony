# Firebase Console Setup, Staging & Emulator Guide

This guide lists every prerequisite step needed to connect **Thirumana Sangamam** to real Firebase Staging and Production projects without exposing secrets.

---

## 1. Firebase Console Setup Checklist (Staging First, Then Production)

1. **Create Firebase Projects**:
   - Create separate **Staging** and **Production** projects in Firebase Console (`https://console.firebase.google.com/`).
2. **Billing Plan (Blaze Required)**:
   - Upgrade both projects to the **Blaze (Pay-as-you-go)** plan.
   - Cloud Functions v2 (`asia-south1`), Secret Manager access, and outbound gateway calls (Razorpay Orders API in Stage 12) require Blaze.
   - Configure a monthly budget alert in Google Cloud Billing before enabling public traffic.
3. **Register Web Application**:
   - In *Project Settings -> General -> Your apps -> Web (`</>`) *, register the web app (enable Firebase Hosting optionally).
   - Copy ONLY the public Web SDK values (`apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, `appId`) into `frontend/.env.local` (from `frontend/.env.example`).
4. **Authentication Providers**:
   - Open *Authentication -> Sign-in method*:
     - Enable **Email/Password** provider.
     - Enable **Phone** provider (add test phone numbers in Staging for OTP QA without exhausting SMS quota).
   - Under *Authentication -> Settings -> Authorized domains*: add localhost, staging `.web.app` / `.firebaseapp.com`, and custom domains so Phone reCAPTCHA verifier succeeds.
5. **Cloud Firestore**:
   - Create Firestore Database in **Native Mode** selecting region **`asia-south1` (Mumbai)** to match Cloud Functions (`FUNCTIONS_REGION = 'asia-south1'`).
   - Do **not** start permanently in open "Test mode" — immediately deploy `firebase/firestore.rules` and `firebase/firestore.indexes.json`.
6. **Firebase Storage**:
   - Enable Cloud Storage in region **`asia-south1`**.
   - Deploy `firebase/storage.rules`.
   - Ensure Cloud Functions service account has **Service Account Token Creator** (`roles/iam.serviceAccountTokenCreator`) if generating V4 signed URLs (`getSignedUrl` for private horoscope documents).
7. **Cloud Functions & Secret Manager**:
   - Ensure Cloud Functions v2 APIs (`cloudfunctions.googleapis.com`, `run.googleapis.com`, `cloudbuild.googleapis.com`, `secretmanager.googleapis.com`) are enabled.
   - Store server secrets via Secret Manager (never in `frontend/.env*`).
8. **Firebase Hosting**:
   - Hosting serves `frontend/dist` with SPA rewrites and strict `Cache-Control: no-cache` on `sw.js`, `index.html`, and `manifest.webmanifest`.
9. **Firebase App Check**:
   - Open *App Check -> Apps -> Register web app with reCAPTCHA v3*.
   - Copy the **public reCAPTCHA v3 site key** into `VITE_FIREBASE_APPCHECK_SITE_KEY` in `frontend/.env.local`.
   - Enforce App Check on **Cloud Functions**, **Firestore**, and **Storage** after staging smoke testing is verified (keep unenforced while testing local emulators).

---

## 2. Environment Separation & Security
- Copy [frontend/.env.example](file:///d:/kavin/matrimony/frontend/.env.example) -> `frontend/.env.local` (git-ignored).
- Copy [firebase/.firebaserc.example](file:///d:/kavin/matrimony/firebase/.firebaserc.example) -> `firebase/.firebaserc` (git-ignored) with real staging & production project IDs.
- Copy [functions/.env.example](file:///d:/kavin/matrimony/functions/.env.example) -> `functions/.env` for local emulator testing only (never commit).
- Verify startup validation automatically flags missing/placeholder keys without printing secret values.

---

## 3. Windows Development Environment Setup & Local Emulator Suite

### 3.1 Prerequisite Software & Node.js 20 Compatibility
- **Node.js 20 LTS** (`functions/package.json` sets `"engines": { "node": "20" }`):
  - Do **not** blindly uninstall your global Node installation if other projects depend on Node 26.
  - Safe side-by-side Windows approach using **nvm-windows** (requires elevated installer once):
    1. Download/install `nvm-windows` (`winget install --id CoreyButler.NVMforWindows -e`). *(When prompted cleanly by `nvm-windows` during setup, allow it to manage existing Node symlink or install on a fresh PATH.)*
    2. Install and switch to Node 20 LTS cleanly for this repo:
       ```powershell
       nvm install 20.18.0
       nvm use 20.18.0
       node -v
       npm -v
       ```
- **Java JDK 21 LTS (Required for Firestore/Auth/Storage/Hosting Emulators)**:
  - Recommended LTS release (`winget install --id EclipseAdoptium.Temurin.21.JDK -e`, requires UAC approval).
  - Set `JAVA_HOME` and update User `PATH` in PowerShell:
    ```powershell
    [Environment]::SetEnvironmentVariable("JAVA_HOME", "C:\Program Files\Eclipse Adoptium\jdk-21.0.5.11-hotspot", "User")
    $currentPath = [Environment]::GetEnvironmentVariable("Path", "User")
    [Environment]::SetEnvironmentVariable("Path", "$currentPath;$env:JAVA_HOME\bin", "User")
    ```
  - Open a new PowerShell window and verify:
    ```powershell
    java -version
    echo $env:JAVA_HOME
    ```
  - *(Note: Android Studio bundles a JetBrains OpenJDK JBR at `C:\Program Files\Android\Android Studio\jbr`, but Temurin JDK 21 LTS on `JAVA_HOME` + `PATH` is the tested LTS target for Firebase Emulator Suite.)*
- **Firebase CLI**:
  ```powershell
  npm install -g firebase-tools
  firebase --version
  firebase login
  firebase projects:list
  ```
- **Quick Windows Check Script**:
  ```powershell
  powershell -ExecutionPolicy Bypass -File .\scripts\verify-windows-env.ps1
  ```

### 3.2 Emulator Suite Configuration & Commands
- **Configured Ports (`firebase/firebase.json`)**:
  - Auth: `9099` | Functions: `5001` | Firestore: `8080` | Storage: `9199` | Hosting: `5000` | Emulator UI: `4000`
- **Startup Commands (Windows PowerShell)**:
  ```powershell
  # Option A: Helper script (checks Java/Firebase CLI, builds functions, starts all 5 emulators)
  powershell -ExecutionPolicy Bypass -File .\scripts\start-emulators.ps1

  # Option B: Direct commands
  cd functions; npm run build; cd ..
  firebase emulators:start --config firebase/firebase.json --only auth,functions,firestore,storage,hosting

  # Frontend Terminal (set VITE_USE_FIREBASE_EMULATORS=true in frontend/.env.local)
  cd frontend
  npm run dev
  ```
- **Automated Tests & Validation Commands**:
  ```powershell
  # Backend unit suite (mocked store)
  cd functions; npm run typecheck; npm run build; npm test

  # Frontend unit suite
  cd frontend; npm run typecheck; npm run build; npm test

  # Firebase integration validator (with live emulators running)
  $env:FIRESTORE_EMULATOR_HOST="127.0.0.1:8080"
  $env:FIREBASE_AUTH_EMULATOR_HOST="127.0.0.1:9099"
  cd functions; npm run validate:firebase -- --live

  # One-shot emulator smoke execution
  firebase emulators:exec --config firebase/firebase.json --only auth,functions,firestore,storage "node functions/lib/scripts/validateFirebaseIntegration.js --live"
  ```

---

## 4. Operator-Only First Super Admin Provisioning
The first `SUPER_ADMIN` cannot be created from the UI or client SDK.
1. Create the administrator account in Firebase Console -> Authentication (Email/Password), OR sign up via Email Auth in the local Auth Emulator.
2. Run the operator script with Admin SDK credentials (`GOOGLE_APPLICATION_CREDENTIALS=/path/to/serviceAccount.json` or Emulator env vars `FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099` & `FIRESTORE_EMULATOR_HOST=127.0.0.1:8080`):
   ```bash
   cd functions
   npm run provision:admin -- --email admin@yourdomain.org --name "Chief Moderator"
   ```
3. Verify BOTH custom claim `role: 'ADMIN'` AND `admins/{uid}.active === true`:
   ```bash
   npm run provision:admin -- --email admin@yourdomain.org --verify-only
   ```
4. Sign in exclusively via `/admin/login`.

---

## 5. Staging & Production Deployment Commands (Manual Approval Required)
Always validate staging before production:
```bash
# 1. Select environment alias
firebase use staging --config firebase/firebase.json

# 2. Deploy Firestore rules, Storage rules & indexes first
firebase deploy --only firestore:rules,firestore:indexes,storage --config firebase/firebase.json

# 3. Set secrets (once per project)
firebase functions:secrets:set RAZORPAY_KEY_ID
firebase functions:secrets:set RAZORPAY_KEY_SECRET
firebase functions:secrets:set RAZORPAY_WEBHOOK_SECRET

# 4. Deploy Cloud Functions and Hosting
firebase deploy --only functions,hosting --config firebase/firebase.json
```
Switch `firebase use production --config firebase/firebase.json` only after full staging sign-off.

---
## Additional Windows Development Setup Steps (Stage 12)

### 1. Resolve Firebase CLI Permission Issue
The `firebase` command is present but fails to read its configuration due to a permission error on the file:
```
C:\Users\Slim3i\.config\configstore\firebase-tools.json
```
**Fix:**
1. Ensure the directory exists and you have read/write access:
   ```powershell
   New-Item -ItemType Directory -Force -Path "$env:USERPROFILE\.config\configstore"
   icacls "$env:USERPROFILE\.config\configstore" /grant "$env:USERNAME:(OI)(CI)F"
   ```
2. Re‑install the Firebase CLI (this will recreate the config file):
   ```powershell
   npm uninstall -g firebase-tools   # optional cleanup
   npm install -g firebase-tools   # requires admin rights or use a user‑level npm prefix
   ```
   *If you cannot run with admin rights, install with a user‑local prefix:*
   ```powershell
   npm set prefix "%USERPROFILE%\npm-global"
   npm install -g firebase-tools
   # Add the bin folder to PATH if not already present:
   $env:Path += ";%USERPROFILE%\npm-global\node_modules\firebase-tools\bin"
   ```
3. Verify the CLI works:
   ```powershell
   firebase --version
   firebase login   # will open a browser for authentication
   firebase projects:list
   ```

### 2. Install Node.js 20 LTS (required for Functions)
The repository specifies `"node": "20"` in `functions/package.json`. You are currently on Node v26, which is newer but **not compatible** with the Functions emulator.

**Recommended side‑by‑side installation using nvm‑windows:**
```powershell
# Install nvm‑windows (run once, may request UAC approval)
winget install --id CoreyButler.NVMforWindows -e

# After installation, open a new PowerShell window
nvm install 20.18.0   # latest 20.x LTS at time of writing
nvm use 20.18.0
node -v               # should show v20.18.0
npm -v                # should be a compatible npm version (e.g., 9.x)
```
If you prefer not to use `nvm`, you can download the Node 20 MSI installer from the official site and install it to a custom directory, then adjust `PATH` to point to that directory *before* running any Firebase commands.

### 3. Install Java JDK 21 LTS (required for Emulator Suite)
The Emulator Suite needs a JDK. Install via winget:
```powershell
winget install --id EclipseAdoptium.Temurin.21.JDK -e
```
After installation, set the environment variables (run once):
```powershell
[Environment]::SetEnvironmentVariable("JAVA_HOME", "C:\Program Files\Eclipse Adoptium\jdk-21.0.5.11-hotspot", "User")
$env:Path += ";$env:JAVA_HOME\bin"
java -version   # should display version 21
```

### 4. Verify Emulator Configuration
Ensure the emulator ports are correctly defined in `firebase/firebase.json` (already present). Then start all emulators in one step:
```powershell
# Build functions first (required for TypeScript projects)
cd functions
npm install   # install deps if not already present
npm run build
cd ..
# Start emulators
firebase emulators:start --config firebase/firebase.json --only auth,functions,firestore,storage,hosting
```
**Expected output:** each emulator logs a listening address (e.g., Auth on `http://127.0.0.1:9099`). No error about missing Java or Node should appear.

### 5. Testing Commands
- **Backend unit tests:** `cd functions && npm run typecheck && npm run test`
- **Frontend unit tests:** `cd frontend && npm run typecheck && npm run test`
- **Integration validator (with emulators running):**
  ```powershell
  $env:FIRESTORE_EMULATOR_HOST="127.0.0.1:8080"
  $env:FIREBASE_AUTH_EMULATOR_HOST="127.0.0.1:9099"
  cd functions
  npm run validate:firebase -- --live
  ```

### 6. Summary of Current Versions (after fixing above)
| Tool | Command | Expected Version |
|------|---------|------------------|
| Node | `node -v` | v20.18.0 |
| npm | `npm -v` | 9.x (compatible with Node 20) |
| Java | `java -version` | 21.x |
| Firebase CLI | `firebase --version` | >=13.0.0 |
| Git | `git --version` | 2.56.1 |
| Android Studio (optional) | `studio.exe --version` | any recent release |

### 7. Next Steps for You
1. Run the **Node** and **Java** installation steps above.
2. Fix the **Firebase CLI** permission issue and re‑install the CLI.
3. Verify the versions listed in the *Summary* table.
4. Execute the **Emulator startup** command and confirm all services start without errors.
5. Run the testing commands to ensure the codebase passes type‑check, build, and tests.
6. Once everything is green, you can proceed with the remaining stages of Phase 4.

---
