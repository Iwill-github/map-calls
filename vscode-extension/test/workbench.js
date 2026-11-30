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
    if (!(await fileItem("grid.calls.json").isVisible())) await folder.click();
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
      const filename = demo.name + ".calls.json",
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
      const beside = await frame.locator("#panel").boundingBox();
      const card = await target.boundingBox();
      assert.ok(beside.x >= card.x && beside.x <= card.x + card.width);
      await frame.locator("#panel h2").click({ button:"right" });
      // Hit the card margin, then double-click the contents of the properties panel.
      await target.evaluate(el => el.addEventListener("contextmenu", event => {
        const rect = el.querySelector(".card").getBoundingClientRect();
        el.dataset.hitX = (event.clientX - rect.left) / rect.width;
        el.dataset.hitY = (event.clientY - rect.top) / rect.height;
      }, {once:true}));
      await target.click({ button: "right", position: { x: 26, y: 12 } });
      const panel = frame.locator("#panel");
      async function assertPanelOnNode() {
        const card = await target.locator(".card").boundingBox();
        const box = await panel.boundingBox();
        const hitX = Number(await target.getAttribute("data-hit-x"));
        const hitY = Number(await target.getAttribute("data-hit-y"));
        assert.ok(Math.abs(box.x - card.x - hitX * card.width) < 2);
        assert.ok(Math.abs(box.y - card.y - hitY * card.height) < 2);
      }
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
      assert.match(await panel.innerText(), /Parameters/);
      await panel.locator("pre").dblclick();
      const value = "Edited in the properties panel: " + demo.target;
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
