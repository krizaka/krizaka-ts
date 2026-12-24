import { defineConfig } from "tsup";

/** ESM + types: the library and its test helpers (`@krizaka/db/testing`) and the `krizaka-migrations` bin's check. */
export default defineConfig({
  entry: { index: "src/index.ts", testing: "src/testing.ts", "sequence-cli": "src/sequence-cli.ts" },
  format: ["esm"],
  dts: true,
  sourcemap: true,
  clean: false,
  target: "es2022",
});
