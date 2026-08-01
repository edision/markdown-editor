// 编辑器文本变换核心：纯计算，不依赖 DOM / store / Electron。
// 状态契约：{ text, start, end }，0 <= start <= end <= text.length，调用方不可变。
// 结果契约：{ text, start, end, changed, needsInput?, reason? }，changed 为 false
// 表示“核心不处理，放行浏览器默认行为”。

const PAIRS = { '(': ')', '[': ']', '{': '}', '"': '"', "'": "'", '`': '`' }

const TABLE_TEMPLATE = [
  '| 列一 | 列二 | 列三 |',
  '| ---- | ---- | ---- |',
  '| 内容 | 内容 | 内容 |',
  '| 内容 | 内容 | 内容 |',
  ''
].join('\n')

const PROMPTS = {
  'code-block': [
    { key: 'lang', title: '插入代码块', message: '代码语言（可选，如 js/python/html）：', placeholder: 'js' }
  ],
  link: [
    { key: 'url', title: '插入链接', message: '链接地址：', defaultValue: 'https://' }
  ],
  image: [
    { key: 'url', title: '插入图片', message: '图片地址：', defaultValue: 'https://' },
    { key: 'alt', title: '插入图片', message: '图片描述：', defaultValue: '图片' }
  ]
}

function escapeRegExp(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function assertState(state) {
  const ok =
    state &&
    typeof state.text === 'string' &&
    Number.isInteger(state.start) &&
    Number.isInteger(state.end) &&
    state.start >= 0 &&
    state.end >= state.start &&
    state.end <= state.text.length
  if (!ok) throw new TypeError('非法编辑器状态')
}

function result(text, start, end, changed) {
  const len = text.length
  const s = Math.max(0, Math.min(start, len))
  const e = Math.max(s, Math.min(end, len))
  return { text, start: s, end: e, changed }
}

// 模拟 textarea.setRangeText 的选区语义：end 光标在末尾，
// select 选中替换区，preserve 按替换增量平移/收敛选区。
function replaceRange(state, start, end, replacement, selectionMode, selStart, selEnd) {
  const text = state.text
  const newText = text.slice(0, start) + replacement + text.slice(end)
  const delta = replacement.length - (end - start)
  let s = selStart
  let e = selEnd
  if (selectionMode === 'end') {
    s = start + replacement.length
    e = s
  } else if (selectionMode === 'select') {
    s = start
    e = start + replacement.length
  } else {
    const shift = (b) => (b < start ? b : b >= end ? b + delta : start)
    s = shift(s)
    e = shift(e)
  }
  return result(newText, s, e, true)
}

function wrapSelection(state, before, after, placeholder) {
  const { text, start, end } = state
  const selected = text.slice(start, end)
  const insert = before + (selected || placeholder) + after
  const r = replaceRange(state, start, end, insert, 'end', start, end)
  if (!selected) {
    const pStart = start + before.length
    return result(r.text, pStart, pStart + placeholder.length, true)
  }
  return r
}

function lineBounds(state) {
  const { text, start, end } = state
  const lineStart = text.lastIndexOf('\n', start - 1) + 1
  let lineEnd = text.indexOf('\n', end)
  if (lineEnd === -1) lineEnd = text.length
  return { lineStart, lineEnd }
}

function linePrefix(state, prefix, toggle) {
  const { text } = state
  const { lineStart, lineEnd } = lineBounds(state)
  const lines = text.slice(lineStart, lineEnd).split('\n')
  const isOrdered = /^\d{1,9}[.)]\s/.test(prefix)
  const hasPrefix = (line) => {
    const t = line.trimStart()
    if (!t) return true
    if (isOrdered) return /^\d{1,9}[.)]\s/.test(t)
    return t.startsWith(prefix.trim())
  }
  if (toggle !== false && lines.every(hasPrefix)) {
    const stripped = lines.map((line) => {
      if (!line.trim()) return line
      if (isOrdered) return line.replace(/^\s*\d{1,9}[.)]\s/, '')
      return line.replace(new RegExp('^\\s*' + escapeRegExp(prefix.trim())), '')
    })
    return replaceRange(state, lineStart, lineEnd, stripped.join('\n'), 'preserve', state.start, state.end)
  }
  const added = lines.map((line) => (line.trim() ? prefix + line : line))
  return replaceRange(state, lineStart, lineEnd, added.join('\n'), 'preserve', state.start, state.end)
}

