"use strict";
const vscode = require("vscode");
const fs = require("node:fs");
const { randomBytes } = require("node:crypto");
const {
  definitionUri,
  parseGraph,
  propertyEdits,
  layout,
  drawio,
} = require("./graph");

async function openSource(graphUri, source) {
  const folder = vscode.workspace.getWorkspaceFolder(graphUri);
  const uri = definitionUri(vscode.Uri, graphUri, folder?.uri, source);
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
          "@CSS@",
          web.asWebviewUri(vscode.Uri.joinPath(media, "editor.css")).toString(),
        )
        .replaceAll(
          "@JS@",
          web.asWebviewUri(vscode.Uri.joinPath(media, "editor.js")).toString(),
        );

      let layoutKey, cachedScene;
      function sceneFor(graph) {
        const key = JSON.stringify([
          graph.nodes.map((n) => [n.id, n.name]),
          graph.edges.map((e) => [e.from, e.to, e.label]),
        ]);
        if (key !== layoutKey) {
          cachedScene = layout(graph);
          layoutKey = key;
        }
        return cachedScene;
      }
      const report = (type, err) =>
        web.postMessage({ type, message: err.message || String(err) });
      async function refresh() {
        const version = doc.version;
        try {
          const graph = parseGraph(doc.getText());
          const scene = await sceneFor(graph);
          if (version === doc.version)
            await web.postMessage({ type: "graph", graph, scene, version });
        } catch (err) {
          if (version === doc.version) await report("invalid", err);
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
          if (m.type === "ready") {
          await sendPlacement();
          return await refresh();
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
          if (m.type === "save") {
            if (saving) throw new Error("A save is in progress.");
            if (doc.version !== m.version)
              throw new Error(
                "The document changed. Reopen the properties to edit the current version.",
              );
            saving = true;
            try {
              const edits = propertyEdits(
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
              await web.postMessage({ type: "saved", id: m.id });
            } finally {
              saving = false;
            }
          } else if (m.type === "source") {
            const node = parseGraph(doc.getText()).nodes.find(
              (n) => n.id === m.id,
            );
            if (node?.source) await openSource(doc.uri, node.source);
          } else if (m.type === "export") {
            const graph = parseGraph(doc.getText());
            const uri = await vscode.window.showSaveDialog({
              defaultUri: doc.uri.with({
                path: doc.uri.path.replace(/\.json$/i, ".drawio"),
              }),
              filters: { "draw.io": ["drawio"] },
            });
            if (uri) {
              if (!uri.path.toLowerCase().endsWith(".drawio"))
                throw new Error("Choose a .drawio file.");
              await vscode.workspace.fs.writeFile(
                uri,
                Buffer.from(drawio(graph, await sceneFor(graph))),
              );
            }
          }
        } catch (err) {
          await report("error", err);
        }
      });
      const changes = vscode.workspace.onDidChangeTextDocument((e) => {
        if (e.document === doc) void refresh();
      });
      panel.onDidDispose(() => {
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
