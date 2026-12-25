const test = require('node:test')
const assert = require('node:assert/strict')
const { loadTs } = require('./loadTs.cjs')

const { FirstResultPicker } = loadTs('src/common/utils/FirstResultPicker.ts')

function random(seed) {
  let state = seed >>> 0
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0
    return state / 0x100000000
  }
}

test('property: the first successful source in list order wins, whatever the arrival order', () => {
  const next = random(0x7069636b)
  for (let example = 0; example < 2000; example++) {
    const count = 1 + Math.floor(next() * 5)
    const sources = Array.from({ length: count }, (_, index) => ({
      id: 'source-' + index,
      failed: next() < 0.5
    }))
    const picked = []
    const picker = new FirstResultPicker(
      sources.map(({ id }) => id),
      (result) => picked.push(result)
    )
    const arrivals = [...sources].sort(() => next() - 0.5)
    for (const { id, failed } of arrivals) {
      picker.report(id, failed, (failed ? 'error of ' : 'text of ') + id)
    }
    const winner = sources.find(({ failed }) => !failed)
    assert.deepEqual(
      picked,
      [
        winner
          ? { ok: true, text: 'text of ' + winner.id, error: '' }
          : { ok: false, text: '', error: 'error of source-0' }
      ],
      `generated example ${example}`
    )
  }
})

test('waits for a slower source that is listed first', () => {
  const picked = []
  const picker = new FirstResultPicker(['slow', 'fast'], (result) => picked.push(result.text))
  picker.report('fast', false, 'fast text')
  assert.deepEqual(picked, [])
  picker.report('slow', false, 'slow text')
  picker.report('slow', false, 'late duplicate')
  assert.deepEqual(picked, ['slow text'])
})

test('blank output and an empty source list are failures, unknown sources are ignored', () => {
  const picked = []
  const onPicked = (result) => picked.push(result)
  new FirstResultPicker([], onPicked)
  const picker = new FirstResultPicker(['only'], onPicked)
  picker.report('dictionary', false, 'original word')
  assert.equal(picked.length, 1)
  picker.report('only', false, ' \n ')
  assert.deepEqual(picked, [
    { ok: false, text: '', error: '没有可用的翻译源' },
    { ok: false, text: '', error: '翻译结果为空' }
  ])
})
