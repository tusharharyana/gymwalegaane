# Gym Wale Gaane

Train Hard. Play Loud.

A workout music library with anonymous listening and a separate administrator studio. No public accounts are required.

## Architecture

Next.js App Router and TypeScript serve the interface and API. Tailwind CSS, custom styles, Lucide and Framer Motion provide the interface. A single HTML audio element lives in the root player provider across route changes. Browser storage retains favorites, history, queue and playback preferences. Neon PostgreSQL stores metadata through Drizzle ORM and the PostgreSQL driver. Cloudflare R2 holds audio and artwork. The server signs short-lived direct upload and playback URLs using the S3 API.

The public catalog is fetched in pages of 250 metadata records. The player loads audio only on selection. Listening events are recorded after 30 seconds or half the track duration, whichever is shorter. Trending uses recorded play counts. Admin sessions use expiring HMAC-signed HTTP-only cookies. Mutations check the request origin. Login and playback rate limits use PostgreSQL to work across instances.

## Local setup

Use Node.js 24 and npm.

```bash
npm ci
cp .env.example .env.local
```

Fill in the environment file. Generate a session secret with `openssl rand -base64 48`. Use a strong unique admin password.

| Variable | Purpose |
| --- | --- |
| DATABASE_URL | Neon PostgreSQL connection string, preferably pooled, with TLS |
| ADMIN_USERNAME | Admin login name |
| ADMIN_PASSWORD | Admin password |
| ADMIN_SESSION_SECRET | Random secret of at least 32 characters |
| R2_ACCOUNT_ID | Cloudflare account ID |
| R2_ACCESS_KEY_ID | R2 API token access key |
| R2_SECRET_ACCESS_KEY | R2 API token secret |
| R2_BUCKET_NAME | Private bucket name |
| R2_ENDPOINT | Optional S3 endpoint override |
| NEXT_PUBLIC_APP_URL | Exact public origin, e.g. http://localhost:3000 |
| STORAGE_PROVIDER | Set to r2 |

Create a Neon project and copy its connection string into DATABASE_URL. Run migrations before starting the app.

```bash
npm run migrate
npm run seed:categories  # optional, idempotent
npm run dev
```

Visit http://localhost:3000 and /admin/login. An unconfigured database shows a library availability message. No sample songs are included.

## Cloudflare R2

Create a private bucket and a bucket-scoped API token with object read/write permissions. Set the variables above. Configure bucket CORS for every origin that will upload, including localhost during development and your production domain. Example CORS policy

```json
[
  {
    "AllowedOrigins": ["http://localhost:3000", "https://your-domain.example"],
    "AllowedMethods": ["GET", "HEAD", "PUT"],
    "AllowedHeaders": ["*"],
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 3600
  }
]
```

R2 serves signed GET requests and byte ranges for seeking. Audio uploads go directly from the browser to R2. The app checks the uploaded audio size and content type before saving its metadata. Keep the bucket private. Only upload audio and artwork you have permission to distribute.

## Upload your local collection

1. Sign in at /admin/login.
2. Create categories under Categories, or run the optional seed command.
3. Open Songs and select multiple files or drag them into the upload area.
4. Review titles, artists and albums. MP3 ID3 text and embedded artwork are read when available. Other formats use the filename and browser-reported duration.
5. Select categories for the batch. Choose Publish immediately or leave songs as drafts.
6. Select Upload / retry failed. Up to three files upload concurrently. Failed files can be retried. Duplicate SHA-256 hashes are rejected.
7. Edit individual songs to change details, cover, publication status, featured status or playlist membership. Create playlists in Playlists and drag tracks to reorder them.

Supported browser formats include MP3, WAV, M4A, OGG and AAC. Browser codec support varies. Audio is limited to 200 MB and images to 5 MB.

## Storage maintenance

Failed or abandoned uploads can leave unreferenced objects. The maintenance command lists unreferenced objects older than 24 hours. Review the output before deleting.

```bash
npm run storage:cleanup
npm run storage:cleanup -- --delete
```

Run maintenance from a trusted environment. Back up the database and bucket before bulk cleanup. Song deletion removes its storage objects on a best-effort basis.

## Verification and deployment

```bash
npm run lint
npm run typecheck
npm run test
npm run build
npm start
```

Import the repository into Vercel with the Next.js preset. Set all environment variables in the relevant environments, including the exact HTTPS origin for NEXT_PUBLIC_APP_URL. Run `npm run migrate` against the production database from a trusted environment before serving traffic. Use a pooled Neon connection and a separate database for previews. Deploy through your preferred authorized workflow.

Add the custom domain in Vercel, follow its DNS instructions, then update NEXT_PUBLIC_APP_URL and the R2 CORS origins and rebuild. HTTPS is required for secure production cookies and browser features.

## Troubleshooting

- Login fails with a service error if the database migrations or session secret are missing.
- A 403 on mutation usually means the configured app origin differs from the browser origin.
- Upload failures can indicate CORS, R2 token permissions, unsupported MIME types or a network interruption.
- Playback failures can indicate a missing object, expired signed URL or unsupported codec. Select the song again to request a fresh URL.
- Run migrations against the same database used by the running app if tables are missing.
- Offline mode provides a fallback page. Audio is never bulk-cached. Background playback depends on the browser and operating system.
