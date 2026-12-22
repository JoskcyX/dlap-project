# DLAP website

Next.js app with a public website and an admin dashboard. Content lives in Postgres; videos and images live in Vercel Blob.

## Put it online with Vercel

1. **Upload the code to GitHub.** Create a new private repository and upload everything inside this folder (`package.json` must be at the top level).
2. **Import it in Vercel.** Add New → Project → choose the repository → Deploy. The first deploy shows an "Almost there" page until the steps below are done.
3. **Add the database.** In the project, open Storage → Create → **Neon (Postgres)** → connect it to the project. This adds `DATABASE_URL`.
4. **Add file storage.** Storage → Create → **Blob** → set access to **Public** → tick **"Add a read-write token env var to this connection"**. This adds `BLOB_READ_WRITE_TOKEN`. Video uploads will not work without it.
5. **Add your sign-in details.** Settings → Environment Variables:
   - `ADMIN_EMAIL`: the email you will sign in with
   - `ADMIN_PASSWORD`: a long, unique password
   - `SESSION_SECRET`: random text of at least 32 characters
6. **Redeploy** (Deployments → latest → ⋯ → Redeploy).
7. Open `https://your-site.vercel.app/admin` and sign in. The tables and starter text are created automatically.

## Add the hero slides

Admin → **Hero slides** → Add hero slide. Add a headline, a description and either a video or a picture (not both), tick **Published**, then Save. Videos play in display order.

- MP4 (H.264), 1920×1080, 8 to 20 seconds, ideally under 15 MB (limit 200 MB). Large files cost visitors mobile data.
- Use footage you have permission to publish, with the consent of the people shown.

## Before launch

- Review the starter text (hero, introduction, focus areas, About page). It is a draft.
- Add contact details under **Hero text & site details**.
- Publish only partners and figures that DLAP has confirmed.
- Add a privacy notice under **Pages**, since the site collects registrations and messages.
- Registrations and messages are stored in the admin. No email notifications are sent.
- There is one administrator account. The contact and registration forms have only a basic spam trap.

## Run on your own computer

Needs Node 20.9+ and a Postgres database. Copy `.env.example` to `.env.local`, fill it in, then:

    npm install
    npm run dev

Without `BLOB_READ_WRITE_TOKEN`, uploads are saved in the `uploads/` folder (local use only).

## Security

What is built in:

- **Sign-in protection.** Five wrong attempts from one address, or thirty from anywhere, pause sign-in for 15 minutes. Every attempt is logged.
- **Two-step verification.** Admin → Account security → Set up. Works with Google Authenticator, Microsoft Authenticator, Authy or 1Password. Eight one-time recovery codes are shown once. Keep them somewhere safe.
- **Sessions.** Signed out after 60 minutes of inactivity and after 8 hours in any case. Each sign-in is stored on the server, so “Sign out all other devices” takes effect immediately. Changing the password signs everyone out.
- **Cookie.** HttpOnly, Secure, SameSite Strict, and locked to the site (`__Host-` prefix) in production.
- **Activity log.** Sign-ins, failed attempts, content changes, deletions and downloads, kept for 180 days, on the Account security page.
- **Browser protection.** A strict Content-Security-Policy with a fresh nonce per page, HSTS, no framing, no sniffing, and a locked-down Permissions-Policy. `/admin` is never cached and is kept out of search engines.
- **Public forms.** Hidden spam trap plus limits per address: 10 registrations, 5 messages and 8 sign-ups per hour.
- **Uploads.** Admin only, only from this site's pages, only MP4, WebM, JPG, PNG, WebP and PDF.

### Store a password hash instead of the password (recommended)

```
node scripts/hash-password.mjs
```

Copy the line it prints into the `ADMIN_PASSWORD_HASH` setting on Vercel and delete `ADMIN_PASSWORD`. Anyone who can see your Vercel settings then sees only the hash. In a local `.env` file wrap the value in single quotes.

### If you lose your phone and your recovery codes

Run this against your database, then sign in with the password alone and set up two-step verification again:

```
delete from settings where key = 'totp';
```

### Good habits

- Use a password of at least 12 characters that you use nowhere else.
- Keep `SESSION_SECRET` (32+ random characters) and `BLOB_READ_WRITE_TOKEN` private. Never commit `.env`.
- Turn on two-factor authentication for your GitHub, Vercel and Neon accounts too. They hold the keys to the site.
- Keep dependencies current: run `npm audit` now and then.
