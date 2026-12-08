# GCS CORS for browser uploads (signed URL PUT)

## Symptom

Browser console CORS error when uploading from the app (e.g. company logo) via a **direct PUT** to:

`https://storage.googleapis.com/school-management-uploads/...`

Example origin: `https://company.edzul.com`

The app first gets a **presigned URL** from `/api/uploads/presigned-url`, then the **browser** uploads to GCS. That second hop is subject to **bucket CORS**, not Next.js CORS.

## Why it fails

GCS only allows browser requests from origins listed on the **bucket CORS configuration**.

If the bucket only allows `http://localhost:3000` (or has no CORS), `https://company.edzul.com` is blocked and Chrome reports a CORS error on the PUT.

This is **not** fixed by Next.js middleware or Vercel headers — only by updating the **GCS bucket**.

## Fix (run as a GCP user/admin with bucket admin)

Config file in repo: [`scripts/gcs-cors.json`](../scripts/gcs-cors.json)

```bash
# Authenticate with an account that can update the bucket
gcloud auth login
gcloud config set project compact-gadget-449609-h1

# Inspect current CORS
gsutil cors get gs://school-management-uploads

# Apply CORS (includes https://*.edzul.com + apex + local dev)
gsutil cors set scripts/gcs-cors.json gs://school-management-uploads

# Verify
gsutil cors get gs://school-management-uploads
```

Or in **Google Cloud Console**:

1. Cloud Storage → Buckets → `school-management-uploads`  
2. **Configuration** → **CORS configuration** → Edit  
3. Paste the same origins/methods as in `scripts/gcs-cors.json`  
4. Save  

## Required shape

| Field | Value |
|-------|--------|
| **origin** | **Exact** app URLs. GCS does **not** honor `https://*.edzul.com` (only a full `*` origin). List `https://app.edzul.com`, `https://company.edzul.com`, `https://demo.edzul.com`, and each live school host. Apex `https://edzul.com` is separate. |
| **method** | Must include `PUT` and `OPTIONS` (preflight) |
| **responseHeader** | At least `Content-Type` (browser sends it on PUT) |
| **maxAgeSeconds** | e.g. `3600` |

Add more production domains (tenant hosts) to `origin` when you go live on them.

## IAM note

The app service account (`school-management-application@…`) typically can **sign URLs and write objects**, but often **cannot** change bucket CORS (`storage.buckets.get` / `storage.buckets.update`). Use a project owner/admin for `gsutil cors set`.

There is an API `PATCH /api/gcs/update-cors` for the same operation, but it only works if the deployed SA has bucket-admin rights (today it usually does not).

## After applying

1. Hard-refresh the app (or wait for CORS max-age cache).  
2. Retry upload from `https://app.edzul.com` (and `https://company.edzul.com`).  
3. Network tab: OPTIONS → 200, PUT → 200.

## Optional: allow any origin (dev only — avoid in prod)

```json
[{ "origin": ["*"], "method": ["GET", "PUT", "OPTIONS"], "responseHeader": ["Content-Type"], "maxAgeSeconds": 3600 }]
```

Prefer explicit origins for production.
