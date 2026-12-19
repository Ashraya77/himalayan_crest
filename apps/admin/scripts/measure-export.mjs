import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

const root = fileURLToPath(new URL("../out", import.meta.url));
const index = await readFile(join(root, "index.html"), "utf8");
const assets = await readdir(join(root, "_next", "static"), {
  recursive: true,
});
const scripts = assets.filter((file) => file.endsWith(".js"));
const initial = new Set(
  Array.from(
    index.matchAll(/(?:src|href)="\/_next\/static\/([^"]+\.js)"/g),
    ([, asset]) => asset,
  ),
);
for (const file of initial) {
  if (!scripts.includes(file))
    throw new Error("Missing script referenced in index.html: " + file);
}
if (!initial.size) throw new Error("No initial scripts found.");
const entries = await Promise.all(
  scripts.map(async (asset) => {
    const bytes = await readFile(join(root, "_next", "static", asset));
    return { asset, raw: bytes.length, gzip: gzipSync(bytes).length };
  }),
);
function total(files) {
  return {
    files: files.length,
    raw: files.reduce((sum, file) => sum + file.raw, 0),
    gzip: files.reduce((sum, file) => sum + file.gzip, 0),
  };
}
console.log(
  JSON.stringify(
    {
      initial: total(entries.filter(({ asset }) => initial.has(asset))),
      all: total(entries),
      largestDeferred: entries
        .filter(({ asset }) => !initial.has(asset))
        .sort((a, b) => b.gzip - a.gzip)
        .slice(0, 5),
    },
    null,
    2,
  ),
);
