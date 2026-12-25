import { BrowserWindow, clipboard, ipcMain, Notification } from 'electron'
import robot from '@jitsi/robotjs'
import { uIOhook, UiohookKey, UiohookKeyboardEvent } from 'uiohook-napi'
import R from '../../common/class/R'
import { YesNoEnum } from '../../common/enums/YesNoEnum'
import { isNull } from '../../common/utils/validate'
import { SystemTypeEnum } from '../enums/SystemTypeEnum'
import log from '../utils/log'
import { GlobalShortcutEvent } from './GlobalShortcutEvent'
import GlobalWin from './GlobalWin'
import { SelectionReplaceFlow } from './SelectionReplaceFlow'
import StoreService from './StoreService'
import { TrayEvent } from './TrayEvent'

const MODIFIER = SystemTypeEnum.isMac() ? 'command' : 'control'
// 等待用户松开快捷键的最长时间
const KEY_RELEASE_TIMEOUT = 1500
// 等待处理结果的最长时间 思考模型响应较慢
const RESULT_TIMEOUT = 120 * 1000
// 粘贴后恢复剪贴板前的等待时间 目标应用响应较慢时 过早恢复会让旧的剪贴板内容覆盖原文
const PASTE_SETTLE_TIME = 1500
// 等待模拟按键事件到达的最长时间
const SIMULATED_KEY_TIMEOUT = 1000

const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

// 当前按住的按键
const pressedKeys = new Set<number>()
uIOhook.on('keydown', (e: UiohookKeyboardEvent) => pressedKeys.add(e.keycode))
uIOhook.on('keyup', (e: UiohookKeyboardEvent) => pressedKeys.delete(e.keycode))

// 粘贴后等待恢复的剪贴板内容
let pendingRestore: { text: string; restore: () => void; timer: NodeJS.Timeout } | undefined

/**
 * 记录剪贴板当前内容
 *
 * @return 恢复剪贴板内容的方法
 */
const saveClipboard = (): (() => void) => {
  if (pendingRestore) {
    const { text, restore, timer } = pendingRestore
    clearTimeout(timer)
    pendingRestore = undefined
    // 剪贴板中仍是上一次粘贴的结果时 沿用更早之前记录的内容
    if (clipboard.readText() === text) return restore
  }
  const data: Electron.Data = {}
  const text = clipboard.readText()
  const html = clipboard.readHTML()
  const rtf = clipboard.readRTF()
  const image = clipboard.readImage()
  if (text) data.text = text
  if (html) data.html = html
  if (rtf) data.rtf = rtf
  if (!image.isEmpty()) data.image = image
  return () => (Object.keys(data).length ? clipboard.write(data) : clipboard.clear())
}

/**
 * 等待某个按键松开的事件到达 此时在它之前的按键事件也都已到达
 *
 * @param keycode 按键
 */
const waitForKeyup = (keycode: number): Promise<void> => {
  return new Promise((resolve) => {
    const finish = (): void => {
      clearTimeout(timer)
      uIOhook.off('keyup', onKeyup)
      resolve()
    }
    const onKeyup = (e: UiohookKeyboardEvent): void => {
      if (e.keycode === keycode) finish()
    }
    const timer = setTimeout(finish, SIMULATED_KEY_TIMEOUT)
    uIOhook.on('keyup', onKeyup)
  })
}

const waitForKeysReleased = async (): Promise<void> => {
  // 按住 Alt 期间补一次 Ctrl 避免松开 Alt 时激活目标应用的菜单栏
  if (SystemTypeEnum.isWin()) uIOhook.keyTap(UiohookKey.Ctrl)
  // 快捷键触发时 按下的事件可能还没有到达
  await delay(50)
  const deadline = Date.now() + KEY_RELEASE_TIMEOUT
  while (pressedKeys.size && Date.now() < deadline) await delay(20)
  pressedKeys.clear()
  GlobalShortcutEvent.releaseShortcutKeys()
}

const copySelection = async (): Promise<string> => {
  const restoreClipboard = saveClipboard()
  // 避免剪贴板监听把这次复制当作用户的复制
  GlobalShortcutEvent.isChoice = true
  try {
    clipboard.clear()
    const deadline = Date.now() + StoreService.configGet('translateChoiceDelay')
    robot.keyToggle('c', 'down', MODIFIER)
    let text = ''
    let released = Promise.resolve()
    try {
      while (!(text = clipboard.readText()) && Date.now() < deadline) await delay(25)
    } finally {
      released = waitForKeyup(UiohookKey.C)
      robot.keyToggle('c', 'up', MODIFIER)
    }
    // 模拟按键的事件全部到达后再返回 避免之后被当作用户的按键
    await released
    return text
  } finally {
    restoreClipboard()
    GlobalShortcutEvent.isChoice = false
  }
}

