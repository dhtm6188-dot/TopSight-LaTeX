# TopSight LaTeX · Beamer Studio

**[Open Beamer Studio](https://dhtm6188-dot.github.io/TopSight-LaTeX/)** · [简体中文介绍](README.zh-CN.md) · [中文在线版](https://dhtm6188-dot.github.io/TopSight-LaTeX/?lang=zh) · [Offline edition](https://github.com/dhtm6188-dot/TopSight-LaTeX/releases/latest) · [AGPL-3.0-only](LICENSE)

Design a LaTeX Beamer template in your browser, then take it to the AI tool you already use. Pick a theme, set the typography and margins, and export an **editable TeX file** or **a reusable AI skill**.

The studio runs without an account, API key or paper upload. English and Simplified Chinese are included. You can choose the language of the final talk separately.

[![Beamer Studio showing a slide about two groups with the same mean score, typography controls and ten themes](docs/studio-en.png)](https://dhtm6188-dot.github.io/TopSight-LaTeX/)

## Try it with a seminar paper

1. [Open the studio](https://dhtm6188-dot.github.io/TopSight-LaTeX/). Pick **Warsaw** and try a blue accent. Switch between **Cover**, **Body**, **Math** and **Table**.
2. Under **Cover**, enter the presenter and affiliation. In **AI settings**, choose the language and slide count. For example, ask for a closer look at identification and robustness checks.
3. Click **Export Skill**. Unzip it and import the whole named folder into a tool that supports the SKILL.md format. For Codex, you can place that folder in your personal skills directory, typically `~/.codex/skills/`. Give each template a unique name.
4. Attach your paper to **your AI tool** and try the prompt below. Change the name if you renamed the skill.

> Use $topsight-beamer to prepare a 12-slide seminar talk from this paper. Explain the research design before the results. Cite the paper's page or table number for every estimate. Return editable LaTeX and, if you can compile it, a PDF.

The sample deck uses fictional classroom scores. It shows the layout of four page types. The requested slide count applies to the AI's eventual output. Check the references and final PDF yourself.

## Pick an export

| Button | What you get | How to use it |
| --- | --- | --- |
| Export Skill | ZIP with SKILL.md, agents/openai.yaml, assets/main.tex and assets/template.json | Reuse the same style and instructions in a compatible AI tool. |
| AI bundle | main.tex, AI.md and template.json | Give your assistant main.tex and AI.md with your material. No skill installation required. |
| Save .tex | A self-contained four-page Beamer example | Edit the source or compile it twice with XeLaTeX. |
| Copy prompt | Instructions matching the current settings | Paste them into a chat with main.tex and your source material. |
| Save / Import | template.json | Save before closing the tab. Import to continue editing. |

Your browser builds the downloads. They can contain names, affiliations and your writing instructions. Review them before sharing. There is no model call in the studio. Your chosen AI tool handles the paper and generates the talk.

## Run locally

The [single HTML file](https://github.com/dhtm6188-dot/TopSight-LaTeX/releases/latest/download/TopSight-LaTeX.html) works offline. To build it from source, use Node.js 22 or newer. No npm install is required for the app.

```sh
node build.cjs
node tests/test.cjs
```

Open `site-build/index.html`. The browser uses approximate fonts and spacing. For a compiled preview, install full TeX Live with XeLaTeX and Poppler with pdftocairo or pdftoppm. Then run

```sh
node preview.cjs
```

Open the private loopback URL printed in the terminal. This optional process compiles the built-in examples on your machine. Close it with Ctrl+C. GitHub Pages serves only the browser version. The templates use Fandol for Chinese and Latin Modern or TeX Gyre for Latin text. A custom font needs to be installed on the machine compiling the slides. Look for TOPSIGHT-FALLBACK in the log if a font changes.

## Project

[Contributing](CONTRIBUTING.md) · [Third-party notes](THIRD_PARTY.md) · [License](LICENSE) · [TopSight Reader](https://github.com/dhtm6188-dot/TopSight-Reader) · [Math2Word](https://github.com/dhtm6188-dot/Math2Word)
