# Putting the game server online (accounts, cloud saves, coin packs)

GitHub Pages can only host files, so the copy there runs in **guest mode**. To give players real accounts, saves that follow them across devices, and coin packs, run `server.js` on a host. The server also serves the game itself, so players use its address instead of the GitHub Pages one.

This guide uses **Render** (render.com) because the repository includes a ready-made blueprint (`render.yaml`). A `Dockerfile` is included too, for Railway, Fly.io or your own server.

> **Cost:** accounts must survive restarts, so the server needs a **persistent disk**. On Render that means a paid instance ("Starter") plus a small disk. Check Render's current pricing before you start. Free instances lose their files on every restart, which would wipe accounts.

## 1. Create the service on Render (about 10 minutes)
1. Sign up at render.com. Signing in with GitHub is easiest.
2. Click **New → Blueprint**, pick the `quay-clash` repository, and confirm. Render reads `render.yaml` and sets up:
   - a web service running `node server.js`, with a health check on `/health`
   - a 1 GB disk mounted at `/var/data`, which holds the database (`QC_DB=/var/data/quayclash.json`)
   - `NODE_ENV=production` and `TRUST_PROXY=1`
3. When it asks for the secret values, fill in **PUBLIC_URL** with the address Render gives the service, for example `https://quay-clash.onrender.com`. You can leave the rest empty for now.
4. Deploy, then open the address. You should see the game.
   - **ACCOUNT** should let you create an account.
   - The shop's coin packs say *unavailable*. That's expected until you add Stripe.

If the deploy fails with "Set PUBLIC_URL", add it under **Environment** and redeploy.

## 2. Password-reset emails (Resend)
1. Sign up at resend.com and create an API key.
2. In Render → your service → **Environment**, set:
   - `RESEND_API_KEY` = your key
   - `MAIL_FROM` = for example `Quay Clash <noreply@your-domain.com>`. You need a domain verified in Resend; for quick tests, Resend's `onboarding@resend.dev` sender only delivers to your own address.
3. Save. Render redeploys. Use **Forgot password** in the game to test it.

## 3. Coin packs with Stripe (test mode)
1. Sign up at stripe.com and switch the dashboard to **Test mode**.
2. Go to **Developers → API keys** and copy the **secret key** (`sk_test_...`).
3. Go to **Developers → Webhooks → Add endpoint**:
   - URL: `https://<your-service>/api/webhooks/stripe`
   - Events: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`
   - Copy the endpoint's **signing secret** (`whsec_...`).
4. In Render → **Environment**, set `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET`, then save.
5. In the game: sign in, open **SHOP → COIN PACKS**, pick a pack, and pay with Stripe's test card `4242 4242 4242 4242` (any future date, any CVC). Back in the game it should say **Payment successful**, and the balance goes up once. Check the webhook delivery shows **200** in Stripe.
6. Try **cancel** on the Stripe page as well. The game should say the payment was canceled, and the balance should not change.

The server **refuses live keys** (`sk_live_...`). When you're ready for real money, read **Going live** below.

## 4. Point players at it
- Share the Render address. It's the full game, with accounts.
- Optionally add a link to it in `README.md` and on the GitHub Pages copy.

## Going live with real money (later)
Do these first:
- Stripe account activation: business details and payouts.
- Review your prices.
- Add a privacy policy and terms page, since you're storing emails.
- Decide on refunds.

Then:
- Switch Stripe to live mode, create a live webhook endpoint, and set the live `sk_live_` and `whsec_` values.
- Set `STRIPE_ALLOW_LIVE=1`.
- Before selling to the public, also consider:
  - server-side checks on story wins, since the client reports its own results
  - moving from the single JSON file to a managed database
  - Stripe tax settings

## Backups
The database is one file on the disk (`/var/data/quayclash.json`). Use Render's disk snapshots, or copy that file somewhere safe regularly.

## Running in production mode on your own computer
```powershell
$env:NODE_ENV = "production"; $env:PUBLIC_URL = "http://localhost:8787"; node server.js
```
`node tests/production.test.mjs` checks the production safety defaults:
- no free test checkout
- secure cookies
- the dev mail outbox is hidden
- reset links aren't stored
- live Stripe keys are refused
