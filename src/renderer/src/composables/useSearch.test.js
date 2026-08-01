import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { dom, store } from '../store.js'

vi.mock('../utils.js', () => ({
  pushHistory: vi.fn(),
  syncEditorScrollToPreview: vi.fn()
}))

vi.mock('./useEditorAdapter.js', async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    syncEditor: vi.fn()
  }
})

import { pushHistory, syncEditorScrollToPreview } from '../utils.js'
import { syncEditor } from './useEditorAdapter.js'
import {
  clearSearchHighlight,
  closeSearch,
  findInEditor,
  openSearch,
  reapplySearchHighlight,
  replaceAll,
  replaceCurrent,
  updateSearchInfo
} from './useSearch.js'

function textareaMock(props) {
  return Object.assign(
    {
      value: 'aaa bbb',
      selectionStart: 0,
      selectionEnd: 0,
      scrollTop: 0,
      scrollHeight: 200,
      clientHeight: 100,
      focus: vi.fn(),
      setSelectionRange: vi.fn()
    },
    props
  )
}

function setupSearch(overrides) {
  Object.assign(store.search, {
    query: 'aaa',
    replaceText: 'X',
    caseSensitive: false,
    matches: 0,
    index: -1,
    info: '',
    ...overrides
  })
  store.searchOpen = true
  dom.editor = textareaMock()
  dom.preview = document.createElement('div')
  dom.preview.innerHTML = '<p>aaa <span>bbb</span></p>'
  dom.searchInput = document.createElement('input')
  document.body.appendChild(dom.preview)
  document.body.appendChild(dom.searchInput)
}

const originalDom = { ...dom }

beforeEach(() => {
  store.searchOpen = false
  store.search = { query: '', replaceText: '', caseSensitive: false, matches: 0, index: -1, info: '' }
})

afterEach(() => {
  Object.assign(dom, originalDom)
  dom.editor = null
  dom.preview = null
  dom.searchInput = null
  document.body.innerHTML = ''
  vi.clearAllMocks()
})

describe('useSearch 信息与高亮', () => {
  it('updateSearchInfo 按查询与匹配数生成信息', () => {
    store.search.query = ''
    updateSearchInfo()
    expect(store.search.info).toBe('')

    store.search.query = 'x'
    store.search.matches = 3
    updateSearchInfo()
    expect(store.search.info).toBe('预览中 3 处匹配')

    store.search.matches = 0
    updateSearchInfo()
    expect(store.search.info).toBe('预览中无匹配')
  })

  it('clearSearchHighlight 无预览时安全返回', () => {
    dom.preview = null
    expect(() => clearSearchHighlight()).not.toThrow()
  })

  it('clearSearchHighlight 把高亮 span 还原为文本', () => {
    dom.preview = document.createElement('div')
    dom.preview.innerHTML = '<p><span class="search-hl">aa</span>bb</p>'
    clearSearchHighlight()
    expect(dom.preview.querySelector('.search-hl')).toBe(null)
    expect(dom.preview.textContent).toBe('aabb')
  })

  it('reapplySearchHighlight 空查询清空计数', async () => {
    setupSearch({ query: '' })
    await reapplySearchHighlight()
    expect(store.search.matches).toBe(0)
    expect(store.search.info).toBe('')
  })

  it('reapplySearchHighlight 高亮文本节点并计数', async () => {
    setupSearch()
    await reapplySearchHighlight()
    expect(store.search.matches).toBe(1)
    expect(dom.preview.querySelectorAll('.search-hl')).toHaveLength(1)
    expect(store.search.index).toBe(-1)
    expect(store.search.info).toBe('预览中 1 处匹配')
  })

  it('reapplySearchHighlight 大小写敏感时区分大小写', async () => {
    setupSearch({ query: 'AAA', caseSensitive: true })
    await reapplySearchHighlight()
    expect(store.search.matches).toBe(0)
    setupSearch({ query: 'aaa', caseSensitive: true })
    await reapplySearchHighlight()
    expect(store.search.matches).toBe(1)
  })

  it('reapplySearchHighlight 跳过代码块内的文本', async () => {
    setupSearch({ query: 'code' })
    dom.preview.innerHTML = '<pre><code>code</code></pre><p>code</p>'
    await reapplySearchHighlight()
    expect(store.search.matches).toBe(1)
  })

  it('reapplySearchHighlight 无匹配时保持 0', async () => {
    setupSearch({ query: 'zzz' })
    await reapplySearchHighlight()
    expect(store.search.matches).toBe(0)
    expect(store.search.info).toBe('预览中无匹配')
  })
})

