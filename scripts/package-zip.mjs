// Builds the addon and packages it as a zip for Wealthfolio's
// Settings -> Addons -> Install Addon.
//
// Output: releases/bills-and-subscriptions-v<version>.zip, laid out as the host
// expects (see docs/addons/addon-architecture.md "File Structure"):
//   manifest.json            (verbatim copy of the repo manifest)
//   dist/addon.js            (Tailwind CSS inlined, see below)
//   dist/addon.js.map
//
// Works on Linux/macOS (needs the `zip` CLI) and on Windows (PowerShell).
//
// Usage: npm run package   (type-check + tests + build are run first)

import { execFileSync, execSync } from "child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync, copyFileSync } from "fs";
import { dirname, join } from "path";
import { fileURLToPath } from "url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DIST = join(ROOT, "dist");
const RELEASES = join(ROOT, "releases");
const ADDON_ID = "bills-and-subscriptions";

const manifestRaw = readFileSync(join(ROOT, "manifest.json"), "utf-8");
const manifest = JSON.parse(manifestRaw);
const ZIP_PATH = join(RELEASES, `${ADDON_ID}-v${manifest.version}.zip`);

console.log("Building...");
execSync("npm run build", { stdio: "inherit", cwd: ROOT });

// Wealthfolio loads the one JS entry, so the generated CSS is injected from
// addon.js. :root/:host blocks (custom properties) stay global; everything else
// is wrapped in @scope so it cannot restyle the host UI.
let addonJs = readFileSync(join(DIST, "addon.js"), "utf-8");
const cssPath = join(DIST, `${ADDON_ID}.css`);
if (existsSync(cssPath)) {
  const css = readFileSync(cssPath, "utf-8");
  const rootBlockRe = /(?::root|:host)(?:\s*,\s*(?::root|:host))*\s*\{[^}]*\}/g;
  const globalCss = (css.match(rootBlockRe) ?? []).join("\n");
  const scoped = `${globalCss}\n@scope (.${ADDON_ID}-root) {\n${css.replace(rootBlockRe, "")}\n}`;
  addonJs =
    `(function(){var s=document.createElement('style');s.textContent=${JSON.stringify(scoped)};document.head.appendChild(s);})();\n` +
    addonJs;
}

const STAGING = join(ROOT, ".staging");
rmSync(STAGING, { recursive: true, force: true });
mkdirSync(join(STAGING, "dist"), { recursive: true });
writeFileSync(join(STAGING, "manifest.json"), manifestRaw);
writeFileSync(join(STAGING, "dist", "addon.js"), addonJs);
if (existsSync(join(DIST, "addon.js.map"))) {
  copyFileSync(join(DIST, "addon.js.map"), join(STAGING, "dist", "addon.js.map"));
}

mkdirSync(RELEASES, { recursive: true });
rmSync(ZIP_PATH, { force: true });

console.log("Zipping...");
if (process.platform === "win32") {
  execFileSync(
    "powershell",
    ["-Command", `Compress-Archive -Path '${STAGING}\\*' -DestinationPath '${ZIP_PATH}'`],
    { stdio: "inherit" },
  );
} else {
  execFileSync("zip", ["-r", "-q", ZIP_PATH, "manifest.json", "dist"], { stdio: "inherit", cwd: STAGING });
}
rmSync(STAGING, { recursive: true, force: true });

console.log(`Created releases/${ADDON_ID}-v${manifest.version}.zip`);
