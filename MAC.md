# TopSight LaTeX v0.5.1 for Mac

Start with **Open English Demo.command**. It opens a six-slide Beamer presentation in the English editor, with the source, compiled PDF and AI assistant side by side. Keep the terminal window open while you work. Press Control+C in the server window to stop it.

To design a new presentation, launch **Open TopSight LaTeX.command**. Studio opens in English with the Folio layout selected. Choose **Chinese** to switch the interface language.

On a wide screen, the PDF takes up half the editor when the assistant is open. Drag the divider to resize the source and PDF panes. Double-click it to restore the default layout. The editor keeps separate widths for the two views while the tab stays open.

## Same Mean, Different Spread

The demo starts on slide 2 so you can try an edit immediately. Go to slide 1 to see the cover. The example uses fictional test scores to show how two groups with the same mean can have different standard deviations and pass rates.

- Select **Try a local demo** to turn the two score lists into a table. This runs a fixed edit and compiles the result locally. No API key or model call is needed.
- Choose **Compare** to check both versions. Apply the change or discard it. Use Command+Z to undo an applied edit.
- In the editor, choose **Open → Open English demo** for a fresh copy. To resume a saved draft, choose its name under **Open**.
- In the examples folder, open the PDF for presentation, edit the TeX source directly or import the ZIP into the editor to retain the Studio settings.

## Use your own AI model

Open **AI assistant → API settings**. Choose a provider, check the endpoint, enter the model name and API key, then select **Use for this session**. Choose a model that accepts images to review the actual rendered page. The optional vision test sends a generated color sample and may incur a charge.

Try asking the assistant to “Compare the scores in a table. Keep every score unchanged and check the compiled page for clipping.” Choose **Current page** for a Beamer slide, or use a source selection for documents with complex pagination.

**Ask** makes one request. **Edit** can make up to four calls for editing, compilation fixes and visual review. Check the proposed PDF and source changes before applying them. The selected provider receives your instructions, relevant source, diagnostics and recent context. With images enabled, it receives the entire current page, including material outside any selection. Only share material you are authorized to send.

## Local setup

Use macOS, Python 3.9 or newer, MacTeX with XeLaTeX and a modern browser. Open trusted projects only. For a standalone build, run XeLaTeX twice on the exported TeX file. Export a project ZIP before changing computers, versions or browser profiles. Browser drafts are local to the current origin.

See [使用说明](使用说明.md) for the Chinese guide.
