import { defineConfig } from "tsup";

/** ESM + types. Three entries: the guide, the link a browser file imports alone, the check a product's test runs. */
export default defineConfig({
  entry: { index: "src/index.ts", link: "src/link.ts", check: "src/check.ts" },
  format: ["esm"],
  dts: true,
  sourcemap: true,
  clean: false,
  target: "es2022",
});
