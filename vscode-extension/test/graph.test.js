"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { parseGraph, propertyEdits, layoutEdits, layout } = require("../graph");
const { nodeSize } = require("../media/node-size");
const root = path.join(__dirname, "../..");
const fixtures = ["grid", "signal_pipeline"].map((name) =>
  path.join(root, "demo", name + ".mapcalls"),
);
if (process.env.MAP_CALLS_FFT) fixtures.push(process.env.MAP_CALLS_FFT);

for (const file of fixtures) {
  test(
    path.basename(file) + " has valid source locations and unobstructed routes",
    async () => {
      const graph = parseGraph(fs.readFileSync(file, "utf8"));
      const scene = await layout(graph);
      const sourceRoot =
        file === process.env.MAP_CALLS_FFT || graph.sourceBase === "graph" ? path.dirname(file) : root;
      for (const loc of [
        ...graph.nodes.map((n) => n.source),
        ...graph.edges.flatMap((e) => e.sites),
      ].filter(Boolean)) {
        if (file !== process.env.MAP_CALLS_FFT) assert.equal(loc.path, path.basename(file, ".mapcalls") + ".cc");
        assert.ok(
          fs
            .readFileSync(path.resolve(sourceRoot, loc.path), "utf8")
            .split("\n")
            [loc.line - 1]?.trim(),
          loc.path + ":" + loc.line,
        );
      }
      scene.nodes.forEach((a, i) => {
        for (const b of scene.nodes.slice(i + 1)) {
          assert.ok(
            a.x + a.width <= b.x ||
              b.x + b.width <= a.x ||
              a.y + a.height <= b.y ||
              b.y + b.height <= a.y,
            "overlapping nodes",
          );
        }
      });
      scene.edges.forEach((route, i) => {
        const edge = graph.edges[i];
        assert.ok(route.points.length >= 2);
        route.points.slice(1).forEach((p, j) => {
          const q = route.points[j];
          assert.ok(p.x === q.x || p.y === q.y, "non-orthogonal segment");
          scene.nodes.forEach((b, k) => {
            if ([edge.from, edge.to].includes(graph.nodes[k].id)) return;
            const crosses =
              Math.max(p.x, q.x) > b.x &&
              Math.min(p.x, q.x) < b.x + b.width &&
              Math.max(p.y, q.y) > b.y &&
              Math.min(p.y, q.y) < b.y + b.height;
            assert.equal(
              crosses,
              false,
              edge.from + " → " + edge.to + " crosses " + graph.nodes[k].name,
            );
          });
        });
      });
    },
  );
}
test("edits touch only the chosen JSON strings and preserve extension fields", () => {
  const text = fs
    .readFileSync(fixtures[0], "utf8")
    .replace('"version": 1', '"custom":true, "version": 1');
  const edits = propertyEdits(text, "api", 'A < B\n"C"', ["grid", "axis"]);
  let edited = text;
  for (const e of edits.sort((a, b) => b.offset - a.offset))
    edited =
      edited.slice(0, e.offset) + e.content + edited.slice(e.offset + e.length);
  assert.ok(edited.includes('"custom":true, "version": 1'));
  const api = parseGraph(edited).nodes.find((n) => n.id === "api");
  assert.equal(api.description, 'A < B\n"C"');
  assert.deepEqual(
    api.parameters.map((p) => p.description),
    ["grid", "axis"],
  );
  for (const invalid of ["../grid.cc", "C:grid.cc", "//server/grid.cc", "/tmp/../grid.cc", "/tmp/", "file:///grid.cc"]) {
    api.source.path = invalid;
    assert.throws(
      () =>
        parseGraph(
          JSON.stringify({
            version: 1,
            title: "Invalid path",
            entry: api.id,
            nodes: [api],
            edges: [],
          }),
        ),
      /relative/,
    );
  }
});

test("layout edits preserve graph connections and prior styles", () => {
  let text = fs.readFileSync(fixtures[0], "utf8");
  const before = parseGraph(text);
  function save(update) {
    for (const edit of layoutEdits(text, update))
      text = text.slice(0, edit.offset) + edit.content + text.slice(edit.offset + edit.length);
  }
  save({ ids: ["api"], appearance: { x: -25, y: 10 } });
  save({ ids: ["api"], appearance: { width: 320, height: 124 } });
  save({ ids: ["api", "row"], appearance: { text: "#123456" } });
  save({ edge: 0, bendPoints: [{ x: 33, y: 18 }] });
  const updated = parseGraph(text);
  assert.deepEqual(updated.nodes.find(n => n.id === "api").appearance,
    { x: -25, y: 10, width: 320, height: 124, text: "#123456" });
  assert.deepEqual(updated.nodes.find(n => n.id === "row").appearance, { text: "#123456" });
  const { bendPoints, ...connection } = updated.edges[0];
  assert.deepEqual(bendPoints, [{ x: 33, y: 18 }]);
  assert.deepEqual(connection, before.edges[0]);
  assert.throws(() => layoutEdits(text, { ids: ["missing"], appearance: { x: 0, y: 0 } }), /Unknown node/);
  assert.throws(() => layoutEdits(text, { ids: ["api"], appearance: { background: "url(foo)" } }), /Invalid node color/);
  assert.throws(() => layoutEdits(text, { ids: ["api"], appearance: { width: 0 } }), /Invalid node size/);
  assert.throws(() => layoutEdits(text, { edge: 0, bendPoints: [{ x: Infinity, y: 0 }] }), /Invalid layout coordinates/);
  save({ positions: [{ id: "api", x: -25, y: 100 }, { id: "row", x: 220, y: 100 }] });
  const aligned = parseGraph(text);
  assert.deepEqual(aligned.nodes.find(n => n.id === "api").appearance,
    { x: -25, y: 100, width: 320, height: 124, text: "#123456" });
  assert.deepEqual(aligned.nodes.find(n => n.id === "row").appearance,
    { x: 220, y: 100, text: "#123456" });
  assert.deepEqual(aligned.edges, updated.edges);
  assert.throws(() => layoutEdits(text, { positions: [{ id: "api", x: 1, y: 2 }, { id: "api", x: 3, y: 4 }] }), /Duplicate node/);
  assert.throws(() => layoutEdits(text, { positions: [{ id: "api", x: 1, y: 2 }, { id: "row", x: 3 }] }), /Invalid layout coordinates/);
});

