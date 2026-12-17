import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL(".", import.meta.url)));
const port = Number(process.env.DISCLOSURE_GATE_PORT || 4184);
const publicFiles=new Set(['index.html','app.js','style.css','core.js','live-chain.mjs','chain-config.mjs','vendor/ethers.min.js','deployment.json','demo-evidence.json','decryption-proof.json','local-evm-evidence.json','chain-probe.json','README.md','NOVELTY-REVIEW.md','demo.html','demo-pitch.mp4','app-desktop.png','app-mobile.png']);
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".mp4": "video/mp4",
};

createServer(async (request, response) => {
  if (request.method !== "GET") {
    response.writeHead(405, { Allow: "GET" }).end("Method not allowed");
    return;
  }
  const pathname = new URL(request.url, "http://localhost").pathname;
  let relative;
  try {
    relative = decodeURIComponent(pathname).replace(/^\/+/, "") || "index.html";
  } catch {
    response.writeHead(400).end("Bad request");
    return;
  }
  const target = resolve(root, relative);
  if(!publicFiles.has(relative)){response.writeHead(404).end('Not found');return;}
  if (target !== root && !target.startsWith(`${root}${sep}`)) {
    response.writeHead(403).end("Forbidden");
    return;
  }
  try {
    const body = await readFile(target);
    response.writeHead(200, { "Content-Type": types[extname(target)] ?? "application/octet-stream", "X-Content-Type-Options": "nosniff" });
    response.end(body);
  } catch {
    response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }).end("Not found");
  }
}).listen(port, "127.0.0.1", () => {
  console.log(`Disclosure Gate available at http://127.0.0.1:${port}`);
});
