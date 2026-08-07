# SGS Quote — Cloudflare Worker

Port of the Python Lambda backend to Cloudflare Workers (JavaScript).
Deployed on a **workers.dev subdomain** — no domain migration needed.

---

## Project Structure

```
sgs-quote-worker/
├── wrangler.toml                          # CF Worker config (production)
├── package.json                           # wrangler 4.x dev dependency
├── .dev.vars.example                      # Local dev secrets template
├── src/
│   ├── index.js                           # Router / entry point
│   ├── supabase.js                        # Supabase REST client
│   ├── gmail.js                           # Gmail OAuth2 helper
│   ├── cors.js                            # CORS headers / response helpers
│   └── routes/
│       ├── quotes.js                      # GET, POST, PATCH, DELETE /api/quotes
│       ├── customers.js                   # GET, POST /api/customers
│       ├── skus.js                        # GET /api/skus
│       └── email.js                       # POST /api/email/send
└── SGS-Quote-Worker.postman_collection.json
```

---

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | /health | Health check |
| GET | /api/quotes | List quotes (paginated, searchable) |
| POST | /api/quotes | Create or update a quote |
| PATCH | /api/quotes/:id | Update quote status only |
| DELETE | /api/quotes/:id | Delete a quote |
| GET | /api/customers | List / search customers |
| POST | /api/customers | Create / upsert a customer |
| GET | /api/skus | List / search SKUs |
| POST | /api/email/send | Send quote PDF via Gmail |

---

## Secrets

All secrets are already stored in your Cloudflare Secrets Store — no `wrangler secret put` needed.

**Store:**
https://dash.cloudflare.com/d781cda05787a81fa928d810ec63322f/secrets-store/2556bcd9458349f6b4ff2a3fc93bdba1

The `wrangler.toml` binds them automatically via `secrets_store_bindings`.

| Binding in code (`env.X`) | Secret name in store |
|--------------------------|----------------------|
| `SUPABASE_URL` | `SUPABASE_URL` |
| `SUPABASE_SERVICE_KEY` | `SUPABASE_SERVICE_KEY` |
| `GMAIL_CLIENT_ID` | `GMAIL_CLIENT_ID` |
| `GMAIL_CLIENT_SECRET` | `GMAIL_CLIENT_SECRET` |
| `GMAIL_REFRESH_TOKEN` | `GMAIL_REFRESH_TOKEN` |
| `GMAIL_SENDER` | `GMAIL_SENDER` |

---

## Deployment

### 1. Install dependencies
```bash
npm install
# installs wrangler 4.x
```

### 2. Login
```bash
npx wrangler login
```

### 3. Test locally
```bash
npx wrangler dev
# Worker available at http://localhost:8787
```

> **Note:** Secrets Store bindings don't resolve in local dev.
> Copy `.dev.vars.example` → `.dev.vars`, fill in real values, and wrangler dev will use them automatically.
> `.dev.vars` is gitignored — never commit it.

### 4. Deploy to production
```bash
npx wrangler deploy
```

Worker goes live at:
```
https://sgs-quote-worker.<your-subdomain>.workers.dev
```

---

## Connecting the Frontend (CF Pages)

Your frontend is at **https://quote.stellarglobalsupplies.com** (CF Pages).
It currently calls **https://api.quote.stellarglobalsupplies.com** (old API Gateway URL).

After deploying the Worker, update the API base URL in CF Pages:

### Step 1 — Get your Worker URL
After `wrangler deploy`, note the URL printed in the output:
```
https://sgs-quote-worker.<your-subdomain>.workers.dev
```

### Step 2 — Set the env variable in CF Pages
1. Go to **Cloudflare Dashboard → Workers & Pages → sgs-quote-frontend**
2. Click **Settings → Environment variables**
3. Under **Production**, add (or update):

| Variable name | Value |
|---------------|-------|
| `VITE_API_BASE_URL` | `https://sgs-quote-worker.<your-subdomain>.workers.dev` |

> If your frontend uses a different env var name (e.g. `REACT_APP_API_URL`, `NEXT_PUBLIC_API_URL`),
> use that instead — check your frontend `.env.example` or `vite.config.js` for the exact name.

4. Click **Save** and trigger a **new Pages deployment** so the build picks up the new value.

### Step 3 — Update CORS_ORIGIN in wrangler.toml (already set)
`CORS_ORIGIN = "https://quote.stellarglobalsupplies.com"` is already configured.
The Worker will only accept requests from your CF Pages domain.

---

## Testing with Postman

1. Import `SGS-Quote-Worker.postman_collection.json` into Postman
2. Create an Environment called **SGS Quote Production**
3. Set `base_url` → `https://sgs-quote-worker.<your-subdomain>.workers.dev`
4. Run the collection — the **Save Quote** test auto-saves `quote_id` for PATCH/DELETE tests

---

## .gitignore additions
```
.dev.vars
node_modules/
.wrangler/
```