const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const ts = require('typescript')

const cache = new Map()

function loadTypeScript(file) {
  const resolved = path.resolve(file)
  if (cache.has(resolved)) return cache.get(resolved).exports
  const module = { exports: {} }
  cache.set(resolved, module)
  const compiled = ts.transpileModule(fs.readFileSync(resolved, 'utf8'), {
    compilerOptions: {
      esModuleInterop: true,
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020
    }
  }).outputText
  const localRequire = (request) => {
    if (!request.startsWith('.')) return require(request)
    const target = path.resolve(path.dirname(resolved), request)
    return loadTypeScript(fs.existsSync(target) ? target : target + '.ts')
  }
  vm.runInNewContext(compiled, {
    exports: module.exports,
    module,
    require: localRequire
  })
  return module.exports
}

function info(name) {
  return loadTypeScript(
    path.join(__dirname, '../src/common/channel/translate/info', `${name}Info.ts`)
  ).default
}

for (const [baseName, variantName, expected] of [
  ['Google', 'GoogleBuiltIn', { name: 'Google翻译(内置)', isKey: false, isOneAppKey: false }],
  ['Bing', 'BingDict', { name: 'Bing词典(内置)', isKey: false, isOneAppKey: false }],
  [
    'NiuTrans',
    'NiuTransBuiltIn',
    { name: '小牛翻译(内置)', isKey: false, isOneAppKey: false }
  ],
  ['DeepL', 'DeepLBuiltIn', { name: 'DeepL翻译(内置)', isKey: false, isOneAppKey: false }],
  ['AzureOpenAI', 'TTimeAI', { name: 'TTimeAI翻译', isKey: false, isOneAppKey: false }]
]) {
  test(`property: ${variantName} preserves the complete ${baseName} language table`, () => {
    const base = info(baseName)
    const variant = info(variantName)
    assert.equal(JSON.stringify(variant.languageList), JSON.stringify(base.languageList))
    assert.equal(variant.name, expected.name)
    assert.equal(variant.isKey, expected.isKey)
    assert.equal(variant.isOneAppKey, expected.isOneAppKey)
    assert.equal(new Set(variant.languageList.map(({ languageType }) => languageType)).size,
      variant.languageList.length)
  })
}
