"use strict";
const vscode = require("vscode");
const fs = require("node:fs");
const { randomBytes } = require("node:crypto");
const {
  definitionUri,
  parseGraph,
  propertyEdits,
  layoutEdits,
  layout,
} = require("./graph");

async function openSource(graphUri, source, sourceBase) {
  const folder = vscode.workspace.getWorkspaceFolder(graphUri);
  const uri = definitionUri(vscode.Uri, graphUri, folder?.uri, source, sourceBase);
  const doc = await vscode.workspace.openTextDocument(uri);
  if (source.line > doc.lineCount)
    throw new Error("The definition line is beyond the end of " + source.path);
  const line = new vscode.Position(source.line - 1, 0);
  await vscode.window.showTextDocument(doc, {
    viewColumn: vscode.ViewColumn.Beside,
    selection: new vscode.Range(line, line),
    preview: true,
  });
}

function activate(context) {
  const media = vscode.Uri.joinPath(context.extensionUri, "media");
  const template = fs.readFileSync(
    context.asAbsolutePath("media/editor.html"),
    "utf8",
  );
  const provider = {
    resolveCustomTextEditor(doc, panel) {
      const web = panel.webview;
      web.options = { enableScripts: true, localResourceRoots: [media] };
      const nonce = randomBytes(20).toString("hex");
      web.html = template
        .replaceAll("@NONCE@", nonce)
        .replaceAll("@ORIGIN@", web.cspSource)
        .replaceAll(
          "@NODE_SIZE@",
          web.asWebviewUri(vscode.Uri.joinPath(media, "node-size.js")).toString(),
        )
        .replaceAll(
          "@CSS@",
          web.asWebviewUri(vscode.Uri.joinPath(media, "editor.css")).toString(),
        )
        .replaceAll(
          "@JS@",
          web.asWebviewUri(vscode.Uri.joinPath(media, "editor.js")).toString(),
        );

      let layoutKey, cachedScene, showDescription = false;
      function sceneFor(graph, sizes) {
        const key = JSON.stringify([
          graph.nodes.map((n) => n.id),
          sizes,
          graph.edges.map((e) => [e.from, e.to, e.label]),
        ]);
        if (key !== layoutKey) {
          cachedScene = layout(graph, showDescription, sizes).catch(error => {
            if (layoutKey === key) layoutKey = undefined;
            throw error;
          });
          layoutKey = key;
        }
        return cachedScene;
      }
      const report = (type, err) =>
        web.postMessage({ type, message: err.message || String(err) });
      let refreshCount = 0, measurement;
      async function refresh() {
        const request = ++refreshCount;
        const version = doc.version;
        measurement?.resolve();
        try {
          const graph = parseGraph(doc.getText());
          const response = new Promise(resolve => { measurement = { request, resolve }; });
          const posted = await web.postMessage({ type: "measure", request, nodes: graph.nodes, showDescription });
          if (!posted) return;
          const sizes = await response;
          if (request !== refreshCount || version !== doc.version) return;
          if (!Array.isArray(sizes) || sizes.length !== graph.nodes.length || sizes.some(size =>
            !Number.isFinite(size?.width) || size.width <= 0 ||
            !Number.isFinite(size?.height) || size.height <= 0 ||
            !Array.isArray(size?.description) || size.description.some(line => typeof line !== "string")
          )) throw new Error("Invalid card measurements.");
          const scene = await sceneFor(graph, sizes);
          if (request === refreshCount && version === doc.version)
            await web.postMessage({ type: "graph", graph, scene, version });
        } catch (err) {
          if (request === refreshCount && version === doc.version) await report("invalid", err);
        } finally {
          if (measurement?.request === request) measurement = undefined;
        }
      }

      const config = () => vscode.workspace.getConfiguration("mapCalls", doc.uri);
      const sendPlacement = () => web.postMessage({
        type: "placement",
        value: config().get("propertiesPosition", "right"),
      });
      const preferences = vscode.workspace.onDidChangeConfiguration(e => {
        if (e.affectsConfiguration("mapCalls.propertiesPosition", doc.uri)) void sendPlacement();
      });
      let saving = false;
      const messages = web.onDidReceiveMessage(async (m) => {
        try {
          if (m.type === "ready" || m.type === "description") {
            showDescription = m.showDescription === true;
            if (m.type === "ready") await sendPlacement();
            return await refresh();
          }
          if (m.type === "measured") {
            if (measurement?.request === m.request) measurement.resolve(m.sizes);
            return;
          }
          if (m.type === "placement" && ["right", "node"].includes(m.value)) {
            const settings = config();
            const current = settings.inspect("propertiesPosition");
            const target = current?.workspaceValue !== undefined
              ? vscode.ConfigurationTarget.Workspace : vscode.ConfigurationTarget.Global;
            try {
              await settings.update("propertiesPosition", m.value, target);
            } finally { await sendPlacement(); }
            return;
          }
          if (m.type === "save" || m.type === "save-layout") {
            if (saving) throw new Error("A save is in progress.");
            if (doc.version !== m.version)
              throw new Error(
                "The document changed. Apply your edit again to the current version.",
              );
            saving = true;
            try {
              const edits = m.type === "save-layout" ? layoutEdits(doc.getText(), m.update) : propertyEdits(
                doc.getText(),
                m.id,
                m.description,
                m.parameters,
              );
              const edit = new vscode.WorkspaceEdit();
              edit.set(
                doc.uri,
                edits.map((e) =>
                  vscode.TextEdit.replace(
                    new vscode.Range(
                      doc.positionAt(e.offset),
                      doc.positionAt(e.offset + e.length),
                    ),
                    e.content,
                  ),
                ),
              );
              if (edits.length && !(await vscode.workspace.applyEdit(edit)))
                throw new Error("VS Code could not apply the edit.");
              if (!(await doc.save()))
                throw new Error("VS Code could not save the graph.");
              await refresh();
              await web.postMessage({ type: "saved", id: m.id, layout: m.type === "save-layout" });
            } finally {
              saving = false;
            }
          } else if (m.type === "source") {
            const graph = parseGraph(doc.getText());
            const node = graph.nodes.find(
              (n) => n.id === m.id,
            );
            if (node?.source) await openSource(doc.uri, node.source, graph.sourceBase);
          }
        } catch (err) {
          await web.postMessage({
            type: "error", message: err.message || String(err), layout: m.type === "save-layout",
          });
        }
      });
      const changes = vscode.workspace.onDidChangeTextDocument((e) => {
        if (e.document === doc) void refresh();
      });
      panel.onDidDispose(() => {
        refreshCount++;
        measurement?.resolve();
        messages.dispose();
        preferences.dispose();
        changes.dispose();
      });
    },
  };
  context.subscriptions.push(
    vscode.window.registerCustomEditorProvider("mapCalls.graph", provider, {
      webviewOptions: { retainContextWhenHidden: true },
    }),
  );
}
module.exports = { activate };
