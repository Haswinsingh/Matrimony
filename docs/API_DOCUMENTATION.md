# API Documentation

Base URL: `/api/v1`

## Implemented Endpoints (Phase 1)

### `GET /api/v1/health`
Returns service health metadata.

**Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Tamil Matrimony API is healthy",
  "data": {
    "status": "ok",
    "service": "tamil-matrimony-api",
    "environment": "development",
    "version": "v1",
    "timestamp": "2026-11-30T08:00:00.000Z"
  }
}
```
