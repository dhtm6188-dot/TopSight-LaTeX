# Contributing · 参与贡献

Run `node build.cjs` and `node tests/test.cjs` with Node.js 22+. Browser tests use Playwright with Chromium. Set CHROME_BIN to a local Chrome path if needed and run `node tests/browser.cjs`. Set STUDIO_URL to test a deployed site. Check both languages and use fictional examples.

Include a short explanation and the tests you ran. Contributions are under AGPL-3.0-only. Keep personal details, private documents, credentials and institution-specific templates out of screenshots and issues.

请先构建网页并测试两种语言。提交时说明修改目的和验证方法。贡献采用 AGPL-3.0-only，请勿上传私人论文、真实个人信息、密钥或未经授权的模板。

For the interactive Pages demo, serve site-build locally and set STUDIO_URL to the base URL ending in a slash. Run node tests/demo.cjs. The two PDF versions and their corresponding TeX files are under examples/. Regenerate docs/demo/page-1.png through page-6.png from the original PDF and table-2.png from page 2 of the table version at 1920 px wide when changing them.

For the Mac edition, run node build-mac.cjs, node tests/mac.cjs, node tests/mapping.cjs and python3 -B tests/ai_safety.py. On macOS with MacTeX, launch server.py and set TEST_URL to its temporary local URL. Set V to an empty temporary directory, run python3 tests/fixtures.py, then run the editor, visual, layout and assistant tests under tests/ with Node and Playwright. Use only synthetic inputs. The assistant integration test uses a loopback fixture.
