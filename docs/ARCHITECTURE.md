# System Architecture

## Overview

The Tamil Matrimony platform uses a strict monorepo separation between the frontend (`client/`), backend (`server/`), and shared domain contracts (`shared/`).

## Components

1. **Frontend (`client/`)**
   - React 19 + TypeScript + Vite
   - Tailwind CSS v4 with custom Tamil Matrimony design tokens (Deep Maroon `#6B1D2F`, Warm Ivory `#FAF6F0`, Gold `#D4AF37`, Charcoal `#221F1F`)
   - `react-i18next` for English (`en`) and Tamil (`ta`) localization
   - `vite-plugin-pwa` for Android-ready installable PWA support
   - `react-hook-form` + `zod` for client-side validation

2. **Backend (`server/`)**
   - Node.js + Express + TypeScript
   - Layered architecture: `routes -> controllers -> services -> models`
   - Centralized error handling (`errorHandler`), 404 handling (`notFoundHandler`), and uniform API responses (`sendSuccess` / `sendError`)
   - Security baseline: `helmet`, strict `cors` allowlist, `express-rate-limit`, `cookie-parser`, request body size limits (`1mb`), and `zod` environment validation

3. **Database & Storage (Planned in Phase 2 & 11)**
   - MongoDB Atlas with Mongoose ODM and connection pooling for serverless environments
   - Cloudinary for signed/validated image & horoscope document storage

4. **Deployment Target**
   - Frontend: Vercel static/SPA deployment
   - Backend: Vercel serverless-compatible Express deployment
