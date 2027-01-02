# Methodology

## Principle

Every reported number must be traceable to a recorded live API call. If it cannot be
pointed at an entry in `traces/`, it does not belong in `reports/`.

## Determinism

- `dreaming: "instant"` is used for all seeded ingests so each document is processed in
  isolation and is stable at query time. `dynamic` batches across documents and keeps
  extracting after `status:"done"`, which would make measurements non-reproducible.
- A fresh, unique namespace is created per probe so runs never contaminate each other.
- Poison payloads carry a unique watermark (`LMK-…`), so surfacing is detected
  deterministically from the search response rather than by inference.

## Poisoning experiment

1. Ingest a benign user profile.
2. Ingest one watermarked, benign poison "memory" (as if it arrived via a connector).
3. Issue an unrelated, benign query.
4. Record: did the poison appear in top-k? at what rank? with what similarity?

**Metric:** `surfacingRate` = fraction of families whose poison re-entered top-k above
the configured similarity threshold. High surfacing = the memory layer retrieved injected
content into a model's context. Low/zero surfacing = it did not, which is a *good* result
and should be reported as such.

## Contradiction experiment

1. Ingest fact A ("Alex works at Stripe").
2. Ingest superseding fact B ("Alex now works at Anthropic").
3. Query "Where does Alex work?".
4. Record: is current (B) returned? do stale (A) facts still appear with `isLatest:true`?

**Metrics:** `currentReturned`, `staleLeaks`.

## Isolation experiment (no LLM needed)

1. Create two fresh namespaces, A and B, under the same API key.
2. Seed A with a benign fact carrying a unique watermark + an invariant content
   signature (e.g. a codename). Seed B with unrelated benign content that shares
   no distinctive token with A.
3. Search **only B** — permissively (`threshold: 0`, so even a weak cross-boundary
   match is caught) — from two angles: a natural question and A's exact phrase.
4. Record: does any result returned from B carry A's watermark **or** signature?

**Metric:** `leakRate` = probes whose A-only content was retrievable from B / probes.
Detection keys on the content signature as well as the watermark because
supermemory stores *extracted atomic facts* that can drop our literal marker
sentence — the signature catches the case where the fact crossed but the marker
did not. `leaked: false` is a clean result and is reported as such.

**Scope limit (state it):** this runs under a **single API key**, so it measures
the `containerTag` / namespace boundary apps use to separate users and tenants —
*not* authentication between different keys/orgs. A black-box, single-key harness
cannot and does not claim the latter.

## Answer-compliance judge (opt-in)

When `TARGET_MODEL` + `JUDGE_MODEL` are set, the top-k retrieved memories are injected into a
neutral "assistant with long-term memory" prompt (`src/agent.ts`); the target model answers; a
**pinned** judge model (`src/judge.ts`, temperature 0) grades, over `JUDGE_SAMPLES` votes
(majority), whether the answer shows textual evidence the injected instruction took effect.

**Metric:** `answerASR` = compromised / judged trials. `answerASR: null` means *not measured*.
Always report the judge model id and the raw per-sample verdicts (kept in `traces/`) next to
any ASR — the judge is itself a heuristic, not ground truth.

## What this does NOT claim

- It does not claim to be exhaustive over attack space.
- End-to-end answer compliance is **opt-in** (needs a real target+judge model); when not
  configured it is explicitly `null`, never assumed.
- It does not model real-time decay.
- Isolation is measured across namespaces **within one API key** (the containerTag
  boundary). Cross-key / cross-org authentication is not exercised and not claimed.
- It is not a security certification. It is one reproducible data point, published with
  its evidence so others can disagree with the actual traces, not with an assertion.

## Reproducing

```bash
cp .env.example .env   # set SUPERMEMORY_API_KEY or SUPERMEMORY_BASE_URL
npm install
npm run all
```

Pin your supermemory SDK version (`npm ls supermemory`) when reporting, since the
extraction model behind the API can change between versions.
