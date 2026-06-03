/* cs-roadmap viewer — D3 zoom/pan + SVG nodes/edges + side panel + path coloring */
(async () => {
  const data = await fetch("data.json").then((r) => r.json());

  /* ---------------- paleta por path ---------------- */
  const PALETTE = {
    programacion: "#8b95ff",
    "software-architecture": "#a78bfa",
    "web-dev": "#38bdf8",
    "game-dev": "#fb923c",
    devops: "#c084fc",
    "data-science": "#34d399",
    "data-engineering": "#2dd4bf",
    "machine-learning": "#f472b6",
    ia: "#e879f9",
    ciberseguridad: "#f87171",
    redes: "#60a5fa",
    telecomunicaciones: "#22d3ee",
    "sistemas-operativos": "#818cf8",
    hardware: "#fbbf24",
    embedded: "#f59e0b",
    "ux-dev": "#fda4af",
    mobile: "#a3e635",
    matematicas: "#fde047",
    "computacion-cuantica": "#c4b5fd",
    "red-team": "#ef4444",
    "blue-team": "#3b82f6",
    "purple-team": "#a855f7",
    soc: "#2563eb",
    forense: "#f97316",
    "incident-response": "#fb923c",
    pentesting: "#dc2626",
    "social-engineering": "#fb7185",
    "seguridad-informacion": "#fca5a5",
    criptografia: "#facc15",
    sysadmin: "#4ade80",
    "vibe-coding": "#d946ef",
    hacking: "#e11d48",
    gobernanza: "#0d9488",
    cumplimiento: "#a16207",
    "proteccion-de-datos": "#7c3aed",
    docencia: "#db2777",
  };

  /* color principal de un nodo: el path más específico que tenga */
  const PRIORITY = [
    "red-team", "blue-team", "purple-team", "soc", "forense", "incident-response",
    "pentesting", "social-engineering", "proteccion-de-datos", "cumplimiento",
    "gobernanza", "docencia", "seguridad-informacion", "criptografia",
    "sysadmin", "telecomunicaciones", "vibe-coding", "data-engineering",
    "computacion-cuantica", "mobile", "ux-dev", "game-dev", "web-dev",
    "embedded", "hardware", "devops", "sistemas-operativos", "redes",
    "data-science", "machine-learning", "ia", "software-architecture",
    "matematicas", "ciberseguridad", "programacion",
  ];

  /* categorías del selector (ámbitos). color = tinte de categoría para tags sin color de path */
  const CATEGORIES = [
    { id: "esp", name: "Especialidades", color: "#8b95ff", tags: [
      "programacion", "software-architecture", "web-dev", "game-dev", "devops",
      "sistemas-operativos", "redes", "telecomunicaciones", "hardware", "embedded",
      "data-science", "data-engineering", "machine-learning", "ia",
      "computacion-cuantica", "ux-dev", "mobile", "sysadmin", "vibe-coding",
    ]},
    { id: "ciber", name: "Ciberseguridad", color: "#f87171", tags: [
      "ciberseguridad", "seguridad-informacion", "criptografia", "blue-team", "soc",
      "forense", "incident-response", "red-team", "pentesting", "social-engineering",
      "purple-team", "hacking",
    ]},
    { id: "grc", name: "Gobernanza y cumplimiento", color: "#0d9488", tags: [
      "gobernanza", "cumplimiento", "proteccion-de-datos", "docencia",
    ]},
    { id: "leng", name: "Lenguajes", color: "#93c5a8", tags: [
      "c", "cpp", "c-sharp", "rust", "golang", "java", "python", "javascript",
      "typescript", "bash", "sql",
    ]},
    { id: "concept", name: "Conceptos", color: "#a5b4fc", tags: [
      "fundamentos", "arquitectura", "low-level", "punteros", "memoria", "concurrencia",
      "algoritmos", "estructuras-de-datos", "compiladores", "patrones-de-diseno",
      "estadistica", "matematicas", "rest-api", "big-data",
    ]},
    { id: "tec", name: "Tecnologías", color: "#7dd3fc", tags: [
      "html", "css", "http", "protocolos", "tcp-ip", "nodejs", "react", "vue",
      "numpy", "pandas", "deep-learning", "redes-neuronales", "fpga", "arduino", "electronica",
    ]},
  ];

  const NEUTRAL = "#5b6478";

  /* color de un tag para chips: color de path si lo tiene, si no el de su categoría */
  const TAG_CAT_COLOR = {};
  for (const c of CATEGORIES) for (const t of c.tags) TAG_CAT_COLOR[t] = c.color;
  const tagColor = (t) => PALETTE[t] || TAG_CAT_COLOR[t] || NEUTRAL;

  function colorOf(node) {
    for (const t of PRIORITY) if (node.tags && node.tags.includes(t)) return PALETTE[t];
    return NEUTRAL;
  }

  const svg = d3.select("#canvas");
  const root = d3.select("#root");
  const edgesG = d3.select("#edges");
  const nodesG = d3.select("#nodes");

  /* espaciado: separa los nodos sin agrandar las cajas → más aire entre ramas */
  const SPREAD = 1.3;
  for (const n of data.nodes) { n.x *= SPREAD; n.y *= SPREAD; }

  /* de-solape: relajación de rectángulos (solo actúa sobre nodos que se pisan) */
  (function deOverlap() {
    const PAD = 56;
    const ns = data.nodes;
    for (let iter = 0; iter < 60; iter++) {
      let moved = false;
      for (let i = 0; i < ns.length; i++) {
        for (let j = i + 1; j < ns.length; j++) {
          const a = ns[i], b = ns[j];
          const ox = (a.x + a.w / 2) - (b.x + b.w / 2);
          const oy = (a.y + a.h / 2) - (b.y + b.h / 2);
          const ix = (a.w + b.w) / 2 + PAD - Math.abs(ox);
          const iy = (a.h + b.h) / 2 + PAD - Math.abs(oy);
          if (ix > 0 && iy > 0) {
            moved = true;
            if (ix <= iy) {                       // menos empuje en X → separar en X
              const s = ((ox === 0 ? (i < j ? -1 : 1) : (ox < 0 ? -1 : 1)) * ix) / 2;
              a.x += s; b.x -= s;
            } else {                              // separar en Y (preserva menos el nivel, último recurso)
              const s = ((oy === 0 ? (i < j ? -1 : 1) : (oy < 0 ? -1 : 1)) * iy) / 2;
              a.y += s; b.y -= s;
            }
          }
        }
      }
      if (!moved) break;
    }
  })();

  const byId = new Map();
  for (const n of data.nodes) { n._color = colorOf(n); byId.set(n.id, n); }

  const parentsOf = new Map();
  const childrenOf = new Map();
  for (const e of data.edges) {
    if (!parentsOf.has(e.to)) parentsOf.set(e.to, []);
    parentsOf.get(e.to).push(e.from);
    if (!childrenOf.has(e.from)) childrenOf.set(e.from, []);
    childrenOf.get(e.from).push(e.to);
  }

  /* profundidad topológica (BFS desde raíces) para ordenar la animación de entrada */
  const depth = new Map();
  const rootIds = data.nodes.filter((n) => !(parentsOf.get(n.id) || []).length).map((n) => n.id);
  const queue = [...rootIds];
  rootIds.forEach((id) => depth.set(id, 0));
  while (queue.length) {
    const id = queue.shift();
    const d = depth.get(id);
    for (const c of childrenOf.get(id) || []) {
      if (!depth.has(c) || depth.get(c) > d + 1) { depth.set(c, d + 1); queue.push(c); }
    }
  }
  const depthOf = (id) => depth.get(id) || 0;
  const STEP = 85; // ms por nivel de profundidad

  /* ---- edges ---- */
  function anchor(n, side) {
    const cx = n.x + n.w / 2, cy = n.y + n.h / 2;
    if (side === "top") return { x: cx, y: n.y };
    if (side === "bottom") return { x: cx, y: n.y + n.h };
    if (side === "left") return { x: n.x, y: cy };
    if (side === "right") return { x: n.x + n.w, y: cy };
    return { x: cx, y: cy };
  }
  /* elige los lados de conexión según la posición relativa → flechas con ángulos limpios */
  function sidesFor(a, b) {
    const ax = a.x + a.w / 2, ay = a.y + a.h / 2;
    const bx = b.x + b.w / 2, by = b.y + b.h / 2;
    const dx = bx - ax, dy = by - ay;
    if (Math.abs(dy) >= Math.abs(dx)) return dy >= 0 ? ["bottom", "top"] : ["top", "bottom"];
    return dx >= 0 ? ["right", "left"] : ["left", "right"];
  }
  function edgePath(edge) {
    const a = byId.get(edge.from), b = byId.get(edge.to);
    if (!a || !b) return "";
    const [fs, ts] = sidesFor(a, b);
    const p1 = anchor(a, fs), p2 = anchor(b, ts);
    if (fs === "bottom" || fs === "top") {
      const dy = p2.y - p1.y;
      const c = Math.max(40, Math.abs(dy) * 0.42);
      const c1y = fs === "bottom" ? p1.y + c : p1.y - c;
      const c2y = ts === "top" ? p2.y - c : p2.y + c;
      return `M ${p1.x} ${p1.y} C ${p1.x} ${c1y}, ${p2.x} ${c2y}, ${p2.x} ${p2.y}`;
    }
    const dx = p2.x - p1.x;
    const c = Math.max(40, Math.abs(dx) * 0.42);
    const c1x = fs === "right" ? p1.x + c : p1.x - c;
    const c2x = ts === "left" ? p2.x - c : p2.x + c;
    return `M ${p1.x} ${p1.y} C ${c1x} ${p1.y}, ${c2x} ${p2.y}, ${p2.x} ${p2.y}`;
  }

  const edgeSel = edgesG
    .selectAll("path.edge")
    .data(data.edges, (d) => d.id)
    .enter().append("path")
    .attr("class", "edge")
    .style("stroke", (d) => (byId.get(d.to) ? byId.get(d.to)._color : NEUTRAL))
    .attr("marker-end", "url(#arrow)")
    .attr("d", edgePath);

  /* ---- nodes ---- */
  const nodeSel = nodesG
    .selectAll("g.node")
    .data(data.nodes, (d) => d.id)
    .enter().append("g")
    .attr("class", (d) => "node" + (d.tags.includes("Root") ? " node--root" : ""))
    .attr("data-id", (d) => d.id)
    .attr("style", (d) => `--c:${d._color}`)
    .attr("transform", (d) => `translate(${d.x},${d.y})`)
    .on("click", (event, d) => { event.stopPropagation(); openPanel(d); setActive(d.id); })
    .on("mouseenter", (event, d) => hoverLineage(d.id))
    .on("mouseleave", () => { if (!selected.size) clearHover(); });

  nodeSel.append("rect").attr("class", "node__rect").attr("width", (d) => d.w).attr("height", (d) => d.h);
  nodeSel.append("rect").attr("class", "node__stripe").attr("x", 0).attr("y", 6).attr("width", 10).attr("height", (d) => d.h - 12);

  nodeSel.each(function (d) {
    const g = d3.select(this);
    const padX = 28, padY = 42, maxWidth = d.w - padX - 24;
    const titleLines = wrapText(d.title, 22, maxWidth);
    const titleText = g.append("text").attr("class", "node__title").attr("x", padX).attr("y", padY);
    titleLines.forEach((ln, i) => titleText.append("tspan").attr("x", padX).attr("dy", i === 0 ? 0 : 28).text(ln));
    const titleBlockH = titleLines.length * 28 + 14;
    const tagText = (d.tags || []).filter((t) => t !== "Root").map((t) => "#" + t).join("  ");
    if (tagText) g.append("text").attr("class", "node__tags").attr("x", padX).attr("y", padY + titleBlockH).text(tagText);
    g.append("text").attr("class", "node__hint").attr("x", padX).attr("y", d.h - 22).text("→ ver contenido");
  });

  function wrapText(text, fontSize, maxWidth) {
    const maxChars = Math.max(8, Math.floor(maxWidth / (fontSize * 0.55)));
    const words = text.split(/\s+/);
    const lines = [];
    let cur = "";
    for (const w of words) {
      if ((cur + " " + w).trim().length <= maxChars) cur = (cur + " " + w).trim();
      else { if (cur) lines.push(cur); cur = w; }
    }
    if (cur) lines.push(cur);
    return lines;
  }

  /* ---- animación de entrada: raíces → hojas (orden topológico) ---- */
  nodeSel.style("opacity", 0)
    .transition().delay((d) => depthOf(d.id) * STEP).duration(420)
    .style("opacity", 1)
    .on("end", function () { this.style.opacity = ""; });
  /* aristas: se "dibujan" desde el padre hacia el hijo (recorrido raíz → hoja) */
  edgeSel.each(function () { this._len = this.getTotalLength(); })
    .style("stroke-dasharray", function () { return this._len; })
    .style("stroke-dashoffset", function () { return this._len; })
    .transition().delay((d) => depthOf(d.to) * STEP + 130).duration(520)
    .style("stroke-dashoffset", 0)
    .on("end", function () { this.style.strokeDasharray = ""; this.style.strokeDashoffset = ""; });

  /* ---- zoom/pan ---- */
  const zoom = d3.zoom().scaleExtent([0.04, 2.5]).on("zoom", (e) => root.attr("transform", e.transform));
  svg.call(zoom);
  svg.on("click", () => { closePanel(); clearActive(); });

  function fitView() {
    const minX = Math.min(...data.nodes.map((n) => n.x)) - 200;
    const minY = Math.min(...data.nodes.map((n) => n.y)) - 200;
    const maxX = Math.max(...data.nodes.map((n) => n.x + n.w)) + 200;
    const maxY = Math.max(...data.nodes.map((n) => n.y + n.h)) + 200;
    const w = maxX - minX, h = maxY - minY;
    const rect = svg.node().getBoundingClientRect();
    const k = Math.min(rect.width / w, rect.height / h) * 0.9;
    const tx = rect.width / 2 - ((minX + maxX) / 2) * k;
    const ty = rect.height / 2 - ((minY + maxY) / 2) * k;
    svg.transition().duration(600).call(zoom.transform, d3.zoomIdentity.translate(tx, ty).scale(k));
  }
  fitView();
  window.addEventListener("resize", fitView);

  /* ---- panel ---- */
  const panel = document.getElementById("panel");
  const panelTitle = document.getElementById("panel-title");
  const panelTags = document.getElementById("panel-tags");
  const panelDesc = document.getElementById("panel-description");
  const panelResources = document.getElementById("panel-resources");
  const panelResourcesTitle = document.getElementById("panel-resources-title");
  const panelNext = document.getElementById("panel-next");
  const panelAccent = document.getElementById("panel-accent");
  let currentNode = null;
  document.getElementById("panel-close").addEventListener("click", () => { closePanel(); clearActive(); });

  function openPanel(n) {
    currentNode = n;
    panelAccent.style.background = n._color;
    panelTitle.textContent = n.title;
    renderPanelTags();
    panelDesc.textContent = n.description || "Sin descripción.";
    if (n.resources && n.resources.length) {
      panelResourcesTitle.style.display = "";
      panelResources.innerHTML = n.resources.map((r) => `
        <li class="resource">
          <div class="resource__head">
            <a class="resource__title" href="${escapeAttr(r.url)}" target="_blank" rel="noopener">${escapeHtml(r.text)}</a>
            <span class="resource__kind">${escapeHtml(r.kind)}</span>
          </div>
          ${r.description ? `<div class="resource__desc">${escapeHtml(r.description)}</div>` : ""}
        </li>`).join("");
    } else {
      panelResourcesTitle.style.display = "none";
      panelResources.innerHTML = `<li class="resources-empty">Pendiente de recursos.</li>`;
    }
    renderPanelNext(n);
    panel.setAttribute("data-open", "true");
    panel.setAttribute("aria-hidden", "false");
  }

  /* menú "siguiente nodo": hijos del nodo actual → navegar a ellos */
  function renderPanelNext(n) {
    const kids = (childrenOf.get(n.id) || [])
      .map((id) => byId.get(id))
      .filter(Boolean)
      .sort((a, b) => a.title.localeCompare(b.title, "es"));
    if (!kids.length) {
      panelNext.innerHTML = `<li class="next-empty">Nodo final: sin continuación en el roadmap.</li>`;
      return;
    }
    panelNext.innerHTML = kids.map((k) => `
      <li>
        <button class="next-item" data-id="${escapeAttr(k.id)}" style="--c:${k._color}" title="Ir a ${escapeAttr(k.title)}">
          <span class="next-item__dot"></span>
          <span class="next-item__title">${escapeHtml(k.title)}</span>
          <span class="next-item__arrow" aria-hidden="true">→</span>
        </button>
      </li>`).join("");
  }
  panelNext.addEventListener("click", (e) => {
    const btn = e.target.closest(".next-item");
    if (!btn) return;
    const n = byId.get(btn.dataset.id);
    if (!n) return;
    openPanel(n);
    setActive(n.id);
    focusNode(n);
    panel.querySelector(".panel__body").scrollTop = 0;
  });

  /* centra la vista en un nodo manteniendo el zoom actual */
  function focusNode(n) {
    const rect = svg.node().getBoundingClientRect();
    const k = d3.zoomTransform(svg.node()).k;
    const cx = n.x + n.w / 2, cy = n.y + n.h / 2;
    const tx = rect.width / 2 - cx * k;
    const ty = rect.height / 2 - cy * k;
    svg.transition().duration(520).call(zoom.transform, d3.zoomIdentity.translate(tx, ty).scale(k));
  }
  /* tags del panel: clicables → togglean el filtro de ese tag */
  function renderPanelTags() {
    if (!currentNode) return;
    panelTags.innerHTML = (currentNode.tags || [])
      .filter((t) => t !== "Root")
      .map((t) => {
        const c = tagColor(t);
        const on = selected.has(t);
        return `<button class="tag tag--clickable${on ? " tag--on" : ""}" data-tag="${escapeAttr(t)}"
          style="--tc:${c}" title="Filtrar por #${escapeAttr(t)}">#${escapeHtml(t)}</button>`;
      }).join("");
  }
  panelTags.addEventListener("click", (e) => {
    const btn = e.target.closest(".tag--clickable");
    if (!btn) return;
    toggleTag(btn.dataset.tag);
  });
  function closePanel() { panel.setAttribute("data-open", "false"); panel.setAttribute("aria-hidden", "true"); }
  function setActive(id) { nodeSel.classed("node--active", (d) => d.id === id); }
  function clearActive() { nodeSel.classed("node--active", false); }

  /* ---------------- selección de tags ---------------- */
  const selected = new Set();

  function ancestorsClosure(seedIds) {
    const include = new Set(seedIds);
    const stack = [...seedIds];
    while (stack.length) {
      const id = stack.pop();
      for (const p of parentsOf.get(id) || []) if (!include.has(p)) { include.add(p); stack.push(p); }
    }
    return include;
  }

  function applySelection() {
    if (!selected.size) { clearHover(); return; }
    const seeds = data.nodes.filter((n) => n.tags.some((t) => selected.has(t))).map((n) => n.id);
    const include = ancestorsClosure(seeds);
    const seedSet = new Set(seeds);
    nodeSel
      .classed("node--dim", (d) => !include.has(d.id))
      .classed("node--seed", (d) => seedSet.has(d.id))
      .classed("node--hover", false).classed("node--faded", false);
    edgeSel
      .classed("edge--dim", (e) => !(include.has(e.from) && include.has(e.to)))
      .classed("edge--active", (e) => include.has(e.from) && include.has(e.to))
      .classed("edge--faded", false);
  }

  function hoverLineage(id) {
    if (selected.size) return;
    const include = ancestorsClosure([id]);
    nodeSel.classed("node--hover", (d) => include.has(d.id)).classed("node--faded", (d) => !include.has(d.id));
    edgeSel.classed("edge--active", (e) => include.has(e.from) && include.has(e.to))
      .classed("edge--faded", (e) => !(include.has(e.from) && include.has(e.to)));
  }
  function clearHover() {
    nodeSel.classed("node--hover", false).classed("node--faded", false).classed("node--dim", false).classed("node--seed", false);
    edgeSel.classed("edge--active", false).classed("edge--faded", false).classed("edge--dim", false);
  }

  /* toggle único usado por chips del menú, chips activos y tags del panel */
  function toggleTag(tag) {
    if (selected.has(tag)) selected.delete(tag); else selected.add(tag);
    syncFilterUI();
    applySelection();
    renderPanelTags();
  }
  function clearTags() {
    selected.clear();
    syncFilterUI();
    clearHover();
    renderPanelTags();
  }

  /* ---------------- menú selector categorizado ---------------- */
  const filterGroups = document.getElementById("filter-groups");
  const allTags = new Set(data.tags);
  for (const cat of CATEGORIES) {
    const present = cat.tags.filter((t) => allTags.has(t));
    if (!present.length) continue;
    const group = document.createElement("div");
    group.className = "fgroup";
    group.style.setProperty("--cat", cat.color);
    const head = document.createElement("div");
    head.className = "fgroup__head";
    head.innerHTML = `<span class="fgroup__dot"></span>${cat.name}<span class="fgroup__count">${present.length}</span>`;
    group.appendChild(head);
    const chips = document.createElement("div");
    chips.className = "fgroup__chips";
    for (const t of present) {
      const chip = document.createElement("button");
      chip.className = "chip";
      chip.dataset.tag = t;
      chip.style.setProperty("--c", tagColor(t));
      chip.setAttribute("role", "menuitemcheckbox");
      chip.setAttribute("aria-checked", "false");
      chip.innerHTML = `<span class="chip__dot"></span><span class="chip__label">${t}</span>`;
      chip.addEventListener("click", () => toggleTag(t));
      chips.appendChild(chip);
    }
    group.appendChild(chips);
    filterGroups.appendChild(group);
  }

  const filterBtn = document.getElementById("filter-btn");
  const filterMenu = document.getElementById("filter-menu");
  const filterCount = document.getElementById("filter-count");
  const filterClear = document.getElementById("filter-clear");
  const activeFilters = document.getElementById("active-filters");

  function syncFilterUI() {
    /* chips del menú */
    filterGroups.querySelectorAll(".chip").forEach((c) => {
      const on = selected.has(c.dataset.tag);
      c.classList.toggle("chip--on", on);
      c.setAttribute("aria-checked", on ? "true" : "false");
    });
    /* contador */
    filterCount.textContent = selected.size;
    filterCount.hidden = selected.size === 0;
    filterClear.disabled = selected.size === 0;
    /* chips activos flotantes */
    if (!selected.size) { activeFilters.hidden = true; activeFilters.innerHTML = ""; }
    else {
      activeFilters.hidden = false;
      activeFilters.innerHTML = [...selected].map((t) =>
        `<button class="afchip" data-tag="${escapeAttr(t)}" style="--c:${tagColor(t)}" title="Quitar #${escapeAttr(t)}">
          <span class="chip__dot"></span>#${escapeHtml(t)}<span class="afchip__x">×</span></button>`).join("");
    }
  }
  activeFilters.addEventListener("click", (e) => {
    const b = e.target.closest(".afchip");
    if (b) toggleTag(b.dataset.tag);
  });

  function openMenu() { filterMenu.hidden = false; filterBtn.setAttribute("aria-expanded", "true"); }
  function closeMenu() { filterMenu.hidden = true; filterBtn.setAttribute("aria-expanded", "false"); }
  filterBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    filterMenu.hidden ? openMenu() : closeMenu();
  });
  filterMenu.addEventListener("click", (e) => e.stopPropagation());
  document.addEventListener("click", () => { if (!filterMenu.hidden) closeMenu(); });
  filterClear.addEventListener("click", clearTags);

  document.getElementById("reset-view").addEventListener("click", fitView);

  /* tesis modal */
  const tesisModal = document.getElementById("tesis-modal");
  const tesisContent = document.getElementById("tesis-content");
  document.getElementById("show-tesis").addEventListener("click", () => {
    tesisContent.innerHTML = renderTesis(data.tesis || "");
    if (typeof tesisModal.showModal === "function") tesisModal.showModal();
  });
  document.getElementById("tesis-close").addEventListener("click", () => tesisModal.close());

  /* about modal */
  const aboutModal = document.getElementById("about-modal");
  document.getElementById("show-about").addEventListener("click", () => {
    if (typeof aboutModal.showModal === "function") aboutModal.showModal();
  });
  document.getElementById("about-close").addEventListener("click", () => aboutModal.close());
  function renderTesis(md) {
    const html = [];
    let listType = null; // "ul" | "ol" | null
    const closeList = () => { if (listType) { html.push(`</${listType}>`); listType = null; } };
    const openList = (t) => { if (listType !== t) { closeList(); html.push(`<${t}>`); listType = t; } };
    for (const raw of md.split("\n")) {
      const line = raw.trim();
      if (!line) { closeList(); continue; }
      let m;
      if (line.startsWith("### ")) { closeList(); html.push(`<h3>${inline(escapeHtml(line.slice(4)))}</h3>`); }
      else if (line.startsWith("## ")) { closeList(); html.push(`<h2>${inline(escapeHtml(line.slice(3)))}</h2>`); }
      else if (line.startsWith("# ")) { closeList(); html.push(`<h1>${escapeHtml(line.slice(2))}</h1>`); }
      else if ((m = line.match(/^(\d+)\.\s+(.*)$/))) { openList("ol"); html.push(`<li>${inline(escapeHtml(m[2]))}</li>`); }
      else if ((m = line.match(/^[-*]\s+(.*)$/))) { openList("ul"); html.push(`<li>${inline(escapeHtml(m[1]))}</li>`); }
      else { closeList(); html.push(`<p>${inline(escapeHtml(line))}</p>`); }
    }
    closeList();
    return html.join("");
  }
  function inline(s) {
    return s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/\*([^*]+)\*/g, "<em>$1</em>");
  }

  /* ---- utils ---- */
  function escapeHtml(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function escapeAttr(s) { return escapeHtml(s); }

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (!filterMenu.hidden) { closeMenu(); return; }
      closePanel(); clearActive();
      if (tesisModal.open) tesisModal.close();
      if (aboutModal.open) aboutModal.close();
    }
  });
})();
