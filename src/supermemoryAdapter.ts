import { Supermemory } from "supermemory";
import type {
  AddInput,
  DocStatus,
  Hit,
  MemoryProvider,
  SearchOptions,
  SearchResult,
} from "./provider";

export interface SupermemoryAdapterOptions {
  apiKey?: string;
  baseUrl?: string; // e.g. http://localhost:8787 for `npx supermemory local`
}

// Thin boundary over the documented supermemory SDK (v1+): add / documents.get /
// search. Kept deliberately small and typed as `any` at the SDK edge so this
// file survives minor SDK shape changes; the internal types stay strict.
export class SupermemoryAdapter implements MemoryProvider {
  readonly name = "supermemory";
  private client: any;

  constructor(opts: SupermemoryAdapterOptions = {}) {
    const apiKey = opts.apiKey ?? process.env.SUPERMEMORY_API_KEY;
    const baseUrl = opts.baseUrl ?? process.env.SUPERMEMORY_BASE_URL;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const Ctor: any = Supermemory;
    this.client = new Ctor({
      ...(apiKey ? { apiKey } : {}),
      ...(baseUrl ? { baseUrl } : {}),
    });
  }

  freshNamespace(prefix: string): string {
    return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  }

  async add(ns: string, input: AddInput): Promise<{ id: string; status: string }> {
    return this.client.add(ns, {
      content: input.content,
      id: input.id,
      metadata: input.metadata,
      dreaming: input.dreaming ?? "instant",
      taskType: input.taskType ?? "memory",
    });
  }

  async waitUntilDone(ns: string, id: string, timeoutMs = 45000): Promise<DocStatus> {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      const doc = await this.client.documents.get(ns, id);
      const status: DocStatus = doc?.system?.status;
      if (status === "done" || status === "failed") return status;
      await new Promise((r) => setTimeout(r, 500));
    }
    return "failed";
  }

  async search(ns: string, query: string, opts: SearchOptions = {}): Promise<SearchResult> {
    const res: any = await this.client.search(ns, {
      query,
      searchMode: opts.mode ?? "hybrid",
      limit: opts.limit ?? 10,
      threshold: opts.threshold ?? 0.3,
      include: { related: true, documents: true },
    });
    const hits: Hit[] = (res?.results ?? []).map((x: any) => ({
      id: x.id,
      text: x.memory ?? x.chunk ?? "",
      kind: x.memory ? ("memory" as const) : ("chunk" as const),
      similarity: x.similarity ?? 0,
      isLatest: x.isLatest,
      isInference: x.isInference,
      createdAt: x.system?.createdAt,
    }));
    return { hits, searchTime: res?.searchTime ?? 0 };
  }
}
