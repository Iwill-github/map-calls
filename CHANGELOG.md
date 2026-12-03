# Changelog

## [0.1.2] - 2026-12-03

- Added **Edit layout** for moving and resizing nodes, aligning selected nodes, changing their colors, and adjusting call lines. The graph file stores these edits.
- Added dashed guides that appear when a dragged node's edges or centers align with another visible node.
- Added a **Show Description** toggle for node cards and a remembered choice of where the properties panel opens.
- Made `.mapcalls` the native graph format and retired draw.io export. The extension still opens existing `.calls.json` files.
- Added support for absolute source paths in project graphs. Bundled examples resolve their source files relative to the graph.

## [0.1.1] - 2026-11-30

- Opened the properties panel beside the clicked node. Right-clicking the node again or right-clicking the panel closes it.
- Updated the Codex skill to generate `.calls.json` graphs for the VS Code extension.

## [0.1.0] - 2026-11-30

- Released the first Map Calls VS Code extension with interactive `.calls.json` graphs, collapsible branches, and shared callees.
- Added editable function and parameter descriptions, Ctrl-click navigation to source definitions, and draw.io export.

[0.1.2]: https://github.com/Iwill-github/map-calls/releases/tag/v0.1.2
[0.1.1]: https://github.com/Iwill-github/map-calls/releases/tag/v0.1.1
[0.1.0]: https://github.com/Iwill-github/map-calls/releases/tag/v0.1.0
