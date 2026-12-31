import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export interface ExperimentResult {
  experiment: string;
  provider: string;
  runId: string;
  startedAt: string;
  finishedAt: string;
  cases: Array<Record<string, unknown>>;
  summary: Record<string, number>;
  traceFile: string;
}

// Serializes a run's report. It only ever contains values computed from live
// cases; there is no path here that invents a number.
export function writeReport(result: ExperimentResult, dir = "reports"): string {
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `${result.runId}-${result.experiment}.json`);
  writeFileSync(file, JSON.stringify(result, null, 2));
  return file;
}
