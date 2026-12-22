const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const ts = require('typescript')

function load(file, name) {
  const src = fs.readFileSync(require.resolve('../src/preload/' + file + '.ts'), 'utf8')
  const js = ts.transpile(src, { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 })
  return new Function('exports', 'require', js + '\nreturn ' + name)({}, (id) => {
    if (id === '@electron-toolkit/preload') return { electronAPI: { ipcRenderer: { on() {} } } }
    return {}
  })
}
const rows = load('ocrRows', 'textRows')
function screen(lines, width = 600, height = 52) {
  const data = new Uint8ClampedArray(width * height * 4).fill(255)
  for (const [top, end, left = 5, right = width - 5] of lines) {
    for (let y = top; y < end; y++)
      for (let x = left; x < right; x += 2) data[4 * (y * width + x)] = 0
  }
  return { data, width, height }
}
test('small text stays on separate rows with margins and original coordinates', () => {
  assert.deepEqual(
    rows(
      screen([
        [0, 16],
        [26, 42]
      ])
    ),
    [
      [0, 20],
      [22, 24]
    ]
  )
})
test('ambiguous, blank and multi-column crops retain detector fallback', () => {
  for (const lines of [
    [],
    [[2, 5]],
    [
      [2, 18],
      [19, 34]
    ],
    [
      [2, 18, 5, 130],
      [2, 18, 330, 595]
    ]
  ])
    assert.equal(rows(screen(lines)), null)
  assert.equal(rows(screen([[0, 16]], 160)), null)
})
test('OCR preserves technical names, model spaces and repeated letters', () => {
  const decode = load('textOcr', 'identifyAfter')
  const text = '更新脚本 PostgreSQL、Redis、K3s Linux ARM64 foo'
  const chars = [...new Set(text)]
  const n = chars.length + 1
  const data = new Float32Array(n * text.length * 2)
  for (let i = 0; i < text.length; i++) {
    data[2 * i * n + chars.indexOf(text[i]) + 1] = 1
    data[(2 * i + 1) * n] = 1
  }
  assert.equal(decode({ data, dims: [1, text.length * 2, n] }, chars)[0].text, text)
})
