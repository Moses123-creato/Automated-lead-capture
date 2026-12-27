import { build } from "esbuild";
import path from "node:path";
import { fileURLToPath } from "node:url";

const webRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const entry = path.join(webRoot, "src", "sw", "public-sw.ts");
const outfile = path.join(webRoot, "public", "f", "sw.js");
const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

try {
  await build({
    absWorkingDir: webRoot,
    entryPoints: [entry],
    outfile,
    bundle: true,
    format: "iife",
    platform: "browser",
    target: "es2022",
    minify: false,
    minifySyntax: true,
    sourcemap: false,
    legalComments: "none",
    charset: "utf8",
    logLevel: "info",
    define: {
      "process.env.NEXT_PUBLIC_API_URL": JSON.stringify(apiUrl),
      "process.env.NODE_ENV": JSON.stringify("production"),
    },
  });
} catch (error) {
  console.error("Failed to build the public service worker:", error);
  process.exitCode = 1;
}
