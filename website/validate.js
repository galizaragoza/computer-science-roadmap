#!/usr/bin/env node
/**
 * Valida roadmap.canvas + nodos/*.md. Sale con código 1 si hay errores.
 * Ejecutar desde cualquier sitio: node website/validate.js
 *
 * Los tags de nodo permitidos se leen de las tablas de README.md: para usar un
 * tag nuevo, hay que documentarlo ahí (y en CLAUDE.md, que debe coincidir).
 */
const fs = require("fs");
const path = require("path");
const { parseMarkdown } = require("./build.js");

const ROOT = path.resolve(__dirname, "..");
const VAULT_PREFIX = "Camara/Contenido/cs-roadmap/nodos/";
const RESOURCE_KINDS = new Set([
  "YouTube", "Paper", "Libro", "Curso", "Herramienta", "Artículo",
]);
// "Root" marca la raíz visual en la web; no es un tag de contenido.
const INTERNAL_TAGS = new Set(["Root"]);

/** Tags de las filas de tabla con formato: | **Categoría** | `#tag` `#tag` | */
function documentedTags(markdown) {
  const tags = new Set();
  for (const line of markdown.split(/\r?\n/)) {
    if (!/^\|\s*\*\*/.test(line)) continue;
    for (const m of line.matchAll(/`#([\p{L}\d_-]+)`/gu)) tags.add(m[1]);
  }
  return tags;
}

/** Devuelve los ciclos encontrados, cada uno como lista de ids [a, b, …, a]. */
function findCycles(ids, edges) {
  const children = new Map(ids.map((id) => [id, []]));
  for (const e of edges) {
    if (children.has(e.fromNode) && children.has(e.toNode)) {
      children.get(e.fromNode).push(e.toNode);
    }
  }
  const state = new Map(); // 1 = en la rama actual, 2 = terminado
  const cycles = [];
  const trail = [];
  function visit(id) {
    state.set(id, 1);
    trail.push(id);
    for (const child of children.get(id)) {
      if (state.get(child) === 1) {
        cycles.push([...trail.slice(trail.indexOf(child)), child]);
      } else if (!state.has(child)) {
        visit(child);
      }
    }
    trail.pop();
    state.set(id, 2);
  }
  for (const id of ids) if (!state.has(id)) visit(id);
  return cycles;
}

function duplicates(values) {
  const seen = new Set();
  const repeated = new Set();
  for (const v of values) (seen.has(v) ? repeated : seen).add(v);
  return [...repeated];
}

function validateGraph(canvas, mdFiles) {
  const errors = [];
  const nodes = canvas.nodes.filter((n) => n.type === "file");
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const name = (id) => (byId.has(id) ? path.posix.basename(byId.get(id).file) : id);
  const onDisk = new Set(mdFiles);
  const inCanvas = new Set(nodes.map((n) => path.posix.basename(n.file)));

  for (const id of duplicates(canvas.nodes.map((n) => n.id))) {
    errors.push(`canvas: id de nodo repetido: ${id}`);
  }
  for (const file of duplicates(nodes.map((n) => n.file))) {
    errors.push(`canvas: nodo repetido: ${file}`);
  }
  for (const n of nodes) {
    const file = path.posix.basename(n.file);
    if (n.file !== VAULT_PREFIX + file) {
      errors.push(`canvas: ruta incorrecta: ${n.file} (se esperaba ${VAULT_PREFIX}${file})`);
    }
    if (!onDisk.has(file)) errors.push(`canvas: no existe nodos/${file}`);
  }
  for (const file of mdFiles) {
    if (!inCanvas.has(file)) errors.push(`nodos/${file}: no está en roadmap.canvas`);
  }

  for (const id of duplicates(canvas.edges.map((e) => e.id))) {
    errors.push(`canvas: id de arista repetido: ${id}`);
  }
  for (const pair of duplicates(canvas.edges.map((e) => `${name(e.fromNode)} → ${name(e.toNode)}`))) {
    errors.push(`canvas: arista repetida: ${pair}`);
  }
  const connected = new Set();
  for (const e of canvas.edges) {
    for (const end of [e.fromNode, e.toNode]) {
      if (!byId.has(end)) errors.push(`canvas: la arista ${e.id} apunta a un nodo inexistente: ${end}`);
      connected.add(end);
    }
  }
  for (const n of nodes) {
    if (!connected.has(n.id)) errors.push(`canvas: nodo sin conectar: ${name(n.id)}`);
  }
  for (const cycle of findCycles([...byId.keys()], canvas.edges)) {
    errors.push(`canvas: ciclo de prerrequisitos: ${cycle.map(name).join(" → ")}`);
  }
  return errors;
}

function validateNode(file, content, allowedTags) {
  const errors = [];
  const { title, tags, description, resources } = parseMarkdown(content);
  const fail = (msg) => errors.push(`nodos/${file}: ${msg}`);

  if (!title) fail("falta el título");
  if (!tags.length) fail("falta al menos un tag");
  if (!description) fail("falta la justificación");
  for (const t of tags) {
    if (!allowedTags.has(t) && !INTERNAL_TAGS.has(t)) fail(`tag no documentado en README.md: #${t}`);
  }
  for (const r of resources) {
    if (!RESOURCE_KINDS.has(r.kind)) fail(`tipo de recurso ausente o no válido en "${r.text}"`);
    if (!/^https?:\/\/[^\s]+$/.test(r.url)) fail(`URL no válida en "${r.text}": ${r.url}`);
  }
  // Un enlace que el parser no reconoce como recurso desaparecería de la lista en la web.
  const links = (content.match(/\]\(/g) || []).length;
  if (links !== resources.length) {
    fail(`${links} enlaces, pero solo ${resources.length} con formato "[Nombre](url) #Tipo" en su propia línea`);
  }
  return errors;
}

function main() {
  const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
  const canvas = JSON.parse(read("roadmap.canvas"));
  const mdFiles = fs.readdirSync(path.join(ROOT, "nodos")).filter((f) => f.endsWith(".md"));
  const allowedTags = documentedTags(read("README.md"));
  const claudeTags = documentedTags(read("CLAUDE.md"));

  const errors = validateGraph(canvas, mdFiles);
  for (const t of allowedTags) if (!claudeTags.has(t)) errors.push(`CLAUDE.md: falta el tag #${t} (está en README.md)`);
  for (const t of claudeTags) if (!allowedTags.has(t)) errors.push(`README.md: falta el tag #${t} (está en CLAUDE.md)`);
  for (const file of mdFiles) errors.push(...validateNode(file, read(`nodos/${file}`), allowedTags));

  if (errors.length) {
    for (const e of errors) console.error(`✗ ${e}`);
    console.error(`\n${errors.length} errores`);
    process.exit(1);
  }
  console.log(`✓ ${mdFiles.length} nodos y ${canvas.edges.length} aristas válidos`);
}

if (require.main === module) main();

module.exports = { documentedTags, findCycles, validateGraph, validateNode };
