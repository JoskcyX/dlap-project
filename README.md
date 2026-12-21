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
