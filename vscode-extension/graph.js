"use strict";
const ELK = require("elkjs/lib/elk.bundled.js");
const { parseTree, findNodeAtLocation, modify, applyEdits } = require("jsonc-parser");
const { textWidth, nodeSize } = require("./media/node-size");
const elk = new ELK();

function definitionUri(uriApi, graphUri, folderUri, source, sourceBase) {
  checkLocation(source);
  const base =
    (sourceBase === "graph" ? undefined : folderUri) ??
    graphUri.with({ path: require("node:path").posix.dirname(graphUri.path) });
  if (source.path.startsWith("/")) return base.with({ path: source.path });
  if (/^[A-Za-z]:\//.test(source.path)) return base.with({ path: "/" + source.path });
  return uriApi.joinPath(base, source.path);
}

function expect(condition, message) {
  if (!condition) throw new Error(message);
}

function checkPoint(point) {
  expect(Number.isFinite(point?.x) && Number.isFinite(point?.y), "Invalid layout coordinates.");
}

function checkAppearance(appearance) {
  expect(appearance && typeof appearance === "object" && !Array.isArray(appearance),
    "Invalid node appearance.");
  if (appearance.x !== undefined || appearance.y !== undefined) checkPoint(appearance);
  for (const dimension of ["width", "height"]) {
    const value = appearance[dimension];
    expect(value === undefined || (Number.isFinite(value) && value > 0), "Invalid node size.");
  }
  for (const key of ["background", "text"]) {
    const value = appearance[key];
    expect(value === undefined || (typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value)),
      "Invalid node color.");
  }
}

function checkBends(bends) {
  expect(Array.isArray(bends), "Invalid edge bend points.");
  bends.forEach(checkPoint);
}

function checkLocation(source) {
  expect(
    source &&
      typeof source.path === "string" &&
      !/[\\\0\r\n]/.test(source.path) &&
      !/^[A-Za-z]:(?!\/)/.test(source.path) &&
      source.path.replace(/^(?:[A-Za-z]:)?\//, "").split("/").every(
        part => part && part !== "." && part !== "..",
      ),
    "Expected an absolute or workspace-relative source file path using forward slashes.",
  );
  expect(
    Number.isSafeInteger(source.line) && source.line > 0,
    "Expected a 1-based definition line.",
  );
}

function parseGraph(text) {
  const g = JSON.parse(text);
  expect(
    g?.version === 1 &&
      typeof g.title === "string" &&
      Array.isArray(g.nodes) &&
      Array.isArray(g.edges),
    "Expected a version 1 Map Calls document.",
  );
  const ids = new Set();
  for (const n of g.nodes) {
    expect(
      typeof n.id === "string" && n.id && !ids.has(n.id),
      "Missing or duplicate node ID: " + n.id,
    );
    ids.add(n.id);
    if (n.appearance !== undefined) checkAppearance(n.appearance);
    expect(
      ["function", "decision", "note", "unresolved"].includes(n.kind) &&
        typeof n.name === "string" &&
        n.name &&
        typeof n.description === "string",
      "Invalid node: " + n.id,
    );
    if (n.kind === "function") {
      checkLocation(n.source);
      expect(
        typeof n.signature === "string" &&
          Array.isArray(n.parameters) &&
          n.parameters.every(
            (p) =>
              typeof p.name === "string" && typeof p.description === "string",
          ),
        "Invalid function details: " + n.id,
      );
    } else if (n.source) checkLocation(n.source);
  }
  expect(ids.has(g.entry), "Unknown entry node.");
  expect(
    Array.isArray(g.collapsed ?? []) &&
      (g.collapsed || []).every((id) => ids.has(id)),
    "Unknown collapsed branch.",
  );
  for (const e of g.edges) {
    expect(ids.has(e.from) && ids.has(e.to), "Unknown edge endpoint.");
    expect(
      ["call", "flow", "recursion", "indirect", "unresolved"].includes(e.kind),
      "Unknown edge kind.",
    );
    for (const key of ["label", "evidence"])
      expect(
        e[key] === undefined || typeof e[key] === "string",
        "Invalid edge " + key,
      );
    if (e.sites) e.sites.forEach(checkLocation);
    if (e.bendPoints !== undefined) checkBends(e.bendPoints);
  }
  return g;
}

