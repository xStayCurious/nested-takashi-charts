# Putting the app online

There is no build step, server code or database. Everything the site needs is in `public/`.

## 1. Host it on Cloudflare

Cloudflare now recommends Workers static assets over Pages for new static sites. `wrangler.jsonc` is set up for that.

1. Merge this code into `main`, the branch Cloudflare deploys.
2. In the Cloudflare dashboard, open **Workers & Pages** and select **Create application**.
3. Select **GitHub**, then this repository.
4. Keep the project name `nested-harada-charts` (it must match `wrangler.jsonc`). Leave the build command empty and the deploy command as `npx wrangler deploy`.
5. Select **Save and Deploy**. The site appears at a `workers.dev` address.
6. For your own domain, open the Worker, then **Settings > Domains & Routes > Add > Custom Domain**. Cloudflare creates the DNS record and certificate.

Every push to `main` then updates the site.

To use Pages instead, create a Pages project from the repository with build command `exit 0` and output directory `public`.

## 2. Turn on Google Drive

Until this is done the app works fully, but saves only in the browser or a local folder. Google changes its console from time to time, so names may differ slightly.

1. At <https://console.cloud.google.com>, create a project.
2. Under **APIs & Services > Library**, enable the **Google Drive API**.
3. Open **Google Auth Platform** and fill in the basics: app name, support email, audience **External**.
   Under **Branding**, add the site address as the home page and `/about.html` on the site as the privacy policy.
4. Under **Data Access**, add the scope `https://www.googleapis.com/auth/drive.file`. Add no others.
5. Under **Clients**, create an OAuth client of type **Web application**. Under **Authorized JavaScript origins** add each address the app runs at, with no path or trailing slash:
   - `https://charts.example.com` (your domain)
   - the `workers.dev` address
   - `http://localhost:8787` for local testing

   No redirect URI is needed.
6. Copy the client ID into `public/config.js` and push. It is public by design. **Never add the client secret to this repository**; the app does not use it.
7. While the app's publishing status is **Testing**, only the test users you list under **Audience** can sign in (up to 100), and their permission expires after seven days. Select **Publish app** there when you want anyone to use it. Google may ask you to verify the app name and domain before it shows them on the sign-in screen.

## Or host it on a Raspberry Pi

1. `sudo git clone https://github.com/xStayCurious/nested-takashi-charts /srv/nested-takashi-charts`
2. Copy the block in `deploy/Caddyfile` into `/etc/caddy/Caddyfile`, change the domain, then run `sudo systemctl reload caddy`.
3. Point a DNS record at the Pi, or use a Cloudflare Tunnel to avoid opening ports.

Google sign-in needs HTTPS (or `localhost`), so a bare IP address won't work.

## Run it locally

`npm start` serves it at <http://localhost:8787>. `npm test` runs the tests.
