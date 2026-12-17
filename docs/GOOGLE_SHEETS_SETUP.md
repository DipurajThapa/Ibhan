# Optional Google Sheets and Drive mirroring

**Verified against repository code at `b96b64f` (17 December 2026).** SQLite is the primary store. The application does not write `data/local-submissions.ndjson` and does not contain a `SheetsDriveAdapter` or `src/lib/submissions/index.ts` switch.

`src/lib/submissions/sqliteSubmissionRepository.ts` saves owner enquiries and authenticated resident repair requests to SQLite. When `GOOGLE_APPS_SCRIPT_WEBHOOK_URL` is configured, `src/lib/submissions/webhook.ts` sends an asynchronous copy and records delivery attempts in `webhook_deliveries`. Other lead and callback flows can also mirror records. A failed mirror does not roll back the saved enquiry. Staff must review failed delivery records and avoid treating the sheet as authoritative.

## Connect an Apps Script copy

1. Create a Google Sheet and a Drive folder for any permitted repair attachments. Record their IDs.
2. In the Sheet, open **Extensions → Apps Script** and paste [`docs/google-apps-script/Code.gs`](google-apps-script/Code.gs). Review the script and its permissions before deployment.
3. Set Apps Script properties `SPREADSHEET_ID`, `DRIVE_FOLDER_ID`, `WEBHOOK_SECRET`, and `ALERT_EMAIL` (comma-separated recipients if needed).
4. Deploy a new **Web app** version, executing as the script owner. The script uses a shared secret in the request body, so restrict access to the deployment URL and rotate the secret if exposed.
5. Configure the application environment:

   ```env
   GOOGLE_APPS_SCRIPT_WEBHOOK_URL=https://script.google.com/macros/s/.../exec
   SUBMISSION_WEBHOOK_SECRET=the-same-secret-as-the-script-property
   ```

6. Submit a synthetic enquiry and repair request. Confirm the SQLite records, webhook delivery state, expected sheet rows, attachment permissions, and alert email. Exercise a failed request and the staff retry control before relying on the mirror.

Do not put owner, resident, KYC, or payment data in a shared Sheet without checking access, retention, and consent. The local database and file storage still require backups. For the current Frappe sidecar design and its unverified live connection, use [current status](CURRENT_STATUS.md).
