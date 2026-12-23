const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const ts = require('typescript')

function loadTypeScript(file) {
  const compiled = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: {
      esModuleInterop: true,
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020
    }
  }).outputText
  const module = { exports: {} }
  vm.runInNewContext(compiled, { exports: module.exports, module, require })
  return module.exports
}

const {
  buildModelsUrl,
  parseModelList,
  mergeModelEntries,
  filterModelEntries
} = loadTypeScript(path.join(__dirname, '../src/common/utils/modelListUtil.ts'))

// 模块在独立的 vm 上下文中执行 返回的对象原型与当前上下文不同 比较前先转成普通对象
const plain = (value) => JSON.parse(JSON.stringify(value))
const same = (actual, expected) => assert.deepEqual(plain(actual), expected)

test('buildModelsUrl mirrors the chat completions address rules', () => {
  assert.equal(buildModelsUrl(''), 'https://api.openai.com/v1/models')
  assert.equal(buildModelsUrl('   '), 'https://api.openai.com/v1/models')
  assert.equal(buildModelsUrl('https://api.openai.com'), 'https://api.openai.com/v1/models')
  assert.equal(buildModelsUrl('https://api.openai.com/'), 'https://api.openai.com/v1/models')
  assert.equal(buildModelsUrl('https://api.deepseek.com/v1'), 'https://api.deepseek.com/v1/models')
  assert.equal(buildModelsUrl('https://api.deepseek.com/v1//'), 'https://api.deepseek.com/v1/models')
  assert.equal(
    buildModelsUrl('https://ark.cn-beijing.volces.com/api/v3'),
    'https://ark.cn-beijing.volces.com/api/v3/models'
  )
  assert.equal(buildModelsUrl('https://xxx.com/v1/chat/completions'), 'https://xxx.com/v1/models')
  assert.equal(buildModelsUrl('https://xxx.com/v1/models'), 'https://xxx.com/v1/models')
})

test('parseModelList reads every supported response shape and de-duplicates', () => {
  same(
    parseModelList({
      data: [
        { id: 'gpt-4o' },
        { id: 'deepseek-chat', display_name: 'DeepSeek Chat' },
        { id: 'gpt-4o' },
        { id: '  ' },
        { nope: 1 },
        'plain-model'
      ]
    }),
    [
      { id: 'deepseek-chat', label: 'DeepSeek Chat' },
      { id: 'gpt-4o', label: '' },
      { id: 'plain-model', label: '' }
    ]
  )
  same(parseModelList({ models: [{ name: 'jev-1.16.0' }] }), [{ id: 'jev-1.16.0', label: '' }])
  same(parseModelList([{ model: 'b' }, { model: 'a' }]), [
    { id: 'a', label: '' },
    { id: 'b', label: '' }
  ])
})

test('parseModelList returns an empty list for unusable bodies', () => {
  for (const body of [
    null,
    undefined,
    '',
    'text',
    42,
    {},
    { data: {} },
    { models: 'x' },
    { error: 1 }
  ]) {
    same(parseModelList(body), [])
  }
})

test('mergeModelEntries prefers the fetched list and always keeps the current model', () => {
  const builtin = [
    { id: 'gpt-4o', label: 'gpt-4o' },
    { id: 'gpt-4.1', label: 'gpt-4.1' }
  ]
  const fetched = [
    { id: 'deepseek-chat', label: '' },
    { id: 'qwen-max', label: '' }
  ]
  same(mergeModelEntries(fetched, builtin, 'my-custom-model'), [
    { id: 'deepseek-chat', label: '' },
    { id: 'qwen-max', label: '' },
    { id: 'my-custom-model', label: '' }
  ])
  same(mergeModelEntries(fetched, builtin, 'qwen-max'), fetched)
  same(mergeModelEntries([], builtin, 'gpt-4o'), builtin)
  same(mergeModelEntries(null, builtin, ''), builtin)
  same(mergeModelEntries([], [], 'only-current'), [{ id: 'only-current', label: '' }])
  same(mergeModelEntries([], [], ''), [])
})

test('filterModelEntries matches id and label case-insensitively', () => {
  const entries = [
    { id: 'deepseek-chat', label: '' },
    { id: 'gpt-4o', label: 'OpenAI Flagship' }
  ]
  same(filterModelEntries(entries, ''), entries)
  same(filterModelEntries(entries, '   '), entries)
  same(filterModelEntries(entries, 'DEEPSEEK'), [{ id: 'deepseek-chat', label: '' }])
  same(filterModelEntries(entries, 'flagship'), [{ id: 'gpt-4o', label: 'OpenAI Flagship' }])
  same(filterModelEntries(entries, 'gemini'), [])
  same(filterModelEntries(null, 'x'), [])
})