test("Description widens a card before wrapping and growing vertically", () => {
  const node = { name: "entry", description: "A function with a short description." };
  assert.equal(nodeSize(node, false).width, 168);
  const auto = nodeSize(node, true);
  assert.ok(auto.width > 168 && auto.width < 360);
  assert.deepEqual(auto.description, [node.description]);
  const manual = nodeSize(node, true, { width: 180, height: 70 });
  assert.equal(manual.width, 180);
  assert.ok(manual.description.length > 1 && manual.height > auto.height);
  const long = nodeSize({ ...node, description: node.description.repeat(4) }, true);
  assert.equal(long.width, 360);
  assert.ok(long.description.length > 1 && long.height > auto.height);

  const paragraph = "Compute a multidimensional transform for every row.";
  const measure = text => text.length * 6.65;
  const widened = nodeSize({ ...node, description: paragraph }, true, undefined, measure);
  assert.equal(widened.width, Math.ceil(measure(paragraph)) + 28);
  assert.deepEqual(widened.description, [paragraph]);

  const identifier = "multidimensionalTransform".repeat(4);
  const word = nodeSize({ ...node, description: identifier }, true, { width: 200 }, measure);
  assert.equal(word.width, Math.ceil(measure(identifier)) + 28);
  assert.deepEqual(word.description, [identifier]);
});

test("cards in the same layer align at the top when descriptions have different heights", async () => {
  const graph = parseGraph(fs.readFileSync(fixtures[0], "utf8"));
  const row = graph.nodes.findIndex(node => node.id === "row");
  const col = graph.nodes.findIndex(node => node.id === "col");
  graph.nodes[row].description = "Short";
  graph.nodes[col].description = "A longer first line.\nA second line.\nA third line.";
  const scene = await layout(graph, true);
  assert.notEqual(scene.nodes[row].height, scene.nodes[col].height);
  assert.equal(scene.nodes[row].y, scene.nodes[col].y);
  for (const index of [row, col]) {
    const edge = graph.edges.findIndex(e => e.from === "axis" && e.to === graph.nodes[index].id);
    const card = scene.nodes[index];
    const { x, y } = scene.edges[edge].points.at(-1);
    assert.equal(y, card.y);
    assert.ok(x >= card.x && x <= card.x + card.width);
  }
});

test("definition URI preserves the workspace scheme and authority", () => {
  const { URI, Utils } = require("vscode-uri");
  const { definitionUri } = require("../graph");
  const source = { path: "src/fft kernel.cc", line: 72 };
  for (const root of [
    URI.file("/project"),
    URI.parse("file:///c:/project"),
    URI.parse("vscode-remote://wsl+Ubuntu/home/dev/project"),
    URI.parse("vscode-remote://ssh-remote+compute/home/dev/project"),
  ]) {
    const graph = Utils.joinPath(root, "reports", "fft.mapcalls");
    const absolute = root.path.startsWith("/c:") ? "D:/src/fft kernel.cc" : "/src/fft kernel.cc";
    const expectedPath = absolute.startsWith("/") ? absolute : "/" + absolute;
    for (const folder of [root, undefined]) {
      const target = definitionUri(Utils, graph, folder, { ...source, path: absolute });
      assert.equal(target.scheme, graph.scheme);
      assert.equal(target.authority, graph.authority);
      assert.equal(target.path, expectedPath);
    }
    const adjacent = definitionUri(Utils, graph, root, { path: "fft.cc", line: 1 }, "graph");
    assert.equal(adjacent.toString(), Utils.joinPath(root, "reports", "fft.cc").toString());
    const dest = definitionUri(Utils, graph, root, source);
    assert.equal(dest.scheme, root.scheme);
    assert.equal(dest.authority, root.authority);
    assert.equal(dest.path, root.path + "/src/fft kernel.cc");
    assert.equal(
      definitionUri(Utils, graph, undefined, source).path,
      root.path + "/reports/src/fft kernel.cc",
    );
  }
});
