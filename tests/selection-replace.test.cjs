const test = require('node:test')
const assert = require('node:assert/strict')
const { setImmediate: tick } = require('node:timers/promises')
const { loadTs } = require('./loadTs.cjs')

const { SelectionReplaceFlow } = loadTs('src/main/service/SelectionReplaceFlow.ts')

const success = (text) => ({ ok: true, text, error: '' })
const failure = (error) => ({ ok: false, text: '', error })

function setup({ selected = 'hello', timeout = 10000, copySelection } = {}) {
  const log = { requests: [], abandoned: [], pasted: [], notices: [], watching: 0 }
  let userInput
  const flow = new SelectionReplaceFlow({
    waitForKeysReleased: async () => {},
    copySelection: copySelection ?? (async () => selected),
    requestResult: (id, text) => log.requests.push({ id, text }),
    abandonResult: (id) => log.abandoned.push(id),
    pasteText: async (text) => {
      assert.equal(log.watching, 0, 'the simulated paste must not count as user input')
      log.pasted.push(text)
    },
    watchUserInput: (onInput) => {
      log.watching++
      userInput = onInput
      return () => log.watching--
    },
    notify: (message) => log.notices.push(message),
    timeout
  })
  return { flow, log, userInput: () => userInput() }
}

test('replaces the selection with a successful result', async () => {
  const { flow, log } = setup()
  const running = flow.start()
  await tick()
  assert.deepEqual(log.requests, [{ id: 1, text: 'hello' }])
  flow.receive(1, success('你好'))
  await running
  assert.deepEqual(log.pasted, ['你好'])
  assert.deepEqual(log.notices, [])
  assert.equal(log.watching, 0)
})

test('keeps surrounding whitespace and Windows line endings', async () => {
  const { flow, log } = setup({ selected: '\t first\r\nsecond \r\n' })
  const running = flow.start()
  await tick()
  assert.equal(log.requests[0].text, 'first\r\nsecond')
  flow.receive(1, success('\n第一\n第二\n'))
  await running
  assert.deepEqual(log.pasted, ['\t 第一\r\n第二 \r\n'])
})

test('a failed result never touches the text', async () => {
  const { flow, log } = setup()
  const running = flow.start()
  await tick()
  flow.receive(1, failure('请求过于频繁'))
  await running
  assert.deepEqual(log.pasted, [])
  assert.deepEqual(log.notices, ['原文未改动：请求过于频繁'])
})

test('a click or key press while waiting cancels, and the late result is ignored', async () => {
  const { flow, log, userInput } = setup()
  const running = flow.start()
  await tick()
  userInput()
  flow.receive(1, success('too late'))
  await running
  flow.receive(1, success('even later'))
  assert.deepEqual(log.pasted, [])
  assert.deepEqual(log.abandoned, [1])
  assert.match(log.notices[0], /^原文未改动：.*已取消替换$/)
})

test('gives up after the timeout', async () => {
  const { flow, log } = setup({ timeout: 20 })
  await flow.start()
  assert.deepEqual(log.pasted, [])
  assert.deepEqual(log.abandoned, [1])
  assert.deepEqual(log.notices, ['原文未改动：等待结果超时'])
})

test('does nothing without a selection', async () => {
  const { flow, log } = setup({ selected: ' \r\n' })
  await flow.start()
  assert.deepEqual(log.requests, [])
  assert.deepEqual(log.pasted, [])
  assert.deepEqual(log.notices, ['没有读取到选中的文字'])
})

test('ignores repeated presses while busy and a stale result for the next run', async () => {
  const { flow, log } = setup()
  const first = flow.start()
  await tick()
  await flow.start()
  assert.equal(log.requests.length, 1)
  flow.receive(1, success('one'))
  await first
  const second = flow.start()
  await tick()
  flow.receive(1, success('stale'))
  flow.receive(2, success('two'))
  await second
  assert.deepEqual(log.pasted, ['one', 'two'])
})

test('recovers after an error while copying', async () => {
  let broken = true
  const { flow, log } = setup({
    copySelection: async () => {
      if (broken) throw new Error('clipboard busy')
      return 'hello'
    }
  })
  await flow.start()
  assert.deepEqual(log.notices, ['原文未改动：clipboard busy'])
  broken = false
  const running = flow.start()
  await tick()
  flow.receive(2, success('你好'))
  await running
  assert.deepEqual(log.pasted, ['你好'])
})
