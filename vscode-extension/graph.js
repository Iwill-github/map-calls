"use strict";
const ELK = require("elkjs/lib/elk.bundled.js");
const { parseTree, findNodeAtLocation } = require("jsonc-parser");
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

function textWidth(label) {
  return Array.from(label).reduce(
    (width, c) => width + (c.codePointAt(0) > 255 ? 14 : 8.5),
    0,
  );
}

async function layout(g) {
  const nodes = g.nodes.map((n) => ({
    id: "n:" + n.id,
    width: Math.max(168, textWidth(n.name) + 68),
    height: 60,
  }));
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
    children: nodes,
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
    nodes: scene.children.map(({ x, y, width, height }) => ({
      x,
      y,
      width,
      height,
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

module.exports = { definitionUri, parseGraph, propertyEdits, layout };
