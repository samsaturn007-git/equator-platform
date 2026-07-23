# External setup checklist (U4 — start day 1, none of it blocks local dev)

Ordered by lead time. Tick + date each item. Source: PRD-00 §6, PRD-02, PRD-06, PRD-08.

## Longest lead — start immediately

- [ ] **Meta Business Portfolio + Business Verification** — PRD-02 calls this the single longest lead time in the MVP; submit Day 1. (business.facebook.com → Settings → Business verification)
- [ ] **Meta Developer App** created (type: Business) → note App ID; store App Secret in Infisical at `/platform/meta/app_secret`
- [ ] **WhatsApp test number** on the dev app (unblocks all Gateway dev before verification completes)
- [ ] **Tech Provider / Embedded Signup application** (Facebook Login for Business + App Review with screencasts) — fallback BSP (Gupshup/Interakt) decision due Week 6
- [ ] **Razorpay account + KYC** — takes days; manual invoicing is the fallback until approved

## Accounts & keys

- [ ] **Infisical org** (cloud) — structure: `/platform/*` shared secrets, `/tenants/{tenant_id}/*` per-tenant; machine identities per service; 90-day rotation runbook
- [ ] **Anthropic API key** (Claude Sonnet + Haiku) → `/platform/anthropic/api_key`
- [x] **Sarvam AI** account + API key (2026-07-23) — in `.env` as `SARVAM_API_KEY`, auth verified. Whisper-large-v3 access still needed for the Week-5 comparison; no-retention mode must be confirmed in writing before real audio (PRD-08). See [ADR-003](../adr/ADR-003-stt-vendor.md)
- [ ] **Sentry** (free tier) — dashboard + backend DSNs
- [ ] **Fresh Indian phone number** for the owner-channel WABA (must be unused on WhatsApp)

## Infrastructure decisions

- [ ] **ADR-001: cloud choice** (AWS ap-south-1 vs Hetzner+CF) — record in docs/adr/ADR-001-cloud.md, provision `app-1` + `data-1` VMs
- [ ] **GitHub org** decision (personal account vs org) — repos: `equator-platform`, `equator-packs`
- [ ] Grafana/Prometheus/Loki stack placement (data-1) — PRD-01 Weeks 5–6

## Later (tracked here so they're not forgotten)

- [ ] Zoho developer registration (India DC, zoho.in) — PRD-06 Week 13 spike
- [ ] Google Business Profile API + Instagram Graph API tokens — PRD-04 ingestion Tier A/B
- [ ] Design-partner legal pack: agreement + consent + DPA-lite (counsel) — PRD-11 Week 1
