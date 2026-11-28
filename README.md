# Tamil Community Matrimony Platform

A full-stack, bilingual (Tamil & English) Tamil Community Matrimony platform with Responsive Web, Installable PWA, Capacitor Android app, Admin Dashboard, Razorpay payment verification, and Firebase backend.

## Project Structure

```
matrimony/
├── docs/
│   ├── ARCHITECTURE.md           # System architecture & key design decisions
│   ├── FIRESTORE_SCHEMA.md       # Complete schemas for all 13+ collections & indexes
│   ├── SECURITY.md               # RBAC, Firestore/Storage rules, PII & payment security
│   ├── BACKUP_AND_RECOVERY.md    # Backup, recovery, and audit retention plan
│   └── ROADMAP.md                # 4-phase development roadmap
├── shared/
│   └── types/
│       └── domain.ts             # Shared TypeScript domain contracts (frontend + backend)
├── firebase/
│   ├── firebase.json             # Hosting, Functions, Firestore, Storage, Emulator config
│   ├── firestore.rules           # Least-privilege Firestore Security Rules
│   ├── firestore.indexes.json    # Composite search & queue indexes
│   └── storage.rules             # Media & horoscope Storage Security Rules
├── frontend/                     # Vite + React + TypeScript + Tailwind + PWA + Capacitor
├── functions/                    # Firebase Cloud Functions v2 (TypeScript)
├── android/                      # Capacitor Android native wrapper (generated in Phase 4)
├── .env.example                  # Required environment variables template
└── .gitignore
```

## Documentation
- [System Architecture](docs/ARCHITECTURE.md)
- [Firestore Schema & Indexes](docs/FIRESTORE_SCHEMA.md)
- [Security Requirements](docs/SECURITY.md)
- [Backup & Recovery](docs/BACKUP_AND_RECOVERY.md)
- [Development Roadmap](docs/ROADMAP.md)
