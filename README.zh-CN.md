<p align="center">
<img src="assets/map-calls-logo.png" alt="Map Calls" width="300" />
</p>

<h1 align="center">Map Calls — VS Code 交互式函数调用图</h1>

<p align="center">
<img src="assets/mit-license-badge.png" alt="MIT 许可证" width="90" />
</p>

<div align="center">

[English](README.md) · **简体中文**

</div>

[示例](#示例) · [安装](#安装) · [快速上手](#快速上手)

Map Calls 的 Codex 技能从源码追踪函数调用，生成 `.calls.json` 文件。配套的 VS Code 插件负责布局和显示，你可以在图中编辑函数说明，或跳转到源码。多个调用方共享的函数只显示一次，递归调用用回边表示。

在 VS Code 中打开源码仓库文件夹。下载 VSIX 后，在扩展视图的「…」菜单中选择「从 VSIX 安装」。使用 WSL 或 Remote SSH 时，在已连接的工作区中安装。安装后可以直接打开仓库里的示例图。[下载插件](https://github.com/Iwill-github/map-calls/releases) · [网格求和示例](demo/grid.calls.json) · [信号处理示例](demo/signal_pipeline.calls.json)

- 点击节点上的 **− / +** 折叠或展开子调用。拖动画布可以平移，使用缩放按钮或按住 Ctrl 滚动滚轮可以缩放。
- 右键点击节点的任意位置即可打开属性框。再次右键点击属性框或同一节点即可关闭。双击节点或属性框可以编辑说明，点击 **Save（保存）** 后会写回图文件。
- 按住 Ctrl 并单击节点，在旁栏打开函数定义。源码路径相对于图文件所在的工作区文件夹解析。单独打开图文件时，插件使用图文件所在目录。
- 点击 **Export .drawio（导出）** 可以导出包含所有分支的可编辑图。

图上方的 **Properties position（属性框位置）** 默认选中 **Right（右侧）**。选择 **At node（接口旁）** 后，属性框会移到所选节点，VS Code 会记住这个设置。

## 示例

<table>
<tr><th colspan="2">折叠与展开子调用</th></tr>
<tr>
<td><a href="assets/grid-fold.gif"><img src="assets/grid-fold.gif" alt="网格求和：折叠与展开子调用" width="100%"></a></td>
<td><a href="assets/signal_pipeline-fold.gif"><img src="assets/signal_pipeline-fold.gif" alt="信号处理：折叠与展开子调用" width="100%"></a></td>
</tr>
<tr><th colspan="2">右键打开与关闭属性框</th></tr>
<tr>
<td><a href="assets/grid-props.gif"><img src="assets/grid-props.gif" alt="网格求和：右键打开与关闭属性框" width="100%"></a></td>
<td><a href="assets/signal_pipeline-props.gif"><img src="assets/signal_pipeline-props.gif" alt="信号处理：右键打开与关闭属性框" width="100%"></a></td>
</tr>
<tr><th colspan="2">Ctrl 加左键在旁栏打开函数定义</th></tr>
<tr>
<td><a href="assets/grid-jump.gif"><img src="assets/grid-jump.gif" alt="网格求和：Ctrl 加左键在旁栏打开函数定义" width="100%"></a></td>
<td><a href="assets/signal_pipeline-jump.gif"><img src="assets/signal_pipeline-jump.gif" alt="信号处理：Ctrl 加左键在旁栏打开函数定义" width="100%"></a></td>
</tr>
</table>

在 VS Code 中打开示例图即可体验上述操作。[网格求和](demo/grid.calls.json) · [信号处理](demo/signal_pipeline.calls.json)

## 安装

### VS Code 插件

从 GitHub Releases 下载 VSIX，进入下载目录并执行以下命令。使用 WSL 或 Remote SSH 时，请在对应 VS Code 窗口的集成终端中运行。[下载 VSIX](https://github.com/Iwill-github/map-calls/releases)

```sh
code --install-extension ./map-calls-0.1.1.vsix
```

### Codex 技能

在本仓库根目录执行以下命令，将技能复制到个人 Codex 技能目录。

```sh
skill_dir="${CODEX_HOME:-$HOME/.codex}/skills/map-calls"
mkdir -p "$skill_dir"
cp -R SKILL.md LICENSE agents demo "$skill_dir/"
```

## 快速上手

在本仓库中打开 Codex，输入以下任一示例提示词。

### 网格求和

```text
使用 $map-calls 追踪 demo/grid.cc 中从 sumGrid 开始的函数调用。初始折叠 sumColumn，将结果写入 codex/reports/sumGrid.calls.json。
```

在 VS Code 中打开生成的文件。展开 `sumColumn`，可以看到 `makeColumnView`、`gridElement` 和 `elementOffset`。再次折叠后，这三层子调用会隐藏，`sumRow` 和共享的 `sumRange` 仍然可见。展开 `sumRange` 可以看到它对 `readValue` 的调用。

### 信号处理

```text
使用 $map-calls 追踪 demo/signal_pipeline.cc 中从 analyzeSignal 开始的函数调用。初始折叠 updateStats，将结果写入 codex/reports/analyzeSignal.calls.json。
```

展开 `updateStats`，可以看到 `trackPeak` 如何调用 `sampleMagnitude`。从 `summarizeSignal` 引出的两条紫色连线表示滤波函数指针的两个候选目标。右键点击入口节点可查看函数签名、参数和源码位置。

## 在自己的仓库中使用

向 Codex 提供函数名、模块目录或仓库路径，并指定输出目录或 `.calls.json` 文件名。可以指定最大追踪深度、初始展开深度或需要折叠的分支。如果调用路径取决于构建目标或配置，请一并说明。

调用图默认使用提问时的语言生成标签和说明，也可以在提示词中指定中文或英文。函数名、签名、源码路径和条件表达式均沿用源码的写法。

## 许可证

[MIT 许可证](LICENSE)
