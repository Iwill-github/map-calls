---
name: map-calls
description: Trace source-level calls from a repository, module, or entry-point function and generate interactive .mapcalls call graphs in the language of the user's request. Use for API-to-kernel paths, shared callees, recursion, and indirect dispatch. The diagrams support independently collapsible branches and editable properties with signatures and source locations.
---

# map-calls

Deliver a version 1 JSON document with the `.mapcalls` extension for the Map Calls VS Code extension. Trace the in-repository functions reachable from the specified entry point. Give each function one node. Arrows follow actual calls or control flow confirmed in the source.

## Wait for required answers

If the developer needs to provide information, make a choice, or grant approval, do only the work needed to formulate the question. Ask it as the last action of the turn, then pause the task, including read-only searches, call tracing, directory creation, and file writes. An asynchronous prompt confirms delivery. Wait for the developer's actual response before resuming.

At the start of the next turn, check whether the developer resolved every pending item. Use a default or alternative once the developer explicitly accepts or provides it. Keep waiting if the prompt times out, receives no answer, or only has a preselected value. If an answer is partial or ambiguous, or if the developer rejects the default output path without supplying another one, ask only for the missing information and end the turn. Begin tracing once the entry point and output path are clear.

## Identify the entry point and output path

- When invoked without arguments, ask for a repository path, module directory, or entry-point function. A path or function name alone is sufficient to start.
- For a function name, find its definition in the current repository. Distinguish namespaces, overloads, template specializations, and build targets. For a module or repository path, use exported APIs, registration sites, and actual call sites to identify the entry point. If there is a single reasonable entry point, use it. Otherwise, ask the developer to choose from candidates listed with their full signatures, relative paths, and short descriptions.
- A module path limits the entry-point search. Use the version-control root as the tracing boundary and follow calls across modules in that repository. For a project without version-control metadata, use the supplied repository root. Ask for the root if the developer supplied only a module path and the root cannot be determined.
- If the developer has not specified an output path, ask at startup whether to use the default directory under the repository root at `<project>/codex/reports/`. Show the absolute path and accept a custom directory or a full `.mapcalls` file path. Combine this question with entry-point selection when both are needed.
- Use a supplied output path directly. Resolve relative paths from the repository root.
- Optional settings include maximum tracing depth, initial expansion depth, and branches to collapse by function or module. The entry point is at depth zero and each call adds one level. By default, trace all reachable in-repository levels and show through depth two initially. An explicit collapse setting takes precedence for that branch's initial visibility. Match module selections against repository-relative directories and collapse the branch roots where calls enter the module.

## Trace calls from the source

1. Read the entry-point definition and the source files used by the active build. Verify each call expression and its actual target definition. Use existing symbol indexes, compilation databases, and language tools when helpful. A declaration, a commented-out implementation, a function address, or a registration entry alone does not establish a call.
2. Traverse in order of shortest call distance. Identify each function by its definition location and full signature. Analyze each target once and retain every incoming call edge and call site. Keep recursive and mutually recursive edges. For calls repeated by a loop, record that detail in the edge evidence as needed. Stop at the configured depth and describe the boundary in the node description to distinguish the depth limit from an in-repository leaf. By default, trace to the lowest implementation in the repository and stop at standard-library, system-library, or external code. Treat external headers and library implementations as boundaries.
3. For function pointers, virtual calls, template dispatch, and registries, connect the call site to the assignment or construction, registration, selection condition, and target definition. Draw an edge for each evidenced target and record the condition that selects it. When the target set may be incomplete, add a dashed branch with a localized label indicating an unresolved target. If only the call expression is known, use it as the endpoint and mark the dashed edge as unresolved. Record the call site and explain why the target could not be determined.
4. For each function, record its display name, full signature, parameter types and meanings, purpose, source file path, and definition line number. Use declaration comments and the implementation to establish parameter meanings. State the basis of any inference and flag meanings you could not confirm. Record definition locations for inline functions and template kernels too.

## Generate the interactive graph

When updating an existing `.calls.json` graph, keep its filename unless a rename is requested. For directory outputs use `<entry-point>.mapcalls`. Use the language of the request for descriptions, diagram notes and human-readable edge labels. Preserve signatures, expressions, paths and parameter names. The version 1 document has the following fields. See [the grid example](demo/grid.mapcalls) for a complete instance.

- Set `version` to 1, `title` to the graph title, and `entry` to the entry node ID.
- Each item in `nodes` has a unique stable string `id`, `name`, `kind` and `description`. Use one node per resolved definition and specialization. A `function` also has the full `signature`, ordered `parameters` (objects with `name` and `description`) and `source` (file `path` and one-based `line`). Record the type in the signature. Use an empty array for no parameters. Use `decision`, `note` or `unresolved` for other nodes. Include their source when known.
- Each item in `edges` specifies `from`, `to`, and `kind` (`call`, `flow`, `indirect`, `recursion` or `unresolved`). Include call or control locations in `sites`, using the same path and line structure. Use `label` for short conditions and `evidence` for assignment, selection and dispatch details. Group repeated calls with the same endpoints and condition, retaining all distinct sites. Keep self-loops and mutual recursion. Place an unresolved endpoint or an explanatory note on a reachable branch.
- Set `collapsed` to the IDs of branch roots whose outgoing edges should start hidden. Compute depth using source calls; auxiliary decision nodes do not add a call level. Keep independent branches and all incoming edges to a shared target. Confirm that the initial visible graph matches the requested depth.
- For project graphs, write absolute paths on the machine hosting the source in both node definitions and edge call sites. Use forward slashes, including for Windows drive paths. For bundled demo graphs stored beside their source files, set `"sourceBase": "graph"` and use filenames such as `grid.cc` for node and call-site paths. For a graph generated elsewhere from a demo, use the absolute source paths. Validate IDs, references, every source location and indirect-call conditions. Check both initial and fully expanded views. When regenerating an existing graph preserve edited descriptions and parameter explanations for matching definitions unless regeneration of those fields was requested.
- Deliver a clickable link to the saved graph and identify build variants, depth cutoffs or unresolved dispatch that affect its coverage.
