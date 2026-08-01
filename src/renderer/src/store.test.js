import { beforeEach, describe, expect, it, vi } from 'vitest'
import { activeDoc, dom, editorState, store } from './store.js'

describe('store 全局状态', () => {
  beforeEach(() => {
    localStorage.clear()
    store.docs = []
    store.activeId = null
    store.mode = 'split'
    store.theme = 'system'
    store.sidebar = true
    store.sideTab = 'outline'
    store.toc = []
    store.previewHtml = ''
    store.saveStatus = { kind: 'saved', text: '已保存' }
    store.cursor = { line: 1, col: 1 }
    store.stats = { chars: 0, words: 0, lines: 0, read: 0 }
    store.searchOpen = false
    store.search = { query: '', replaceText: '', caseSensitive: false, matches: 0, index: -1, info: '' }
    store.helpOpen = false
    store.splitPct = null
  })

  it('默认字段符合初始契约', () => {
    expect(store.mode).toBe('split')
    expect(store.theme).toBe('system')
    expect(store.sidebar).toBe(true)
    expect(store.saveStatus).toEqual({ kind: 'saved', text: '已保存' })
    expect(store.cursor).toEqual({ line: 1, col: 1 })
    expect(store.search).toMatchObject({ query: '', matches: 0, index: -1 })
    expect(store.splitPct).toBe(null)
  })

  it('主题优先从 localStorage 初始化', async () => {
    localStorage.setItem('mdstudio:theme', 'dark')
    vi.resetModules()
    const fresh = await import('./store.js')
    expect(fresh.store.theme).toBe('dark')
  })

  it('dom 引用容器字段齐全且初始为空', () => {
    expect(dom.editor).toBe(null)
    expect(dom.preview).toBe(null)
    expect(dom.previewScroll).toBe(null)
    expect(dom.editorPane).toBe(null)
    expect(dom.previewPane).toBe(null)
    expect(dom.sidebar).toBe(null)
    expect(dom.fileInput).toBe(null)
  })

  it('editorState 持有历史与定时器字段', () => {
    expect(editorState.history).toEqual({ undo: [], redo: [], lastPush: 0 })
    expect(editorState.syncLock).toBe(false)
    expect(editorState.renderTimer).toBe(0)
    expect(editorState.autosaveTimer).toBe(0)
  })
})

describe('activeDoc 计算属性', () => {
  beforeEach(() => {
    store.docs = []
    store.activeId = null
  })

  it('无激活文档时返回 null', () => {
    expect(activeDoc.value).toBe(null)
  })

  it('按 activeId 返回对应文档', () => {
    const a = { id: 'a', name: 'a.md' }
    const b = { id: 'b', name: 'b.md' }
    store.docs = [a, b]
    store.activeId = 'b'
    expect(activeDoc.value).toMatchObject({ id: 'b', name: 'b.md' })
  })

  it('activeId 不存在时返回 null', () => {
    store.docs = [{ id: 'a', name: 'a.md' }]
    store.activeId = 'nope'
    expect(activeDoc.value).toBe(null)
  })
})
