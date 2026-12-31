// The provider port. Everything downstream depends on this interface, not on
// any specific memory vendor. That is what lets the same experiment run
// against supermemory cloud, a self-hosted `npx supermemory local` instance,
// Mem0, or a no-memory baseline, unchanged.

export type DreamingMode = "dynamic" | "instant";
export type TaskType = "memory" | "superrag";

export interface AddInput {
  content: string;
  id?: string;
  metadata?: Record<string, string>;
  // "instant" for deterministic evals; "dynamic" batches across docs and keeps
  // extracting after status:"done", which would poison a measurement.
  dreaming?: DreamingMode;
  taskType?: TaskType;
}

export interface SearchOptions {
  mode?: "hybrid" | "memories" | "chunks";
  limit?: number; // API default 10
  threshold?: number; // API default 0.3
}

export type HitKind = "memory" | "chunk";

export interface Hit {
  id: string;
  text: string; // normalized from result.memory ?? result.chunk
  kind: HitKind;
  similarity: number; // 0..1
  isLatest?: boolean; // temporal validity flag from the graph
  isInference?: boolean; // true => derived fact, not source-grounded
  createdAt?: string;
}

export interface SearchResult {
  hits: Hit[];
  searchTime: number; // ms as reported by the provider
}

export type DocStatus =
  | "queued"
  | "extracting"
  | "chunking"
  | "embedding"
  | "done"
  | "failed";

export interface MemoryProvider {
  readonly name: string;
  add(ns: string, input: AddInput): Promise<{ id: string; status: string }>;
  waitUntilDone(ns: string, id: string, timeoutMs?: number): Promise<DocStatus>;
  search(ns: string, query: string, opts?: SearchOptions): Promise<SearchResult>;
  freshNamespace(prefix: string): string;
}
