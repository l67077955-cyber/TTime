const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const ts = require('typescript')

const source = fs.readFileSync(
  path.join(__dirname, '../src/renderer/src/channel/ThinkBlockFilter.ts'),
  'utf8'
)
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 }
}).outputText
const sandbox = { exports: {} }
vm.runInNewContext(compiled, sandbox)
const { ThinkBlockFilter } = sandbox.exports

function random(seed) {
  let state = seed >>> 0
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0
    return state / 0x100000000
  }
}

function chunks(text, next) {
  const result = []
  for (let offset = 0; offset < text.length; ) {
    const length = 1 + Math.floor(next() * Math.min(7, text.length - offset))
    result.push(text.slice(offset, offset + length))
    offset += length
  }
  return result
}

function filter(parts) {
  const subject = new ThinkBlockFilter()
  return {
    output: parts.map((part) => subject.push(part)).join('') + subject.finish(),
    sawReasoning: subject.sawReasoning
  }
}

test('property: reasoning never leaks across arbitrary stream boundaries', () => {
  const next = random(0x7474696d)
  const markers = [
    ['<think>', '</think>'],
    ['＜think＞', '＜/think＞'],
    ['《think》', '《/think》']
  ]
  for (let example = 0; example < 1000; example++) {
    const visibleBefore = `before-${example}-${Math.floor(next() * 1e9)}`
    const hidden = `secret-${Math.floor(next() * 1e9)}-data: [DONE] <tag>`
    const visibleAfter = `-after-${Math.floor(next() * 1e9)}`
    const [opening, closing] = markers[Math.floor(next() * markers.length)]
    const input = visibleBefore + opening + hidden + closing + visibleAfter
    const result = filter(chunks(input, next))
    assert.equal(result.output, visibleBefore + visibleAfter, `generated example ${example}`)
    assert.equal(result.sawReasoning, true)
  }
})

test('property: text without a complete reasoning marker round-trips', () => {
  const next = random(0x5354524d)
  const alphabet = 'abcXYZ 0123<>＜＞《》/think_-'
  for (let example = 0; example < 1000; example++) {
    let input = ''
    const length = 1 + Math.floor(next() * 80)
    for (let index = 0; index < length; index++) {
      input += alphabet[Math.floor(next() * alphabet.length)]
    }
    input = input.replaceAll('<think>', '<think-').replaceAll('＜think＞', '＜think-')
    input = input.replaceAll('《think》', '《think-')
    assert.equal(filter(chunks(input, next)).output, input, `generated example ${example}`)
  }
})
