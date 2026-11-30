"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { parseGraph, propertyEdits, layout } = require("../graph");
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
