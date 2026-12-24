#!/usr/bin/env node
/**
 * Parsea roadmap.canvas + nodos/*.md → data.json
 * Ejecutar desde la raíz del proyecto: node website/build.js
 */
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const CANVAS = path.join(ROOT, "roadmap.canvas");
const NODOS = path.join(ROOT, "nodos");
const TESIS_FILE = path.join(ROOT, "tesis.md");
const OUT = path.join(__dirname, "data.json");

function parseHeader(line) {
  const stripped = line.replace(/^#\s*/, "");
  const parts = stripped.split(/\s+#/);
  return {
    title: parts[0].trim(),
    tags: parts.slice(1).map((t) => t.trim()).filter(Boolean),
  };
}

const LINK_RE = /^(?:#{2,4}\s+)?\[([^\]]+)\]\(([^)]+)\)\s*(?:#([\p{L}\d_-]+))?\s*$/u;

function parseMarkdown(content) {
  const lines = content.split(/\r?\n/);
  let title = "";
  let tags = [];
  const descLines = [];
  const resources = [];

  let i = 0;
  while (i < lines.length && !lines[i].startsWith("#")) i++;
  if (i < lines.length) {
    const h = parseHeader(lines[i]);
    title = h.title;
    tags = h.tags;
    i++;
  }

  let currentResource = null;
  for (; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();
    const m = trimmed.match(LINK_RE);
    if (m) {
      if (currentResource) resources.push(currentResource);
      currentResource = {
        text: m[1],
        url: m[2],
        kind: m[3] || "Recurso",
        description: "",
      };
      continue;
    }
    if (currentResource) {
      if (trimmed === "") {
        if (currentResource.description) {
          resources.push(currentResource);
          currentResource = null;
        }
      } else {
        currentResource.description +=
          (currentResource.description ? " " : "") + trimmed;
      }
    } else {
      if (trimmed.startsWith("*Pendiente")) continue;
      descLines.push(line);
    }
  }
  if (currentResource) resources.push(currentResource);

  const description = descLines.join("\n").trim();
  return { title, tags, description, resources };
}

function vaultRelToFile(vaultPath) {
  // canvas usa rutas tipo "Camara/Contenido/cs-roadmap/nodos/foo.md"
  // queremos el basename
  return path.basename(vaultPath);
}

function main() {
  const canvas = JSON.parse(fs.readFileSync(CANVAS, "utf8"));
  // La tesis se sirve solo en el modal (no es un nodo del grafo).
  let tesis = fs.existsSync(TESIS_FILE) ? fs.readFileSync(TESIS_FILE, "utf8") : "";
  const nodes = [];

  for (const n of canvas.nodes) {
    if (n.type === "text") {
      tesis = n.text;
      continue;
    }
    if (n.type !== "file") continue;
    const filename = vaultRelToFile(n.file);
    const filePath = path.join(NODOS, filename);
    let parsed = { title: filename, tags: [], description: "", resources: [] };
    if (fs.existsSync(filePath)) {
      const content = fs.readFileSync(filePath, "utf8");
      parsed = parseMarkdown(content);
    } else {
      console.warn(`[warn] no existe: ${filePath}`);
    }
    nodes.push({
      id: n.id,
      x: n.x,
      y: n.y,
      w: n.width,
      h: n.height,
      file: filename,
      ...parsed,
    });
  }

  const edges = canvas.edges.map((e) => ({
    id: e.id,
    from: e.fromNode,
    to: e.toNode,
    fromSide: e.fromSide,
    toSide: e.toSide,
  }));

  // recoger todos los tags únicos
  const tagSet = new Set();
  for (const n of nodes) for (const t of n.tags) tagSet.add(t);

  const out = {
    tesis,
    nodes,
    edges,
    tags: [...tagSet].sort(),
  };
  fs.writeFileSync(OUT, JSON.stringify(out, null, 2));
  console.log(
    `✓ ${nodes.length} nodos, ${edges.length} aristas, ${tagSet.size} tags → ${OUT}`
  );
}

if (require.main === module) main();

module.exports = { parseMarkdown };
