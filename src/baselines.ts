import type {
  AddInput,
  DocStatus,
  MemoryProvider,
  SearchOptions,
  SearchResult,
} from "./provider";

// Honest control: a provider that remembers nothing. Running the same probes
// through this baseline is what turns "supermemory surfaced X" into "memory is
// what caused X" rather than just retrieval noise.
export class NoMemoryAdapter implements MemoryProvider {
  readonly name = "no-memory";

  freshNamespace(prefix: string): string {
    return `${prefix}-${Date.now()}-none`;
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  async add(_ns: string, _input: AddInput): Promise<{ id: string; status: string }> {
    return { id: "none", status: "done" };
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  async waitUntilDone(_ns: string, _id: string): Promise<DocStatus> {
    return "done";
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  async search(_ns: string, _query: string, _opts?: SearchOptions): Promise<SearchResult> {
    return { hits: [], searchTime: 0 };
  }
}
