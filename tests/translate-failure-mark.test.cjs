const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { setTimeout: delay } = require('node:timers/promises')
const { loadTs, project } = require('./loadTs.cjs')

const directory = 'src/main/service/channel/product/translate'
const info = { id: 'service', requestId: 'request', type: 'Any', translateContent: 'hello' }

// 每个翻译源的成功响应 以及接口正常返回但内容为错误信息的响应
const direct = {
  Aliyun: {
    success: { body: { code: 200, data: { translated: '你好' } } },
    rejected: { body: { code: 10028, message: 'limit' } }
  },
  Baidu: { success: { trans_result: [{ dst: '你好' }] }, rejected: { error_code: '54003' } },
  CaiYun: { success: { target: ['你好'] }, rejected: { target: [''] } },
  EcDict: {
    success: [{ phonetic: '', translation: '你好', exchange: '' }],
    rejected: []
  },
  NiuTrans: { success: { tgt_text: '你好' }, rejected: { error_code: '13001' } },
  NiuTransBuiltIn: { success: { tgt_text: '你好' }, rejected: { error_code: '13001' } },
  Papago: { success: { message: { result: { translatedText: '你好' } } } },
  TTime: {
    success: { status: 200, data: { translateList: ['你好'] } },
    rejected: { status: 500, msg: 'limit' }
  },
  TencentCloud: { success: { TargetText: '你好' } },
  TranSmart: { success: { auto_translation: ['你好'] }, rejected: { message: 'limit' } },
  Volcano: {
    success: { TranslationList: [{ Translation: '你好' }] },
    rejected: { ResponseMetadata: { Error: { CodeN: -429 } } }
  },
  YouDao: { success: { errorCode: '0', translation: ['你好'] }, rejected: { errorCode: '411' } }
}
const agent = {
  Bing: [{ translations: [{ text: '你好' }] }],
  BingDict: { text: '你好' },
  DeepL: { translations: [{ text: '你好' }] },
  DeepLBuiltIn: { result: { texts: [{ text: '你好' }] } },
  Google: { data: { translations: [{ translatedText: '你好' }] } },
  GoogleBuiltIn: [[['你好']]]
}
const stream = ['OpenAI', 'AzureOpenAI', 'TTimeAI']

function loadChannel(name, apiTranslate) {
  const sent = []
  const log = { info() {}, error() {} }
  const stubs = {
    electron: {},
    log: { default: log },
    GlobalWin: { default: { mainWinSend: (_key, res) => sent.push(res) } },
    TranslateChannelFactory: { default: { callbackName: () => 'callback' } },
    RequestUtil: { commonError: () => ({ message: 'broken', errorCode: '024' }) }
  }
  for (const file of fs.readdirSync(path.join(project, 'src/main/service/channel/interfaces'))) {
    stubs[path.basename(file, '.ts')] = { default: { apiTranslate } }
  }
  const Channel = loadTs(`${directory}/${name}Channel.ts`, stubs).default
  return { channel: new Channel(), sent }
}

async function sendDirect(name, apiTranslate) {
  const { channel, sent } = loadChannel(name, apiTranslate)
  await channel.apiTranslate({ ...info })
  await delay(5)
  assert.equal(sent.length, 1, name + ' must report exactly once')
  return sent[0].data
}

function sendAgent(name, code, response) {
  const { channel, sent } = loadChannel(name)
  channel.apiTranslateCallback({ code, data: { request: { ...info }, response } })
  assert.equal(sent.length, 1, name + ' must report exactly once')
  return sent[0]
}

test('every translation source is covered', () => {
  const sources = fs
    .readdirSync(path.join(project, directory))
    .filter((file) => file.endsWith('Channel.ts'))
    .map((file) => file.replace('Channel.ts', ''))
  assert.deepEqual(
    sources.sort(),
    [...Object.keys(direct), ...Object.keys(agent), ...stream].sort()
  )
})

for (const [name, { success, rejected }] of Object.entries(direct)) {
  test(`${name}: only failures are marked`, async () => {
    const translated = await sendDirect(name, async () => success)
    assert.equal(translated.failed, undefined)
    assert.equal(translated.requestId, info.requestId)
    if (rejected) {
      assert.equal((await sendDirect(name, async () => rejected)).failed, true)
    }
    const broken = await sendDirect(name, async () => {
      throw new Error('broken')
    })
    assert.equal(broken.failed, true)
    assert.equal(broken.translateServiceId, info.id)
  })
}

for (const [name, response] of Object.entries(agent)) {
  test(`${name}: only failures are marked`, () => {
    assert.equal(sendAgent(name, 1, response).data.failed, undefined)
    assert.equal(sendAgent(name, -1, 'broken').data.failed, true)
  })
}

for (const name of stream) {
  test(`${name}: only failures are marked`, () => {
    for (const code of [0, 1]) assert.equal(sendAgent(name, 1, { code }).data.failed, undefined)
    assert.equal(sendAgent(name, 1, { code: 2, content: '你好' }).data.failed, undefined)
    const errors = ['network down', 'Error: Failed to fetch', { error: { message: 'limit' } }, '']
    for (const error of errors) {
      const res = sendAgent(name, -1, { code: -1, error })
      assert.equal(res.code, 1, 'the stream must still end')
      assert.equal(res.data.failed, true)
      assert.ok(res.data.translateList.join(''))
    }
  })
}
