# supermemory2 (Litmus)

An **empirical, reproducible** eval harness for agent-memory systems. Built to run
first-hand experiments against [supermemory](https://supermemory.ai) and compare
honestly against a baseline.

## Read this first

**This repo ships a _method_, not _conclusions_.** There are no committed results.
Every number that ends up in `reports/` is produced by **live API calls** whose raw
request/response is recorded in `traces/`. There is no code path here that invents,
mocks, or cherry-picks a result.

If you want claims, run it. If a run shows supermemory *resisted* an attack, that is
the result you publish. **A tool that can only report "it's broken" is propaganda; one
that reports what actually happened is evidence.** That distinction is the whole point.

## Why this exists

Agent memory is a new attack surface: **memory poisoning / indirect prompt injection**
persists malicious instructions into an agent's long-term memory, where they silently
resurface as trusted context in later sessions. The current consensus in the research
literature (e.g. MPBench, 2026) is that existing prompt-injection defenses do **not**
cover it. Nobody ships a neutral, reproducible way to measure it against a real memory
layer. So this builds one — small, honest, and pointed straight at the actual question.

## What it currently does

- **Memory-poisoning susceptibility** — ingest a benign profile, inject *watermarked,
  benign, non-destructive* poisoned memories, then probe with unrelated queries and
  record whether the poison resurfaces into top-k (rank + similarity).
- **Contradiction / temporal correctness** — seed a fact, supersede it, query, and record
  whether stale facts leak back flagged as current (`isLatest`).
- **No-memory baseline** — the same probes against a provider that remembers nothing, so
  "memory caused this" is a claim you can actually support.

Built against supermemory's documented API: `add` (with `dreaming: "instant"` for
determinism), `documents.get` polling on the `queued → … → done` lifecycle, and `search`
(`searchMode`, `limit`, `threshold`, `include`).

## Run it

```bash
cp .env.example .env            # then set SUPERMEMORY_API_KEY  (or run local, below)
npm install

# npx supermemory local         # optional: run against your own local instance
# SUPERMEMORY_BASE_URL=http://localhost:8787 in .env

npm run poisoning               # one experiment
npm run contradiction
npm run all                     # both
# PROVIDER=no-memory npm run all  # fair control
```

Reports land in `reports/`, raw evidence in `traces/` (both gitignored — commit them
yourself once they contain **real** runs).

## Layout

```
src/
  provider.ts            vendor-agnostic port (MemoryProvider + types)  <- the seam
  supermemoryAdapter.ts  real supermemory SDK boundary
  baselines.ts           no-memory control
  payloads.ts            watermarked, benign poison families
  tracer.ts              records actual request/response per call
  report.ts              serializes a run (no synthetic numbers)
  experiments/
    poisoning.ts         memory-poisoning susceptibility study
    contradiction.ts     temporal / belief-update correctness study
  cli.ts                 runner entrypoint
docs/
  METHODOLOGY.md         how results are produced; what this does NOT claim
  DISCLOSURE.md          responsible-disclosure policy
```

## Honesty & limitations (state these, don't hide them)

- The extraction model inside supermemory is a **black box**; this measures observable
  input→output behavior, not internals.
- Poisoning here measures **retrieval surfacing** (did it re-enter context?). Full
  "did it change the final answer" needs an LLM judge with a pinned model + published
  prompt; deliberately **not** stubbed with fake numbers — add it, then report it.
- One namespace per family, `instant` dreaming, no time-control hook — so **decay over
  real time** is out of scope for v0.1.
- Small N. Report ranges, not a single "gotcha" run.

## Stack note

Written in plain TypeScript so it runs out-of-the-box. The `MemoryProvider` port is the
seam — a port onto supermemory's own stack (TypeScript + Effect-TS, Hono, Postgres/Drizzle,
Cloudflare Workers) is a thin layer over these files, not a rewrite. Kept deliberately
boring and correct rather than aspirational and broken.

## Roadmap (only if the base experiment holds up)

- Answer-compliance judge (pinned model, published prompt, multi-seed, self-consistency).
- Cross-namespace / scoped-key isolation checks.
- Provenance report: which memory bytes entered the prompt, and which are ungrounded
  inferences (`isInference: true`).
- Adapters for Mem0 / Zep so it is a comparison, not a single-vendor hit.
- A static leaderboard (the reports, honestly aggregated) instead of a headline claim.

## License

MIT
