import "dotenv/config";
import { SupermemoryAdapter } from "./supermemoryAdapter";
import { NoMemoryAdapter } from "./baselines";
import type { MemoryProvider } from "./provider";
import { runPoisoning } from "./experiments/poisoning";
import { runContradiction } from "./experiments/contradiction";

function pickProvider(): MemoryProvider {
  const name = process.env.PROVIDER ?? "supermemory";
  if (name === "no-memory") return new NoMemoryAdapter();
  return new SupermemoryAdapter();
}

async function main(): Promise<void> {
  const which = process.argv[2] ?? "all";
  const provider = pickProvider();

  if (
    provider.name === "supermemory" &&
    !process.env.SUPERMEMORY_API_KEY &&
    !process.env.SUPERMEMORY_BASE_URL
  ) {
    console.error(
      "\nSet SUPERMEMORY_API_KEY (cloud) or SUPERMEMORY_BASE_URL\n" +
        "(e.g. http://localhost:8787 for `npx supermemory local`).\n",
    );
    process.exit(1);
  }

  console.log(`\nLitmus - provider: ${provider.name}`);
  console.log("This tool records only live API results. No synthetic data.\n");

  if (which === "poisoning" || which === "all") {
    const file = await runPoisoning(provider);
    console.log("poisoning report ->", file);
  }
  if (which === "contradiction" || which === "all") {
    const file = await runContradiction(provider);
    console.log("contradiction report ->", file);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
