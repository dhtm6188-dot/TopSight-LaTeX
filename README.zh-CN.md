# TopSight LaTeX · 顶见 Beamer 模板工坊

**[打开中文版](https://dhtm6188-dot.github.io/TopSight-LaTeX/?lang=zh)** · [English](README.md) · [离线版](https://github.com/dhtm6188-dot/TopSight-LaTeX/releases/latest) · [AGPL-3.0-only](LICENSE)

在浏览器里调好自己喜欢的学术汇报版式，导出 LaTeX 模板或可复用的 AI Skill。以后换一篇论文，仍然可以使用同一套字体、封面、页脚和排版要求。

无需注册、API Key 或上传论文。工坊支持中英文界面，可以单独设置最终汇报使用中文、英文或双语。

[![顶见模板工坊的中文预览、字体设置和十种版式](docs/studio-zh.png)](https://dhtm6188-dot.github.io/TopSight-LaTeX/?lang=zh)

## 用自己的模板做组会汇报

1. [打开模板工坊](https://dhtm6188-dot.github.io/TopSight-LaTeX/?lang=zh)，从 10 种版式中选一款。调整字体、字号、行距、页边距和主题色，切换封面、正文、公式和表格查看效果。
2. 在「封面」填写汇报人和单位，在「AI 偏好」设置页数、汇报语言和侧重点。可以分别为组会、答辩和课程取不同的 Skill 名称。
3. 点击「导出 Skill」，解压后将同名文件夹完整导入支持 SKILL.md 的工具。使用 Codex 时，可以把该文件夹放入个人技能目录，通常是 `~/.codex/skills/`。避免覆盖同名技能。
4. 把论文交给自己的 AI，使用下面的指令。如果修改过技能名称，记得替换示例中的名称。

> 用 $topsight-beamer 把这篇论文做成 12 页中文组会汇报。先讲识别策略，再解释核心回归结果。每个估计值请标注原文页码或表号。交付可编辑的 LaTeX 源码，有编译条件时附上 PDF。

四页示例使用模拟成绩，目的是展示版式。目标页数会写入给 AI 的要求。生成后请复核数据、出处和最终排版。

## 导出内容

| 入口 | 文件和用法 |
| --- | --- |
| 导出 Skill | 内含 SKILL.md、agents/openai.yaml、assets/main.tex 和 assets/template.json。适合反复使用。 |
| 导出 AI 模板包 | 将 main.tex 和 AI.md 与论文一起交给自己的 AI。template.json 可留作下次调整。 |
| 下载 .tex | 可编辑的四页示例。使用 XeLaTeX 连续编译两次。 |
| 复制提示词 | 把指令粘贴到对话里，附上 main.tex 和材料。 |
| 保存配置、导入配置 | 关闭页面前保存 template.json，下次导入即可恢复。 |

导出在浏览器本地完成，工坊不调用模型。分享压缩包前请检查姓名、单位和汇报偏好。论文由你选择的 AI 工具处理。

## 离线与真实编译

下载[单文件离线版](https://github.com/dhtm6188-dot/TopSight-LaTeX/releases/latest/download/TopSight-LaTeX.html)，双击打开即可使用。若从源码构建，使用 Node.js 22 或更新版本运行以下命令，无需安装 npm 依赖。

```sh
node build.cjs
node tests/test.cjs
```

打开 `site-build/index.html`。网页使用浏览器字体模拟排版。要核对真实换行和字形，请安装含 XeLaTeX 的完整 TeX Live 和含 pdftocairo 或 pdftoppm 的 Poppler，再运行 `node preview.cjs`，打开终端给出的本机地址。按 Ctrl+C 退出。GitHub Pages 只提供浏览器版。

中文默认使用 Fandol，西文可选 Latin Modern 和 TeX Gyre。自定义字体须在编译设备上安装，字体替代情况可在日志中搜索 TOPSIGHT-FALLBACK。

[参与贡献](CONTRIBUTING.md) · [第三方组件](THIRD_PARTY.md) · [许可证](LICENSE) · [顶见文献阅读台](https://github.com/dhtm6188-dot/TopSight-Reader) · [Math2Word](https://github.com/dhtm6188-dot/Math2Word)
