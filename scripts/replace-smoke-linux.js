// 在真实应用上验收划词替换与自动复制 需要 xvfb-run、fluxbox 与 xdotool
const assert = require('node:assert/strict')
const { execFile, spawn } = require('node:child_process')
const { once } = require('node:events')
const { mkdtemp, mkdir, readFile, rm, writeFile } = require('node:fs/promises')
const { createServer } = require('node:http')
const { tmpdir } = require('node:os')
const { join, resolve } = require('node:path')
const { createInterface } = require('node:readline')
const { setTimeout: delay } = require('node:timers/promises')
const { promisify } = require('node:util')
const electron = require('electron')
const { waitFor, connectPage, clickText, edit } = require('./smokeUtils')

const project = resolve(__dirname, '..')
const { name: appName } = require('../package.json')
const xdotool = (...args) => promisify(execFile)('xdotool', args)
const requests = []
let aborted = 0

// 模拟的 AI 翻译源 返回内容由待翻译文字决定
const mock = createServer(async (request, response) => {
  let raw = ''
  for await (const chunk of request) raw += chunk
  const { messages, model } = JSON.parse(raw)
  const prompt = messages.map(({ content }) => content).join(' ')
  requests.push({ model, prompt })
  if (prompt.includes('always fails') || (prompt.includes('first fails') && model === 'first')) {
    response.writeHead(429, { 'Content-Type': 'application/json' })
    response.end(JSON.stringify({ error: { message: 'mock rate limit' } }))
    return
  }
  response.writeHead(200, { 'Content-Type': 'text/event-stream' })
  const send = (content) =>
    response.write('data: ' + JSON.stringify({ choices: [{ delta: { content } }] }) + '\n\n')
  response.on('close', () => {
    if (!response.writableEnded) aborted++
  })
  send('译文 ')
  // 排在前面的翻译源更慢 用于确认按顺序而不是按速度选取
  await delay(prompt.includes('slow answer') ? 4000 : model === 'first' ? 400 : 20)
  send(model)
  response.end('data: [DONE]\n\n')
})

function launch(args, profile, processes) {
  const env = { ...process.env, XDG_CONFIG_HOME: profile, XDG_DATA_HOME: join(profile, 'data') }
  // 测试环境没有系统通知服务 不隔离时发送通知会长时间阻塞主进程
  env.DBUS_SESSION_BUS_ADDRESS = 'disabled:'
  delete env.ELECTRON_RUN_AS_NODE
  delete env.ELECTRON_RENDERER_URL
  if (process.getuid?.() === 0) args = ['--no-sandbox', ...args]
  const child = spawn(electron, ['--disable-dev-shm-usage', ...args], { cwd: project, env })
  processes.push(child)
  child.logs = ''
  for (const stream of [child.stdout, child.stderr]) {
    stream.setEncoding('utf8')
    stream.on('data', (chunk) => {
      child.logs = (child.logs + chunk).slice(-12000)
    })
  }
  return child
}

async function openTarget(profile, processes) {
  const child = launch([join(__dirname, 'fixtures/replaceTarget.js')], profile, processes)
  const waiting = new Map()
  const reply = (id) => new Promise((resolve) => waiting.set(id, resolve))
  createInterface({ input: child.stdout }).on('line', (line) => {
    if (!line.startsWith('REPLY ')) return
    const { id, result } = JSON.parse(line.slice(6))
    waiting.get(id)?.(result)
  })
  await reply(0)
  let nextId = 0
  return (name, value) => {
    const id = ++nextId
    child.stdin.write(JSON.stringify({ id, name, value }) + '\n')
    return reply(id)
  }
}

