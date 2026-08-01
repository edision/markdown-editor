import { store, dom, editorState, hooks } from '../store'
import { escapeRegExp, pushHistory, snapshot } from '../utils'
import { openSearch } from './useSearch'
import { saveSession } from './useDocuments'
import { runCommand, syncEditor, insertBase64Image } from './editorAdapter'

const PAIRS = { '(': ')', '[': ']', '{': '}', '"': '"', "'": "'", '`': '`' }

// ---------------- 键盘输入（保留至下一提交接入核心） ----------------

function wrapSelection(before, after, placeholder) {
  const ta = dom.editor
  const start = ta.selectionStart
  const end = ta.selectionEnd
  const selected = ta.value.slice(start, end)
  const insert = before + (selected || placeholder) + after
  ta.setRangeText(insert, start, end, 'end')
  syncEditor()
  if (!selected) {
    const pStart = start + before.length
    ta.setSelectionRange(pStart, pStart + placeholder.length)
  }
  ta.focus()
}

function linePrefix(prefix, toggle) {
  const ta = dom.editor
  const start = ta.selectionStart
  const end = ta.selectionEnd
  const value = ta.value
  const lineStart = value.lastIndexOf('\n', start - 1) + 1
  let lineEnd = value.indexOf('\n', end)
  if (lineEnd === -1) lineEnd = value.length
  const block = value.slice(lineStart, lineEnd)
  const lines = block.split('\n')

  const isOrdered = /^\d{1,9}[.)]\s/.test(prefix)
  const hasPrefix = function (l) {
    const t = l.trimStart()
    if (!t) return true
    if (isOrdered) return /^\d{1,9}[.)]\s/.test(t)
    return t.startsWith(prefix.trim())
  }
  if (toggle !== false && lines.every(hasPrefix)) {
    const stripped = lines.map(function (l) {
      if (!l.trim()) return l
      if (isOrdered) return l.replace(/^\s*\d{1,9}[.)]\s/, '')
      return l.replace(new RegExp('^\\s*' + escapeRegExp(prefix.trim())), '')
    })
    ta.setRangeText(stripped.join('\n'), lineStart, lineEnd, 'preserve')
  } else {
    const added = lines.map(function (l) {
      return l.trim() ? prefix + l : l
    })
    ta.setRangeText(added.join('\n'), lineStart, lineEnd, 'preserve')
  }
  syncEditor()
  ta.focus()
}

function setHeading(level) {
  const ta = dom.editor
  const start = ta.selectionStart
  const end = ta.selectionEnd
  const value = ta.value
  const lineStart = value.lastIndexOf('\n', start - 1) + 1
  let lineEnd = value.indexOf('\n', end)
  if (lineEnd === -1) lineEnd = value.length
  const block = value.slice(lineStart, lineEnd)
  const lines = block.split('\n').map(function (l) {
    const replaced = l.replace(/^\s*#{1,6}\s+/, '')
    return replaced.trim() ? '#'.repeat(level) + ' ' + replaced : l
  })
  ta.setRangeText(lines.join('\n'), lineStart, lineEnd, 'preserve')
  syncEditor()
  ta.focus()
}

function insertBlock(before, after) {
  const ta = dom.editor
  const start = ta.selectionStart
  const end = ta.selectionEnd
  const value = ta.value
  const lineStart = value.lastIndexOf('\n', start - 1) + 1
  let insert
  if (start === end) {
    const indent = value.slice(lineStart, start).match(/^\s*/)[0]
    insert = '\n' + indent + before + after
    ta.setRangeText(insert, start, end, 'end')
    ta.setSelectionRange(start + 1 + indent.length + before.length, start + 1 + indent.length + before.length)
  } else {
    const selected = value.slice(start, end)
    insert = before + selected + after
    ta.setRangeText(insert, start, end, 'end')
  }
  syncEditor()
  ta.focus()
}

function insertTable() {
  const template = [
    '| 列一 | 列二 | 列三 |',
    '| ---- | ---- | ---- |',
    '| 内容 | 内容 | 内容 |',
    '| 内容 | 内容 | 内容 |',
    ''
  ].join('\n')
  const ta = dom.editor
  const start = ta.selectionStart
  const value = ta.value
  const lineStart = value.lastIndexOf('\n', start - 1) + 1
  const indent = value.slice(lineStart, start).match(/^\s*/)[0]
  const insert = (start > 0 && value[start - 1] !== '\n' ? '\n' : '') + indent + template
  ta.setRangeText(insert, start, start, 'end')
  syncEditor()
  ta.focus()
}

function handleCharInput(ch, e) {
  const ta = dom.editor
  const start = ta.selectionStart
  const end = ta.selectionEnd
  const value = ta.value
  const selected = value.slice(start, end)

  if (selected && ch === '`') {
    e.preventDefault()
    pushHistory()
    wrapSelection('`', '`', 'code')
    return
  }
  if (selected && ch === '*') {
    e.preventDefault()
    pushHistory()
    wrapSelection('*', '*', '斜体文本')
    return
  }

  if (ch === ')' || ch === ']' || ch === '}' || ch === '"' || ch === "'" || ch === '`') {
    if (start === end && value[start] === ch && (ch === '`' || !value[start - 1] || value[start - 1] !== '\\')) {
      e.preventDefault()
      ta.setSelectionRange(start + 1, start + 1)
      ta.focus()
      return
    }
  }

  if (PAIRS[ch]) {
    e.preventDefault()
    pushHistory()
    if (selected) {
      ta.setRangeText(ch + selected + PAIRS[ch], start, end, 'end')
      ta.setSelectionRange(start + 1, start + 1 + selected.length)
    } else {
      ta.setRangeText(ch + PAIRS[ch], start, end, 'end')
      ta.setSelectionRange(start + 1, start + 1)
    }
    syncEditor()
    ta.focus()
    return
  }

  if (ch === '*' && start === end && value[start] === '*') {
    e.preventDefault()
    pushHistory()
    ta.setRangeText('****', start, start, 'end')
    ta.setSelectionRange(start + 2, start + 2)
    syncEditor()
    ta.focus()
  }
}

function handleEnter(e) {
  const ta = dom.editor
  const start = ta.selectionStart
  const value = ta.value
  const lineStart = value.lastIndexOf('\n', start - 1) + 1
  const line = value.slice(lineStart, start)
  const m = line.match(/^(\s*)([-*+]\s+|>\s*|\d{1,9}[.)]\s+)(.*)$/)
  if (!m) return
  e.preventDefault()
  pushHistory(true)
  const indent = m[1]
  const marker = m[2]
  const rest = m[3]
  let next
  const taskRest = rest.match(/^\[[ xX]\]\s+(.*)$/)
  if (taskRest && !taskRest[1]) {
    next = ''
  } else if (taskRest) {
    next = indent + marker + '[ ] '
  } else if (!rest) {
    if (/^>\s*$/.test(marker)) {
      next = indent + '> '
    } else {
      next = ''
    }
  } else if (/^[-*+]\s+/.test(marker)) {
    next = indent + marker
  } else if (/^\d+[.)]\s+/.test(marker)) {
    next = indent + marker
  } else {
    next = indent + '> '
  }
  ta.setRangeText('\n' + next, start, start, 'end')
  ta.setSelectionRange(start + 1 + next.length, start + 1 + next.length)
  syncEditor()
  ta.focus()
}

