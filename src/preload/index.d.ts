import { ElectronAPI } from '@electron-toolkit/preload'

declare global {

  interface api {
    windowHeightChangeEvent
    updateTranslateContentEvent
    clearAllTranslateContentEvent
    pageHeightChangeEvent
    openSetPageEvent
    alwaysOnTopEvent
    windowHeightChangeMaxEvent
    logInfoEvent
    logErrorEvent
    screenshotEndNotifyEvent
    winShowEvent
    winShowByInputEvent
    apiUniteTranslate
    apiStopTranslate
    showMsgEvent
    updateTranslateServiceEvent
    updateTranslateServiceNotify
    apiTranslateResultMsgCallbackEvent
    agentApiTranslateCallback
    agentApiOcr
    agentApiOcrCallback
    updateCacheEvent
    ttimeApiAppStart
    ttimeApiTranslateUse
    winFontSizeNotify
    winSizeUpdate
    selectionReplaceStartEvent
    selectionReplaceAbandonEvent
    selectionReplaceResult
  }

  interface Window {
    electron: ElectronAPI
    api: api
  }

}
