import { getNameByCode } from './keyboard'
import ElMessageExtend from './messageExtend'

const CODE_CONTROL = [
  'Shift',
  'ShiftLeft',
  'ShiftRight',
  'Control',
  'ControlLeft',
  'ControlRight',
  'Alt',
  'AltLeft',
  'AltRight',
  'Meta',
  'MetaLeft',
  'MetaRight',
  ' ',
  '+',
  '-',
  '*'
]

const CODE_SYS_CONTROL = [
  'Ctrl+Z',
  'Ctrl+C',
  'Ctrl+X',
  'Ctrl+V',
  'Command+Z',
  'Command+C',
  'Command+X',
  'Command+V',
  'Command+Q',
  'Alt+Tab'
]

/**
 * 从按键事件中获取快捷键
 *
 * @param event 事件
 */
export const getShortcutKey = (event): string => {
  const { altKey, ctrlKey, shiftKey, metaKey, key, keyCode } = event
  if (CODE_CONTROL.includes(key)) {
    return ''
  }
  let shortcutKey = ''
  const controlKeyList = [
    { key: altKey, text: 'Alt' },
    { key: ctrlKey, text: 'Ctrl' },
    { key: metaKey, text: 'Command' },
    { key: shiftKey, text: 'Shift' }
  ]
  controlKeyList.forEach((curKey) => {
    if (curKey.key) {
      if (shortcutKey) {
        shortcutKey += '+'
      }
      shortcutKey += curKey.text
    }
  })
  if (keyCode) {
    if (shortcutKey) {
      shortcutKey += '+'
    }
    shortcutKey += getNameByCode(keyCode).toUpperCase()
  }
  event.preventDefault()
  // 如果拼接出来的快捷键和系统快捷键冲突，直接设置为空快捷键
  if (CODE_SYS_CONTROL.includes(shortcutKey)) {
    ElMessageExtend.warning('当前按下的快捷键可能与系统的冲突，无法进行设置')
    return ''
  }
  return undefined === shortcutKey ? '' : shortcutKey
}
