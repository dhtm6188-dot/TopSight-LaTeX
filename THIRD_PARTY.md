# Third-party notes · 第三方组件

The browser app uses vanilla JavaScript, CSS and HTML. It ships no model, font binaries, TeX distribution or PDF libraries. Its classroom examples are fictional. The miniature theme cards are rendered with CSS.

The exported source references [Beamer](https://ctan.org/pkg/beamer), its built-in themes, [Metropolis](https://ctan.org/pkg/beamertheme-metropolis), [CTeX](https://ctan.org/pkg/ctex), [Fandol](https://ctan.org/pkg/fandol), Latin Modern and TeX Gyre. These are resolved by your TeX installation. The optional preview runs a separately installed XeLaTeX and [Poppler](https://poppler.freedesktop.org/). Browser tests use a separately installed Playwright. Each project retains its own license.

网页使用原生 JavaScript、CSS 和 HTML。示例成绩为模拟数据，主题缩略图由 CSS 绘制。导出的源码调用本机 TeX 宏包和字体。本机预览另需 XeLaTeX 和 Poppler，浏览器测试另需 Playwright。仓库未打包上述第三方程序、字体或模型，各自遵循其原有许可。
