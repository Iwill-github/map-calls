"use strict";
const { nodeSize, textWidth } = mapCallsSizing;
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
const descriptionToggle = $("show-description"), editLayout = $("edit-layout"),
  selectionBox = $("selection-box");
descriptionToggle.checked = view.showDescription === true;
let marked = new Set(), draft, layoutSaving = false, editingLayout = false, drag;
const popup = $("popup");
let anchor = { x: 0.5, y: 0.5 };
function persist() {
  vscode.setState({ camera, folded: [...folded], showDescription: descriptionToggle.checked });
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
const metrics = document.createElement("canvas").getContext("2d");
let measureNodeText = textWidth;
function readNodeFonts() {
  if (!metrics) return textWidth;
  const fontSample = svg("text", { visibility: "hidden" });
  canvas.append(fontSample);
  const fonts = new Map(["node-name", "node-description"].map(name => {
    fontSample.setAttribute("class", name);
    const style = getComputedStyle(fontSample);
    return [name, style.fontWeight + " " + style.fontSize + " " + style.fontFamily];
  }));
  fontSample.remove();
  return (text, name) => {
    metrics.font = fonts.get(name);
    return metrics.measureText(text).width;
  };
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
    const root = nodeBox(graph.nodes.findIndex((n) => n.id === graph.entry));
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
function nodeBox(index) {
  const base = scene.nodes[index];
  const node = graph.nodes[index];
  const appearance = draft?.id === node.id ? { ...node.appearance, ...draft.appearance } : node.appearance;
  const size = appearance?.width === undefined && appearance?.height === undefined
    ? base
    : nodeSize(node, base.description.length > 0, appearance, measureNodeText);
  return { ...size, x: appearance?.x ?? base.x, y: appearance?.y ?? base.y };
}
function edgeRoute(index, boxes) {
  const edge = graph.edges[index], base = scene.edges[index];
  const from = nodes.get(edge.from).index, to = nodes.get(edge.to).index;
  const bends = draft?.edge === index ? draft.bendPoints : edge.bendPoints;
  function changed(node) {
    const box = boxes[node], original = scene.nodes[node];
    return box.x !== original.x || box.y !== original.y ||
      box.width !== original.width || box.height !== original.height;
  }
  if (bends === undefined && !changed(from) && !changed(to)) return base;
  function attach(atStart, node) {
    const point = atStart ? base.points[0] : base.points.at(-1);
    const neighbor = atStart ? base.points[1] : base.points.at(-2);
    const box = boxes[node], original = scene.nodes[node];
    const anchor = {
      x: point.x + (box.x - original.x) +
        (point.x - original.x) / original.width * (box.width - original.width),
      y: point.y + (box.y - original.y) +
        (point.y - original.y) / original.height * (box.height - original.height),
    };
    const lead = {
      x: anchor.x + 8 * Math.sign(neighbor.x - point.x),
      y: anchor.y + 8 * Math.sign(neighbor.y - point.y),
    };
    return { anchor, lead };
  }
  const start = attach(true, from), end = attach(false, to);
  const points = [start.anchor];
  function append(point, horizontalFirst = false) {
    const last = points.at(-1);
    if (last.x !== point.x && last.y !== point.y)
      points.push(horizontalFirst ? { x: point.x, y: last.y } : { x: last.x, y: point.y });
    const previous = points.at(-1);
    if (previous.x !== point.x || previous.y !== point.y) points.push(point);
  }
  append(start.lead);
  (bends ?? base.points.slice(1, -1)).forEach((point, i) =>
    append(point, i === 0 && start.lead.x === start.anchor.x));
  append(end.lead, end.lead.x !== end.anchor.x);
  append(end.anchor);
  // Remove interior points on straight runs while retaining turns and reversals.
  const simplified = [];
  for (const point of points) {
    const a = simplified.at(-2), b = simplified.at(-1);
    if (a && ((a.x === b.x && b.x === point.x && (b.y - a.y) * (point.y - b.y) >= 0) ||
      (a.y === b.y && b.y === point.y && (b.x - a.x) * (point.x - b.x) >= 0))) simplified.pop();
    simplified.push(point);
  }
  const center = Math.floor((simplified.length - 1) / 2);
  const a = simplified[center], b = simplified[center + 1] ?? a;
  return { points: simplified, label: base.label && { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
}

function alignmentGuides(ids, boxes, draggedId) {
  const group = svg("g", { class: "alignment-guides", "aria-hidden": "true" });
  const dragged = boxes[nodes.get(draggedId).index];
  const tolerance = 3 / camera.k;
  for (const [axis, size, crossAxis, crossSize] of [
    ["x", "width", "y", "height"],
    ["y", "height", "x", "width"],
  ]) {
    const anchors = [dragged[axis], dragged[axis] + dragged[size] / 2, dragged[axis] + dragged[size]];
    const spans = new Map();
    for (const id of ids) {
      if (id === draggedId) continue;
      const box = boxes[nodes.get(id).index];
      for (const position of [box[axis], box[axis] + box[size] / 2, box[axis] + box[size]]) {
        if (!anchors.some(anchor => Math.abs(anchor - position) <= tolerance)) continue;
        const span = spans.get(position);
        spans.set(position, {
          start: Math.min(span?.start ?? dragged[crossAxis], box[crossAxis]),
          end: Math.max(span?.end ?? dragged[crossAxis] + dragged[crossSize], box[crossAxis] + box[crossSize]),
        });
      }
    }
    for (const [position, { start, end }] of spans) {
      group.append(svg("line", {
        [axis + "1"]: position, [axis + "2"]: position,
        [crossAxis + "1"]: start, [crossAxis + "2"]: end,
      }));
    }
  }
  return group;
}

function render() {
  const { ids, edges } = visible();
  if (selected && !ids.has(selected)) closePanel();
  if ([...marked].some(id => !ids.has(id))) {
    marked = new Set([...marked].filter(id => ids.has(id)));
  }
  const drawing = document.createDocumentFragment();
  const boxes = graph.nodes.map((_, index) => nodeBox(index));
  for (const i of edges) {
    const e = graph.edges[i],
      route = edgeRoute(i, boxes);
    const points = route.points.map((p) => p.x + " " + p.y).join(" L");
    const connection = svg("g", { class: "edge-group" });
    const line = svg("path", {
      class: "edge " + e.kind,
      d: "M" + points,
      "data-from": e.from,
      "data-to": e.to,
    });
    connection.append(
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
    connection.append(line,
      svg("path", { class: "edge-handle", "data-edge": i, d: line.getAttribute("d") }));
    if (route.label)
      connection.append(
        svg(
          "text",
          { class: "edge-label", x: route.label.x + 4, y: route.label.y + 14 },
          e.label,
        ),
      );
    drawing.append(connection);
  }
  graph.nodes.forEach((n, i) => {
    if (!ids.has(n.id)) return;
    const b = boxes[i],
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
        marked.has(n.id) ? "marked" : "",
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
      ...b.description.map((line, index) =>
        svg("text", { class: "node-description", x: 14, y: 45 + index * 16 }, line)),
    );
    const subtitle = n.source ? n.source.path.split("/").pop() + ":" + n.source.line : n.kind;
    const limit = Math.floor((b.width - 50) / 7);
    group.append(svg(
      "text",
      { class: "node-sub", x: 14, y: 45 + b.description.length * 16 },
      subtitle.length > limit ? "…" + subtitle.slice(1 - limit) : subtitle,
    ));
    if (n.appearance?.background)
      group.querySelector(".card").style.fill = n.appearance.background;
    if (n.appearance?.text) {
      for (const text of group.querySelectorAll("text")) text.style.fill = n.appearance.text;
    }
    if (branch) {
      const fold = svg("g", {
        class: "fold",
        role: "button",
        "aria-expanded": !folded.has(n.id),
        "aria-label": (folded.has(n.id) ? "Expand " : "Collapse ") + n.name,
        transform: "translate(" + (b.width - 31) + " 8)",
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
    if (editingLayout)
      group.append(svg("rect", {
        class: "resize-handle",
        x: b.width - 15,
        y: b.height - 15,
        width: 12,
        height: 12,
        rx: 3,
        "aria-label": "Resize " + n.name,
      }));
    drawing.append(group);
  });
  if (editingLayout && drag?.kind === "node" && drag.moved && ids.has(drag.id))
    drawing.append(alignmentGuides(ids, boxes, drag.id));
  world.replaceChildren(drawing);
  $("count").textContent = ids.size + " / " + graph.nodes.length + " nodes";
  updateLayoutControls();
}
function properties(id, editing, point) {
  const n = nodes.get(id)?.node;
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
  if (n && e.button === 0 && !e.target.closest(".fold, .resize-handle") && !e.ctrlKey && !e.metaKey) {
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
  if (e.key === "Escape") {
    if (drag) finishDrag(true);
    else if (!panel.hidden) closePanel();
    else if (editingLayout) selectNodes(new Set());
  }
};
$("minus").onclick = () => zoom(1 / 1.25);
$("plus").onclick = () => zoom(1.25);
$("fit").onclick = () => fit();
canvas.addEventListener(
  "wheel",
  (e) => {
    if (!camera || panel.contains(e.target)) return;
    e.preventDefault();
    if (drag) return;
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
descriptionToggle.onchange = () => {
  persist();
  vscode.postMessage({ type: "description", showDescription: descriptionToggle.checked });
};
editLayout.onclick = () => {
  editingLayout = !editingLayout;
  editLayout.setAttribute("aria-pressed", editingLayout);
  canvas.classList.toggle("editing", editingLayout);
  $("layout-tools").hidden = !editingLayout;
  $("interaction-help").textContent = editingLayout
    ? "Drag corners to resize · Drag nodes or lines · Drag the background to select nodes"
    : "Right-click for properties · Double-click to edit · Ctrl-click for source";
  if (!editingLayout) marked.clear();
  if (graph) render();
};
function updateLayoutControls() {
  const disabled = !marked.size || layoutSaving;
  for (const id of ["background-color", "text-color", "apply-background", "apply-text"])
    $(id).disabled = disabled;
  $("align-nodes").disabled = marked.size < 2 || layoutSaving;
}
function selectNodes(selection) {
  marked = selection;
  const node = nodes?.get(marked.values().next().value)?.node;
  if (node) {
    $("background-color").value = node.appearance?.background ??
      (["decision", "note"].includes(node.kind) ? "#e1d5e7" : "#ffffff");
    $("text-color").value = node.appearance?.text ?? "#292638";
  }
  for (const el of world.querySelectorAll(".node"))
    el.classList.toggle("marked", marked.has(el.dataset.id));
  updateLayoutControls();
}
function saveLayout(update) {
  if (layoutSaving) return;
  layoutSaving = true;
  updateLayoutControls();
  vscode.postMessage({ type: "save-layout", version, update });
}
$("apply-background").onclick = () => {
  if (marked.size) saveLayout({ ids: [...marked], appearance: { background: $("background-color").value } });
};
$("apply-text").onclick = () => {
  if (marked.size) saveLayout({ ids: [...marked], appearance: { text: $("text-color").value } });
};
$("align-nodes").onchange = ({ currentTarget: menu }) => {
  const [axis, alignment] = menu.value.split("-");
  menu.value = "";
  if (!alignment || marked.size < 2 || layoutSaving) return;

  const dimension = axis === "x" ? "width" : "height";
  const boxes = [...marked].map(id => ({ id, ...nodeBox(nodes.get(id).index) }));
  let start = Infinity, end = -Infinity;
  for (const box of boxes) {
    start = Math.min(start, box[axis]);
    end = Math.max(end, box[axis] + box[dimension]);
  }
  const positions = boxes.map(box => {
    const position = { id: box.id, x: box.x, y: box.y };
    if (alignment === "start") position[axis] = start;
    else if (alignment === "end") position[axis] = end - box[dimension];
    else position[axis] = start + (end - start - box[dimension]) / 2;
    return position;
  });
  if (positions.some((position, i) => Math.abs(position[axis] - boxes[i][axis]) > 1e-7))
    saveLayout({ positions });
};
updateLayoutControls();

function graphPosition(point) {
  return { x: (point.x - camera.x) / camera.k, y: (point.y - camera.y) / camera.k };
}
function nearestSegment(points, point) {
  let index = 0, best = Infinity;
  points.slice(1).forEach((b, i) => {
    const a = points[i], dx = b.x - a.x, dy = b.y - a.y, length = dx * dx + dy * dy;
    if (!length) return;
    const t = Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / length));
    const distance = (a.x + t * dx - point.x) ** 2 + (a.y + t * dy - point.y) ** 2;
    if (distance < best) {
      best = distance;
      index = i;
    }
  });
  return index;
}
function selectionRect(start, end) {
  return {
    x: Math.min(start.x, end.x), y: Math.min(start.y, end.y),
    width: Math.abs(start.x - end.x), height: Math.abs(start.y - end.y),
  };
}
function showSelection(start, end) {
  const area = selectionRect(start, end);
  for (const [name, value] of Object.entries(area)) selectionBox.setAttribute(name, value);
  selectionBox.removeAttribute("hidden");
}
function finishDrag(cancel = false) {
  if (!drag) return;
  const gesture = drag;
  drag = undefined;
  if (canvas.hasPointerCapture(gesture.pointer)) canvas.releasePointerCapture(gesture.pointer);
  selectionBox.setAttribute("hidden", "");
  if (gesture.kind === "node") world.querySelector(".alignment-guides")?.remove();
  if (cancel) {
    draft = undefined;
    if (graph) render();
  } else if (gesture.kind === "select") {
    if (!gesture.moved) return selectNodes(new Set());
    const area = selectionRect(graphPosition(gesture.start), graphPosition(gesture.end));
    const { ids } = visible();
    selectNodes(new Set(graph.nodes.filter((n, i) => {
      if (!ids.has(n.id)) return false;
      const box = nodeBox(i);
      return box.x < area.x + area.width && box.x + box.width > area.x &&
        box.y < area.y + area.height && box.y + box.height > area.y;
    }).map(n => n.id)));
  } else if (draft?.appearance) {
    saveLayout({ ids: [draft.id], appearance: draft.appearance });
  } else if (gesture.kind === "edge" && draft?.bendPoints) {
    saveLayout(draft);
  }
}
canvas.onpointerdown = (e) => {
  if (!graph || !camera || drag || e.button !== 0 || e.target.closest("#panel")) return;
  const card = e.target.closest(".node"), handle = e.target.closest(".edge-handle");
  const start = canvasPosition(e);
  if (!editingLayout) {
    if (card) return;
    drag = { kind: "pan", start, origin: { ...camera }, pointer: e.pointerId };
  } else {
    if (layoutSaving || e.ctrlKey || e.metaKey || e.target.closest(".fold")) return;
    if (card) {
      const id = card.dataset.id;
      if (!marked.has(id)) selectNodes(new Set([id]));
      drag = { kind: e.target.closest(".resize-handle") ? "resize" : "node",
        start, id, box: nodeBox(nodes.get(id).index), pointer: e.pointerId };
    } else if (handle) {
      const edge = Number(handle.dataset.edge);
      const boxes = graph.nodes.map((_, i) => nodeBox(i));
      const points = edgeRoute(edge, boxes).points;
      drag = { kind: "edge", start, edge, points, pointer: e.pointerId,
        segment: nearestSegment(points, graphPosition(start)) };
    } else {
      drag = { kind: "select", start, pointer: e.pointerId };
    }
  }
  if (drag.kind !== "node") {
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
  }
};
canvas.ondragstart = e => {
  if (!e.target.closest("#panel")) e.preventDefault();
};
canvas.onpointermove = (e) => {
  if (!drag || e.pointerId !== drag.pointer) return;
  const point = canvasPosition(e);
  const dx = point.x - drag.start.x, dy = point.y - drag.start.y;
  if (!drag.moved) {
    if (Math.hypot(dx, dy) < 4) return;
    drag.moved = true;
    if (!canvas.hasPointerCapture(e.pointerId)) canvas.setPointerCapture(e.pointerId);
  }
  if (drag.kind === "pan") {
    camera.x = drag.origin.x + dx;
    camera.y = drag.origin.y + dy;
    move();
  } else if (drag.kind === "select") {
    drag.end = point;
    showSelection(drag.start, point);
  } else if (drag.kind === "node") {
    draft = dx || dy ? { id: drag.id, appearance: {
      x: drag.box.x + dx / camera.k, y: drag.box.y + dy / camera.k,
    } } : undefined;
    render();
    positionPanel();
  } else if (drag.kind === "resize") {
    const { node, index } = nodes.get(drag.id);
    const { width, height } = nodeSize(node, scene.nodes[index].description.length > 0, {
      width: drag.box.width + dx / camera.k,
      height: drag.box.height + dy / camera.k,
    }, measureNodeText);
    draft = width === drag.box.width && height === drag.box.height
      ? undefined : { id: drag.id, appearance: { width, height } };
    render();
    positionPanel();
  } else {
    const { points, segment, edge } = drag;
    const a = points[segment], b = points[segment + 1];
    const vertical = a.x === b.x;
    const shift = (vertical ? dx : dy) / camera.k;
    const shifted = ({ x, y }) => vertical ? { x: x + shift, y } : { x, y: y + shift };
    draft = shift ? {
      edge, bendPoints: [...points.slice(1, segment), shifted(a), shifted(b), ...points.slice(segment + 2, -1)],
    } : undefined;
    render();
  }
};
window.addEventListener("pointerup", e => {
  if (drag?.pointer === e.pointerId) finishDrag();
});
canvas.onpointercancel = canvas.onlostpointercapture = (e) => {
  if (drag?.pointer === e.pointerId) finishDrag(true);
};
window.addEventListener("message", async ({ data: m }) => {
  if (m.type === "measure") {
    await document.fonts.ready;
    measureNodeText = readNodeFonts();
    // Moved cards keep their saved position and are sized separately from the automatic layout.
    const sizes = m.nodes.map(node => nodeSize(node, m.showDescription,
      node.appearance?.x === undefined ? node.appearance : undefined, measureNodeText));
    vscode.postMessage({ type: "measured", request: m.request, sizes });
  } else if (m.type === "placement") {
    $("placement").value = m.value;
    positionPanel(true);
  } else if (m.type === "graph") {
    if (drag) finishDrag(true);
    if (!graph && !view.folded) folded = new Set(m.graph.collapsed || []);
    graph = m.graph;
    scene = m.scene;
    version = m.version;
    draft = undefined;
    nodes = new Map(graph.nodes.map((node, index) => [node.id, { node, index }]));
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
    else positionPanel(true);
  } else if (m.type === "saved") {
    if (m.layout) {
      layoutSaving = false;
      updateLayoutControls();
    } else if (selected === m.id) properties(m.id, false);
  } else if (m.type === "error" || m.type === "invalid") {
    if (m.layout) {
      draft = undefined;
      layoutSaving = false;
      if (graph) render();
    }
    if (m.type === "invalid") {
      closePanel();
      world.replaceChildren();
      graph = undefined;
      marked.clear();
      updateLayoutControls();
      $("count").textContent = "";
    }
    statusBox.textContent = m.message;
    statusBox.hidden = false;
    const save = panel.querySelector("[type=submit]");
    if (save) save.disabled = false;
  }
});
vscode.postMessage({ type: "ready", showDescription: descriptionToggle.checked });
