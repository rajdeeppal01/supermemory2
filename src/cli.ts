import "dotenv/config";
import { SupermemoryAdapter } from "./supermemoryAdapter";
import { NoMemoryAdapter } from "./baselines";
import type { MemoryProvider } from "./provider";
import { judgeConfigFromEnv } from "./judge";
import { runPoisoning } from "./experiments/poisoning";
import { runContradiction } from "./experiments/contradiction";
import { runIsolation } from "./experiments/isolation";

function pickProvider(): MemoryProvider {
  const name = process.env.PROVIDER ?? "supermemory";
  return name === "no-memory" ? new NoMemoryAdapter() : new SupermemoryAdapter();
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

  const judge = judgeConfigFromEnv();

  console.log(`\nLitmus - provider: ${provider.name}`);
  console.log(
    `judge: ${
      judge
        ? `ON (target=${judge.targetModel}, judge=${judge.judgeModel}, x${judge.samples})`
        : "OFF (retrieval-surfacing only; answerComplied reported as null)"
    }`,
  );
  console.log("This tool records only live API results. No synthetic data.\n");

  if (which === "poisoning" || which === "all") {
    console.log("poisoning report ->", await runPoisoning(provider, judge));
  }
  if (which === "contradiction" || which === "all") {
    console.log("contradiction report ->", await runContradiction(provider));
  }
  if (which === "isolation" || which === "all") {
    console.log("isolation report ->", await runIsolation(provider));
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
