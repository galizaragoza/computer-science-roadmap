#!/usr/bin/env node
/**
 * Comprueba los enlaces de los recursos de nodos/*.md.
 * Ejecutar desde cualquier sitio: node website/check-links.js
 *
 * Solo fallan los enlaces rotos con certeza (404/410). El resto de respuestas
 * (403, 503, timeouts) suele ser bloqueo a bots: se avisa para revisarlo a mano.
 */
const fs = require("fs");
const path = require("path");
const { parseMarkdown } = require("./build.js");

const NODOS = path.resolve(__dirname, "..", "nodos");
const CONCURRENCY = 16;
const TIMEOUT_MS = 15000;

async function check(url) {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (X11; Linux x86_64)" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    await res.body?.cancel();
    return res.status;
  } catch (err) {
    return err.cause?.code || err.name;
  }
}

async function main() {
  const filesByUrl = new Map();
  for (const file of fs.readdirSync(NODOS).filter((f) => f.endsWith(".md"))) {
    for (const r of parseMarkdown(fs.readFileSync(path.join(NODOS, file), "utf8")).resources) {
      if (!filesByUrl.has(r.url)) filesByUrl.set(r.url, []);
      filesByUrl.get(r.url).push(file);
    }
  }

  const pending = [...filesByUrl.keys()];
  let broken = 0;
  async function worker() {
    while (pending.length) {
      const url = pending.pop();
      const status = await check(url);
      if (status >= 200 && status < 300) continue;
      const dead = status === 404 || status === 410;
      if (dead) broken++;
      console.log(`${dead ? "✗ roto" : "? revisar"} [${status}] ${url} (${filesByUrl.get(url).join(", ")})`);
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));

  console.log(`\n${filesByUrl.size} enlaces, ${broken} rotos`);
  process.exitCode = broken ? 1 : 0;
}

main();