function setHeading(state, level) {
  const { text } = state
  const { lineStart, lineEnd } = lineBounds(state)
  const lines = text.slice(lineStart, lineEnd).split('\n').map((line) => {
    const replaced = line.replace(/^\s*#{1,6}\s+/, '')
    return replaced.trim() ? '#'.repeat(level) + ' ' + replaced : line
  })
  return replaceRange(state, lineStart, lineEnd, lines.join('\n'), 'preserve', state.start, state.end)
}

function insertBlock(state, before, after) {
  const { text, start, end } = state
  const lineStart = text.lastIndexOf('\n', start - 1) + 1
  const indent = text.slice(lineStart, start).match(/^\s*/)[0]
  const insert = '\n' + indent + before + after
  const caret = start + 1 + indent.length + before.length
  return result(text.slice(0, start) + insert + text.slice(end), caret, caret, true)
}

function insertTable(state) {
  const { text, start } = state
  const lineStart = text.lastIndexOf('\n', start - 1) + 1
  const indent = text.slice(lineStart, start).match(/^\s*/)[0]
  const insert = (start > 0 && text[start - 1] !== '\n' ? '\n' : '') + indent + TABLE_TEMPLATE
  return replaceRange(state, start, start, insert, 'end', start, start)
}

function insertHr(state) {
  const { text, start } = state
  const insert = (start > 0 && text[start - 1] !== '\n' ? '\n\n' : '') + '---\n\n'
  return replaceRange(state, start, start, insert, 'end', start, start)
}

function insert(state, insertText) {
  const { start, end } = state
  return replaceRange(state, start, end, insertText, 'end', start, end)
}

function codeBlock(state, params) {
  const { text, start, end } = state
  const selected = text.slice(start, end)
  const lang = params.lang || ''
  if (selected) {
    return replaceRange(state, start, end, '```' + lang + '\n' + selected + '\n```', 'end', start, end)
  }
  return insertBlock(state, '```' + lang + '\n', '\n```')
}

function link(state, params) {
  const { text, start, end } = state
  const selected = text.slice(start, end)
  if (selected) {
    return replaceRange(state, start, end, '[' + selected + '](' + params.url + ')', 'end', start, end)
  }
  return wrapSelection(state, '[', '](' + params.url + ')', '链接文字')
}

function insertImage(state, params) {
  return insert(state, '![' + (params.alt || '图片') + '](' + params.src + ')')
}

function insertLinkedImage(state, params) {
  return insert(state, '![' + params.alt + '](' + params.url + ')')
}

const COMMANDS = {
  h1: (state) => setHeading(state, 1),
  h2: (state) => setHeading(state, 2),
  h3: (state) => setHeading(state, 3),
  bold: (state) => wrapSelection(state, '**', '**', '加粗文本'),
  italic: (state) => wrapSelection(state, '*', '*', '斜体文本'),
  strike: (state) => wrapSelection(state, '~~', '~~', '删除线文本'),
  'inline-code': (state) => wrapSelection(state, '`', '`', 'code'),
  quote: (state) => linePrefix(state, '> ', true),
  ul: (state) => linePrefix(state, '- ', true),
  ol: (state) => linePrefix(state, '1. ', true),
  task: (state) => linePrefix(state, '- [ ] ', true),
  table: insertTable,
  hr: insertHr,
  'code-block': codeBlock,
  link: link,
  image: insertLinkedImage,
  'insert-image': insertImage
}

// 命令通道：按产品命令词汇调用，异步输入通过 needsInput 两段式声明。
export function edit(state, id, params = {}) {
  assertState(state)
  const prompts = PROMPTS[id]
  if (prompts) {
    for (const prompt of prompts) {
      if (params[prompt.key] === undefined || params[prompt.key] === null) {
        const r = result(state.text, state.start, state.end, false)
        r.needsInput = prompt
        return r
      }
    }
  }
  const fn = COMMANDS[id]
  if (!fn) throw new Error('未知命令：' + id)
  return fn(state, params)
}
