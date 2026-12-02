<p align="center">
<img src="assets/map-calls-logo.png" alt="Map Calls" width="300" />
</p>

<h1 align="center">Map Calls — VS Code 交互式函数调用图</h1>

<p align="center">
<a href="https://github.com/Iwill-github/map-calls/releases/latest"><img src="https://img.shields.io/github/v/release/Iwill-github/map-calls?label=version&amp;color=blue" alt="最新发布版本" height="20" /></a>
<a href="https://github.com/Iwill-github/map-calls/stargazers"><img src="https://img.shields.io/github/stars/Iwill-github/map-calls?label=Stars&amp;logo=github" alt="GitHub 星标数" height="20" /></a>
<img src="assets/mit-license-badge.png" alt="MIT 许可证" width="90" />
</p>

<div align="center">

[English](README.md) · **简体中文**

</div>

[示例](#示例) · [安装](#安装) · [快速上手](#快速上手)

Map Calls 的 Codex 技能从源码追踪函数调用，生成 `.mapcalls` 文件。配套的 VS Code 插件负责布局和显示，你可以在图中编辑函数说明，或跳转到源码。多个调用方共享的函数只显示一次，递归调用用回边表示。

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

打开仓库中的示例图：[grid.mapcalls](demo/grid.mapcalls) · [signal_pipeline.mapcalls](demo/signal_pipeline.mapcalls)

## 安装

### VS Code 插件

下载 `map-calls-0.1.1.vsix` 到 `vscode-extension/`，然后在本仓库根目录执行以下命令。使用 WSL 或 Remote SSH 时，请在对应窗口的集成终端中执行。 [最新发布版本](https://github.com/Iwill-github/map-calls/releases/latest) · [从源码构建](vscode-extension/README.zh-CN.md#构建)

```sh
code --install-extension ./vscode-extension/map-calls-0.1.1.vsix
```

### Codex 技能

在本仓库根目录执行以下命令，将技能复制到个人 Codex 技能目录。

```sh
skill_dir="${CODEX_HOME:-$HOME/.codex}/skills/map-calls"
mkdir -p "$skill_dir"
cp -R SKILL.md LICENSE agents demo "$skill_dir/"
```

## 快速上手

```text
$map-calls 追踪 demo/grid.cc 中从 sumGrid 开始的函数调用。初始折叠 sumColumn，将结果写入 codex/reports/sumGrid.mapcalls。
```

```text
$map-calls 追踪 demo/signal_pipeline.cc 中从 analyzeSignal 开始的函数调用。初始折叠 updateStats，将结果写入 codex/reports/analyzeSignal.mapcalls。
```

在本仓库根目录启动 Codex，输入上面任一提示词。调用图生成后，在 VS Code 中打开仓库根目录，再打开 `codex/reports/` 下对应的 `.mapcalls` 文件。

向 Codex 提供函数名、模块目录或仓库路径，并指定输出目录或 `.mapcalls` 文件名。可以指定最大追踪深度、初始展开深度或需要折叠的分支。如果调用路径取决于构建目标或配置，请一并说明。

调用图默认使用提问时的语言生成标签和说明，也可以在提示词中指定中文或英文。函数名、签名、源码路径和条件表达式均沿用源码的写法。

- 点击节点上的 **− / +** 折叠或展开子调用。拖动画布可以平移，使用缩放按钮或按住 Ctrl 滚动滚轮可以缩放。点击 **Fit（适应窗口）** 可显示所有可见节点。
- 右键点击节点的任意位置即可打开属性框。再次右键点击属性框或同一节点即可关闭。双击节点或属性框可以编辑说明，点击 **Save（保存）** 后会写回图文件。
- 按住 Ctrl 并单击节点，在旁栏打开函数定义。实际项目使用源码所在机器的绝对路径。内置示例默认打开 Skill 的 `demo/` 目录中与图文件同目录的源码。

图上方的 **Properties position（属性框位置）** 默认选中 **Right（右侧）**。选择 **At node（接口旁）** 后，属性框会移到所选节点，VS Code 会记住这个设置。

`.mapcalls` 使用 JSON 保存。通过 VS Code 的“重新打开方式”选择“文本编辑器”可查看 JSON 源文件。

[MIT 许可证](LICENSE)