describe('useSearch 编辑区定位', () => {
  it('无查询或编辑器时直接返回', () => {
    dom.editor = null
    expect(() => findInEditor(1)).not.toThrow()
    setupSearch({ query: '' })
    expect(() => findInEditor(1)).not.toThrow()
  })

  it('正向查找设置选区并滚动', () => {
    setupSearch()
    findInEditor(1)
    expect(dom.editor.focus).toHaveBeenCalled()
    expect(dom.editor.setSelectionRange).toHaveBeenCalledWith(0, 3)
    expect(syncEditorScrollToPreview).toHaveBeenCalled()
  })

  it('正向查找越过末尾时从头回绕', () => {
    setupSearch()
    dom.editor = textareaMock({ value: 'aaa', selectionStart: 3, selectionEnd: 3 })
    findInEditor(1)
    expect(dom.editor.setSelectionRange).toHaveBeenCalledWith(0, 3)
  })

  it('正向查找无结果时写入信息', () => {
    setupSearch({ query: 'zzz' })
    findInEditor(1)
    expect(store.search.info).toBe('未找到匹配项')
  })

  it('反向查找从选区前找，找不到时回绕', () => {
    setupSearch()
    dom.editor = textareaMock({ value: 'aaa bbb aaa', selectionStart: 8, selectionEnd: 8 })
    findInEditor(-1)
    expect(dom.editor.setSelectionRange).toHaveBeenCalledWith(0, 3)
  })

  it('反向查找光标在开头时从头回绕', () => {
    setupSearch()
    dom.editor = textareaMock({ value: 'aaa bbb', selectionStart: 0, selectionEnd: 0 })
    expect(() => findInEditor(-1)).not.toThrow()
  })

  it('反向查找无结果时写入信息', () => {
    setupSearch({ query: 'zzz' })
    dom.editor = textareaMock({ value: 'aaa bbb', selectionStart: 1, selectionEnd: 1 })
    findInEditor(-1)
    expect(store.search.info).toBe('未找到匹配项')
  })
})

describe('useSearch 打开关闭', () => {
  it('openSearch 打开面板并聚焦输入框', () => {
    setupSearch()
    openSearch()
    expect(store.searchOpen).toBe(true)
    expect(document.activeElement).toBe(dom.searchInput)
  })

  it('openSearch 无输入框时不抛错', () => {
    dom.searchInput = null
    expect(() => openSearch()).not.toThrow()
    expect(store.searchOpen).toBe(true)
  })

  it('closeSearch 关闭面板、清除高亮并聚焦编辑器', () => {
    setupSearch()
    closeSearch()
    expect(store.searchOpen).toBe(false)
    expect(dom.editor.focus).toHaveBeenCalled()
  })

  it('closeSearch 无编辑器时安全返回', () => {
    setupSearch()
    dom.editor = null
    expect(() => closeSearch()).not.toThrow()
  })

  it('查找命中且存在预览匹配时记录索引', async () => {
    setupSearch()
    dom.preview.innerHTML = '<p>aaa</p>'
    dom.editor = textareaMock({ value: 'aaa bbb', selectionStart: 0, selectionEnd: 0 })
    await reapplySearchHighlight()
    findInEditor(1)
    expect(store.search.index).toBe(1)
  })
})

describe('useSearch 替换', () => {
  it('replaceCurrent 无查询或无状态时直接返回', () => {
    store.search.query = ''
    expect(() => replaceCurrent()).not.toThrow()
    store.search.query = 'aaa'
    dom.editor = null
    expect(() => replaceCurrent()).not.toThrow()
  })

  it('replaceCurrent 替换当前命中并继续查找', () => {
    setupSearch()
    dom.editor = textareaMock({ value: 'aaa bbb', selectionStart: 0, selectionEnd: 3 })
    replaceCurrent()
    expect(dom.editor.value).toBe('X bbb')
    expect(pushHistory).toHaveBeenCalledWith(true)
    expect(syncEditor).toHaveBeenCalled()
  })

  it('replaceCurrent 未命中时直接查找下一处', () => {
    setupSearch({ query: 'zzz' })
    replaceCurrent()
    expect(store.search.info).toBe('未找到匹配项')
  })

  it('replaceAll 替换全部并更新信息', () => {
    setupSearch()
    dom.editor = textareaMock({ value: 'aaa aaa' })
    replaceAll()
    expect(dom.editor.value).toBe('X X')
    expect(pushHistory).toHaveBeenCalled()
    expect(store.search.info).toBe('已全部替换')
  })

  it('replaceAll 无查询或无状态时直接返回', () => {
    store.search.query = ''
    expect(() => replaceAll()).not.toThrow()
    store.search.query = 'aaa'
    dom.editor = null
    expect(() => replaceAll()).not.toThrow()
  })
})
