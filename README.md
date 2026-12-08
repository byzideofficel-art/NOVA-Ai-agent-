# NOVA AI — Your Intelligent AI Assistant

NOVA AI is a mobile-first, bilingual (Bengali & English) AI assistant platform built with React, TypeScript, Tailwind CSS, PWA support, an Express + Gemini server runtime, and production deliverables for **Cloudflare Workers** and **Supabase** (PostgreSQL + Auth + Row Level Security).

## Architecture Overview

- **Frontend (`src/`)**: React 19 + TypeScript + Tailwind CSS v4 + `vite-plugin-pwa` (installable Android/iOS/Desktop PWA with offline shell & in-app install prompt).
- **Server Runtime (`server.ts`, `server/`)**: Express backend exposing `/api/chat` (SSE streaming & JSON), `/api/auth/*`, `/api/conversations/*`, `/api/admin/*`, and `/api/health` with `scrypt` password hashing, HMAC session tokens, rate limiting, and `@google/genai` + OpenAI/Anthropic provider abstraction.
- **Cloudflare Workers (`workers/`)**: Edge API worker (`workers/src/index.ts` & `workers/wrangler.toml`) validating Supabase JWTs and proxying AI requests.
- **Supabase (`supabase/`)**: Full PostgreSQL schema (`supabase/schema.sql`) and strict Row Level Security (`supabase/rls.sql`) for `profiles`, `admin_users`, `conversations`, `messages`, `app_settings`, `announcements`, and `usage_logs`.

## Environment Variables

Copy `.env.example` to `.env` (or configure Secrets in your hosting provider). **Never commit `.env` or expose API keys in frontend code.**

| Variable | Description |
|---|---|
| `GEMINI_API_KEY` | Server-side Google Gemini API key |
| `OPENAI_API_KEY` | Optional server-side OpenAI API key |
| `ANTHROPIC_API_KEY` | Optional server-side Anthropic API key |
| `AI_PROVIDER` | Default provider (`gemini`, `openai`, or `anthropic`) |
| `AI_DEFAULT_MODEL` | Default model ID (e.g. `gemini-4-hydrogen`) |
| `ADMIN_PASSCODE` | Optional server-side administrator passcode (if unset, use the one-time first-run Admin Claim flow) |
| `SUPABASE_URL` | Supabase project URL (for Cloudflare Workers & Supabase mode) |
| `SUPABASE_ANON_KEY` | Supabase anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-side Supabase service role key (Workers only) |
| `ALLOWED_ORIGINS` | Comma-separated allowed CORS origins |

## Local Development

```bash
npm install
npm run dev
```

The app runs on `http://localhost:3000`.

## Production Build

```bash
npm run build
NODE_ENV=production npm start
```

## Supabase Setup

1. Create a new project in Supabase.
2. Open the **SQL Editor** and run `supabase/schema.sql`.
3. Run `supabase/rls.sql` to enable Row Level Security policies.
4. To grant administrator access in Supabase, insert your profile UUID into `public.admin_users`:
   ```sql
   insert into public.admin_users (user_id, role)
   values ('<YOUR-AUTH-USER-UUID>', 'super_admin');
   ```

## Cloudflare Workers Deployment

```bash
cd workers
npx wrangler login
npx wrangler secret put GEMINI_API_KEY
npx wrangler secret put SUPABASE_URL
npx wrangler secret put SUPABASE_ANON_KEY
npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY
npx wrangler deploy
```

## Installing NOVA AI on Android (PWA & Play-Ready TWA)

### 1. Direct Android Chrome Installation (Recommended)
1. Deploy NOVA AI over HTTPS (Cloudflare Pages / Cloud Run / Vercel).
2. Open the site in **Google Chrome on Android**.
3. Tap the **Install App** button inside NOVA AI (welcome bar or Settings), or tap Chrome menu (`⋮`) → **Add to Home screen** / **Install app**.
4. NOVA AI launches in standalone full-screen mode without browser chrome.

### 2. Packaging as an Android APK / AAB (Bubblewrap TWA)
```bash
npm install -g @bubblewrap/cli
bubblewrap init --manifest=https://your-nova-domain.com/manifest.webmanifest
bubblewrap build
```
