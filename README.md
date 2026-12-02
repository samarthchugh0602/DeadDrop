# DeadDrop

**Send it. Grab it. Gone.**

DeadDrop is a temporary file-sharing application. Upload a file, get a random six-character
retrieval code, and share that code with the recipient. No accounts, no profiles, no long-lived
links. Files disappear when they expire or when their download limit is reached.

![Stack](https://img.shields.io/badge/stack-React%20%2B%20Express%20%2B%20SQLite-8B5CF6)        [![SecretShield](https://github.com/samarthchugh0602/DeadDrop/actions/workflows/secretshield.yml/badge.svg)](https://github.com/samarthchugh0602/DeadDrop/actions/workflows/secretshield.yml)

## Features

- Drag-and-drop or browse-to-upload with upload progress
- Six-character codes generated with Node's cryptographically secure RNG
- Expiration choices: 1 hour, 6 hours, 24 hours (default), or 7 days
- Download limits: 1 (default), 3, 5, 10, or unlimited
- Server-enforced expiration and download accounting (unlimited is stored as `NULL`, not a large number)
- Downloads counted atomically so concurrent requests cannot exceed a limit
- The stored file is deleted as soon as its final allowed download completes
- Periodic cleanup of expired transfers and orphaned files, plus on-request expiration checks
- Files stored under random internal names outside the public web root
- Rate limiting, strict request validation, CORS allow-listing, and safe response headers
- Responsive dark UI built with Tailwind CSS and Lucide icons
- Vitest + Supertest test suite covering the critical paths

## Stack

| Layer    | Technology                                                        |
| -------- | ----------------------------------------------------------------- |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS 4, Lucide React           |
| Backend  | Node.js, Express 5, TypeScript, better-sqlite3, Multer, Zod        |
| Tooling  | npm workspaces, concurrently, tsx, Vitest, Supertest, Playwright   |

## Project structure

```
DeadDrop/
├── client/
│   ├── src/
│   │   ├── components/       # Layout, file picker, option groups, alerts
│   │   ├── hooks/            # Health polling
│   │   ├── pages/            # Landing, Send, Receive
│   │   ├── services/         # Typed API client (fetch + XHR upload progress)
│   │   ├── types/            # Shared frontend types and options
│   │   ├── utils/            # Formatting helpers
│   │   ├── App.tsx           # Lightweight client-side routing
│   │   └── main.tsx
│   └── vite.config.ts        # Tailwind plugin + /api proxy
├── server/
│   ├── src/
│   │   ├── config/           # Environment parsing and allowed options
│   │   ├── database/         # SQLite connection and schema
│   │   ├── middleware/       # Rate limiting, uploads, error handling
│   │   ├── routes/           # Health and transfer routes
│   │   ├── schemas/          # Zod request validation
│   │   ├── services/         # Transfer lifecycle and download accounting
│   │   ├── utils/            # Code generation, file safety, typed errors
│   │   ├── app.ts            # Express app factory
│   │   └── index.ts          # Startup, cleanup timer, graceful shutdown
│   └── tests/                # API and lifecycle tests
├── tests/e2e/                # Playwright browser tests
├── playwright.config.ts      # E2E runner configuration
├── storage/                  # Private uploads (gitignored, created at runtime)
├── .env.example
└── package.json              # Workspace scripts
```

## Requirements

- Node.js 20 or newer (tested on Node 24)
- npm 10 or newer
- A platform with a `better-sqlite3` prebuild or build toolchain
- Google Chrome for the browser E2E suite (or run `npx playwright install chrome`)

## Getting started

```bash
npm install
cp .env.example .env   # optional; defaults work out of the box
npm run dev
```

Open **http://localhost:5173**. The API runs on **http://localhost:4000** and Vite proxies
`/api` requests to it.

The SQLite database is created at `server/data/deaddrop.db` and uploads in `storage/` at the
project root. Both are created automatically and ignored by Git.

### Root scripts

| Command             | Description                                                           |
| ------------------- | --------------------------------------------------------------------- |
| `npm run dev`       | Run the API (watch mode) and Vite dev server together                 |
| `npm run build`     | Typecheck and build the server (`server/dist`) and client (`client/dist`) |
| `npm start`         | Run the compiled server; serves `client/dist` when it exists          |
| `npm test`          | Run the server test suite with Vitest                                 |
| `npm run test:e2e`  | Build the app, then run the Playwright browser tests in Chrome        |
| `npm run typecheck` | Typecheck both workspaces                                             |

### Production

```bash
npm run build
NODE_ENV=production npm start
```

The Express server serves the built SPA from `client/dist` and the API from `/api` on the same
origin. Uploads are never served statically. If you host the frontend separately, set
`VITE_API_URL` at build time and add the frontend origin to `CORS_ORIGINS`.

## Configuration

Copy `.env.example` to `.env` at the project root. All variables are optional.

| Variable                 | Default                  | Description                                                        |
| ------------------------ | ------------------------ | ------------------------------------------------------------------ |
| `PORT`                   | `4000`                   | API port                                                           |
| `HOST`                   | `0.0.0.0`                | Bind address                                                       |
| `NODE_ENV`               | `development`            | Environment label                                                  |
| `TRUST_PROXY`            | unset (`false`)          | Express `trust proxy`: `true` or a hop count such as `1` behind a reverse proxy |
| `CORS_ORIGINS`           | `http://localhost:5173`  | Comma-separated allowed browser origins                            |
| `DATABASE_PATH`          | `data/deaddrop.db`       | SQLite file, relative to `server/` unless absolute                 |
| `STORAGE_DIR`            | `../storage`             | Private upload directory, relative to `server/` unless absolute    |
| `MAX_UPLOAD_MB`          | `100`                    | Maximum upload size in megabytes                                   |
| `CLEANUP_INTERVAL_MS`    | `300000`                 | Expired-transfer sweep interval (5 minutes)                        |
| `RATE_LIMIT_WINDOW_MS`   | `60000`                  | Rate-limit window                                                  |
| `RATE_LIMIT_UPLOADS`     | `20`                     | Upload requests allowed per IP per window                          |
| `RATE_LIMIT_RETRIEVALS`  | `120`                    | Metadata/download requests allowed per IP per window               |
| `VITE_API_URL`           | unset (`/api`)           | Frontend API base URL at build time                                |
| `API_PROXY_TARGET`       | `http://localhost:4000`  | Vite dev proxy target                                              |

`server/` runs with `tsx` in development and reads the root `.env`; Vite is configured with the root
as its env directory, so one `.env` covers both.

## API

All responses are JSON except file downloads. Errors use a consistent shape:

```json
{ "error": { "code": "NOT_FOUND", "message": "Transfer not found." } }
```

Malformed JSON bodies return `400 BAD_REQUEST`; JSON bodies over the 16 KB parser limit return
`413 PAYLOAD_TOO_LARGE`.

### `GET /api/health`

```json
{
  "status": "ok",
  "uptimeSeconds": 42,
  "timestamp": "2026-12-02T12:00:00.000Z"
}
```

Returns `503` with `{ "status": "unavailable" }` if the database cannot be reached.

### `POST /api/transfers`

`multipart/form-data`

| Field          | Required | Values                                              |
| -------------- | -------- | --------------------------------------------------- |
| `file`         | yes      | The file to store                                   |
| `expiresIn`    | no       | `3600000`, `21600000`, `86400000`, `604800000` (ms) |
| `maxDownloads` | no       | `1`, `3`, `5`, `10`, or `unlimited`                 |

Defaults: 24 hours and 1 download.

**201 Created**

```json
{
  "code": "KP5DGY",
  "originalName": "report.pdf",
  "fileSize": 248310,
  "mimeType": "application/pdf",
  "expiresAt": 1796218580971,
  "maxDownloads": 3,
  "downloadCount": 0,
  "remainingDownloads": 3,
  "createdAt": 1796214980971
}
```

Timestamps are Unix milliseconds. `maxDownloads: null` means unlimited. Internal stored filenames
and filesystem paths are never returned.

Possible errors: `400 NO_FILE`, `400 BAD_REQUEST`, `413 FILE_TOO_LARGE`,
`415 INVALID_FILE_TYPE`, `429 RATE_LIMITED`.

### `GET /api/transfers/:code`

Returns the same public metadata shape, including `remainingDownloads`, without side effects on
the download count. The code is case-insensitive and normalized to uppercase. Expired transfers
return `410 EXPIRED` and are deleted.

Possible errors: `400 INVALID_CODE`, `404 NOT_FOUND`, `410 EXPIRED`, `429 RATE_LIMITED`.

### `GET /api/transfers/:code/download`

Streams the file as an attachment with `Cache-Control: no-store` and
`X-Content-Type-Options: nosniff`. One download slot is reserved atomically before the stream
starts; if the stream fails, the slot is released. Only successful downloads are counted. When the
final allowed download completes, the stored file is deleted immediately (the metadata row stays
until expiry so later requests still return `DOWNLOAD_LIMIT_REACHED`). A `HEAD` request returns the
file metadata headers without consuming a download.

Possible errors: `400 INVALID_CODE`, `404 NOT_FOUND`, `410 EXPIRED`,
`410 DOWNLOAD_LIMIT_REACHED`, `410 FILE_MISSING`, `429 RATE_LIMITED`.

There is intentionally no `DELETE` endpoint. The retrieval code is a bearer token for reading, not
proof of ownership, so exposing code-only deletion would let any recipient destroy another
person's transfer.

### Example

```bash
curl -F "file=@./notes.txt" -F "expiresIn=3600000" -F "maxDownloads=1" \
  http://localhost:4000/api/transfers

curl http://localhost:4000/api/transfers/KP5DGY

curl -OJ http://localhost:4000/api/transfers/KP5DGY/download
```

## Data model

SQLite table `transfers`:

| Column           | Type    | Notes                                         |
| ---------------- | ------- | --------------------------------------------- |
| `id`             | INTEGER | Primary key                                   |
| `code`           | TEXT    | Unique retrieval code                         |
| `original_name`  | TEXT    | Display metadata only, never a path           |
| `stored_name`    | TEXT    | Random internal filename                      |
| `file_size`      | INTEGER | Bytes                                         |
| `mime_type`      | TEXT    | Declared type, filled from signature if generic |
| `expires_at`     | INTEGER | Unix milliseconds                             |
| `max_downloads`  | INTEGER | `NULL` = unlimited                            |
| `download_count` | INTEGER | Incremented atomically                        |
| `created_at`     | INTEGER | Unix milliseconds                             |

Index on `expires_at` for cleanup and a unique index on `code` (implicit via `UNIQUE`). All queries
are parameterized. Files are stored on disk only; SQLite holds metadata only.

## Security notes

- Codes use a 32-character alphabet excluding ambiguous characters (`0/O`, `1/I/L`) — about
  1.07 billion combinations — generated with `crypto.randomInt`. Collisions are retried; failure
  returns a controlled `500 CODE_ALLOCATION_FAILED` rather than a predictable fallback.
- Uploaded content is sniffed for common binary signatures and obvious declared-type mismatches
  are rejected. This is a sanity check, not antivirus.
- Stored filenames are random and never derived from user input. Path resolution is confined to the
  storage directory. Original filenames are sanitized and used only in `Content-Disposition`.
- The storage directory is outside `client/dist` and is never mounted as static middleware; the
  server refuses to start if `STORAGE_DIR` points inside the served frontend build.
- Download limits and expiration are always checked server-side. The counter update is guarded by a
  conditional `UPDATE ... WHERE download_count < max_downloads`, preventing races.
- The cleanup sweep also removes unreferenced files older than one hour, so an interrupted upload
  or a crash between the disk write and the database insert cannot leave a file behind forever.
- `TRUST_PROXY` is off by default. When running behind a proxy, set it to the hop count so rate
  limiting uses the real client IP rather than the proxy address.
- Rate limiting is in-memory and per-process. It is appropriate for a single instance; a
  multi-instance deployment should use a shared store.
- **DeadDrop is not end-to-end encrypted.** Files are stored temporarily on the server, and the
  operator can access them while they exist. It does not claim anonymity, and uploads are not virus
  scanned. Share codes privately.

## Tests

### API and lifecycle tests

```bash
npm test
```

The suite covers the health endpoint, uploads, invalid and oversized uploads, MIME mismatch,
metadata retrieval, case normalization, successful downloads, expired transfers, download-limit
enforcement, unlimited transfers, concurrent limit enforcement, cleanup, orphan-file cleanup,
missing-file handling, HEAD requests, interrupted-download accounting, malformed and oversized
JSON bodies, rate limiting, CORS, and the storage-directory safety check. Tests use isolated
temporary databases and storage directories.

### Browser end-to-end test

```bash
npm run test:e2e
```

This builds the server and client, starts the compiled server on a free port with a temporary
SQLite database and storage directory, and drives the real UI in headless Chrome: upload a file,
read the generated retrieval code, look the transfer up on the receive page with a lowercase code,
download the file, verify its bytes, and confirm the limit is spent and the stored file removed.
The server and temporary files are cleaned up afterwards. No dev server needs to be running.

Playwright is configured with `channel: 'chrome'`, so it uses the Google Chrome already installed
on the machine. On a machine without Chrome, run `npx playwright install chrome` first.

## Limitations

- Single-node design: SQLite + local disk + in-memory rate limits.
- No virus scanning, previews, encryption at rest, or user accounts.
- No destructive delete endpoint by design (see API notes).
- Expiration cleanup runs on an interval and on access, so metadata for transfers that are never
  requested again can linger for up to the cleanup interval. Files whose download limit is reached
  are deleted immediately after the final download.
- Rate limiting is per process and in memory, so a multi-instance deployment needs a shared store.
- The browser UI does not poll transfers; a displayed transfer can expire while the page is open,
  and the download button then reports the server's error.
