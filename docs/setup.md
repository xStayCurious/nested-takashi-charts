# Putting Netacha online

`public/` is the app: plain files with no build step. `worker/` is one small script that keeps people signed in to Google. There is no database.

## 1. Host it on Cloudflare

1. Merge this code into `main`, the branch Cloudflare deploys.
2. In the Cloudflare dashboard, open **Workers & Pages** and select **Create application**.
3. Select **GitHub**, then this repository.
4. Name the project `netacha` (it must match `wrangler.jsonc`). Leave the build command empty and the deploy command as `npx wrangler deploy`.
5. Select **Save and Deploy**. The site appears at a `workers.dev` address.
6. For your own domain, open the Worker, then **Settings > Domains & Routes > Add > Custom Domain**. Cloudflare creates the DNS record and certificate.

Every push to `main` then updates the site.

## 2. Turn on Google Drive

Until this is done the app works fully, but saves only in the browser or a local folder. Google changes its console from time to time, so names may differ slightly.

1. At <https://console.cloud.google.com>, create a project.
2. Under **APIs & Services > Library**, enable the **Google Drive API** and the **Google Picker API** (used to choose a folder in Drive).
3. Open **Google Auth Platform** and fill in the basics: app name `Netacha`, support email, audience **External**.
   Under **Branding**, add the site address as the home page and `/about.html` on the site as the privacy policy.
4. Under **Data Access**, add the scope `https://www.googleapis.com/auth/drive.file`. Add no others.
5. Under **Clients**, create an OAuth client of type **Web application**. Under **Authorized redirect URIs** add one for each address the app runs at, exactly like this:
   - `https://netacha.example.com/api/google/callback` (your domain)
   - `https://netacha.YOUR-ACCOUNT.workers.dev/api/google/callback`
   - `http://localhost:8787/api/google/callback` for local testing
6. In Cloudflare, open the Worker, then **Settings > Variables and Secrets**. Add two entries, both of type **Secret** (the similar list in the **Build** section also works, but takes effect at the next deploy):
   - `GOOGLE_CLIENT_ID`: the client ID
   - `GOOGLE_CLIENT_SECRET`: the client secret
7. Never put the client secret in this repository, a chat or an email. Replacing it later signs everyone out, and loses nothing.
8. While the publishing status is **Testing**, only the test users you list under **Audience** can sign in (up to 100), and their permission expires after seven days. Select **Publish app** there when you are ready. Google may ask you to verify the app name and domain before it shows them on the sign-in screen.

To check it, open `/api/google` on your site. It should say `{"ready":true}`.

## Or host it on a Raspberry Pi

1. `sudo git clone https://github.com/xStayCurious/nested-takashi-charts /srv/nested-takashi-charts`
2. Copy the block in `deploy/Caddyfile` into `/etc/caddy/Caddyfile`, change the domain, then run `sudo systemctl reload caddy`.
3. Point a DNS record at the Pi, or use a Cloudflare Tunnel to avoid opening ports.

The Pi serves only the plain files, so Google sign-in there works without the Worker and asks people to reconnect about once an hour. To use it, put the client ID in `public/config.js` and add the site's address, such as `https://netacha.example.com`, under **Authorized JavaScript origins** for the Google client. It needs HTTPS, so a bare IP address won't work.

## Run it locally

`npm start` serves it at <http://localhost:8787>. To try Google sign-in locally, put `GOOGLE_CLIENT_ID=...` and `GOOGLE_CLIENT_SECRET=...` in a file named `.dev.vars`, which Git ignores. `npm test` runs the tests.
