// Guards the manifest against the SDK the addon is built with. The host's own
// install-time scan fills `isDetected`; nothing in this repo did, so a call
// added to the source without a manifest entry would only fail at runtime.
// This test is that scan, run in CI instead.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  BASELINE_PERMISSION_CATEGORIES,
  HOST_DEPENDENCIES,
  PERMISSION_CATEGORIES,
} from "@wealthfolio/addon-sdk";

const root = join(__dirname, "..");
const manifest = JSON.parse(readFileSync(join(root, "manifest.json"), "utf8"));
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? sourceFiles(p) : /\.(ts|tsx)$/.test(name) ? [p] : [];
  });
}

const cmp = (a: string, b: string) => {
  const pa = a.split(".").map(Number);
  const pb = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) - (pb[i] ?? 0);
  return 0;
};

describe("manifest vs SDK", () => {
  it("targets the installed SDK version and requires a host that has it", () => {
    const installed = JSON.parse(
      readFileSync(join(root, "node_modules/@wealthfolio/addon-sdk/package.json"), "utf8"),
    ).version as string;
    expect(manifest.sdkVersion).toBe(installed);
    expect(pkg.dependencies["@wealthfolio/addon-sdk"]).toBe(`^${installed}`);
    expect(manifest.minWealthfolioVersion).toBeTruthy();
    expect(cmp(manifest.minWealthfolioVersion, installed)).toBeLessThanOrEqual(0);
  });

  it("declares host dependencies that match what the host provides", () => {
    for (const [name, range] of Object.entries<string>(manifest.hostDependencies)) {
      expect(range, name).toBe((HOST_DEPENDENCIES as Record<string, string>)[name]);
    }
  });

  it("only declares functions that exist in the SDK permission catalogue", () => {
    for (const perm of manifest.permissions) {
      if ((BASELINE_PERMISSION_CATEGORIES as readonly string[]).includes(perm.category)) continue;
      const cat = PERMISSION_CATEGORIES.find((c) => c.id === perm.category);
      expect(cat, `unknown category ${perm.category}`).toBeTruthy();
      for (const fn of perm.functions) {
        expect(cat!.functions, `${perm.category}.${fn.name}`).toContain(fn.name);
        expect(fn.isDeclared).toBe(true);
      }
    }
  });

  it("declares every non-baseline host API call found in the source", () => {
    const declared = new Set<string>();
    for (const perm of manifest.permissions)
      for (const fn of perm.functions) declared.add(`${perm.category}.${fn.name}`);

    const used = new Set<string>();
    const re = /\bapi\??\.(\w+)\??\.(\w+)\s*(?:\(|\?\.\()/g;
    for (const file of sourceFiles(join(root, "src"))) {
      const text = readFileSync(file, "utf8");
      for (const m of text.matchAll(re)) used.add(`${m[1]}.${m[2]}`);
      // Calls hidden behind an alias (const secrets = getContext().api.secrets)
      for (const m of text.matchAll(/\.api\.(secrets|files|settings|accounts|activities|portfolio)\b/g))
        used.add(`${m[1]}.*`);
    }

    const missing: string[] = [];
    for (const call of used) {
      const [ns, fn] = call.split(".");
      if ((BASELINE_PERMISSION_CATEGORIES as readonly string[]).includes(ns)) continue;
      if (["navigation", "events"].includes(ns) && !PERMISSION_CATEGORIES.some((c) => c.id === ns)) continue;
      if (fn === "*") {
        if (![...declared].some((d) => d.startsWith(`${ns}.`))) missing.push(call);
      } else if (!declared.has(call)) missing.push(call);
    }
    expect(missing).toEqual([]);
  });
});