async function verify({ port, config, target, sockets, app }) {
  const main = await connectPage(port, 'index.html', sockets)
  await waitFor('translation UI', () =>
    main('document.querySelectorAll(".content-translate-name").length === 2')
  )
  const notices = () =>
    [...app.logs.matchAll(/\[划词替换\] - (.*)/g)].map(([, text]) => text.trim())
  const saved = async () => JSON.parse(await readFile(config, 'utf8'))
  const select = async (text) => {
    // 设置窗口打开后会占用焦点 需由窗口管理器切换到目标应用
    await xdotool('search', '--name', '^replace-target$', 'windowactivate', '--sync')
    await target('select', text)
    await delay(300)
  }
  const mainWindowShown = () =>
    xdotool('search', '--onlyvisible', '--name', '^翻译$').then(
      () => true,
      () => false
    )
  const expectText = async (label, text) => {
    try {
      await waitFor(label, async () => (await target('read')) === text)
    } catch {
      assert.equal(await target('read'), text, label)
    }
  }

  // 默认关闭
  assert.equal((await saved()).selectionReplaceStatus, 'N')
  assert.equal((await saved()).autoCopyResultStatus, 'N')
  await target('copyText', 'copied before')
  await select('hello world')
  await xdotool('key', 'alt+d')
  await delay(1200)
  assert.equal(await target('read'), 'hello world')
  assert.equal(requests.length, 0)
  console.log('PASS  Both features are off by default and Alt+D is left to other apps')

  await main('window.api.openSetPageEvent()')
  const settings = await connectPage(port, 'set.html', sockets)
  await waitFor('settings UI', () => settings('Boolean(document.querySelector(".el-menu-item"))'))
  await settings(clickText('.el-menu-item', '实验性功能'))
  const toggle = async (label) => {
    await settings(`[...document.querySelectorAll('.el-form-item')]
      .find((item) => item.textContent.includes(${JSON.stringify(label)}))
      .querySelector('.el-switch').click()`)
    await delay(300)
  }
  await waitFor('experimental page', () =>
    settings('document.querySelectorAll(".el-switch").length === 2')
  )
  const screenshot = async (name) => {
    if (!process.env.TTIME_TEST_SCREENSHOT_DIR) return
    const directory = resolve(process.env.TTIME_TEST_SCREENSHOT_DIR)
    await mkdir(directory, { recursive: true })
    const { data } = await settings.capture()
    await writeFile(join(directory, name), Buffer.from(data, 'base64'))
  }
  await screenshot('experimental-off.png')
  await toggle('划词替换')
  assert.equal((await saved()).selectionReplaceStatus, 'Y')
  await screenshot('experimental-on.png')

  await select('  hello world\n')
  await xdotool('key', 'alt+d')
  await expectText('replaced selection', '  译文 first\n')
  assert.equal(await mainWindowShown(), false, 'TTime must stay out of the way')
  await waitFor('restored clipboard', async () => (await target('clipboard')) === 'copied before')
  await xdotool('key', 'ctrl+z')
  await expectText('undone replacement', '  hello world\n')
  console.log('PASS  Alt+D replaces the selection, restores the clipboard and can be undone')

  await select('first fails')
  await xdotool('key', 'alt+d')
  await expectText('second source used', '译文 second')
  await select('always fails')
  await xdotool('key', 'alt+d')
  await waitFor('failure notice', () => notices().some((text) => text.includes('mock rate limit')))
  await delay(700)
  assert.equal(await target('read'), 'always fails')
  console.log('PASS  The next source is used after a failure, and errors never replace the text')

  await select('slow answer')
  const abortedBefore = aborted
  const requestsBefore = requests.length
  await xdotool('key', 'alt+d')
  await waitFor('slow requests', () => requests.length === requestsBefore + 2)
  await delay(300)
  await xdotool('mousemove', '250', '100', 'click', '1')
  await waitFor('cancel notice', () => notices().some((text) => text.includes('已取消替换')))
  await waitFor('stopped requests', () => aborted === abortedBefore + 2)
  await delay(4500)
  assert.equal(await target('read'), 'slow answer')
  assert.equal(await target('clipboard'), 'copied before')
  console.log('PASS  Clicking while waiting cancels the replacement and stops the requests')

  // 修改快捷键后旧的快捷键失效
  await settings(`(() => {
    const field = document.querySelector('.shortcut-key-input input')
    const press = (init) => field.dispatchEvent(
      new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init })
    )
    press({ key: 'g', keyCode: 71 })
    press({ key: 'g', keyCode: 71, altKey: true, ctrlKey: true })
  })()`)
  await waitFor(
    'new shortcut',
    async () => (await saved()).selectionReplaceShortcutKey === 'Alt + Ctrl + G'
  )
  await select('hello world')
  await xdotool('key', 'alt+d')
  await delay(1200)
  assert.equal(await target('read'), 'hello world')
  await xdotool('key', 'ctrl+alt+g')
  await expectText('replacement with the new shortcut', '译文 first')
  await waitFor('restored clipboard', async () => (await target('clipboard')) === 'copied before')
  console.log('PASS  A new shortcut takes over and the old one is released')

  const translate = async (text) => {
    const input = '.content textarea[placeholder="请输入单词或文字"]'
    await main(edit(input, text))
    await main(`document.querySelector(${JSON.stringify(input)}).dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
    )`)
    await waitFor('translation', async () =>
      main(`[...document.querySelectorAll('.content textarea[readonly]')]
        .map((field) => field.value).join('|') === '译文 first|译文 second'`)
    )
    await delay(300)
  }
  await translate('window translation')
  assert.equal(await target('clipboard'), 'copied before')
  await toggle('自动复制结果')
  assert.equal((await saved()).autoCopyResultStatus, 'Y')
  await translate('window translation again')
  assert.equal(await target('clipboard'), '译文 first')
  console.log('PASS  Auto copy writes the first result only while it is on')

  await target('copyText', 'copied before')
  await select('hello world')
  await xdotool('key', 'ctrl+alt+g')
  await expectText('replacement with auto copy', '译文 first')
  await delay(2000)
  assert.equal(await target('clipboard'), '译文 first')
  await toggle('划词替换')
  await select('hello world')
  await xdotool('key', 'ctrl+alt+g')
  await delay(1200)
  assert.equal(await target('read'), 'hello world')
  assert.equal(await mainWindowShown(), false)
  await xdotool('key', 'alt+q')
  await waitFor('main window on Alt+Q', mainWindowShown)
  console.log('PASS  Both features work together, and turning replace off releases the shortcut')
}

