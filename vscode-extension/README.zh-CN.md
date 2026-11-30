# Map Calls

<div align="center">

[English](README.md) · **简体中文**

</div>

[示例](#示例) · [安装](#安装) · [快速上手](#快速上手)

在 VS Code 中打开 `.mapcalls`，即可从入口函数开始浏览调用图。将源码仓库作为工作区文件夹打开，插件就能在本地、WSL 或 Remote SSH 工作区中找到函数定义。

## 示例

<table>
<tr><th colspan="2">折叠与展开子调用</th></tr>
<tr>
<td><a href="https://raw.githubusercontent.com/Iwill-github/map-calls/main/assets/grid-fold.gif"><img src="https://raw.githubusercontent.com/Iwill-github/map-calls/main/assets/grid-fold.gif" alt="网格求和：折叠与展开子调用" width="100%"></a></td>
<td><a href="https://raw.githubusercontent.com/Iwill-github/map-calls/main/assets/signal_pipeline-fold.gif"><img src="https://raw.githubusercontent.com/Iwill-github/map-calls/main/assets/signal_pipeline-fold.gif" alt="信号处理：折叠与展开子调用" width="100%"></a></td>
</tr>
<tr><th colspan="2">右键打开与关闭属性框</th></tr>
<tr>
<td><a href="https://raw.githubusercontent.com/Iwill-github/map-calls/main/assets/grid-props.gif"><img src="https://raw.githubusercontent.com/Iwill-github/map-calls/main/assets/grid-props.gif" alt="网格求和：右键打开与关闭属性框" width="100%"></a></td>
<td><a href="https://raw.githubusercontent.com/Iwill-github/map-calls/main/assets/signal_pipeline-props.gif"><img src="https://raw.githubusercontent.com/Iwill-github/map-calls/main/assets/signal_pipeline-props.gif" alt="信号处理：右键打开与关闭属性框" width="100%"></a></td>
</tr>
<tr><th colspan="2">Ctrl 加左键在旁栏打开函数定义</th></tr>
<tr>
<td><a href="https://raw.githubusercontent.com/Iwill-github/map-calls/main/assets/grid-jump.gif"><img src="https://raw.githubusercontent.com/Iwill-github/map-calls/main/assets/grid-jump.gif" alt="网格求和：Ctrl 加左键在旁栏打开函数定义" width="100%"></a></td>
<td><a href="https://raw.githubusercontent.com/Iwill-github/map-calls/main/assets/signal_pipeline-jump.gif"><img src="https://raw.githubusercontent.com/Iwill-github/map-calls/main/assets/signal_pipeline-jump.gif" alt="信号处理：Ctrl 加左键在旁栏打开函数定义" width="100%"></a></td>
</tr>
</table>

打开仓库中的示例图：[grid.mapcalls](../demo/grid.mapcalls) · [signal_pipeline.mapcalls](../demo/signal_pipeline.mapcalls)

## 安装

从 GitHub 最新发布页的 **Assets** 下载 VSIX，在安装包所在目录运行以下命令。也可在 VS Code 扩展视图中选择「… → 从 VSIX 安装」。使用 WSL 或 Remote SSH 时，请在对应窗口的集成终端中运行。[最新发布版](https://github.com/Iwill-github/map-calls/releases/latest)

```sh
code --install-extension ./map-calls-0.1.1.vsix
```

v0.1.1 支持 `.calls.json`。要打开下方快速上手示例生成的 `.mapcalls` 文件，请从当前源码构建 VSIX，再通过「从 VSIX 安装」选择生成的安装包。[构建方法](#构建)

### 构建

使用 Node.js 22 或更高版本，在 `vscode-extension/` 目录执行以下命令。

```sh
npm ci
npm test
npm run package
```

<details>
<summary>依赖许可证与交互测试</summary>

插件使用 Eclipse Layout Kernel（elkjs）计算布局，遵循 EPL-2.0 许可证。编辑 JSON 字段时使用 jsonc-parser，遵循 MIT 许可证。安装包中附有这两份许可证。[elkjs](https://github.com/kieler/elkjs) · [jsonc-parser](https://github.com/microsoft/node-jsonc-parser)

要测试鼠标交互，请在 OpenVSCode Server 测试实例中安装 VSIX，并将仓库的 `demo/` 文件夹复制到临时工作区。运行 `npx playwright-core install chromium` 安装 Chromium。将 `MAP_CALLS_TEST_SERVER` 设为测试实例的网址，`MAP_CALLS_TEST_WORKSPACE` 设为临时工作区的绝对路径，然后运行 `node test/workbench.js`。测试会依次打开两张图，编辑副本，并检查光标位置和编辑器分组。如果服务器需要连接令牌，可用 `MAP_CALLS_TOKEN_FILE` 指定令牌文件。

</details>

## 快速上手

```text
$map-calls 追踪 demo/grid.cc 中从 sumGrid 开始的函数调用。初始折叠 sumColumn，将结果写入 codex/reports/sumGrid.mapcalls。
```

```text
$map-calls 追踪 demo/signal_pipeline.cc 中从 analyzeSignal 开始的函数调用。初始折叠 updateStats，将结果写入 codex/reports/analyzeSignal.mapcalls。
```

在本仓库根目录启动 Codex，输入上面任一提示词。调用图生成后，在 VS Code 中打开仓库根目录，再打开 `codex/reports/` 下对应的 `.mapcalls` 文件。

- 点击节点上的 **− / +** 折叠或展开子调用。拖动画布可以平移，使用缩放按钮或按住 Ctrl 滚动滚轮可以缩放。点击 **Fit（适应窗口）** 可显示所有可见节点。
- 右键点击节点的任意位置即可打开属性框。再次右键点击属性框或同一节点即可关闭。双击节点或属性框可以编辑说明，点击 **Save（保存）** 后会写回图文件。
- 按住 Ctrl 并单击节点，在旁栏打开函数定义。源码路径相对于图文件所在的工作区文件夹解析。单独打开图文件时，插件使用图文件所在目录。内置示例默认打开 Skill 的 `demo/` 目录中与图文件同目录的源码。

图上方的 **Properties position（属性框位置）** 默认选中 **Right（右侧）**。选择 **At node（接口旁）** 后，属性框会移到所选节点，VS Code 会记住这个设置。

`.mapcalls` 使用 JSON 保存。通过 VS Code 的“重新打开方式”选择“文本编辑器”可查看 JSON 源文件。旧的 `.calls.json` 也可直接打开和保存。
