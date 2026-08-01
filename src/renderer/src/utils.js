import { store, dom, editorState } from './store'

export function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  })
}

export function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
}

export function fileNameFromPath(path) {
  const parts = String(path).split(/[\\/]/)
  return parts[parts.length - 1] || '未命名.md'
}

export function setSaveStatus(kind, text) {
  store.saveStatus = { kind, text }
}

export function updateCursorPos() {
  const ta = dom.editor
  if (!ta) return
  const pos = ta.selectionStart
  const upto = ta.value.slice(0, pos)
  const lines = upto.split('\n')
  store.cursor = { line: lines.length, col: lines[lines.length - 1].length + 1 }
}

export function updateStats() {
  const ta = dom.editor
  if (!ta) return
  const text = ta.value
  const chars = text.replace(/\s/g, '').length
  const words = text.split(/\s+/).filter(Boolean).length
  const lines = text ? text.split('\n').length : 0
  const cjk = (text.match(/[\u4e00-\u9fff]/g) || []).length
  const readMin = Math.max(1, Math.ceil(Math.max(words / 200, cjk / 400) * 10) / 10)
  store.stats = { chars, words, lines, read: readMin }
  updateCursorPos()
}

// ---------------- 撤销 / 重做 ----------------
export function snapshot() {
  const ta = dom.editor
  return {
    text: ta.value,
    start: ta.selectionStart,
    end: ta.selectionEnd
  }
}

export function pushHistory(force) {
  const now = Date.now()
  const s = snapshot()
  if (!force && editorState.history.undo.length && now - editorState.history.lastPush < 1200) {
    editorState.history.undo[editorState.history.undo.length - 1] = s
  } else {
    editorState.history.undo.push(s)
    if (editorState.history.undo.length > 300) editorState.history.undo.shift()
  }
  editorState.history.redo = []
  editorState.history.lastPush = now
}

// ---------------- 滚动同步 ----------------
export function syncEditorScrollToPreview() {
  const e = dom.editor
  const p = dom.previewScroll
  if (!e || !p) return
  const maxE = e.scrollHeight - e.clientHeight
  const maxP = p.scrollHeight - p.clientHeight
  if (maxE <= 0 || maxP <= 0) return
  editorState.syncLock = true
  p.scrollTop = (e.scrollTop / maxE) * maxP
  requestAnimationFrame(function () { editorState.syncLock = false })
}

export function syncPreviewScrollToEditor() {
  const e = dom.editor
  const p = dom.previewScroll
  if (!e || !p) return
  const maxE = e.scrollHeight - e.clientHeight
  const maxP = p.scrollHeight - p.clientHeight
  if (maxE <= 0 || maxP <= 0) return
  editorState.syncLock = true
  e.scrollTop = (p.scrollTop / maxP) * maxE
  requestAnimationFrame(function () { editorState.syncLock = false })
}

export function scrollEditorToLine(line) {
  const ta = dom.editor
  if (!ta) return
  const lines = ta.value.split('\n')
  let pos = 0
  for (let k = 0; k < line; k++) pos += (lines[k] ? lines[k].length : 0) + 1
  const len = lines[line] ? lines[line].length : 0
  ta.focus()
  ta.setSelectionRange(pos, pos + len)
  const ratio = pos / Math.max(1, ta.value.length)
  ta.scrollTop = ratio * (ta.scrollHeight - ta.clientHeight)
  syncEditorScrollToPreview()
}
