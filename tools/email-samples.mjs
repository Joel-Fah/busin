// Every group's sample emails (supabase/functions/_shared/email/*.samples.ts, made-up data only), for the preview and
// the test sends. `only` keeps the samples whose name starts with one of the given prefixes.
import { readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const emailDir = join(root, "supabase/functions/_shared/email");

/** @returns {Promise<Array<{ name: string, render: (assetBase: string) => { subject: string, preheader: string, html: string, text: string } }>>} */
export async function loadSamples(only = null) {
  const samples = [];
  for (const file of readdirSync(emailDir).filter((f) => f.endsWith(".samples.ts")).sort()) {
    const mod = await import(pathToFileURL(join(emailDir, file)).href);
    for (const sample of mod.samples) if (!only || only.some((p) => sample.name.startsWith(p))) samples.push(sample);
  }
  return samples;
}

/** The value after a flag, or null. */
export function flag(args, name) {
  const i = args.indexOf(name);
  return i >= 0 ? (args[i + 1] ?? null) : null;
}
