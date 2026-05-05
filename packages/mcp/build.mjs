import { build } from "esbuild";
import { chmodSync } from "node:fs";

await build({
  entryPoints: ["src/index.ts"],
  outfile: "dist/index.js",
  bundle: true,
  platform: "node",
  target: "node18",
  format: "cjs",
  minify: false,
  sourcemap: false,
  banner: { js: "#!/usr/bin/env node" },
  // bundle every dep into the single file so installs are deps-free
  external: [],
  logLevel: "info",
});

chmodSync("dist/index.js", 0o755);
