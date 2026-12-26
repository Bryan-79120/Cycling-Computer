import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve } from "node:path";
const types = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".png": "image/png",
  ".webp": "image/webp",
  ".webmanifest": "application/manifest+json",
};
let unavailable = false;
createServer(async (req, res) => {
  if (req.url === "/disconnect") {
    unavailable = true;
    return res.end();
  }
  if (req.url.startsWith("/offline/") && unavailable)
    return res.writeHead(503).end();

  const path = resolve(
    "dist",
    req.url.replace(/^\/(?:Cycling-Computer|offline)\//, "") || "index.html",
  );
  if (!path.startsWith(resolve("dist") + "/")) return res.writeHead(404).end();
  try {
    const data = await readFile(path);
    res
      .writeHead(200, {
        "Content-Type": types[extname(path)] || "application/octet-stream",
      })
      .end(data);
  } catch {
    res.writeHead(404).end();
  }
}).listen(4173, "127.0.0.1");
