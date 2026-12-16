# Google Sheets & Drive Integration Guide (S06)

The Ibhan website keeps its frontend completely independent of its storage backend through the `SubmissionRepository` interface in `src/lib/submissions/types.ts`.

## 1. Local Development Mode (Default)
When `GOOGLE_APPS_SCRIPT_WEBHOOK_URL` is empty:
- `POST /api/enquiries` and `POST /api/tenant-requests` validate payloads and write records locally to `data/local-submissions.ndjson` (ignored by Git).
- Every submission returns a real reference ID (`IBH-OWN-...` or `IBH-TNT-...`).

## 2. Connecting Google Sheets & Google Drive
1. Create a Google Sheet (e.g. `Ibhan Submissions`) and note its **Spreadsheet ID** from the URL.
2. Create a Google Drive folder (e.g. `Ibhan Tenant Photos`) and note its **Folder ID**.
3. Open **Extensions → Apps Script** in the Google Sheet and paste the contents of `docs/google-apps-script/Code.gs`.
4. In Apps Script **Project Settings → Script Properties**, add:
   - `SPREADSHEET_ID`
   - `DRIVE_FOLDER_ID`
   - `WEBHOOK_SECRET` (a random secret string)
   - `ALERT_EMAIL` (who gets an email for each new enquiry, callback, lead and repair request; separate several with commas)
   If you deployed an earlier version of this script, paste the new `Code.gs`, approve the extra "send email" permission, and deploy a new version.
5. Click **Deploy → New deployment → Web app**:
   - Execute as: **Me**
   - Who has access: **Anyone**
6. Copy the Web App URL into `.env.local` (or your hosting provider environment variables):
   ```env
   GOOGLE_APPS_SCRIPT_WEBHOOK_URL=https://script.google.com/macros/s/.../exec
   SUBMISSION_WEBHOOK_SECRET=same-secret-as-script-property
   ```

## 3. Future Migration to a Dedicated Database / CRM
When Ibhan transitions to PostgreSQL, Supabase, or a custom CRM:
1. Create a new adapter class implementing `SubmissionRepository` in `src/lib/submissions/`.
2. Swap `new SheetsDriveAdapter()` in `src/lib/submissions/index.ts`.
3. Zero changes are required in any page, form, or UI component.
