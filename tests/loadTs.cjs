const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')

const project = path.join(__dirname, '..')

/**
 * 加载 TypeScript 源文件
 *
 * @param file  相对项目根目录的路径
 * @param stubs 按文件名（不含扩展名）或包名替换的依赖 未替换的相对路径依赖会加载真实文件
 */
function loadTs(file, stubs = {}, cache = new Map()) {
  const full = path.join(project, file)
  if (cache.has(full)) return cache.get(full).exports
  const { outputText } = ts.transpileModule(fs.readFileSync(full, 'utf8'), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true
    }
  })
  const module = { exports: {} }
  cache.set(full, module)
  const requireStub = (request) => {
    const name = path.basename(request)
    if (name in stubs) return { __esModule: true, ...stubs[name] }
    if (!request.startsWith('.')) throw new Error(`${file} needs a stub for ${request}`)
    return loadTs(
      path.relative(project, path.join(path.dirname(full), request + '.ts')),
      stubs,
      cache
    )
  }
  new Function('require', 'module', 'exports', outputText)(requireStub, module, module.exports)
  return module.exports
}

module.exports = { loadTs, project }