function propertyEdits(text, id, description, parameters) {
  const graph = parseGraph(text);
  const index = graph.nodes.findIndex((n) => n.id === id);
  const node = graph.nodes[index];
  expect(
    node &&
      typeof description === "string" &&
      Array.isArray(parameters) &&
      parameters.length === (node.parameters || []).length &&
      parameters.every((p) => typeof p === "string"),
    "Invalid property update.",
  );
  const tree = parseTree(text);
  const edits = [];
  function replace(path, value) {
    const token = findNodeAtLocation(tree, ["nodes", index, ...path]);
    if (token.value !== value)
      edits.push({
        offset: token.offset,
        length: token.length,
        content: JSON.stringify(value),
      });
  }
  replace(["description"], description);
  parameters.forEach((value, i) =>
    replace(["parameters", i, "description"], value),
  );
  return edits;
}

function layoutEdits(text, update) {
  const graph = parseGraph(text);
  let result = text;
  function replace(path, value) {
    result = applyEdits(result, modify(result, path, value, {
      formattingOptions: { insertSpaces: true, tabSize: 2, eol: text.includes("\r\n") ? "\r\n" : "\n" },
    }));
  }
  const indices = new Map(graph.nodes.map((n, index) => [n.id, index]));
  function updateAppearance(id, appearance) {
    const index = indices.get(id);
    expect(index !== undefined, "Unknown node: " + id);
    const previous = graph.nodes[index].appearance || {};
    if (Object.keys(appearance).some(key => appearance[key] !== previous[key]))
      replace(["nodes", index, "appearance"], { ...previous, ...appearance });
  }
  if (Array.isArray(update.ids)) {
    const { ids, appearance } = update;
    checkAppearance(appearance);
    expect(ids.length > 0 && Object.keys(appearance).length > 0 &&
      Object.keys(appearance).every(key => ["x", "y", "width", "height", "background", "text"].includes(key)),
    "Invalid node appearance update.");
    for (const id of new Set(ids)) updateAppearance(id, appearance);
  } else if (Array.isArray(update.positions)) {
    const { positions } = update;
    expect(positions.length >= 2, "Select at least two nodes to align.");
    const ids = new Set();
    for (const position of positions) {
      checkPoint(position);
      const { id, x, y } = position;
      expect(!ids.has(id), "Duplicate node: " + id);
      ids.add(id);
      updateAppearance(id, { x, y });
    }
  } else {
    const { edge, bendPoints } = update;
    expect(Number.isInteger(edge) && graph.edges[edge], "Unknown edge.");
    checkBends(bendPoints);
    replace(["edges", edge, "bendPoints"], bendPoints);
  }
  if (result === text) return [];
  let offset = 0, suffix = 0;
  while (text[offset] === result[offset]) offset++;
  while (suffix < Math.min(text.length, result.length) - offset &&
    text[text.length - suffix - 1] === result[result.length - suffix - 1]) suffix++;
  return [{ offset, length: text.length - offset - suffix,
    content: result.slice(offset, result.length - suffix) }];
}

async function layout(g, showDescription = false, sizes = g.nodes.map(n => nodeSize(n, showDescription))) {
  const edges = g.edges.map((e, i) => ({
    id: "e:" + i,
    sources: ["n:" + e.from],
    targets: ["n:" + e.to],
    labels: e.label
      ? [{ text: e.label, width: textWidth(e.label) + 8, height: 20 }]
      : [],
  }));
  const scene = await elk.layout({
    id: "graph",
    children: g.nodes.map((node, index) => ({
      id: "n:" + node.id,
      width: sizes[index].width,
      height: sizes[index].height,
      layoutOptions: { "elk.alignment": "TOP" },
    })),
    edges,
    layoutOptions: {
      "elk.algorithm": "layered",
      "elk.direction": "DOWN",
      "elk.edgeRouting": "ORTHOGONAL",
      "elk.spacing.nodeNode": "32",
      "elk.layered.spacing.nodeNodeBetweenLayers": "46",
      "elk.layered.mergeEdges": "false",
      "elk.separateConnectedComponents": "false",
      "elk.padding": "[top=20,left=20,bottom=20,right=20]",
    },
  });
  return {
    width: scene.width,
    height: scene.height,
    nodes: scene.children.map(({ x, y, width, height }, index) => ({
      x,
      y,
      width,
      height,
      description: sizes[index].description,
    })),
    edges: scene.edges.map((e) => ({
      points: [
        e.sections[0].startPoint,
        ...(e.sections[0].bendPoints || []),
        e.sections[0].endPoint,
      ],
      label: e.labels?.[0],
    })),
  };
}

module.exports = { definitionUri, parseGraph, propertyEdits, layoutEdits, layout };
