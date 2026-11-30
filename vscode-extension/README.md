# Map Calls

<div align="center">

**English** · [简体中文](https://github.com/Iwill-github/map-calls/blob/main/vscode-extension/README.zh-CN.md)

</div>

[Examples](#examples) · [Install](#install) · [Quick start](#quick-start)

Open a `.mapcalls` file in VS Code to explore the calls from a source entry point. Open the containing source repository as a workspace folder so definition paths resolve on the correct local, WSL or Remote SSH filesystem.

## Examples

<table>
<tr><th colspan="2">Fold and expand child calls</th></tr>
<tr>
<td><a href="https://raw.githubusercontent.com/Iwill-github/map-calls/main/assets/grid-fold.gif"><img src="https://raw.githubusercontent.com/Iwill-github/map-calls/main/assets/grid-fold.gif" alt="grid — Fold and expand child calls" width="100%"></a></td>
<td><a href="https://raw.githubusercontent.com/Iwill-github/map-calls/main/assets/signal_pipeline-fold.gif"><img src="https://raw.githubusercontent.com/Iwill-github/map-calls/main/assets/signal_pipeline-fold.gif" alt="signal pipeline — Fold and expand child calls" width="100%"></a></td>
</tr>
<tr><th colspan="2">Right-click to open and close properties</th></tr>
<tr>
<td><a href="https://raw.githubusercontent.com/Iwill-github/map-calls/main/assets/grid-props.gif"><img src="https://raw.githubusercontent.com/Iwill-github/map-calls/main/assets/grid-props.gif" alt="grid — Right-click to open and close properties" width="100%"></a></td>
<td><a href="https://raw.githubusercontent.com/Iwill-github/map-calls/main/assets/signal_pipeline-props.gif"><img src="https://raw.githubusercontent.com/Iwill-github/map-calls/main/assets/signal_pipeline-props.gif" alt="signal pipeline — Right-click to open and close properties" width="100%"></a></td>
</tr>
<tr><th colspan="2">Ctrl + left-click to open the definition beside the graph</th></tr>
<tr>
<td><a href="https://raw.githubusercontent.com/Iwill-github/map-calls/main/assets/grid-jump.gif"><img src="https://raw.githubusercontent.com/Iwill-github/map-calls/main/assets/grid-jump.gif" alt="grid — Ctrl + left-click to open the definition beside the graph" width="100%"></a></td>
<td><a href="https://raw.githubusercontent.com/Iwill-github/map-calls/main/assets/signal_pipeline-jump.gif"><img src="https://raw.githubusercontent.com/Iwill-github/map-calls/main/assets/signal_pipeline-jump.gif" alt="signal pipeline — Ctrl + left-click to open the definition beside the graph" width="100%"></a></td>
</tr>
</table>

Open an example graph in VS Code. [grid.mapcalls](../demo/grid.mapcalls) · [signal_pipeline.mapcalls](../demo/signal_pipeline.mapcalls)

## Install

Download the VSIX under **Assets** on the latest release page. Run the command below in the download directory, or choose **Extensions → … → Install from VSIX…**. For WSL or Remote SSH, use the integrated terminal of the connected window. [Latest release](https://github.com/Iwill-github/map-calls/releases/latest)

```sh
code --install-extension ./map-calls-0.1.1.vsix
```

v0.1.1 opens `.calls.json` graphs. To open the `.mapcalls` files generated in the quick start below, build the VSIX from this checkout and select it with **Install from VSIX…**. [Build instructions](#build)

### Build

From `vscode-extension/` with Node.js 22 or newer:

```sh
npm ci
npm test
npm run package
```

<details>
<summary>Dependency licenses and interaction tests</summary>

Layout uses [Eclipse Layout Kernel (elkjs)](https://github.com/kieler/elkjs), distributed under EPL-2.0. JSON token edits use [jsonc-parser](https://github.com/microsoft/node-jsonc-parser), distributed under MIT. Their licenses are included in the installation package.

For the mouse-interaction tests, install the VSIX in an OpenVSCode Server test instance and copy the repository's `demo/` folder into a disposable workspace. Install Chromium with `npx playwright-core install chromium`. Run `node test/workbench.js` with `MAP_CALLS_TEST_SERVER` set to the workbench URL and `MAP_CALLS_TEST_WORKSPACE` set to that workspace's absolute path. The test opens both graphs, edits the copies, and checks the cursor and editor groups. A server connection token can be supplied via `MAP_CALLS_TOKEN_FILE`.

</details>

## Quick start

```text
$map-calls Trace calls from sumGrid in demo/grid.cc. Start with sumColumn collapsed and write codex/reports/sumGrid.mapcalls.
```

```text
$map-calls Trace calls from analyzeSignal in demo/signal_pipeline.cc. Start with updateStats collapsed and write codex/reports/analyzeSignal.mapcalls.
```

Start Codex in the repository root and enter either prompt above. Then open the repository root in VS Code and select the generated `.mapcalls` file in `codex/reports/`.

- Click a node’s **− / +** control to fold or expand its outgoing calls. Drag the background to pan. Use the zoom controls or Ctrl + wheel to zoom. Choose **Fit** to frame all visible nodes.
- Right-click anywhere on a node to open its properties. Right-click the panel or the same node again to close it. Double-click the node or its open properties to edit the descriptions. **Save** writes them to the graph file.
- Ctrl-click a node to open its definition beside the graph. Source paths resolve from the workspace folder containing the graph. For a standalone file the graph’s own folder is used. The bundled demos open the source files next to their graphs in the skill’s `demo/` directory.

The **Properties position** setting above the graph defaults to **Right**. Choose **At node** to place the panel at the selected function. VS Code remembers the setting for future graphs.

A `.mapcalls` file contains JSON. Use **Reopen Editor With… → Text Editor** to inspect it. Existing `.calls.json` graphs still open and save.
