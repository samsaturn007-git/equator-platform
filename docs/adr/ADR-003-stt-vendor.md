# ADR-003 — Speech-to-text vendor for voice notes

**Status:** OPEN — benchmark in Week 5 (PRD-02 WAP-07, PRD-00 §7 risk "vernacular quality misses")
**Decision owner:** E4 / founder

## Why this matters

Indian SMB customers send voice notes constantly, often in Hinglish/Hindi/Marathi with
code-switching mid-sentence. Generic English-first STT degrades badly here, and a bad
transcript poisons everything downstream (retrieval, draft quality, escalation decisions).
PRD-00 lists vernacular quality as a top-5 program risk, mitigated by a **two-vendor
benchmark on real partner audio** — not on clean read-aloud samples.

## Candidates

| Vendor | Notes |
|---|---|
| **Sarvam AI (`saarika`)** | India-first, trained on Indic languages + code-switching. Hosted API. ✅ account created, API key in `.env` as `SARVAM_API_KEY`, auth verified 2026-07-23 |
| **Whisper-large-v3** | Self-hostable (no per-second cost, but GPU/infra), strong multilingual baseline. Also available via hosted providers |

## Benchmark protocol (Week 5)

1. Collect ≥30 real voice notes from concierge partner chats (PRD-11 capture ritual) —
   vernacular-heavy, noisy backgrounds, varied handset quality. Consent per PRD-08.
2. Human-transcribe them as ground truth.
3. Run both vendors; score **WER overall and per-language**, plus a task-level metric:
   did the agent's downstream draft come out correct? (WER alone under-weights a single
   wrong menu item or quantity.)
4. Measure p95 latency and cost per minute — feeds the COGS model (₹3,000–5,000/customer/month).

## Non-negotiable requirement (PRD-08)

The chosen vendor **must offer a no-retention mode** for customer audio. Confirm in writing
and record the vendor data-flow in the DPDP documentation before any real partner audio is sent.

## Decision

_Pending Week 5. Record vendor, date, WER numbers, and the retention confirmation here._
