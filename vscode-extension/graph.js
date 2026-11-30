"use strict";
const ELK = require("elkjs/lib/elk.bundled.js");
const { parseTree, findNodeAtLocation } = require("jsonc-parser");
const elk = new ELK();

function definitionUri(uriApi, graphUri, folderUri, source) {
  checkLocation(source);
  const base =
    folderUri ??
    graphUri.with({ path: require("node:path").posix.dirname(graphUri.path) });
  return uriApi.joinPath(base, source.path);
}

function expect(condition, message) {
  if (!condition) throw new Error(message);
}

function checkLocation(source) {
  expect(
    source &&
      typeof source.path === "string" &&
      source.path.length &&
      !/^(\/|[a-z]:)|\\|[\0\r\n]/i.test(source.path) &&
      !source.path.split("/").some((p) => p === ".." || p === "." || !p),
    "Source paths must be relative to the workspace folder.",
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

const xml = (value) =>
  String(value).replace(
    /[&<>"'\n]/g,
    (c) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&apos;",
        "\n": "&#10;",
      })[c],
  );
function drawio(g, scene) {
  const cells = ['<mxCell id="0"/><mxCell id="1" parent="0"/>'];
  const ids = new Map(g.nodes.map((n, i) => [n.id, "n" + i]));
  g.nodes.forEach((n, i) => {
    const b = scene.nodes[i];
    const tip = [
      n.signature,
      n.description,
      ...(n.parameters || []).map((p) => p.name + " — " + p.description),
      n.source && n.source.path + ":" + n.source.line,
    ]
      .filter(Boolean)
      .join("\n");
    const style =
      n.kind === "decision"
        ? "rhombus;fillColor=#E1D5E7;strokeColor=#9673A6;"
        : n.kind === "note"
          ? "rounded=1;fillColor=#E1D5E7;strokeColor=#9673A6;"
          : "rounded=1;fillColor=#FFFFFF;";
    cells.push(
      '<object id="' +
        ids.get(n.id) +
        '" label="' +
        xml(n.name) +
        '" tooltip="' +
        xml(tip) +
        '"><mxCell vertex="1" parent="1" style="' +
        style +
        '"><mxGeometry x="' +
        b.x +
        '" y="' +
        b.y +
        '" width="' +
        b.width +
        '" height="' +
        b.height +
        '" as="geometry"/></mxCell></object>',
    );
  });
  g.edges.forEach((e, i) => {
    const { points } = scene.edges[i];
    const bends = points
      .slice(1, -1)
      .map((p) => '<mxPoint x="' + p.x + '" y="' + p.y + '"/>')
      .join("");
    const dashed = ["recursion", "unresolved"].includes(e.kind)
      ? "dashed=1;"
      : "";
    cells.push(
      '<object id="e' +
        i +
        '" label="' +
        xml(e.label || "") +
        '" tooltip="' +
        xml(edgeDetails(e)) +
        '"><mxCell edge="1" parent="1" source="' +
        ids.get(e.from) +
        '" target="' +
        ids.get(e.to) +
        '" style="endArrow=block;' +
        dashed +
        '"><mxGeometry relative="1" as="geometry"><Array as="points">' +
        bends +
        "</Array></mxGeometry></mxCell></object>",
    );
  });
  return (
    '<mxfile><diagram id="calls" name="' +
    xml(g.title) +
    '"><mxGraphModel tooltips="1"><root>' +
    cells.join("") +
    "</root></mxGraphModel></diagram></mxfile>"
  );
}
function edgeDetails(e) {
  return [
    e.label,
    e.evidence,
    ...(e.sites || []).map((s) => s.path + ":" + s.line),
  ]
    .filter(Boolean)
    .join("\n");
}
module.exports = { definitionUri, parseGraph, propertyEdits, layout, drawio };
