# TopSight LaTeX · 顶见模板工坊与编辑器

[打开模板工坊](https://dhtm6188-dot.github.io/TopSight-LaTeX/?lang=zh) · **[体验编辑器](https://dhtm6188-dot.github.io/TopSight-LaTeX/editor.html?lang=zh)** · [下载 Mac 版](https://github.com/dhtm6188-dot/TopSight-LaTeX/releases/download/v0.5.1/TopSight-LaTeX-v0.5.1-Mac.zip) · [English](README.md)

在浏览器里设计 Beamer 汇报模板，在 Mac 上对照 PDF 修改源码、拖动图文，也可以让自己配置的视觉模型查看排版并修复编译错误。

[![Mac 版编辑器，左侧源码、中间 PDF、右侧 AI 助手](docs/editor-zh.png)](https://dhtm6188-dot.github.io/TopSight-LaTeX/editor.html?lang=zh)

## 网页直接体验

- [模板工坊](https://dhtm6188-dot.github.io/TopSight-LaTeX/?lang=zh)提供 16 款版式、学校配色和实时预览，可以导出 TeX、AI 提示词和 Skill，也有[离线单文件版](https://github.com/dhtm6188-dot/TopSight-LaTeX/releases/latest/download/TopSight-LaTeX.html)。
- [编辑器演示](https://dhtm6188-dot.github.io/TopSight-LaTeX/editor.html?lang=zh)支持翻页、对照源码、对比列表与表格。点击幻灯片可以找到对应的源码段落，下载的 PDF 和 TeX 会跟随版式切换。演示使用已编译的样例和预设改动，无需账户、密钥或上传文件。 [查看网页版演示截图](docs/demo-zh.png)

六页全英文示例 **Same Mean, Different Spread** 用两组虚构成绩讲解样本标准差。[查看 PDF](examples/Same-Mean-Different-Spread.pdf) · [阅读 LaTeX 源码](examples/Same-Mean-Different-Spread.tex) · [下载可编辑工程](examples/Same-Mean-Different-Spread.zip)

## 在 Mac 上编辑自己的汇报

1. 在 macOS 上安装 Python 3.9+ 和 MacTeX。[下载 v0.5.1](https://github.com/dhtm6188-dot/TopSight-LaTeX/releases/download/v0.5.1/TopSight-LaTeX-v0.5.1-Mac.zip)，解压后双击 **Open English Demo.command** 体验英文示例，或双击 **启动 TopSight LaTeX.command** 打开工坊。默认英文，可点 **Chinese** 切换到中文。[使用说明](使用说明.md)
2. 从工坊进入编辑器，或打开可信的 .tex 文件和 ZIP 工程。用 XeLaTeX 本机编译，点击 PDF 定位源码，用「拖动编辑」调整支持的元素。宽屏打开助手时，源码、PDF、助手默认约为 1∶2∶1。拖动分隔线调节宽度，双击复位。
3. 在「AI 助手 → API 设置」配置自己的视觉模型和密钥。助手可以看图改稿、尝试修复编译错误并复查。对比改动后自行决定是否应用。「试用本地演示」使用预设改动，无需密钥。助手面板会根据窗口高度调整间距和输入框，方便在小屏上同时查看快捷操作和输入区。

![Mac 版编辑器对比修改前后的真实编译结果](docs/compare-zh.png)

编译在本机完成。调用模型时，指令、相关源码、诊断摘要、近期对话及勾选的整页 PDF 图像会发送至所选服务。每轮修改最多调用四次，可能产生费用。请确认有权分享相关内容。

直接从仓库运行 Mac 版时，先用 Node.js 22+ 执行 node build-mac.cjs，再启动本机程序。GitHub Pages 提供静态网页。实时编译、拖动编辑和自配 API 功能在 Mac 版运行。

## Beamer 模板工坊

[默认入口](https://dhtm6188-dot.github.io/TopSight-LaTeX/)使用英文，点击右上角「中文」即可切换。打开后首先显示「排版」面板和「书页」版式的正文预览。

[![中文首页展示排版设置、七种主题色及书页版式](docs/studio-zh.png)](https://dhtm6188-dot.github.io/TopSight-LaTeX/?lang=zh)

## 调好自己的模板

1. 试试六款原创版式中的[书页](https://dhtm6188-dot.github.io/TopSight-LaTeX/?lang=zh&design=folio)、[侧签](https://dhtm6188-dot.github.io/TopSight-LaTeX/?lang=zh&design=spine)、[晨弧](https://dhtm6188-dot.github.io/TopSight-LaTeX/?lang=zh&design=halo)、[中轴](https://dhtm6188-dot.github.io/TopSight-LaTeX/?lang=zh&design=balance)、[标记](https://dhtm6188-dot.github.io/TopSight-LaTeX/?lang=zh&design=marker)和[夜读](https://dhtm6188-dot.github.io/TopSight-LaTeX/?lang=zh&design=nocturne)。点击「经典」还能看到另外十款。
2. 在「排版」调整中西文字体、字号、行距和页脚。可选七种主题色，也可自定义颜色。在「页边距」调留白，在「封面」调整布局和署名。
3. 切换封面、正文、公式和表格，比较同一组内容在不同版式下的效果。
4. 在「汇报要求」填写希望 AI 使用的语言、页数和侧重点。预览使用四页模拟课堂数据，目标页数会写入给 AI 的要求。

下次还想接着调，可以在关闭网页前展开「保存或打开草稿」，将设置保存在本机。

## 用校色挑版式

打开「校色」，试着搜索「清华」或「人大」。工坊会应用相应配色并推荐六款版式。换版式时可以沿用选定的色系。选校不会在汇报里加校徽或校名，需要署名时请在「封面」填写单位。

目录覆盖 211 工程历史名单中的 112 个条目，其中 6 所采用校方公布的色值，100 所采用参考色，另 6 所提供建议配色。推荐版式由工坊设计。详见[校色来源与说明](CAMPUS.zh-CN.md)。

![选择清华紫后展示中轴版式的表格页和六款推荐版式](docs/colors-zh.png)

## 导出模板

点击右上角「导出模板」，按用途选择一项。

![导出菜单提供交给 AI 做汇报、自己编辑和保存为 AI 技能三种用途](docs/export-zh.png)

| 想做什么 | 怎么用 |
| --- | --- |
| 交给 AI 做汇报 | 把 **TopSight-AI.txt** 和论文一起发给 AI。一个文件里已经包含完整模板和汇报要求。 |
| 自己编辑 LaTeX | 打开 **main.tex**，替换示例内容，用 XeLaTeX 连续编译两次。 |
| 保存为 AI 技能（Skill） | 解压 **ZIP**，把完整的同名文件夹安装到支持 SKILL.md 的工具中。可在「汇报要求」中为不同模板设置不同的技能名称。 |

安装默认 Skill 后，把论文交给自己的 AI，试试下面这句话。

> 用 $topsight-beamer 把这篇论文做成 12 页中文组会汇报。先讲识别策略，再解释核心回归结果。每个估计值请标注原文页码或表号。交付可编辑的 LaTeX 源码，有编译条件时附上 PDF。

文件在浏览器本地生成。分享之前请检查姓名、单位和汇报要求。工坊不调用模型，论文由你选择的 AI 工具处理。请复核生成结果及原文出处。

## 离线使用和本机编译

下载[单文件离线版](https://github.com/dhtm6188-dot/TopSight-LaTeX/releases/latest/download/TopSight-LaTeX.html)，用浏览器打开即可。若从源码构建，使用 Node.js 22 或更新版本运行以下命令，无需安装 npm 依赖。

```sh
node build.cjs
node tests/test.cjs
```

打开 `site-build/index.html`。网页版和离线 HTML 使用浏览器字体模拟排版。需要真实编译效果时，请安装含 XeLaTeX 的完整 TeX Live 和含 pdftocairo 或 pdftoppm 的 Poppler，再运行 `node preview.cjs`，打开终端显示的本机网址。按 Ctrl+C 退出。

自定义字体须在编译设备上安装。若字体有变化，可在编译日志中搜索 `TOPSIGHT-FALLBACK`。

[参与贡献](CONTRIBUTING.md) · [第三方组件](THIRD_PARTY.md) · [许可证](LICENSE) · [顶见文献阅读台](https://github.com/dhtm6188-dot/TopSight-Reader) · [Math2Word](https://github.com/dhtm6188-dot/Math2Word)
