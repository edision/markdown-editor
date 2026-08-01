import { store, dom, editorState, hooks } from '../store'
import { snapshot } from '../utils'
import { openSearch } from './useSearch'
import { saveSession } from './useDocuments'
import {
  runCommand,
  syncEditor,
  insertBase64Image,
  handleKeydown as editorKeydown
} from './editorAdapter'

// ---------------- 撤销 / 重做 ----------------

function applySnapshot(s) {
  dom.editor.value = s.text
  dom.editor.setSelectionRange(s.start, s.end)
  syncEditor()
}

function undo() {
  if (!editorState.history.undo.length) return
  editorState.history.redo.push(snapshot())
  applySnapshot(editorState.history.undo.pop())
}

function redo() {
  if (!editorState.history.redo.length) return
  editorState.history.undo.push(snapshot())
  applySnapshot(editorState.history.redo.pop())
}

// ---------------- 键盘：UI 键留在门面，文本键交给核心 ----------------

function cycleMode() {
  store.mode = store.mode === 'split' ? 'editor' : store.mode === 'editor' ? 'preview' : 'split'
  saveSession()
}

function handleKeydown(e) {
  const k = e.key
  const mod = e.ctrlKey || e.metaKey
  const shift = e.shiftKey
  const alt = e.altKey

  if (mod && !alt && shift && k.toLowerCase() === 'z') {
    e.preventDefault()
    redo()
    return
  }
  if (mod && !alt) {
    if (k.toLowerCase() === 'enter') {
      e.preventDefault()
      cycleMode()
      return
    }
    if (k === '\\') {
      e.preventDefault()
      toggleSidebar()
      return
    }
  }
  editorKeydown(e)
}

// ---------------- 命令入口 ----------------

function execCommand(cmd) {
  switch (cmd) {
    case 'search': openSearch(); return
    case 'undo': undo(); return
    case 'redo': redo(); return
    default: runCommand(cmd)
  }
}

function toggleSidebar() {
  store.sidebar = !store.sidebar
  saveSession()
}

function initEditor() {
  hooks.onEditorChange = syncEditor
}

export {
  syncEditor,
  undo,
  redo,
  execCommand,
  handleKeydown,
  insertBase64Image,
  toggleSidebar,
  initEditor
}
