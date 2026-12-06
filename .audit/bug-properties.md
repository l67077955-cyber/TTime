# Bug property inventory

This inventory covers every commit whose subject contains `fix` or `修复` in the 59-commit local history. `Generated` means a property test varies inputs. `Scenario` means a fixed integration case exists. `Open` means no property test covers the invariant yet.

| Commit | Invariant | Coverage |
| --- | --- | --- |
| `49be261` | A screenshot crop preserves the physical pixels selected at any display scale. | Generated, `tests/screenshot.test.cjs` |
| `519cc72` | Editing input clears stale output, cancels the old request, and starts only after cancellation. | Scenario, `scripts/renderer-smoke-linux.js`; cancellation ordering is bounded by `verification/translate-request-control.check.cjs` |
| `f742d01` | Reasoning blocks never reach visible output for any stream chunking; replaced requests stay aborted. | Generated and bounded |
| `df4798c` | Results longer than ten lines scroll inside the result area. | Open |
| `4d2b382` | Streaming output remains complete while the result area resizes. | Scenario only |
| `e4f2a70` | Window height fits the active display and never hides result text. | Open |
| `11343bf` | OCR preserves model-recognized spaces. | Open |
| `13a57ae` | OCR dictionary parsing does not turn recognized characters into line breaks. | Open |
| `5391d02` | The Windows installer does not report a missing VC++ runtime when the runtime is bundled. | Open, Windows-only |
| `53e8a10` | The pinned SQLite native module builds in the Windows release job. | Build gate only |
| `7ed5d13` | The pinned Aliyun SDK remains compatible with the application build. | Build gate only |
| `7c1f115` | Every accepted OpenAI-compatible base URL resolves to one chat-completions endpoint and yields output. | Scenario only |
| `c8d1b3a` | Translation providers do not emit obsolete debug output. | Open |
| `271b459` | A packaged install reaches application startup with a valid store and web server. | Scenario only |
| `bc464b3` | Bing dictionary phonetic fields parse into the documented US and UK values. | Open |
| `dbbdd9c` | Startup loads every required service without an import failure. | Scenario only |
| `3e601a9` | Opening settings never shows a false login-in-progress state. | Retired with the removed authentication feature |
| `6b78125` | Display scaling does not grow the window on show, and stream errors remain visible. | Open |
| `b1f89f3` | macOS does not apply the non-macOS hover-ball skip path. | Open, macOS-only |
| `4948eb0` | Arbitrary stream boundaries do not drop output, and streaming does not force-scroll the window. | Generated for reasoning streams; scroll invariant open |