const pasteText = async (text: string): Promise<void> => {
  const restoreClipboard = saveClipboard()
  clipboard.writeText(text)
  await delay(50)
  robot.keyTap('v', MODIFIER)
  // 开启自动复制时保留结果
  if (StoreService.configGet('autoCopyResultStatus') === YesNoEnum.Y) return
  const timer = setTimeout(() => {
    pendingRestore = undefined
    // 期间剪贴板已被其他内容覆盖时不再恢复
    if (clipboard.readText() === text) restoreClipboard()
  }, PASTE_SETTLE_TIME)
  pendingRestore = { text, restore: restoreClipboard, timer }
}

const watchUserInput = (onInput: () => void): (() => void) => {
  // 仍按住未松开的按键会持续触发按下事件 松开前不算新的按键
  const heldKeys = new Set(pressedKeys)
  const onKeydown = (e: UiohookKeyboardEvent): void => {
    if (!heldKeys.has(e.keycode)) onInput()
  }
  const onKeyup = (e: UiohookKeyboardEvent): void => void heldKeys.delete(e.keycode)
  uIOhook.on('keydown', onKeydown)
  uIOhook.on('keyup', onKeyup)
  uIOhook.on('mousedown', onInput)
  return () => {
    uIOhook.off('keydown', onKeydown)
    uIOhook.off('keyup', onKeyup)
    uIOhook.off('mousedown', onInput)
  }
}

const notify = (message: string): void => {
  log.info('[划词替换] - ', message)
  const title = 'TTime 划词替换'
  if (SystemTypeEnum.isWin() && TrayEvent.mainTray) {
    // Windows 系统通知要求应用ID与开始菜单快捷方式一致 托盘气泡没有此限制
    TrayEvent.mainTray.displayBalloon({ title, content: message })
  } else if (Notification.isSupported()) {
    new Notification({ title, body: message }).show()
  }
}

const flow = new SelectionReplaceFlow({
  waitForKeysReleased,
  copySelection,
  requestResult: (jobId, text) => {
    text = GlobalShortcutEvent.splitSingleCamelCase(text)
    text = GlobalShortcutEvent.splitSingleUnderScore(text)
    GlobalWin.mainWinSend('selection-replace-start', jobId, text)
  },
  abandonResult: (jobId) => GlobalWin.mainWinSend('selection-replace-abandon', jobId),
  pasteText,
  watchUserInput,
  notify,
  timeout: RESULT_TIMEOUT
})

/**
 * 划词替换
 */
class SelectionReplace {
  /**
   * 已注册的快捷键 未开启时为空
   */
  private static registeredKey = ''

  /**
   * 启动时按配置注册快捷键
   */
  static init(): void {
    if (StoreService.configGet('selectionReplaceStatus') !== YesNoEnum.Y) return
    const res = SelectionReplace.register(StoreService.configGet('selectionReplaceShortcutKey'))
    if (res.code !== R.SUCCESS) notify(res.msg)
  }

  /**
   * 更新开关与快捷键 失败时保持原来的设置
   *
   * @param enabled     是否开启
   * @param shortcutKey 快捷键
   */
  static update(enabled: boolean, shortcutKey: string): R {
    if (enabled) {
      const res = SelectionReplace.register(shortcutKey)
      if (res.code !== R.SUCCESS) return res
    } else {
      SelectionReplace.unregister()
    }
    StoreService.configSet('selectionReplaceStatus', enabled ? YesNoEnum.Y : YesNoEnum.N)
    StoreService.configSet('selectionReplaceShortcutKey', shortcutKey)
    return R.ok()
  }

  private static register(shortcutKey: string): R {
    if (isNull(shortcutKey)) return R.error('请先设置划词替换的快捷键')
    if (shortcutKey === SelectionReplace.registeredKey) return R.ok()
    let res: R
    try {
      res = GlobalShortcutEvent.register(shortcutKey, SelectionReplace.start)
    } catch (error) {
      log.error('[划词替换] - 快捷键注册异常 : ', error)
      res = R.error(shortcutKey + '不能作为快捷键')
    }
    if (res.code !== R.SUCCESS) return res
    // 新的快捷键注册成功后再注销旧的
    SelectionReplace.unregister()
    SelectionReplace.registeredKey = shortcutKey
    return res
  }

  private static unregister(): void {
    if (SelectionReplace.registeredKey)
      GlobalShortcutEvent.unregister(SelectionReplace.registeredKey)
    SelectionReplace.registeredKey = ''
  }

  private static start = (): void => {
    // TTime 自己的窗口内不做替换 隐藏的窗口在部分系统上仍会被当作焦点窗口
    if (BrowserWindow.getFocusedWindow()?.isVisible() || GlobalShortcutEvent.isChoice) return
    flow.start()
  }
}

/**
 * 更新划词替换设置
 */
ipcMain.on('selection-replace-update', (event, enabled, shortcutKey) => {
  event.returnValue = SelectionReplace.update(enabled, shortcutKey)
})

/**
 * 划词替换的处理结果
 */
ipcMain.handle('selection-replace-result', (_event, jobId, result) => flow.receive(jobId, result))

export default SelectionReplace
