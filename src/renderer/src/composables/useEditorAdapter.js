import { store, dom } from '../store'
import { edit, editKey } from '../modules/editorTransform'
import { showPrompt } from './usePrompt'
import { scheduleRender } from './usePreview'
import { scheduleAutosave, syncUnsaved } from './useDocuments'
import { pushHistory, updateStats } from '../utils'

// 编辑器薄适配层：读 textarea 状态 → 调核心 → 写回 → 推历史 → 调度副作用

export function readState() {
  const ta = dom.editor
  if (!ta) return null
  return { text: ta.value, start: ta.selectionStart, end: ta.selectionEnd }
}

export function writeState(r) {
  dom.editor.value = r.text
  dom.editor.setSelectionRange(r.start, r.end)
}

export function syncEditor() {
  const doc = store.docs.find((d) => d.id === store.activeId)
  if (doc) {
    doc.content = dom.editor.value
    doc.unsaved = true
  }
  scheduleRender()
  scheduleAutosave()
  updateStats()
  syncUnsaved()
}

// 命令通道：读状态 → 按 needsInput 逐个弹窗 → 应用结果 → 推历史 → 同步副作用。
// 任一输入取消则零副作用、不入历史。
export async function runCommand(id) {
  const state = readState()
  if (!state) return
  const params = {}
  for (;;) {
    const r = edit(state, id, params)
    if (r.needsInput) {
      const value = await showPrompt(r.needsInput)
      if (value === null) return
      params[r.needsInput.key] = value
      continue
    }
    if (r.changed) {
      pushHistory(true)
      writeState(r)
      syncEditor()
    }
    return
  }
}

// 键盘通道：文本变换交给核心，UI 类按键放行由上层处理。
export function handleKeydown(e) {
  const state = readState()
  if (!state) return
  const r = editKey(state, {
    key: e.key,
    shift: e.shiftKey,
    ctrl: e.ctrlKey,
    meta: e.metaKey,
    alt: e.altKey
  })
  if (!r.changed) return
  e.preventDefault()
  if (r.text !== state.text) {
    const force = e.key === 'Enter' || e.key === 'Tab' || e.ctrlKey || e.metaKey
    pushHistory(force)
  }
  writeState(r)
  syncEditor()
}

export function insertBase64Image(name, dataUrl) {
  const state = readState()
  if (!state) return
  const r = edit(state, 'insert-image', { alt: name, src: dataUrl })
  if (r.changed) {
    writeState(r)
    syncEditor()
  }
}
