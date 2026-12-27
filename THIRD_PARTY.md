# Third-party notes · 第三方组件

The Mac editor loads these assets from the local server. The Pages demo uses CodeMirror to display example source.

| Component | Use | Included notices |
| --- | --- | --- |
| [CodeMirror 5.65.20](https://codemirror.net/5/) | Source editor, SteX mode, search, brackets and commenting | [MIT](vendor/codemirror/LICENSE) |
| [PDF.js 5.6.205](https://github.com/mozilla/pdf.js) | Browser rendering and worker | [Apache-2.0](vendor/pdfjs/LICENSE), [cmaps](vendor/pdfjs/cmaps/LICENSE), [Foxit](vendor/pdfjs/standard_fonts/LICENSE_FOXIT), [Liberation](vendor/pdfjs/standard_fonts/LICENSE_LIBERATION) |

The templates refer to Beamer, TikZ, Metropolis, CTeX, Latin Modern, Fandol and TeX Gyre from the separately installed TeX distribution. No TeX distribution or AI model is bundled. Tests use separately installed Playwright and Chromium. The example scores and example project are fictional.

本地版随附 CodeMirror 和 PDF.js 浏览器组件及对应许可。编译使用本机安装的 TeX Live。工坊和编辑器不需要模型服务或 API Key。

## Original themes

The six additional designs (Folio, Spine, Halo, Balance, Marker, Nocturne) use the project's own header, footer and background code. See web/tex/studio.tex and the six corresponding layout files. They reference standard Beamer and TikZ primitives. No outside theme files, institutional marks, photographs or font binaries are bundled with these additions.

六款原创布局使用工坊自己的页眉、页脚和背景代码，依托 Beamer 和 TikZ 的基础命令。未附加第三方成品主题、机构标识、照片或字体文件。原有十款布局及其依赖保持原样。自行加入素材时，请核对授权范围。

## University palettes

The [directory and source notes](CAMPUS.zh-CN.md) cover the historical Project 211 list. Six entries reference published university colors. We estimated 100 accent colors from [public examples](https://github.com/SunGg12138/china-colleges/tree/b4b1c2253d4302d36a9395c48f6a633da714d656/logo) and chose six design suggestions. Only color values are used. The app distributes no university emblems, and no affiliation or endorsement is implied.

## Optional model connections

The local gateway uses the Python standard library. No AI model or provider credentials are bundled. An API key and any charges are between the user and their selected provider. The built-in demo uses a fixed edit and makes no outside request.

- [OpenAI vision input](https://developers.openai.com/api/docs/guides/images-vision) and [model example](https://developers.openai.com/api/docs/models/gpt-5.4-mini)
- [Alibaba Cloud Model Studio](https://help.aliyun.com/zh/model-studio/qwen-vl-compatible-with-openai)
- [Local Ollama compatibility](https://docs.ollama.com/api/openai-compatibility)
