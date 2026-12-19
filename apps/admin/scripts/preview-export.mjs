import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const { values } = parseArgs({
  options: { port: { type: "string", default: "3001" } },
});
const port = Number(values.port);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("Choose a port between 1 and 65535.");
}
const root = fileURLToPath(new URL("../out", import.meta.url));
const index = await readFile(resolve(root, "index.html"));
const missing = await readFile(resolve(root, "404.html"));
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".json": "application/json",
  ".ico": "image/x-icon",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
};

createServer(async (request, response) => {
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405, { Allow: "GET, HEAD" }).end();
    return;
  }
  let body = missing;
  let type = types[".html"];
  let status = 404;
  try {
    const path = decodeURIComponent(
      new URL(request.url, "http://localhost").pathname,
    );
    const file = resolve(root, "." + path);
    if (path === "/") {
      body = index;
      status = 200;
    } else if (
      file.startsWith(root + sep) &&
      !path.split("/").some((part) => part.startsWith("."))
    ) {
      body = await readFile(file);
      type = types[extname(file)] ?? "application/octet-stream";
      status = 200;
    }
  } catch {
    // Missing or invalid paths return the exported 404.
  }
  response.writeHead(status, { "Content-Type": type });
  response.end(request.method === "HEAD" ? undefined : body);
}).listen(port, "127.0.0.1", () => {
  console.log(`Admin export preview on http://localhost:${port}`);
});
