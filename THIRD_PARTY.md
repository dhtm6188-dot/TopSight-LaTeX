# Third-party notes · 第三方组件

The browser app uses vanilla JavaScript, CSS and HTML. It ships no model, font binaries, TeX distribution or PDF libraries. Its classroom examples are fictional. The miniature theme cards are rendered with CSS.

The exported source references [Beamer](https://ctan.org/pkg/beamer), its built-in themes, [Metropolis](https://ctan.org/pkg/beamertheme-metropolis), [CTeX](https://ctan.org/pkg/ctex), [Fandol](https://ctan.org/pkg/fandol), Latin Modern and TeX Gyre. These are resolved by your TeX installation. The optional preview runs a separately installed XeLaTeX and [Poppler](https://poppler.freedesktop.org/). Browser tests use a separately installed Playwright. Each project retains its own license.

网页使用原生 JavaScript、CSS 和 HTML。示例成绩为模拟数据，主题缩略图由 CSS 绘制。导出的源码调用本机 TeX 宏包和字体。本机预览另需 XeLaTeX 和 Poppler，浏览器测试另需 Playwright。仓库未打包上述第三方程序、字体或模型，各自遵循其原有许可。

## Original themes

The six additional designs (Folio, Spine, Halo, Balance, Marker, Nocturne) use the project's own header, footer and background code. See web/tex/studio.tex and the six corresponding layout files. They reference standard Beamer and TikZ primitives. No outside theme files, institutional marks, photographs or font binaries are bundled with these additions.

六款原创布局使用工坊自己的页眉、页脚和背景代码，依托 Beamer 和 TikZ 的基础命令。未附加第三方成品主题、机构标识、照片或字体文件。原有十款布局及其依赖保持原样。自行加入素材时，请核对授权范围。

## University palettes

The [directory and source notes](CAMPUS.zh-CN.md) cover the historical Project 211 list. Six entries reference published university colors. We estimated 100 accent colors from [public examples](https://github.com/SunGg12138/china-colleges/tree/b4b1c2253d4302d36a9395c48f6a633da714d656/logo) and chose six design suggestions. Only color values are used. The app distributes no university emblems, and no affiliation or endorsement is implied.
