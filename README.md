<p align="center">
<img src="assets/map-calls-logo.png" alt="Map Calls" width="300" />
</p>

<h1 align="center">Map Calls — Interactive call graphs for VS Code</h1>

<p align="center">
<a href="https://github.com/Iwill-github/map-calls/releases/latest"><img src="https://img.shields.io/github/v/release/Iwill-github/map-calls?label=version&amp;color=blue" alt="Latest release version" height="20" /></a>
<a href="https://github.com/Iwill-github/map-calls/stargazers"><img src="https://img.shields.io/github/stars/Iwill-github/map-calls?label=Stars&amp;logo=github" alt="GitHub stars" height="20" /></a>
<img src="assets/mit-license-badge.png" alt="MIT License" width="90" />
</p>

<div align="center">

**English** · [简体中文](README.zh-CN.md)

</div>

[Examples](#examples) · [Install](#install) · [Quick start](#quick-start)

The Codex skill traces calls from source into a `.mapcalls` document. The Map Calls VS Code extension lays it out, edits function notes and opens definitions beside the graph. Shared callees appear once and recursive edges point back to their targets.

## Examples

<table>
<tr><th colspan="2">Fold and expand child calls</th></tr>
<tr>
<td><a href="assets/grid-fold.gif"><img src="assets/grid-fold.gif" alt="grid — Fold and expand child calls" width="100%"></a></td>
<td><a href="assets/signal_pipeline-fold.gif"><img src="assets/signal_pipeline-fold.gif" alt="signal pipeline — Fold and expand child calls" width="100%"></a></td>
</tr>
<tr><th colspan="2">Right-click to open and close properties</th></tr>
<tr>
<td><a href="assets/grid-props.gif"><img src="assets/grid-props.gif" alt="grid — Right-click to open and close properties" width="100%"></a></td>
<td><a href="assets/signal_pipeline-props.gif"><img src="assets/signal_pipeline-props.gif" alt="signal pipeline — Right-click to open and close properties" width="100%"></a></td>
</tr>
<tr><th colspan="2">Ctrl + left-click to open the definition beside the graph</th></tr>
<tr>
<td><a href="assets/grid-jump.gif"><img src="assets/grid-jump.gif" alt="grid — Ctrl + left-click to open the definition beside the graph" width="100%"></a></td>
<td><a href="assets/signal_pipeline-jump.gif"><img src="assets/signal_pipeline-jump.gif" alt="signal pipeline — Ctrl + left-click to open the definition beside the graph" width="100%"></a></td>
</tr>
</table>

Open an example graph in VS Code. [grid.mapcalls](demo/grid.mapcalls) · [signal_pipeline.mapcalls](demo/signal_pipeline.mapcalls)

## Install

### VS Code extension

Download `map-calls-0.1.1.vsix` into `vscode-extension/`, then run the following command from the repository root. For WSL or Remote SSH, use the integrated terminal of the connected window. [Latest release](https://github.com/Iwill-github/map-calls/releases/latest) · [Build from source](#build-from-source)

```sh
code --install-extension ./vscode-extension/map-calls-0.1.1.vsix
```

In VS Code, you can also choose **Extensions → … → Install from VSIX…** and select the downloaded or built package.

### Build from source

With Node.js 22 or newer, run these commands from the repository root.

```sh
cd vscode-extension
npm ci
npm test
npm run package
```

<details>
<summary>Dependency licenses and interaction tests</summary>

Layout uses Eclipse Layout Kernel (elkjs), distributed under EPL-2.0. JSON token edits use jsonc-parser, distributed under MIT. The VSIX includes both licenses. [elkjs](https://github.com/kieler/elkjs) · [jsonc-parser](https://github.com/microsoft/node-jsonc-parser)

For the mouse-interaction tests, install the VSIX in an OpenVSCode Server test instance and copy the repository's `demo/` folder into a disposable workspace. In `vscode-extension/`, run `npx playwright-core install chromium`. Set `MAP_CALLS_TEST_SERVER` to the workbench URL and `MAP_CALLS_TEST_WORKSPACE` to the workspace's absolute path, then run `node test/workbench.js`. The test opens both graphs, edits the copies, and checks the cursor and editor groups. If the server requires a connection token, set `MAP_CALLS_TOKEN_FILE` to the token file path.

</details>

### Codex skill

From the root of a checkout, copy the skill into your personal Codex skills directory.

```sh
skill_dir="${CODEX_HOME:-$HOME/.codex}/skills/map-calls"
mkdir -p "$skill_dir"
cp -R SKILL.md LICENSE agents demo "$skill_dir/"
```

## Quick start

```text
$map-calls Trace calls from sumGrid in demo/grid.cc. Save the call graph in codex/reports/.
```

```text
$map-calls Trace calls from analyzeSignal in demo/signal_pipeline.cc. Save the call graph in codex/reports/.
```

Start Codex in the repository root and enter either prompt above. Then open the repository root in VS Code and select the generated `.mapcalls` file in `codex/reports/`.

Give Codex a function, module directory, or repository path and a destination directory or `.mapcalls` filename. You can also specify a maximum trace depth, an initial expansion depth, or branches to collapse. Include the relevant build target or configuration if the call path depends on it.

The diagram uses the language of the request. Chinese prompts produce Chinese labels and descriptions, and English prompts produce English ones. You can explicitly request either language. Function names, signatures, source paths, and condition expressions appear as written in the source.

- Click a node’s **− / +** control to fold or expand its outgoing calls. Drag the background to pan. Use the zoom controls or Ctrl + wheel to zoom. Choose **Fit** to frame all visible nodes.
- Right-click anywhere on a node to open its properties. Right-click the panel or the same node again to close it. Double-click the node or its open properties to edit the descriptions. **Save** writes them to the graph file.
- Ctrl-click a node to open its definition beside the graph. Project graphs use absolute paths on the machine hosting the source. The bundled demos open the source files next to their graphs in the skill’s `demo/` directory.

The **Properties position** setting above the graph defaults to **Right**. Choose **At node** to place the panel at the selected function. VS Code remembers the setting for future graphs.

A `.mapcalls` file contains JSON. Use **Reopen Editor With… → Text Editor** to inspect it.

[MIT License](LICENSE)