async function run() {
  const profile = await mkdtemp(join(tmpdir(), 'ttime-replace-'))
  const sockets = []
  const processes = []
  let app
  try {
    mock.listen(0, '127.0.0.1')
    await once(mock, 'listening')
    const requestUrl = 'http://127.0.0.1:' + mock.address().port
    const source = (model, index) => [
      model,
      {
        id: model,
        index,
        serviceName: model,
        type: 'OpenAI',
        isBuiltIn: false,
        useStatus: true,
        checkStatus: true,
        appKey: 'local-test-key',
        requestUrl,
        model
      }
    ]
    const settingsDir = join(profile, 'app', appName, 'userDataConfig')
    const config = join(settingsDir, 'config.json')
    await mkdir(settingsDir, { recursive: true })
    await writeFile(
      config,
      JSON.stringify({
        servicePort: 0,
        translateServiceMap: [source('first', 0), source('second', 1)]
      })
    )
    processes.push(spawn('fluxbox', { stdio: 'ignore', env: { ...process.env, HOME: profile } }))
    app = launch(['--remote-debugging-port=0', '.'], join(profile, 'app'), processes)
    const port = await waitFor(
      'Electron DevTools',
      () => app.logs.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)/)?.[1],
      90000
    )
    const target = await openTarget(join(profile, 'target'), processes)
    await verify({ port, config, target, sockets, app })
  } catch (error) {
    console.error(app?.logs.trim())
    throw error
  } finally {
    for (const socket of sockets) socket.terminate()
    for (const child of processes) {
      if (child.exitCode !== null || child.signalCode !== null) continue
      const exit = once(child, 'exit')
      child.kill('SIGKILL')
      await exit
    }
    mock.closeAllConnections?.()
    mock.close()
    await rm(profile, { recursive: true, force: true, maxRetries: 3 })
  }
}

run().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
