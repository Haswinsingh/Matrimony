# Deployment Guide

> Full Vercel production deployment configuration (`vercel.json`, serverless adapter, MongoDB Atlas IP/connection pooling, and production CORS/cookies) will be finalized in **Phase 13**.

## Target Architecture

- **Frontend**: Vercel (`client/dist`)
- **Backend**: Vercel Serverless Functions (`server/src/app.ts`)
- **Database**: MongoDB Atlas
- **Media Storage**: Cloudinary (with signed URLs for private horoscope & verification documents)
- **Email / SMS**: Resend & MSG91/Twilio (configured via server environment variables)
