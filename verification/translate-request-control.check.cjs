const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const ts = require('typescript')

const sourcePath = path.join(
  __dirname,
  '../src/main/service/channel/TranslateRequestControl.ts'
)
const source = fs.readFileSync(sourcePath, 'utf8')
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 }
}).outputText
const sandbox = { exports: {}, require, AbortController, Promise, Set }
vm.runInNewContext(compiled, sandbox, { filename: sourcePath })
const { TranslateRequestControl } = sandbox.exports

const actions = ['start-A', 'start-B', 'track', 'stop', 'resolve']

async function check(sequence) {
  const control = new TranslateRequestControl()
  const contexts = []
  const pending = []
  const stops = []
  let active

  const start = (requestId) => {
    let actual
    control.run(requestId, () => {
      actual = control.getContext()
    })
    if (active?.requestId === requestId) {
      assert.equal(actual, active.actual, 'the same request id must reuse its context')
    } else {
      if (active) active.aborted = true
      active = { requestId, actual, aborted: false }
      contexts.push(active)
    }
  }

  for (const action of sequence) {
    if (action === 'start-A') start('A')
    if (action === 'start-B') start('B')
    if (action === 'track' && active) {
      let resolve
      const promise = new Promise((done) => {
        resolve = done
      })
      active.actual.pending.add(promise)
      pending.push({ resolve, settled: false, owner: active })
    }
    if (action === 'stop') {
      const stopped = active
      if (stopped) stopped.aborted = true
      active = undefined
      const record = { settled: false, stopped, promise: control.stop() }
      record.promise.then(() => {
        record.settled = true
      })
      stops.push(record)
    }
    if (action === 'resolve') {
      const item = pending.find((candidate) => !candidate.settled)
      if (item) {
        item.settled = true
        item.resolve()
      }
    }

    await Promise.resolve()
    for (const context of contexts) {
      assert.equal(
        context.actual.controller.signal.aborted,
        context.aborted,
        `abort state for request ${context.requestId}`
      )
    }
    for (const stop of stops) {
      const unresolved = pending.some(
        (item) => item.owner === stop.stopped && !item.settled
      )
      if (unresolved) assert.equal(stop.settled, false, 'stop must await every tracked request')
    }
  }

  for (const item of pending) {
    if (!item.settled) item.resolve()
  }
  await Promise.all(stops.map(({ promise }) => promise))
}

async function main() {
  let checked = 0
  for (let length = 0; length <= 4; length++) {
    const visit = async (prefix) => {
      if (prefix.length === length) {
        checked++
        try {
          await check(prefix)
        } catch (error) {
          console.error(`COUNTEREXAMPLE ${prefix.join(' -> ') || '(empty)'}`)
          throw error
        }
        return
      }
      for (const action of actions) await visit([...prefix, action])
    }
    await visit([])
  }
  for (const sequence of [
    ['start-A', 'track', 'stop', 'start-B', 'resolve'],
    ['start-A', 'track', 'stop', 'start-A', 'resolve'],
    ['start-A', 'track', 'stop', 'stop', 'resolve'],
    ['start-A', 'track', 'stop', 'resolve', 'start-B']
  ]) {
    await check(sequence)
    checked++
  }
  console.log(
    `VERIFIED ${checked} action sequences through depth 4 plus four overlapping stop/start cases: superseded and stopped requests stay aborted; stop awaits tracked work; an older stop does not abort a newer request.`
  )
}

main().catch((error) => {
  console.error(error.stack || error)
  process.exitCode = 1
})
