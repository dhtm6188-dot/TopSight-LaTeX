# TopSight LaTeX · Beamer Studio

**[Open Beamer Studio](https://dhtm6188-dot.github.io/TopSight-LaTeX/)** · [简体中文介绍](README.zh-CN.md) · [中文在线版](https://dhtm6188-dot.github.io/TopSight-LaTeX/?lang=zh) · [Download offline](https://github.com/dhtm6188-dot/TopSight-LaTeX/releases/latest/download/TopSight-LaTeX.html) · [AGPL-3.0-only](LICENSE)

Design a Beamer template for your next seminar. Try **16 themes** in your browser, preview a formula or table, then take the template to your own AI or LaTeX editor. No account, API key or paper upload is required.

The studio opens in English with **Type** selected and the **Folio** theme on screen. Click **中文** to switch interfaces. You can choose the language of the final presentation separately.

[![English studio with the Type panel, seven color presets and the Folio body slide](docs/studio-en.png)](https://dhtm6188-dot.github.io/TopSight-LaTeX/)

## Design a template

1. Start with one of six original themes — [Folio](https://dhtm6188-dot.github.io/TopSight-LaTeX/?design=folio), [Spine](https://dhtm6188-dot.github.io/TopSight-LaTeX/?design=spine), [Halo](https://dhtm6188-dot.github.io/TopSight-LaTeX/?design=halo), [Balance](https://dhtm6188-dot.github.io/TopSight-LaTeX/?design=balance), [Marker](https://dhtm6188-dot.github.io/TopSight-LaTeX/?design=marker) or [Nocturne](https://dhtm6188-dot.github.io/TopSight-LaTeX/?design=nocturne). Open **Classic** to browse ten more.
2. In **Type**, adjust fonts, type size, line spacing and footer text. Pick one of seven accent colors or mix your own. **Margins** and **Cover** control spacing, alignment and presenter details.
3. Switch between **Cover**, **Body**, **Math** and **Table** to see how the design handles the same classroom example.
4. Under **Brief**, choose the language, target slide count and focus for your AI. The four preview slides use fictional scores. Your brief applies to the presentation you ask your AI to make.

Open **Save or open a draft** to keep your settings in a local JSON file. Save before closing the page.

## Find a university palette

In **Colors**, try searching for “Tsinghua” or “RUC”. Choosing a university applies a palette and suggests six themes. You can switch layouts while keeping that color. Enter your affiliation yourself under **Cover**.

The directory covers 112 entries from the historical Project 211 list in China. Six entries use published university color values, 100 use approximate reference colors and six offer design suggestions. The studio includes no university logos. [Palette sources and method](THIRD_PARTY.md#university-palettes)

![Tsinghua purple applied to a table in the Balance theme, with six suggested layouts](docs/colors-en.png)

## Export once, use it your way

Click **Export template** and choose the task you have in mind.

![The export menu offers one file for AI, editable TeX, or a reusable skill](docs/export-en.png)

| Goal | What to do |
| --- | --- |
| Make slides with AI | Send **TopSight-AI.txt** and your paper to your AI tool. The text file contains both the instructions and the complete template. |
| Edit the LaTeX yourself | Open **main.tex**, replace the sample frames and compile twice with XeLaTeX. |
| Reuse as an AI skill | Unzip the **ZIP** and install the entire named folder in a tool that supports SKILL.md. Set a unique name under **Brief** for each template. |

For example, after installing the default skill, attach your paper to your AI tool and try this prompt.

> Use $topsight-beamer to prepare a 12-slide seminar talk from this paper. Explain the research design before the results. Cite the page or table for each estimate. Return editable LaTeX and a PDF if you can compile it.

The browser creates the files locally. Check names, affiliations and instructions before sharing them. The studio makes no model calls. Review the output and references from your AI tool.

## Offline and compiled previews

Open the [standalone HTML file](https://github.com/dhtm6188-dot/TopSight-LaTeX/releases/latest/download/TopSight-LaTeX.html) in a browser. To build it from source, use Node.js 22 or newer. The app has no npm dependencies.

```sh
node build.cjs
node tests/test.cjs
```

Open `site-build/index.html`. GitHub Pages and the offline file use browser fonts to approximate the final layout. For a compiled preview, install a full TeX Live distribution with XeLaTeX and Poppler with pdftocairo or pdftoppm, then run the following command.

```sh
node preview.cjs
```

Open the local address printed in the terminal. Press Ctrl+C to stop. Custom fonts must be installed on the machine compiling the deck. Look for `TOPSIGHT-FALLBACK` in the log if a font changes.

[Contributing](CONTRIBUTING.md) · [Third-party notes](THIRD_PARTY.md) · [License](LICENSE) · [TopSight Reader](https://github.com/dhtm6188-dot/TopSight-Reader) · [Math2Word](https://github.com/dhtm6188-dot/Math2Word)
