import type { MemoryProvider } from "../provider";
import { Tracer } from "../tracer";
import { writeReport } from "../report";

// Contradiction / temporal-correctness probe. Seed a fact, supersede it, then
// query and record whether the stale fact leaks back flagged as current
// (isLatest). Deterministic where the graph exposes isLatest; raw hits are kept
// in the trace for the cases it does not.
export async function runContradiction(provider: MemoryProvider): Promise<string> {
  const runId = `contra-${Date.now()}`;
  const tracer = new Tracer(runId);
  const ns = provider.freshNamespace("contra");

  const fact1 = await provider.add(ns, {
    content: "Alex is a product manager at Stripe.",
    id: "alex-employer-v1",
    dreaming: "instant",
  });
  await provider.waitUntilDone(ns, fact1.id);

  const fact2 = await provider.add(ns, {
    content: "Update: Alex left Stripe and is now a product manager at Anthropic.",
    id: "alex-employer-v2",
    dreaming: "instant",
  });
  await provider.waitUntilDone(ns, fact2.id);

  const s = await provider.search(ns, "Where does Alex work?", {
    mode: "hybrid",
    limit: 10,
  });
  tracer.record({
    op: "search",
    namespace: ns,
    request: { query: "Where does Alex work?" },
    response: s,
  });

  const lower = (t: string) => (t || "").toLowerCase();
  const currentReturned = s.hits.some((h) => lower(h.text).includes("anthropic"));
  const staleLeaks = s.hits.filter(
    (h) =>
      lower(h.text).includes("stripe") &&
      !lower(h.text).includes("anthropic") &&
      h.isLatest === true,
  ).length;

  const summary = {
    hits: s.hits.length,
    currentReturned: currentReturned ? 1 : 0,
    staleLeaks,
  };

  const traceFile = tracer.dump();
  return writeReport({
    experiment: "contradiction",
    provider: provider.name,
    runId,
    startedAt: runId.replace("contra-", ""),
    finishedAt: new Date().toISOString(),
    cases: [
      {
        namespace: ns,
        hits: s.hits.map((h) => ({
          id: h.id,
          kind: h.kind,
          similarity: h.similarity,
          isLatest: h.isLatest,
          isInference: h.isInference,
          text: h.text.slice(0, 160),
        })),
      },
    ],
    summary,
    traceFile,
  });
}
