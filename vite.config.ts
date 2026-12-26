import { defineConfig } from "vite";
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
export default defineConfig({
  base: "./",
  plugins: [
    {
      name: "offline-shell",
      apply: "build",
      closeBundle() {
        const files = readdirSync("dist", {
          recursive: true,
          withFileTypes: true,
        })
          .filter((f) => f.isFile())
          .map((f) => f.parentPath.slice(4) + "/" + f.name)
          .map((f) => "." + f);
        const hash = createHash("sha256");
        for (const file of files) hash.update(readFileSync("dist/" + file));
        const sw = readFileSync("src/sw.js", "utf8");
        writeFileSync(
          "dist/sw.js",
          "const files=" +
            JSON.stringify(files) +
            ';const cacheName="pace-' +
            hash.update(sw).digest("hex").slice(0, 12) +
            '";\n' +
            sw,
        );
      },
    },
  ],
  build: {
    rollupOptions: {
      output: { manualChunks: { charts: ["recharts"], maps: ["leaflet"] } },
    },
  },
});
