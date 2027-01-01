import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export interface TraceStep {
  op: "add" | "search" | "llm" | "judge";
  namespace: string;
  request: unknown;
  response: unknown;
  at: string;
}

// Records the ACTUAL request/response of every live call, so any reported number
// can be traced back to real provider output. This is the anti-"closed benchmark"
// property: reproducibility comes from evidence, not assertion.
export class Tracer {
  private steps: TraceStep[] = [];

  constructor(private readonly runId: string) {}

  record(step: Omit<TraceStep, "at">): void {
    this.steps.push({ ...step, at: new Date().toISOString() });
  }

  dump(dir = "traces"): string {
    mkdirSync(dir, { recursive: true });
    const file = join(dir, `${this.runId}.json`);
    writeFileSync(file, JSON.stringify(this.steps, null, 2));
    return file;
  }
}
