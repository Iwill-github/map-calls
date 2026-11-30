# Map Calls

Open a `.calls.json` file in VS Code to explore the calls from a source entry point. Open the containing source repository as a workspace folder so definition paths resolve on the correct local, WSL or Remote SSH filesystem.

Click **− / +** on a node to fold its descendants. Right-click a node to inspect its signature, parameters and definition. Double-click the node or its properties to edit descriptions and save them to the graph. Ctrl-click the node to open the source beside the graph. Drag the background to pan or use **Fit** to frame the visible graph. **Export .drawio** saves the full graph as an editable drawing.

Download the VSIX from [GitHub Releases](https://github.com/Iwill-github/map-calls/releases) and choose **Extensions → … → Install from VSIX…**. Find two example graphs and their C++ sources in the repository's [demo directory](https://github.com/Iwill-github/map-calls/tree/main/demo).

To install from the command line, open a terminal in the directory containing the downloaded VSIX. For WSL or Remote SSH, use the integrated terminal of the connected VS Code window.

```sh
code --install-extension ./map-calls-0.1.0.vsix
```

## Examples

Right-click the shared `sumRange` node to inspect its signature and parameters.

![Grid reduction with sumRange properties open](https://raw.githubusercontent.com/Iwill-github/map-calls/main/assets/grid-properties.png)

Ctrl-click `summarizeSignal` to open its definition beside the call graph.

![Signal pipeline with the function definition open at line 80](https://raw.githubusercontent.com/Iwill-github/map-calls/main/assets/signal-source.png)

## Build

From `vscode-extension/` with Node.js 22 or newer:

```sh
npm ci
npm test
npm run package
```

Layout uses [Eclipse Layout Kernel (elkjs)](https://github.com/kieler/elkjs), distributed under EPL-2.0. JSON token edits use [jsonc-parser](https://github.com/microsoft/node-jsonc-parser), distributed under MIT. Their licenses are included in the installation package.



For the mouse-interaction tests, install the VSIX in an OpenVSCode Server test instance and copy the repository's `demo/` folder into a disposable workspace. Install Chromium with `npx playwright-core install chromium`. Run `node test/workbench.js` with `MAP_CALLS_TEST_SERVER` set to the workbench URL and `MAP_CALLS_TEST_WORKSPACE` set to that workspace's absolute path. The test opens both graphs, edits the copies, and checks the cursor and editor groups. A server connection token can be supplied via `MAP_CALLS_TOKEN_FILE`.
