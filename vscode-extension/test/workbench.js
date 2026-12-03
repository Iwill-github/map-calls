"use strict";
/* Run against a disposable OpenVSCode workspace containing copies of demo/*. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright-core");
const workspace = process.env.MAP_CALLS_TEST_WORKSPACE;
const host = process.env.MAP_CALLS_TEST_SERVER;
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function waitFor(fn, message) {
  const limit = Date.now() + 20000;
  do {
    const result = await fn();
    if (result) return result;
    await delay(100);
  } while (Date.now() < limit);
  throw new Error(message);
}

async function checkLayout(page, frame, readGraph, description) {
  const api = frame.locator('.node[data-id="api"]');
  const shared = frame.locator('.node[data-id="kernel"]');
  const checkbox = frame.getByLabel("Show Description");
  await checkbox.check();
  const lines = shared.locator(".node-description");
  await lines.first().waitFor();
  assert.equal((await lines.allTextContents()).join(" "), description);
  assert.ok(Number(await lines.first().getAttribute("y")) >
    Number(await shared.locator(".node-name").getAttribute("y")));
  assert.ok(Number(await lines.last().getAttribute("y")) <
    Number(await shared.locator(".node-sub").getAttribute("y")));

  const toggle = frame.getByRole("button", { name: "Edit layout", exact: true });
  const fit = () => frame.getByRole("button", { name: "Fit", exact: true }).click();
  const drag = async (x, y, dx, dy) => {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 8 });
    await page.mouse.up();
  };
  const edgeAtPointer = () => frame.locator(".edge-handle").evaluateAll(handles => {
    const canvas = document.getElementById("canvas").getBoundingClientRect();
    for (const handle of handles) {
      const points = handle.getAttribute("d").slice(1).split(" L").map(pair => pair.split(" ").map(Number));
      for (let index = 1; index < points.length; index++) {
        const [x, y] = points[index], [previousX, previousY] = points[index - 1];
        if (Math.hypot(x - previousX, y - previousY) < 28) continue;
        const at = new DOMPoint((x + previousX) / 2, (y + previousY) / 2).matrixTransform(handle.getScreenCTM());
        if (document.elementFromPoint(at.x, at.y) === handle)
          return { x: at.x - canvas.x, y: at.y - canvas.y, vertical: x === previousX, edge: +handle.dataset.edge };
      }
    }
  });
  const highlightedLine = (hit) => frame.locator(
    `.edge-group:has(.edge-handle[data-edge="${hit.edge}"]) .edge`);
  await fit();
  const card = api.locator(".card");
  const strokeWidth = locator => locator.evaluate(el => getComputedStyle(el).strokeWidth);
  assert.notEqual(await strokeWidth(card), "3.5px");
  await card.hover();
  assert.equal(await strokeWidth(card), "3.5px");
  const canvas = await frame.locator("#canvas").boundingBox();
  const browseHit = await edgeAtPointer();
  assert.ok(browseHit, "A line segment must be available in browsing mode");
  await page.mouse.move(canvas.x + browseHit.x, canvas.y + browseHit.y);
  assert.equal(await strokeWidth(highlightedLine(browseHit)), "3px");
  assert.notEqual(await strokeWidth(card), "3.5px");
  await toggle.hover();
  assert.equal(await strokeWidth(highlightedLine(browseHit)), "1.6px");
  await toggle.click();
  await fit();
  const alignment = frame.getByLabel("Align selected nodes");
  assert.equal(await alignment.isEnabled(), false);
  const route = frame.locator('.edge[data-from="api"]').first();
  const initialPath = await route.getAttribute("d");
  const box = await api.locator(".card").boundingBox();
  assert.ok(box, "Entry card must be visible");
  const reference = await shared.locator(".card").boundingBox();
  const guides = frame.locator(".alignment-guides line");
  const matchingGuides = () => guides.evaluateAll(lines => {
    const target = document.querySelector('.node[data-id="kernel"] .card').getBoundingClientRect();
    const centerX = target.x + target.width / 2;
    const bounds = lines.map(line => line.getBoundingClientRect());
    return [
      bounds.some(line => line.height > 0 && Math.abs(line.x - centerX) < 0.1),
      bounds.some(line => line.width > 0 && Math.abs(line.y - target.y) < 0.1),
    ];
  });
  const guideX = reference.x + reference.width / 2 + 16 + 2;
  const guideY = reference.y - box.height / 2 + 14 + 2;
  await page.mouse.move(box.x + 16, box.y + 14);
  await page.mouse.down();
  assert.equal(await guides.count(), 0);
  await page.mouse.move(guideX, guideY);
  assert.deepEqual(await matchingGuides(), [true, true]);
  await page.mouse.move(guideX + 12, guideY + 12);
  assert.deepEqual(await matchingGuides(), [false, false]);
  await page.mouse.move(guideX, guideY);
  await page.keyboard.press("Escape");
  await page.mouse.up();
  assert.equal(await guides.count(), 0);
  assert.equal(await route.getAttribute("d"), initialPath);

  await drag(box.x + 16, box.y + 14, 32, 14);
  assert.equal(await guides.count(), 0);
  await waitFor(() => readGraph().nodes.find(n => n.id === "api").appearance,
    "The node position was not saved");
  await waitFor(async () => await route.getAttribute("d") !== initialPath, "The edge did not follow the node");
  const movedPath = await route.getAttribute("d");
  assert.equal(movedPath.split(" L").at(-1), initialPath.split(" L").at(-1));

  const editingCanvas = await frame.locator("#canvas").boundingBox();
  const hit = await edgeAtPointer();
  assert.ok(hit, "A line segment must be available for dragging");
  const nearX = editingCanvas.x + hit.x + (hit.vertical ? 5 : 0);
  const nearY = editingCanvas.y + hit.y + (hit.vertical ? 0 : 5);
  await page.mouse.move(nearX, nearY);
  await page.mouse.down();
  await page.mouse.move(nearX + 20, nearY + 20);
  assert.ok(await frame.locator("#selection-box").isVisible(),
    "Dragging the blank area next to an edge should draw a selection box");
  await page.mouse.up();
  await api.locator(".card").click({ position: { x: 16, y: 14 } });
  await page.mouse.move(editingCanvas.x + hit.x, editingCanvas.y + hit.y);
  assert.equal(await strokeWidth(highlightedLine(hit)), "3px");
  await drag(editingCanvas.x + hit.x, editingCanvas.y + hit.y, hit.vertical ? 22 : 0, hit.vertical ? 0 : 22);
  const bendPoints = await waitFor(() => readGraph().edges[hit.edge].bendPoints,
    "The line adjustment was not saved");
  assert.ok(bendPoints.length > 0);
  await waitFor(() => frame.getByRole("button", { name: "Set background" }).isEnabled(),
    "The line adjustment was not acknowledged");

  const beforeResize = await api.locator(".card").boundingBox();
  const resizeHandle = await api.locator(".resize-handle").boundingBox();
  const position = await api.getAttribute("transform");
  const beforeResizePath = await route.getAttribute("d");
  await drag(resizeHandle.x + resizeHandle.width / 2, resizeHandle.y + resizeHandle.height / 2, 42, 24);
  const resized = await waitFor(() => {
    const appearance = readGraph().nodes.find(n => n.id === "api").appearance;
    return appearance?.width > 0 && appearance?.height > 0 && appearance;
  }, "The card dimensions were not saved");
  await waitFor(() => frame.getByRole("button", { name: "Set background" }).isEnabled(),
    "The card resize was not acknowledged");
  const afterResize = await api.locator(".card").boundingBox();
  assert.ok(afterResize.width > beforeResize.width && afterResize.height > beforeResize.height);
  assert.equal(await api.getAttribute("transform"), position);
  assert.equal(Number(await api.locator(".card").getAttribute("width")), resized.width);
  const resizedPath = await route.getAttribute("d");
  assert.notEqual(resizedPath.split(" L")[0], beforeResizePath.split(" L")[0]);
  assert.equal(resizedPath.split(" L").at(-1), beforeResizePath.split(" L").at(-1));
  assert.deepEqual(readGraph().edges[hit.edge].bendPoints, bendPoints);

  await fit();
  const boxes = await Promise.all((await frame.locator(".node .card").all()).map(node => node.boundingBox()));
  const left = Math.min(...boxes.map(b => b.x)) - 7, top = Math.min(...boxes.map(b => b.y)) - 7;
  const right = Math.max(...boxes.map(b => b.x + b.width)) + 7;
  const bottom = Math.max(...boxes.map(b => b.y + b.height)) + 7;
  const bounds = await frame.locator("#canvas").boundingBox();
  const startsOnBackground = await frame.locator("#canvas").evaluate((el, point) => {
    const r = el.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + point.x, r.top + point.y);
    return hit?.id ?? hit?.tagName;
  }, { x: left - bounds.x, y: top - bounds.y });
  assert.equal(startsOnBackground, "canvas", JSON.stringify({ bounds, left, top, right, bottom }));
  await drag(left, top, right - left, bottom - top);
  const marked = await frame.locator(".node.marked").evaluateAll(nodes => nodes.map(node => node.dataset.id));
  assert.ok(marked.length > 1 && marked.includes("api"), "Expected multiple selected cards, got " + marked.join(", "));
  await frame.getByLabel("Node background color").fill("#aabbcc");
  await frame.getByRole("button", { name: "Set background" }).click();
  await waitFor(() => marked.every(id => readGraph().nodes.find(n => n.id === id).appearance?.background === "#aabbcc"),
    "The background color was not saved on every selected card");
  await frame.getByLabel("Node text color").fill("#224466");
  await frame.getByRole("button", { name: "Set text" }).click();
  await waitFor(() => marked.every(id => readGraph().nodes.find(n => n.id === id).appearance?.text === "#224466"),
    "The text color was not saved on every selected card");
  await waitFor(async () => await api.locator(".card").evaluate(el => getComputedStyle(el).fill) === "rgb(170, 187, 204)",
    "The background color was not rendered");
  assert.equal(await api.locator(".node-name").evaluate(el => getComputedStyle(el).fill), "rgb(34, 68, 102)");

  const row = frame.locator('.node[data-id="row"] .card');
  const col = frame.locator('.node[data-id="col"] .card');
  const rowStart = await row.boundingBox();
  await drag(rowStart.x + 16, rowStart.y + 12, 0, 16);
  await waitFor(() => readGraph().nodes.find(n => n.id === "row").appearance?.y !== undefined,
    "The test row position was not saved");
  await waitFor(() => alignment.isEnabled(), "The test row drag was not acknowledged");
  const rowBox = await row.boundingBox(), colBox = await col.boundingBox();
  const selectX = Math.min(rowBox.x, colBox.x) - 5, selectY = Math.min(rowBox.y, colBox.y) - 5;
  await drag(selectX, selectY,
    Math.max(rowBox.x + rowBox.width, colBox.x + colBox.width) - selectX + 5,
    Math.max(rowBox.y + rowBox.height, colBox.y + colBox.height) - selectY + 5);
  assert.deepEqual(await frame.locator(".node.marked").evaluateAll(nodes => nodes.map(node => node.dataset.id)), ["row", "col"]);
  const xPositions = await frame.locator(".node.marked").evaluateAll(nodes =>
    nodes.map(node => node.transform.baseVal.getItem(0).matrix.e));
  await alignment.selectOption("y-end");
  await waitFor(async () => {
    const a = await row.boundingBox(), b = await col.boundingBox();
    return a && b && Math.abs(a.y + a.height - b.y - b.height) < 0.1;
  }, "Selected cards did not align at the bottom");
  await waitFor(() => alignment.isEnabled(), "The alignment was not acknowledged");
  const aligned = readGraph().nodes.filter(n => n.id === "row" || n.id === "col");
  assert.ok(aligned.every(n => Number.isFinite(n.appearance?.x) && Number.isFinite(n.appearance?.y)));
  aligned.forEach((n, i) => assert.ok(Math.abs(n.appearance.x - xPositions[i]) < 0.01,
    JSON.stringify({ node: n.id, saved: n.appearance.x, original: xPositions[i] })));

  const positioned = await row.boundingBox();
  await drag(positioned.x + 16, positioned.y + 12, 0, 16);
  await waitFor(() => readGraph().nodes.find(n => n.id === "row").appearance.y !== aligned[0].appearance.y,
    "The adjusted row was not saved");
  await waitFor(() => alignment.isEnabled(), "The adjusted row drag was not acknowledged");
  await alignment.hover();
  await alignment.selectOption("y-start");
  await waitFor(() => {
    const [a, b] = readGraph().nodes.filter(n => n.id === "row" || n.id === "col");
    return a.appearance.y === b.appearance.y;
  }, "The top alignment was not saved");
  await waitFor(() => alignment.isEnabled(), "The top alignment was not acknowledged");
  assert.ok(Math.abs((await row.boundingBox()).y - (await col.boundingBox()).y) < 0.1);
  await toggle.click();
  await checkbox.uncheck();
  await frame.locator(".node-description").first().waitFor({ state: "detached" });
}

async function run() {
  assert.ok(
    workspace && host,
    "Set MAP_CALLS_TEST_WORKSPACE and MAP_CALLS_TEST_SERVER.",
  );
  assert.notEqual(
    fs.realpathSync(workspace),
    fs.realpathSync(path.resolve(__dirname, "../..")),
    "Use fixture copies.",
  );
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({
      viewport: { width: 1850, height: 1080 },
    });
    page.setDefaultTimeout(10000);
    const url = new URL(host);
    url.searchParams.set("folder", workspace);
    if (process.env.MAP_CALLS_TOKEN_FILE)
      url.searchParams.set(
        "tkn",
        fs.readFileSync(process.env.MAP_CALLS_TOKEN_FILE, "utf8").trim(),
      );
    await page.goto(url.toString());
    await page.locator(".monaco-workbench").waitFor();
    const tree = page.locator(".explorer-viewlet");
    const fileItem = (name) => tree.getByText(name, { exact: true });
    const folder = fileItem("demo");
    await folder.waitFor();
    const trust = page.getByText("Yes, I trust the authors", { exact: true });
    await Promise.race([
      trust.waitFor({ timeout: 3000 }).catch(() => {}),
      delay(3100),
    ]);
    if (await trust.isVisible()) await trust.click();
    if (!(await fileItem("grid.mapcalls").isVisible())) await folder.click();
    async function open(name, title) {
      await fileItem(name).dblclick();
      return waitFor(async () => {
        for (const frame of page.frames()) {
          if (
            (await frame
              .locator("#title")
              .textContent({ timeout: 150 })
              .catch(() => null)) === title &&
            (await frame.locator(".node").count())
          )
            return frame;
        }
      }, "Graph did not open: " + name);
    }

    for (const demo of [
      {
        name: "grid",
        title: "Grid reduction",
        shared: "kernel",
        target: "sumRange",
        line: 34,
        branches: ["col", "row"],
        exclusive: "pc",
      },
      {
        name: "signal_pipeline",
        title: "Signal pipeline",
        shared: "read",
        target: "sampleAt",
        line: 28,
        branches: ["average", "difference"],
        exclusive: "window",
      },
    ]) {
      const filename = demo.name + ".mapcalls",
        file = path.join(workspace, "demo", filename);
      let frame = await open(filename, demo.title);
      const node = (id) => frame.locator('.node[data-id="' + id + '"]');
      const fold = async (id) => {
        await node(id).locator(".fold").click();
      };
      const transform = () => frame.locator("#world").getAttribute("transform");
      await frame.getByRole("button", { name: "Fit", exact: true }).click();
      const camera = await transform();
      if (demo.name === "grid") await fold("col");
      const before = await node(demo.shared).boundingBox();
      await fold(demo.branches[0]);
      assert.equal(await node(demo.exclusive).count(), 0);
      assert.equal(await node(demo.shared).count(), 1);
      assert.equal(await transform(), camera);
      assert.deepEqual(await node(demo.shared).boundingBox(), before);
      await fold(demo.branches[1]);
      assert.equal(await node(demo.shared).count(), 0);
      await fold(demo.branches[0]);
      assert.equal(await node(demo.shared).count(), 1);
      if (demo.name === "grid")
        assert.equal(await frame.locator(".edge.recursion").count(), 1);
      const target = node(demo.shared);
      const placement = frame.getByLabel("Properties position");
      if (demo.name === "grid") assert.equal(await placement.inputValue(), "right");
      else assert.equal(await placement.inputValue(), "node");
      await placement.selectOption("right");
      await target.click({ button: "right" });
      const area = await frame.locator("#canvas").boundingBox();
      const right = await frame.locator("#panel").boundingBox();
      assert.ok(Math.abs(right.x + right.width - (area.x + area.width - 14)) < 2);
      await placement.selectOption("node");
      await waitFor(async () => {
        const beside = await frame.locator("#panel").boundingBox();
        const card = await target.locator(".card").boundingBox();
        return beside && card && beside.x >= card.x - 1 && beside.x <= card.x + card.width + 1;
      }, "The properties panel did not move to the node");
      await frame.locator("#panel h2").click({ button:"right" });
      // Hit the card margin, then double-click the contents of the properties panel.
      await target.evaluate(el => el.addEventListener("contextmenu", event => {
        const rect = el.querySelector(".card").getBoundingClientRect();
        el.dataset.hitX = (event.clientX - rect.left) / rect.width;
        el.dataset.hitY = (event.clientY - rect.top) / rect.height;
      }, {once:true}));
      await target.click({ button: "right", position: { x: 26, y: 12 } });
      const panel = frame.locator("#panel");
      const hitX = Number(await target.getAttribute("data-hit-x"));
      const hitY = Number(await target.getAttribute("data-hit-y"));
      async function assertPanelOnNode() {
        const card = await target.locator(".card").boundingBox();
        const box = await panel.boundingBox();
        assert.ok(Math.abs(box.x - card.x - hitX * card.width) < 2);
        assert.ok(Math.abs(box.y - card.y - hitY * card.height) < 2);
      }
      await assertPanelOnNode();
      const description = frame.getByLabel("Show Description");
      await description.check();
      await target.locator(".node-description").first().waitFor();
      await assertPanelOnNode();
      await description.uncheck();
      await target.locator(".node-description").first().waitFor({ state: "detached" });
      await assertPanelOnNode();
      await frame.locator("#plus").click();
      await assertPanelOnNode();
      await panel.locator("h2").click({ button: "right" });
      await panel.waitFor({ state: "hidden" });
      await frame.locator("#fit").click();
      await target.click({ button: "right", position: { x: 30, y: 16 } });
      await target.click({ button: "right", position: { x: 5, y: 5 } });
      await panel.waitFor({ state: "hidden" });
      await target.click({ button: "right", position: { x: 5, y: 5 } });
      assert.match(
        await panel.innerText(),
        new RegExp(demo.name + "\\.cc:" + demo.line),
      );
      const sourceLabel = demo.name + ".cc:" + demo.line;
      const subtitle = await target.locator(".node-sub").textContent();
      assert.ok(subtitle.endsWith(".cc:" + demo.line));
      assert.ok(subtitle === sourceLabel ||
        (subtitle.startsWith("…") && sourceLabel.endsWith(subtitle.slice(1))));
      assert.match(await panel.innerText(), /Parameters/);
      await panel.locator("pre").dblclick();
      const value = demo.name === "grid"
        ? "Compute a multidimensional transform for every row."
        : "Edited in the properties panel: " + demo.target;
      await panel.locator("textarea").first().fill(value);
      await panel.locator("textarea").nth(1).fill("Edited parameter");
      await panel.getByText("Save", { exact: true }).click();
      await panel.getByText(value, { exact: true }).waitFor();
      await panel.getByLabel("Close properties").click();
      await target.dblclick();
      assert.equal(await panel.locator("textarea").first().inputValue(), value);
      assert.equal(
        await panel.locator("textarea").nth(1).inputValue(),
        "Edited parameter",
      );
      if (demo.name === "grid") {
        await frame.getByLabel("Show Description").check();
        const lines = target.locator(".node-description");
        await lines.first().waitFor();
        assert.deepEqual(await lines.allTextContents(), [value]);
        const textWidth = await lines.first().evaluate(line => line.getComputedTextLength());
        const width = Number(await target.locator(".card").getAttribute("width"));
        assert.ok(width >= textWidth + 28 && width < textWidth + 30);
      }
      const final = value + " (node)";
      await panel.locator("textarea").first().fill(final);
      await panel.getByText("Save", { exact: true }).click();
      await panel.getByText(final, { exact: true }).waitFor();
      const saved = JSON.parse(fs.readFileSync(file)).nodes.find(
        (n) => n.id === demo.shared,
      );
      assert.equal(saved.description, final);
      assert.equal(saved.parameters[0].description, "Edited parameter");
      await panel.getByLabel("Close properties").click();
      if (demo.name === "grid")
        await checkLayout(page, frame, () => JSON.parse(fs.readFileSync(file)), final);
      const stateBefore = await transform(),
        count = await frame.locator(".node").count();
      await target.click({ modifiers: ["Control"] });
      await page
        .locator(".editor-group-container.active .tab.active")
        .filter({ hasText: demo.name + ".cc" })
        .waitFor();
      await page
        .getByText("Ln " + demo.line + ", Col 1", { exact: true })
        .first()
        .waitFor();
      assert.ok((await page.locator(".editor-group-container").count()) >= 2);
      assert.equal(await transform(), stateBefore);
      assert.equal(await frame.locator(".node").count(), count);
      // Dispose the graph tab and reopen the serialized document.
      await page
        .locator(".tabs-container .tab")
        .filter({ hasText: filename })
        .first()
        .click({ button: "middle" });
      frame = await open(filename, demo.title);
      if (demo.name === "grid") {
        const api = node("api");
        const { x, y, width, height } = JSON.parse(fs.readFileSync(file)).nodes.find(n => n.id === "api").appearance;
        assert.equal(await api.getAttribute("transform"), "translate(" + x + " " + y + ")");
        assert.equal(Number(await api.locator(".card").getAttribute("width")), width);
        assert.equal(Number(await api.locator(".card").getAttribute("height")), height);
        assert.equal(await api.locator(".card").evaluate(el => getComputedStyle(el).fill), "rgb(170, 187, 204)");
        for (const id of ["row", "col"]) {
          const { x, y } = JSON.parse(fs.readFileSync(file)).nodes.find(n => n.id === id).appearance;
          assert.equal(await node(id).getAttribute("transform"), "translate(" + x + " " + y + ")");
        }
      }
      assert.equal(await frame.getByLabel("Properties position").inputValue(), "node");
      await node(demo.shared).click({ button: "right" });
      await frame.locator("#panel").getByText(final, { exact: true }).waitFor();
      await frame.locator("#panel").getByLabel("Close properties").click();
      console.log(
        demo.name +
          " passed folding, properties, both edits, disk save, reopen and definition jump.",
      );
      // Close the source group before the next demo.
      const sourceTab = page
        .locator(".tabs-container .tab")
        .filter({ hasText: demo.name + ".cc" })
        .first();
      if (await sourceTab.isVisible())
        await sourceTab.click({ button: "middle" });
    }
  } finally {
    await browser.close();
  }
}
run().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
