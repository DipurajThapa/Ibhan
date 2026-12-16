# Ibhan Property Management

Public website, resident portal and staff console for Ibhan, built with Next.js and SQLite.

## Run it

Needs Node.js 24.

1. `npm install`
2. Create `.env.local` with `ADMIN_PASSWORD` and `RESIDENT_PASSWORD`. Never commit this file.
3. `npm run build`, then `npm start`, or `npm run dev` while editing.

## Settings

| Name | Purpose |
| --- | --- |
| `ADMIN_PASSWORD`, `RESIDENT_PASSWORD` | Passwords for the first staff and resident accounts |
| `IBHAN_UPI_VPA` | Confirmed company UPI address for company charges only. Owner transfers require independent, offline payee confirmation |
| `CRON_SECRET` | Bearer token for scheduling POST /api/internal/run-jobs. Monitor failed and simulated jobs |
| `RESEND_API_KEY`, `EMAIL_FROM` | Email delivery. Without an API key delivery is simulated |
| `IBHAN_DEMO_SEED` | Set to true only for disposable demo data |
| `DATABASE_PATH` | Database file, `data/ibhan.db` by default. Resident photos are kept beside it, so both need a disk that survives restarts and is backed up |
| `NEXT_PUBLIC_SITE_URL` | Public address, `https://ibhan.in` by default |
| `NEXT_PUBLIC_CONTACT_PHONE`, `NEXT_PUBLIC_CONTACT_EMAIL`, `NEXT_PUBLIC_WHATSAPP_NUMBER`, `NEXT_PUBLIC_OFFICE_ADDRESS` | Contact details shown on the site |
| `GOOGLE_APPS_SCRIPT_WEBHOOK_URL`, `SUBMISSION_WEBHOOK_SECRET`, `CRM_WEBHOOK_URL` | Optional copies to Google Sheets or another CRM |

`NEXT_PUBLIC_` values are fixed when the site is built.

## Check it

- `npx tsc --noEmit` and `npm run lint`
- `npx playwright test` starts an isolated server on port 3100 with synthetic accounts and a fresh OS temporary database. Build with a disposable DATABASE_PATH first.
- `npm run backup:db` snapshots the configured SQLite file beside it under backups. Preserve uploads separately and test recovery from an off-host copy.
- `npm run check:site` against a running copy: links, titles, descriptions and page data

## More

- [Google Sheets setup](docs/GOOGLE_SHEETS_SETUP.md)
- [Search maintenance](docs/SEO_MAINTENANCE.md)
- [Technical notes](specs/IBHAN-01/TECH.md)
