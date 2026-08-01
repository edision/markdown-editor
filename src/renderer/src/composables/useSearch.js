import { nextTick } from 'vue'
import { store, dom } from '../store'
import { pushHistory, syncEditorScrollToPreview } from '../utils'
import { edit } from '../modules/editorTransform'
import { readState, writeState, syncEditor } from './useEditorAdapter'

function updateSearchInfo() {
  const q = store.search.query
  if (!q) {
    store.search.info = ''
  } else if (store.search.matches) {
    store.search.info = '预览中 ' + store.search.matches + ' 处匹配'
  } else {
    store.search.info = '预览中无匹配'
  }
}

function clearSearchHighlight() {
  if (!dom.preview) return
  const spans = dom.preview.querySelectorAll('.search-hl')
  spans.forEach(function (s) {
    const parent = s.parentNode
    parent.replaceChild(document.createTextNode(s.textContent), s)
    parent.normalize()
  })
}

async function reapplySearchHighlight() {
  await nextTick()
  clearSearchHighlight()
  const q = store.search.query
  if (!q) {
    store.search.matches = 0
    updateSearchInfo()
    return
  }
  const haystack = function (text) {
    return store.search.caseSensitive ? text : text.toLowerCase()
  }
  const needle = haystack(q)
  const walker = document.createTreeWalker(dom.preview, NodeFilter.SHOW_TEXT, {
    acceptNode: function (node) {
      const p = node.parentElement
      if (p && p.closest('pre, code, script, style, textarea')) return NodeFilter.FILTER_REJECT
      return NodeFilter.FILTER_ACCEPT
    }
  })
  const nodes = []
  while (walker.nextNode()) nodes.push(walker.currentNode)
  let count = 0
  nodes.forEach(function (node) {
    const text = node.nodeValue
    if (!text) return
    const lower = haystack(text)
    let idx = 0
    let start = 0
    let hit = false
    const frag = document.createDocumentFragment()
    while ((idx = lower.indexOf(needle, start)) !== -1) {
      if (idx > start) frag.appendChild(document.createTextNode(text.slice(start, idx)))
      const span = document.createElement('span')
      span.className = 'search-hl'
      span.textContent = text.slice(idx, idx + q.length)
      frag.appendChild(span)
      count++
      hit = true
      start = idx + q.length
    }
    if (hit) {
      if (start < text.length) frag.appendChild(document.createTextNode(text.slice(start)))
      node.parentNode.replaceChild(frag, node)
    }
  })
  store.search.matches = count
  store.search.index = -1
  updateSearchInfo()
}

function findInEditor(dir) {
  const q = store.search.query
  const ta = dom.editor
  if (!q || !ta) return
  const text = ta.value
  const haystack = function (s) {
    return store.search.caseSensitive ? s : s.toLowerCase()
  }
  const needle = haystack(q)
  const len = text.length
  let from
  if (dir > 0) {
    from = ta.selectionEnd
    if (from >= len) from = 0
  } else {
    from = ta.selectionStart - 1
    if (from < 0) from = len - 1
  }
  const head = haystack(text.slice(0, from))
  const tail = haystack(text.slice(from))
  let idx
  if (dir > 0) {
    idx = tail.indexOf(needle)
    if (idx === -1) idx = head.indexOf(needle)
    if (idx === -1) {
      store.search.info = '未找到匹配项'
      return
    }
    if (idx >= tail.length) idx = head.indexOf(needle)
    else idx += from
  } else {
    idx = head.lastIndexOf(needle)
    if (idx === -1) idx = tail.lastIndexOf(needle) + from
    if (idx === -1) {
      store.search.info = '未找到匹配项'
      return
    }
  }
  ta.focus()
  ta.setSelectionRange(idx, idx + q.length)
  store.search.index = store.search.matches ? idx + 1 : -1
  updateSearchInfo()
  // 让选中区域可见
  const ratio = idx / Math.max(1, text.length)
  ta.scrollTop = ratio * (ta.scrollHeight - ta.clientHeight)
  syncEditorScrollToPreview()
}

function openSearch() {
  store.searchOpen = true
  const input = dom.searchInput
  if (input) {
    input.focus()
    input.select()
  }
}

function closeSearch() {
  store.searchOpen = false
  clearSearchHighlight()
  if (dom.editor) dom.editor.focus()
}

function replaceCurrent() {
  const q = store.search.query
  const r = store.search.replaceText
  if (!q) return
  const state = readState()
  if (!state) return
  const result = edit(state, 'replace-next', {
    query: q,
    replaceText: r,
    caseSensitive: store.search.caseSensitive
  })
  if (!result.changed) {
    findInEditor(1)
    return
  }
  pushHistory(true)
  writeState(result)
  syncEditor()
  findInEditor(1)
}

function replaceAll() {
  const q = store.search.query
  const r = store.search.replaceText
  if (!q) return
  const state = readState()
  if (!state) return
  const result = edit(state, 'replace-all', {
    query: q,
    replaceText: r,
    caseSensitive: store.search.caseSensitive
  })
  pushHistory(true)
  writeState(result)
  syncEditor()
  store.search.info = '已全部替换'
}

export {
  openSearch,
  closeSearch,
  reapplySearchHighlight,
  findInEditor,
  replaceCurrent,
  replaceAll,
  updateSearchInfo,
  clearSearchHighlight
}
