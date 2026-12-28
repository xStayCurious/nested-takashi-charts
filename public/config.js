// Only for hosting without the Cloudflare Worker, such as plain files on a Raspberry Pi.
// With this set, Google sign-in works but asks people to reconnect about once an hour.
// On Cloudflare leave it empty; the client ID is a secret in the dashboard. See docs/setup.md.
export const GOOGLE_CLIENT_ID='';
