"use strict";
const vscode = acquireVsCodeApi();
const $ = (id) => document.getElementById(id);
const canvas = $("canvas"),
  world = $("world"),
  panel = $("panel"),
  statusBox = $("status");
let graph, scene, version, nodes, outgoing, selected, editVersion;
let view = vscode.getState() || {};
let folded = new Set(view.folded || []);
let camera = view.camera;
const popup = $("popup");
let anchor = { x: 0.5, y: 0.5 };
function persist() {
  vscode.setState({ camera, folded: [...folded] });
}
function element(tag, text) {
  const e = document.createElement(tag);
  if (text !== undefined) e.textContent = text;
  return e;
}
function svg(tag, attrs, text) {
  const e = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [name, value] of Object.entries(attrs))
    e.setAttribute(name, value);
  if (text !== undefined) e.textContent = text;
  return e;
}
function action(text, handler) {
  const b = element("button", text);
  b.type = "button";
  b.onclick = handler;
  return b;
}
function canvasPosition(event) {
  const box = canvas.getBoundingClientRect();
  return { x: event.clientX - box.left, y: event.clientY - box.top };
}
function move() {
  world.setAttribute(
    "transform",
    "translate(" + camera.x + " " + camera.y + ") scale(" + camera.k + ")",
  );
  positionPanel();
  persist();
}
function fit(initial = false) {
  if (!graph || !world.childElementCount) return;
  const b = world.getBBox(),
    width = canvas.clientWidth,
    height = canvas.clientHeight;
  if (!width || !height) return;
  const k = Math.min(
    1.15,
    (width - 36) / Math.max(1, b.width),
    (height - 36) / Math.max(1, b.height),
  );
  if (initial && k < 0.65) {
    const root =
      scene.nodes[graph.nodes.findIndex((n) => n.id === graph.entry)];
    camera = {
      k: 0.85,
      x: width / 2 - (root.x + root.width / 2) * 0.85,
      y: 18 - root.y * 0.85,
    };
  } else {
    camera = {
      k: Math.max(0.04, k),
      x: (width - b.width * k) / 2 - b.x * k,
      y: (height - b.height * k) / 2 - b.y * k,
    };
  }
  move();
}
function zoom(factor, x = canvas.clientWidth / 2, y = canvas.clientHeight / 2) {
  if (!camera) return;
  const k = Math.max(0.04, Math.min(3, camera.k * factor));
  camera = {
    k,
    x: x - ((x - camera.x) * k) / camera.k,
    y: y - ((y - camera.y) * k) / camera.k,
  };
  move();
}
function visible() {
  const ids = new Set([graph.entry]),
    edges = new Set(),
    queue = [graph.entry];
  for (let i = 0; i < queue.length; i++) {
    const id = queue[i];
    if (folded.has(id)) continue;
    for (const index of outgoing.get(id) || []) {
      const to = graph.edges[index].to;
      edges.add(index);
      if (!ids.has(to)) {
        ids.add(to);
        queue.push(to);
      }
    }
  }
  return { ids, edges };
}
function positionPanel(makeRoom = false) {
  if (panel.hidden) return;
  if ($("placement").value === "right") {
    const width = Math.max(0, Math.min(345, canvas.clientWidth - 28));
    popup.setAttribute("width", width);
    popup.setAttribute("height", Math.max(0, canvas.clientHeight - 28));
    popup.setAttribute("x", canvas.clientWidth - width - 14);
    popup.setAttribute("y", 14);
    return;
  }
  const card = world.querySelector(".node.active .card");
  if (!card) return;
  const node = card.getBoundingClientRect();
  const area = canvas.getBoundingClientRect();
  if (!area.width || !area.height) return;
  const x = node.left - area.left + node.width * anchor.x;
  const y = node.top - area.top + node.height * anchor.y;
  const width = area.width - x - 4;
  const height = area.height - y - 4;
  if (makeRoom && camera) {
    // Leave room to read and scroll a card opened at the edge of the canvas.
    const dx = Math.min(0, width - Math.min(260, area.width - 8));
    const dy = Math.min(0, height - Math.min(180, area.height - 8));
    const shiftX = x < 0 ? 4 - x : dx;
    const shiftY = y < 0 ? 4 - y : dy;
    if (shiftX || shiftY) {
      camera.x += shiftX;
      camera.y += shiftY;
      move();
      return;
    }
  }
  popup.setAttribute("x", x);
  popup.setAttribute("y", y);
  popup.setAttribute("width", Math.max(0, Math.min(345, width)));
  popup.setAttribute("height", Math.max(0, height));
}
new ResizeObserver(() => positionPanel()).observe(canvas);
$("placement").onchange = () => {
  positionPanel(true);
  vscode.postMessage({ type: "placement", value: $("placement").value });
};
function closePanel() {
  selected = undefined;
  editVersion = undefined;
  panel.hidden = true;
  panel.replaceChildren();
  world.querySelector(".active")?.classList.remove("active");
}
function toggle(id) {
  if (folded.has(id)) folded.delete(id);
  else folded.add(id);
  render();
  persist();
}
function render() {
  const { ids, edges } = visible();
  if (selected && !ids.has(selected)) closePanel();
  const drawing = document.createDocumentFragment();
  for (const i of edges) {
    const e = graph.edges[i],
      route = scene.edges[i];
    const points = route.points.map((p) => p.x + " " + p.y).join(" L");
    const line = svg("path", {
      class: "edge " + e.kind,
      d: "M" + points,
      "data-from": e.from,
      "data-to": e.to,
    });
    line.append(
      svg(
        "title",
        {},
        [
          e.label,
          e.evidence,
          ...(e.sites || []).map((s) => s.path + ":" + s.line),
        ]
          .filter(Boolean)
          .join("\n"),
      ),
    );
    drawing.append(line);
    if (route.label)
      drawing.append(
        svg(
          "text",
          { class: "edge-label", x: route.label.x + 4, y: route.label.y + 14 },
          e.label,
        ),
      );
  }
  graph.nodes.forEach((n, i) => {
    if (!ids.has(n.id)) return;
    const b = scene.nodes[i],
      branch = outgoing.has(n.id);
    const group = svg("g", {
      "data-id": n.id,
      tabindex: 0,
      role: "button",
      "aria-label": n.name,
      class: [
        "node",
        n.kind,
        n.id === graph.entry ? "entry" : "",
        n.id === selected ? "active" : "",
      ].join(" "),
      transform: "translate(" + b.x + " " + b.y + ")",
    });
    group.append(
      svg("rect", {
        class: "card",
        width: b.width,
        height: b.height,
        rx: n.kind === "decision" ? 18 : 8,
      }),
      svg("text", { class: "node-name", x: 14, y: 25 }, n.name),
      svg(
        "text",
        { class: "node-sub", x: 14, y: 45 },
        n.source
          ? n.source.path.split("/").pop() + ":" + n.source.line
          : n.kind,
      ),
    );
    const sub = group.lastChild;
    // Long basenames retain their full path in the properties panel.
    const subtitle = sub.textContent,
      limit = Math.floor((b.width - 50) / 7);
    if (subtitle.length > limit)
      sub.textContent = "…" + subtitle.slice(1 - limit);
    if (branch) {
      const fold = svg("g", {
        class: "fold",
        role: "button",
        "aria-expanded": !folded.has(n.id),
        "aria-label": (folded.has(n.id) ? "Expand " : "Collapse ") + n.name,
        transform: "translate(" + (b.width - 31) + " 17)",
      });
      fold.append(
        svg("rect", { width: 23, height: 25, rx: 5 }),
        svg(
          "text",
          { x: 11.5, y: 18, "text-anchor": "middle" },
          folded.has(n.id) ? "+" : "−",
        ),
      );
      group.append(fold);
    }
    drawing.append(group);
  });
  world.replaceChildren(drawing);
  $("count").textContent = ids.size + " / " + graph.nodes.length + " nodes";
}
function properties(id, editing, point) {
  const n = nodes.get(id);
  if (!n) return closePanel();
  if (point) anchor = point;
  else if (selected !== id) anchor = { x: 0.5, y: 0.5 };
  selected = id;
  editVersion = editing ? version : undefined;
  statusBox.hidden = true;
  for (const el of world.querySelectorAll(".node"))
    el.classList.toggle("active", el.dataset.id === id);
  panel.replaceChildren();
  panel.hidden = false;
  positionPanel(true);
  const head = element("div");
  head.className = "panel-head";
  const close = action("×", closePanel);
  close.setAttribute("aria-label", "Close properties");
  head.append(element("h2", n.name), close);
  panel.append(head);
  if (n.signature) panel.append(element("pre", n.signature));
  const parameters = n.parameters || [];
  if (editing) {
    const form = element("form");
    function field(label, value) {
      const wrapper = element("label", label),
        input = element("textarea");
      input.value = value;
      wrapper.append(input);
      form.append(wrapper);
      return input;
    }
    const desc = field("Description", n.description);
    const inputs = parameters.map((p) => field(p.name, p.description));
    const actions = element("div");
    actions.className = "actions";
    const save = element("button", "Save");
    save.type = "submit";
    save.className = "primary";
    actions.append(
      action("Cancel", () => properties(id, false)),
      save,
    );
    form.append(actions);
    form.onsubmit = (event) => {
      event.preventDefault();
      save.disabled = true;
      vscode.postMessage({
        type: "save",
        id,
        version: editVersion,
        description: desc.value,
        parameters: inputs.map((el) => el.value),
      });
    };
    panel.append(form);
    desc.focus({ preventScroll: true });
  } else {
    panel.append(
      element("h3", "Description"),
      element("p", n.description || "—"),
    );
    if (n.kind === "function") {
      panel.append(element("h3", "Parameters"));
      const list = element("dl");
      for (const p of parameters)
        list.append(element("dt", p.name), element("dd", p.description));
      panel.append(parameters.length ? list : element("p", "None"));
    }
    if (n.source)
      panel.append(
        element("h3", "Definition"),
        element("p", n.source.path + ":" + n.source.line),
      );
    panel.append(action("Edit properties", () => properties(id, true)));
  }
}
world.addEventListener("contextmenu", (e) => {
  const n = e.target.closest(".node");
  if (n) {
    e.preventDefault();
    e.stopPropagation();
    if (selected === n.dataset.id && editVersion === undefined) closePanel();
    else {
      const box = n.querySelector(".card").getBoundingClientRect();
      properties(n.dataset.id, false, {
        x: Math.max(0, Math.min(1, (e.clientX - box.left) / box.width)),
        y: Math.max(0, Math.min(1, (e.clientY - box.top) / box.height)),
      });
    }
  }
});
panel.addEventListener("contextmenu", (e) => {
  if (editVersion !== undefined) return;
  e.preventDefault();
  e.stopPropagation();
  closePanel();
});
world.addEventListener("click", (e) => {
  const n = e.target.closest(".node");
  if (!n || e.button !== 0) return;
  if (e.ctrlKey || e.metaKey)
    vscode.postMessage({ type: "source", id: n.dataset.id });
  else if (e.target.closest(".fold") && e.detail <= 1) toggle(n.dataset.id);
});
world.addEventListener("dblclick", (e) => {
  const n = e.target.closest(".node");
  if (n && e.button === 0 && !e.ctrlKey && !e.metaKey) {
    e.preventDefault();
    properties(n.dataset.id, true);
  }
});
world.addEventListener("keydown", (e) => {
  const n = e.target.closest(".node");
  if (!n) return;
  if (e.key === "Enter") properties(n.dataset.id, false);
  if (e.key === " " && outgoing.has(n.dataset.id)) {
    e.preventDefault();
    toggle(n.dataset.id);
  }
});
panel.ondblclick = (e) => {
  if (selected && editVersion === undefined && e.button === 0)
    properties(selected, true);
};
document.onkeydown = (e) => {
  if (e.key === "Escape") closePanel();
};
$("minus").onclick = () => zoom(1 / 1.25);
$("plus").onclick = () => zoom(1.25);
$("fit").onclick = () => fit();
$("export").onclick = () => vscode.postMessage({ type: "export" });
canvas.addEventListener(
  "wheel",
  (e) => {
    if (!camera || panel.contains(e.target)) return;
    e.preventDefault();
    if (e.ctrlKey || e.metaKey) {
      const p = canvasPosition(e);
      zoom(Math.exp(-e.deltaY * 0.008), p.x, p.y);
    } else {
      camera.x -= e.deltaX;
      camera.y -= e.deltaY;
      move();
    }
  },
  { passive: false },
);
let drag;
canvas.onpointerdown = (e) => {
  if (camera && e.button === 0 && !e.target.closest(".node, #panel")) {
    drag = { x: e.clientX - camera.x, y: e.clientY - camera.y };
    canvas.setPointerCapture(e.pointerId);
  }
};
canvas.onpointermove = (e) => {
  if (drag) {
    camera.x = e.clientX - drag.x;
    camera.y = e.clientY - drag.y;
    move();
  }
};
canvas.onlostpointercapture = () => {
  drag = undefined;
};
window.addEventListener("message", ({ data: m }) => {
  if (m.type === "placement") {
    $("placement").value = m.value;
    positionPanel(true);
  } else if (m.type === "graph") {
    if (!graph && !view.folded) folded = new Set(m.graph.collapsed || []);
    graph = m.graph;
    scene = m.scene;
    version = m.version;
    nodes = new Map(graph.nodes.map((n) => [n.id, n]));
    outgoing = new Map();
    graph.edges.forEach((e, i) => {
      if (!outgoing.has(e.from)) outgoing.set(e.from, []);
      outgoing.get(e.from).push(i);
    });
    $("title").textContent = graph.title;
    statusBox.hidden = true;
    render();
    if (camera) move();
    else fit(true);
    if (selected && editVersion === undefined) properties(selected, false);
  } else if (m.type === "saved") {
    if (selected === m.id) properties(m.id, false);
  } else if (m.type === "error" || m.type === "invalid") {
    if (m.type === "invalid") {
      closePanel();
      world.replaceChildren();
      graph = undefined;
      $("count").textContent = "";
    }
    statusBox.textContent = m.message;
    statusBox.hidden = false;
    const save = panel.querySelector("[type=submit]");
    if (save) save.disabled = false;
  }
});
vscode.postMessage({ type: "ready" });
