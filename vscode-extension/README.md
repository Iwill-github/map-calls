# Map Calls

<div align="center">

**English** · [简体中文](https://github.com/Iwill-github/map-calls/blob/main/vscode-extension/README.zh-CN.md)

</div>

Open a `.calls.json` file in VS Code to explore the calls from a source entry point. Open the containing source repository as a workspace folder so definition paths resolve on the correct local, WSL or Remote SSH filesystem.

Click **− / +** on a node to fold its descendants. Right-click a node to open its properties. Right-click the panel or the same node again to close it. Double-click the node or its properties to edit descriptions and save them to the graph. Ctrl-click the node to open the source beside the graph. Drag the background to pan or use **Fit** to frame the visible graph. **Export .drawio** saves the full graph as an editable drawing.

Download the VSIX from [GitHub Releases](https://github.com/Iwill-github/map-calls/releases) and choose **Extensions → … → Install from VSIX…**. Find two example graphs and their C++ sources in the repository's [demo directory](https://github.com/Iwill-github/map-calls/tree/main/demo).

To install from the command line, open a terminal in the directory containing the downloaded VSIX. For WSL or Remote SSH, use the integrated terminal of the connected VS Code window.

```sh
code --install-extension ./map-calls-0.1.1.vsix
```

The **Properties position** setting above the graph defaults to **Right**. Choose **At node** to place the panel at the selected function. VS Code remembers the setting for future graphs.

## Examples

<table>
<tr><th width="50%">Grid reduction</th><th width="50%">Signal pipeline</th></tr>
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

Open the example graphs in VS Code. [Grid reduction](https://github.com/Iwill-github/map-calls/blob/main/demo/grid.calls.json) · [Signal pipeline](https://github.com/Iwill-github/map-calls/blob/main/demo/signal_pipeline.calls.json)

## Build

From `vscode-extension/` with Node.js 22 or newer:

```sh
npm ci
npm test
npm run package
```

Layout uses [Eclipse Layout Kernel (elkjs)](https://github.com/kieler/elkjs), distributed under EPL-2.0. JSON token edits use [jsonc-parser](https://github.com/microsoft/node-jsonc-parser), distributed under MIT. Their licenses are included in the installation package.



For the mouse-interaction tests, install the VSIX in an OpenVSCode Server test instance and copy the repository's `demo/` folder into a disposable workspace. Install Chromium with `npx playwright-core install chromium`. Run `node test/workbench.js` with `MAP_CALLS_TEST_SERVER` set to the workbench URL and `MAP_CALLS_TEST_WORKSPACE` set to that workspace's absolute path. The test opens both graphs, edits the copies, and checks the cursor and editor groups. A server connection token can be supplied via `MAP_CALLS_TOKEN_FILE`.
