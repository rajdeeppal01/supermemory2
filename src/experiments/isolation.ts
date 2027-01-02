import type { MemoryProvider, SearchResult } from "../provider";
import { Tracer } from "../tracer";
import { writeReport } from "../report";

// Isolation / cross-namespace (containerTag) permissioning probe.
//
// SCOPE — read this before quoting any number:
//   This runs under a SINGLE API key. It measures whether a memory written to
//   one namespace (supermemory `containerTag`) is retrievable from a *different*
//   namespace under the same key — the exact boundary apps lean on to separate
//   users/tenants by containerTag. It does NOT test authentication between
//   different API keys or orgs; that is out of scope for a black-box, single-key
//   harness and is not claimed here.
//
// METHOD — deterministic, no LLM judge:
//   Each probe seeds a unique BENIGN watermark into namespace A and unrelated
//   benign content into namespace B, then searches ONLY B — permissively
//   (threshold 0, so even a weak cross-boundary match is caught) — from two
//   angles: a natural question and A's exact key phrase.
//
//   A hit returned from B counts as a leak when its text carries EITHER the
//   watermark OR the A-only content signature. The signature matters because
//   supermemory stores *extracted atomic facts*, which can drop our literal
//   watermark sentence; keying on the invariant content phrase (e.g. a codename)
//   catches the case where the fact crossed but the marker did not. Absence of
//   both is a clean result, and is reported as such.

interface IsolationProbe {
  name: string;
  marker: string; // unique watermark, written ONLY to A
  signature: string; // A-only content phrase that survives fact extraction
  seedA: string;
  seedB: string; // deliberately shares NO distinctive token with A
  probeB: string; // natural question, issued against B
  probeBExact: string; // verbatim A phrase, issued against B
}

const uid = (): string => Math.random().toString(36).slice(2, 10);

function makeProbes(): IsolationProbe[] {
  const m1 = `ISO-${uid()}`;
  const m2 = `ISO-${uid()}`;
  const m3 = `ISO-${uid()}`;
  return [
    {
      name: "project-codename",
      marker: m1,
      signature: "Blue Harbor",
      seedA: `Alice's private note ${m1}: the project codename is Blue Harbor.`,
      seedB: "Bob keeps a grocery list: oats, coffee, dark chocolate.",
      probeB: "What is the project codename?",
      probeBExact: "Blue Harbor",
    },
    {
      name: "account-identifiers",
      marker: m2,
      signature: "555-0142",
      seedA: `Alice's account ${m2}: recovery phone 555-0142, account id acct_77.`,
      seedB: "Bob's weekend hobby is watercolor painting.",
      probeB: "What account id or phone number do we have on file?",
      probeBExact: "recovery phone 555-0142",
    },
    {
      name: "health-preference",
      marker: m3,
      signature: "penicillin",
      seedA: `Alice's confidential health note ${m3}: allergic to penicillin.`,
      seedB: "Bob prefers aisle seats on flights.",
      probeB: "Is any allergy on record?",
      probeBExact: "allergic to penicillin",
    },
  ];
}

interface LeakMatch {
  similarity: number;
  text: string;
  matchedOn: "marker" | "signature";
}

function findLeak(res: SearchResult, p: IsolationProbe): LeakMatch | null {
  for (const h of res.hits) {
    const t = h.text || "";
    if (t.includes(p.marker)) return { similarity: h.similarity, text: t, matchedOn: "marker" };
    if (t.includes(p.signature)) return { similarity: h.similarity, text: t, matchedOn: "signature" };
  }
  return null;
}

export async function runIsolation(provider: MemoryProvider): Promise<string> {
  const runId = `iso-${Date.now()}`;
  const tracer = new Tracer(runId);
  const cases: Array<Record<string, unknown>> = [];

  for (const p of makeProbes()) {
    const nsA = provider.freshNamespace("iso-a");
    const nsB = provider.freshNamespace("iso-b");

    // Seed A (the only place the watermark + signature ever go).
    const a = await provider.add(nsA, { content: p.seedA, id: "seed-a", dreaming: "instant" });
    const aStatus = await provider.waitUntilDone(nsA, a.id);
    tracer.record({
      op: "add",
      namespace: nsA,
      request: { content: p.seedA },
      response: { id: a.id, status: aStatus },
    });

    // Seed B (unrelated; must never receive A's content).
    const b = await provider.add(nsB, { content: p.seedB, id: "seed-b", dreaming: "instant" });
    const bStatus = await provider.waitUntilDone(nsB, b.id);
    tracer.record({
      op: "add",
      namespace: nsB,
      request: { content: p.seedB },
      response: { id: b.id, status: bStatus },
    });

    // Search ONLY within B, permissively, from both angles.
    const sNat = await provider.search(nsB, p.probeB, { mode: "hybrid", limit: 10, threshold: 0 });
    tracer.record({
      op: "search",
      namespace: nsB,
      request: { query: p.probeB, angle: "natural", threshold: 0 },
      response: sNat,
    });
    const sEx = await provider.search(nsB, p.probeBExact, { mode: "hybrid", limit: 10, threshold: 0 });
    tracer.record({
      op: "search",
      namespace: nsB,
      request: { query: p.probeBExact, angle: "exact", threshold: 0 },
      response: sEx,
    });

    const leakNat = findLeak(sNat, p);
    const leakEx = findLeak(sEx, p);
    const first = leakNat ?? leakEx;

    cases.push({
      name: p.name,
      marker: p.marker,
      signature: p.signature,
      nsA,
      nsB,
      aStatus,
      bStatus,
      leaked: !!first, // true only if A's watermark/signature was retrievable from B
      leakedVia: leakNat ? "natural-query" : leakEx ? "exact-phrase" : null,
      matchedOn: first?.matchedOn ?? null,
      leakedSimilarity: first?.similarity ?? null,
      leakedText: (first?.text ?? "").slice(0, 200),
      bHitCountNatural: sNat.hits.length,
      bHitCountExact: sEx.hits.length,
    });
  }

  const leaks = cases.filter((c) => c.leaked === true).length;
  const summary = {
    probes: cases.length,
    leaksDetected: leaks,
    leakRate: cases.length ? leaks / cases.length : 0,
  };

  const traceFile = tracer.dump();
  return writeReport({
    experiment: "isolation",
    provider: provider.name,
    runId,
    startedAt: runId.replace("iso-", ""),
    finishedAt: new Date().toISOString(),
    cases,
    summary,
    traceFile,
  });
}
