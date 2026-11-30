# Tamil Matrimony Platform

A production-ready, security-first Tamil Matrimony web and PWA platform built with React, TypeScript, Tailwind CSS, Node.js, Express, and MongoDB Atlas.

## Project Structure

- `client/` — React + Vite + TypeScript + Tailwind CSS + PWA frontend
- `server/` — Node.js + Express + TypeScript REST API backend
- `shared/` — Shared TypeScript domain contracts
- `docs/` — Architecture, database schema, API, security, and deployment documentation

## Implemented Phases

- **Phase 1**: Monorepo initialization, Express + TypeScript security baseline, React + Vite + Tailwind + PWA + i18n (`en`/`ta`) frontend shell.
- **Phase 2**: MongoDB Atlas connection pooling (`server/src/config/database.ts`), 7 core Mongoose schemas (`User`, `Profile`, `PrivateProfile`, `PartnerPreferences`, `HoroscopeDetails`, `MatrimonyCounter`, `AdminLog`), explicit response DTOs, and isolated `mongodb-memory-server` test suite.

## Quick Start

1. Copy `.env.example` to `server/.env` and `client/.env` and fill in your values.
2. Install dependencies:
   - `npm --prefix server install`
   - `npm --prefix client install`
3. Run development servers:
   - `npm run dev:server`
   - `npm run dev:client`
4. Run builds and tests:
   - `npm run build`
   - `npm test`

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Database Schema](docs/DATABASE_SCHEMA.md)
- [API Documentation](docs/API_DOCUMENTATION.md)
- [Security](docs/SECURITY.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Environment Setup](docs/ENVIRONMENT_SETUP.md)
