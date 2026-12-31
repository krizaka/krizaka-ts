import { defineConfig } from "tsup";

export default defineConfig({
  entry: { arrival: "src/arrival.ts", index: "src/index.ts", schema: "src/schema.ts" },
  format: ["esm"],
  dts: true,
  sourcemap: true,
  clean: false,
  target: "es2022",
});