function handleTab(e, shift) {
  const ta = dom.editor
  const start = ta.selectionStart
  const end = ta.selectionEnd
  const value = ta.value
  const multiLine = value.slice(start, end).indexOf('\n') !== -1
  e.preventDefault()
  pushHistory(true)
  if (!multiLine) {
    if (shift) {
      const lineStart = value.lastIndexOf('\n', start - 1) + 1
      const before = value.slice(lineStart, start)
      const removed = before.replace(/^( {1,2}|\t)/, '')
      ta.setRangeText(removed, lineStart, start, 'end')
      ta.setSelectionRange(lineStart + removed.length, lineStart + removed.length)
    } else {
      ta.setRangeText('  ', start, end, 'end')
    }
  } else {
    const lineStart = value.lastIndexOf('\n', start - 1) + 1
    let lineEnd = value.indexOf('\n', end)
    if (lineEnd === -1) lineEnd = value.length
    const block = value.slice(lineStart, lineEnd)
    const lines = block.split('\n')
    const next = shift
      ? lines.map(function (l) { return l.replace(/^( {1,2}|\t)/, '') })
      : lines.map(function (l) { return l.trim() ? '  ' + l : l })
    ta.setRangeText(next.join('\n'), lineStart, lineEnd, 'preserve')
  }
  syncEditor()
  ta.focus()
}

function handleBackspace(e) {
  const ta = dom.editor
  if (ta.selectionStart !== ta.selectionEnd) return
  const pos = ta.selectionStart
  if (pos === 0) return
  const value = ta.value
  const before = value[pos - 1]
  const after = value[pos]
  if (before && after && PAIRS[before] === after) {
    e.preventDefault()
    pushHistory(true)
    ta.setRangeText('', pos - 1, pos + 1, 'end')
    syncEditor()
    ta.focus()
  }
}

function handleKeydown(e) {
  const k = e.key
  const mod = e.ctrlKey || e.metaKey
  const shift = e.shiftKey
  const alt = e.altKey

  if (mod && !alt && shift) {
    switch (k.toLowerCase()) {
      case 'u': e.preventDefault(); linePrefix('- ', true); return
      case 'o': e.preventDefault(); linePrefix('1. ', true); return
      case 'z': e.preventDefault(); redo(); return
      default: break
    }
  }

  if (mod && !alt) {
    switch (k.toLowerCase()) {
      case 'b': e.preventDefault(); pushHistory(true); wrapSelection('**', '**', '加粗文本'); return
      case 'i': e.preventDefault(); pushHistory(true); wrapSelection('*', '*', '斜体文本'); return
      case 'u': e.preventDefault(); pushHistory(true); wrapSelection('~~', '~~', '删除线文本'); return
      case '`': e.preventDefault(); pushHistory(true); wrapSelection('`', '`', 'code'); return
      case 'enter': e.preventDefault(); cycleMode(); return
      case '\\': e.preventDefault(); toggleSidebar(); return
      default: break
    }
    if (k === '.') { e.preventDefault(); linePrefix('> ', true); return }
  }

  if (k === 'Tab') { handleTab(e, shift); return }
  if (k === 'Enter' && !mod) { handleEnter(e); return }
  if (k === 'Backspace') { handleBackspace(e); return }

  if (k.length === 1 && !mod && !alt) {
    handleCharInput(k, e)
  }
}

function cycleMode() {
  store.mode = store.mode === 'split' ? 'editor' : store.mode === 'editor' ? 'preview' : 'split'
  saveSession()
}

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
