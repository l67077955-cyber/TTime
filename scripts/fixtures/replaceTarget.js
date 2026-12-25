// 划词替换验收用的目标应用 一个只有输入框的独立窗口 通过标准输入输出接收指令
const { app, BrowserWindow, clipboard } = require('electron')
const { createInterface } = require('node:readline')

app.disableHardwareAcceleration()
app.whenReady().then(async () => {
  const win = new BrowserWindow({ width: 500, height: 300, x: 0, y: 0, title: 'replace-target' })
  win.setMenu(null)
  await win.loadURL(
    'data:text/html,<title>replace-target</title><textarea style="width:95%;height:200px">'
  )
  const page = (code) => win.webContents.executeJavaScript(code, true)
  const commands = {
    select: async (text) => {
      win.focus()
      await page(`(() => {
        const field = document.querySelector('textarea')
        field.focus()
        field.select()
        document.execCommand('insertText', false, ${JSON.stringify(text)})
        field.select()
      })()`)
    },
    read: () => page(`document.querySelector('textarea').value`),
    copyText: (text) => clipboard.writeText(text),
    clipboard: () => clipboard.readText()
  }
  createInterface({ input: process.stdin }).on('line', async (line) => {
    const { id, name, value } = JSON.parse(line)
    const result = await commands[name](value)
    process.stdout.write('REPLY ' + JSON.stringify({ id, result: result ?? null }) + '\n')
  })
  process.stdout.write('REPLY ' + JSON.stringify({ id: 0 }) + '\n')
})
