const { once } = require('node:events')
const { get } = require('node:http')
const { setTimeout: delay } = require('node:timers/promises')
const WebSocket = require('ws')

async function waitFor(label, check, timeout = 18000) {
  const deadline = Date.now() + timeout
  while (Date.now() < deadline) {
    const value = await check()
    if (value) return value
    await delay(50)
  }
  throw new Error('Timed out waiting for ' + label)
}

function listPages(port) {
  return new Promise((resolve, reject) => {
    get({ hostname: '127.0.0.1', port, path: '/json/list', timeout: 3000 }, (response) => {
      let json = ''
      response.setEncoding('utf8')
      response.on('data', (chunk) => {
        json += chunk
      })
      response.on('end', () => {
        try {
          resolve(JSON.parse(json))
        } catch (error) {
          reject(error)
        }
      })
      response.on('error', reject)
    })
      .on('timeout', function () {
        this.destroy(new Error('DevTools HTTP request timed out'))
      })
      .on('error', reject)
  })
}

async function connectPage(port, path, sockets) {
  const target = await waitFor(path, async () => {
    try {
      const pages = await listPages(port)
      return pages.find(({ url }) => url.endsWith('/' + path))
    } catch {
      // DevTools can take a few seconds to respond while Electron initializes.
      return undefined
    }
  })
  const socket = new WebSocket(target.webSocketDebuggerUrl, { handshakeTimeout: 5000 })
  sockets.push(socket)
  await once(socket, 'open')
  const pending = new Map()
  let nextId = 0
  const rejectPending = (error) => {
    for (const request of pending.values()) {
      clearTimeout(request.timer)
      request.reject(error)
    }
    pending.clear()
  }
  socket.on('error', rejectPending)
  socket.on('close', () => rejectPending(new Error('DevTools session disconnected')))
  socket.on('message', (raw) => {
    const { id, result, error } = JSON.parse(raw)
    const request = pending.get(id)
    if (!request) return
    pending.delete(id)
    clearTimeout(request.timer)
    if (error) request.reject(new Error(error.message))
    else request.resolve(result)
  })

  const command = (method, params) =>
    new Promise((resolve, reject) => {
      if (socket.readyState !== WebSocket.OPEN) {
        reject(new Error('DevTools session is closed'))
        return
      }
      const id = ++nextId
      const timer = setTimeout(() => {
        pending.delete(id)
        reject(new Error('DevTools evaluation timed out'))
      }, 8000)
      pending.set(id, { resolve, reject, timer })
      socket.send(JSON.stringify({ id, method, params }))
    })
  const evaluate = async (expression) => {
    const { result, exceptionDetails } = await command('Runtime.evaluate', {
      expression,
      returnByValue: true
    })
    if (exceptionDetails)
      throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text)
    return result.value
  }
  evaluate.capture = () => command('Page.captureScreenshot', { format: 'png' })
  return evaluate
}

function clickText(selector, text) {
  return `[...document.querySelectorAll(${JSON.stringify(selector)})]
    .find((node) => node.textContent.trim() === ${JSON.stringify(text)})?.click()`
}

function edit(selector, text) {
  return `(() => {
    const field = document.querySelector(${JSON.stringify(selector)})
    field.value = ${JSON.stringify(text)}
    field.dispatchEvent(new Event('input', { bubbles: true }))
  })()`
}

module.exports = { waitFor, connectPage, clickText, edit }
