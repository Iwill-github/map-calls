<p align="center">
<img src="assets/map-calls-logo.png" alt="Map Calls" width="300" />
</p>

<h1 align="center">Map Calls — Interactive call graphs for VS Code</h1>

<p align="center">
<img src="assets/mit-license-badge.png" alt="MIT License" width="90" />
</p>

<div align="center">

**English** · [简体中文](README.zh-CN.md)

</div>

[Examples](#examples) · [Install](#install) · [Quick start](#quick-start)

The Codex skill traces calls from source into a `.calls.json` document. The Map Calls VS Code extension lays it out, edits function notes and opens definitions beside the graph. Shared callees appear once and recursive edges point back to their targets.

Open the source repository as a workspace folder and install the VSIX from [GitHub Releases](https://github.com/Iwill-github/map-calls/releases) using **Extensions → … → Install from VSIX…**. In a WSL or SSH window, install the extension on the workspace host. Open [grid.calls.json](demo/grid.calls.json) or [signal_pipeline.calls.json](demo/signal_pipeline.calls.json) to try it.

- Click a node’s **− / +** control to fold or expand its outgoing calls. Drag the background to pan. Use the zoom controls or Ctrl + wheel to zoom.
- Right-click anywhere on a node to open its properties. Right-click the panel or the same node again to close it. Double-click the node or its open properties to edit the descriptions. **Save** writes them to the graph file.
- Ctrl-click a node to open its definition beside the graph. Source paths resolve from the workspace folder containing the graph. For a standalone file the graph’s own folder is used.
- **Export .drawio** writes a fully expanded, editable drawing.

The **Properties position** setting above the graph defaults to **Right**. Choose **At node** to place the panel at the selected function. VS Code remembers the setting for future graphs.

## Examples

<table>
<tr><th width="50%">Grid reduction</th><th width="50%">Signal pipeline</th></tr>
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

Open the example graphs in VS Code. [Grid reduction](demo/grid.calls.json) · [Signal pipeline](demo/signal_pipeline.calls.json)

## Install

### VS Code extension

Download the VSIX from [GitHub Releases](https://github.com/Iwill-github/map-calls/releases) and run the following command from the directory containing the download. For WSL or Remote SSH, run it in the integrated terminal of the connected VS Code window.

```sh
code --install-extension ./map-calls-0.1.1.vsix
```

### Codex skill

From the root of a checkout, copy the skill into your personal Codex skills directory.

```sh
skill_dir="${CODEX_HOME:-$HOME/.codex}/skills/map-calls"
mkdir -p "$skill_dir"
cp -R SKILL.md LICENSE agents demo "$skill_dir/"
```

## Quick start

Open Codex in this repository and choose an example prompt.

### Grid reduction

```text
Use $map-calls to trace calls from sumGrid in demo/grid.cc. Start with sumColumn collapsed and write codex/reports/sumGrid.calls.json.
```

Open the generated file in VS Code. Expand `sumColumn` to reveal `makeColumnView`, `gridElement`, and `elementOffset`. Collapse it again to hide those three levels while `sumRow` and the shared `sumRange` stay visible. Expand `sumRange` to see its call to `readValue`.

### Signal pipeline

```text
Use $map-calls to trace calls from analyzeSignal in demo/signal_pipeline.cc. Start with updateStats collapsed and write codex/reports/analyzeSignal.calls.json.
```

In VS Code, expand `updateStats` to see how `trackPeak` uses `sampleMagnitude`. The two purple edges from `summarizeSignal` identify the possible targets of the filter function pointer. Right-click the entry node to see its signature, parameters, and source location.

## Use in your own repository

Give Codex a function, module directory, or repository path and a destination directory or `.calls.json` filename. You can also specify a maximum trace depth, an initial expansion depth, or branches to collapse. Include the relevant build target or configuration if the call path depends on it.

The diagram uses the language of the request. Chinese prompts produce Chinese labels and descriptions, and English prompts produce English ones. You can explicitly request either language. Function names, signatures, source paths, and condition expressions appear as written in the source.

## License

[MIT License](LICENSE)
