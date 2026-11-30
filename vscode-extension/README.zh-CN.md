# Map Calls

<div align="center">

[English](README.md) · **简体中文**

</div>

在 VS Code 中打开 `.calls.json`，即可从入口函数开始浏览调用图。将源码仓库作为工作区文件夹打开，插件就能在本地、WSL 或 Remote SSH 工作区中找到函数定义。

点击节点上的 **− / +** 折叠或展开子调用。右键点击节点可打开属性框，再次右键点击属性框或同一节点即可关闭。双击节点或属性框可以编辑函数说明和参数说明，保存后写回图文件。按住 Ctrl 并单击节点，可以在旁栏查看函数定义。拖动画布可平移，点击 **Fit（适应窗口）** 可显示当前所有可见节点。点击 **Export .drawio（导出）** 可将完整调用图保存为可编辑的图文件。

从 GitHub Releases 下载 VSIX，在扩展视图的「…」菜单中选择「从 VSIX 安装」。仓库的示例目录包含两张调用图及其 C++ 源码。[下载插件](https://github.com/Iwill-github/map-calls/releases) · [示例目录](https://github.com/Iwill-github/map-calls/tree/main/demo)

也可以在 VSIX 所在目录执行安装命令。使用 WSL 或 Remote SSH 时，请在对应 VS Code 窗口的集成终端中运行。

```sh
code --install-extension ./map-calls-0.1.1.vsix
```

图上方的 **Properties position（属性框位置）** 默认选中 **Right（右侧）**。选择 **At node（接口旁）** 后，属性框会移到所选节点，VS Code 会记住这个设置。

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

在 VS Code 中打开示例图即可体验上述操作。[网格求和](../demo/grid.calls.json) · [信号处理](../demo/signal_pipeline.calls.json)

## 构建

使用 Node.js 22 或更高版本，在 `vscode-extension/` 目录执行以下命令。

```sh
npm ci
npm test
npm run package
```

插件使用 Eclipse Layout Kernel（elkjs）计算布局，遵循 EPL-2.0 许可证。编辑 JSON 字段时使用 jsonc-parser，遵循 MIT 许可证。安装包中附有这两份许可证。[elkjs](https://github.com/kieler/elkjs) · [jsonc-parser](https://github.com/microsoft/node-jsonc-parser)

要测试鼠标交互，请在 OpenVSCode Server 测试实例中安装 VSIX，并将仓库的 `demo/` 文件夹复制到临时工作区。运行 `npx playwright-core install chromium` 安装 Chromium。将 `MAP_CALLS_TEST_SERVER` 设为测试实例的网址，`MAP_CALLS_TEST_WORKSPACE` 设为临时工作区的绝对路径，然后运行 `node test/workbench.js`。测试会依次打开两张图，编辑副本，并检查光标位置和编辑器分组。如果服务器需要连接令牌，可用 `MAP_CALLS_TOKEN_FILE` 指定令牌文件。
