# Map Calls

Open a `.calls.json` file in VS Code to explore the calls from a source entry point. Open the containing source repository as a workspace folder so definition paths resolve on the correct local, WSL or Remote SSH filesystem.

Click **− / +** on a node to fold its descendants. Right-click a node to inspect its signature, parameters and definition. Double-click the node or its properties to edit descriptions and save them to the graph. Ctrl-click the node to open the source beside the graph. Drag the background to pan or use **Fit** to frame the visible graph. **Export .drawio** saves the full graph as an editable drawing.

Download the VSIX from [GitHub Releases](https://github.com/Iwill-github/map-calls/releases) and choose **Extensions → … → Install from VSIX…**. Find two example graphs and their C++ sources in the repository's [demo directory](https://github.com/Iwill-github/map-calls/tree/main/demo).

## Build

From `vscode-extension/` with Node.js 22 or newer:

```sh
npm ci
npm test
npm run package
```

Layout uses [Eclipse Layout Kernel (elkjs)](https://github.com/kieler/elkjs), distributed under EPL-2.0. JSON token edits use [jsonc-parser](https://github.com/microsoft/node-jsonc-parser), distributed under MIT. Their licenses are included in the installation package.



For the mouse-interaction tests, install the VSIX in an OpenVSCode Server test instance and copy the repository's `demo/` folder into a disposable workspace. Install Chromium with `npx playwright-core install chromium`. Run `node test/workbench.js` with `MAP_CALLS_TEST_SERVER` set to the workbench URL and `MAP_CALLS_TEST_WORKSPACE` set to that workspace's absolute path. The test opens both graphs, edits the copies, and checks the cursor and editor groups. A server connection token can be supplied via `MAP_CALLS_TOKEN_FILE`.
