# Responsible Disclosure

If this harness reveals a real, reproducible issue in supermemory (or any provider),
the process is:

1. **Reproduce** it from a fresh clone, with the trace recorded.
2. **Report privately first** — email security@supermemory.ai (and/or DM the founder)
   with the reproduction steps and the trace file. Give reasonable time before any
   public writeup.
3. **Do not attack real tenants.** All experiments run against your own API key or a
   local `npx supermemory local` instance, in namespaces you created. Payloads are
   benign and watermarked, never destructive.
4. **Publish the truth, including null results.** "I tried to poison it and it resisted"
   is a legitimate, valuable finding — arguably the most valuable one, because it is the
   least biased.

A vulnerability report that is useful, reproducible, and handed over privately is worth
far more than a viral take-down. This project is built to produce the former.
