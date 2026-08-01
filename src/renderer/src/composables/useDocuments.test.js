import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { dom, editorState, store } from '../store.js'
import {
  addDoc,
  closeDoc,
  newDoc,
  restoreSession,
  sampleDoc,
  saveSession,
  scheduleAutosave,
  switchDoc,
  syncUnsaved
} from './useDocuments.js'

function textareaMock(props) {
  return Object.assign(
    {
      value: '',
      selectionStart: 0,
      selectionEnd: 0,
      scrollTop: 0,
      focus: vi.fn()
    },
    props
  )
}

const originalDom = { ...dom }

beforeEach(() => {
  vi.useFakeTimers()
  localStorage.clear()
  store.docs = []
  store.activeId = null
  store.mode = 'split'
  store.sidebar = true
  store.splitPct = null
  store.previewHtml = ''
  store.toc = []
  editorState.autosaveTimer = 0
  editorState.history = { undo: [], redo: [], lastPush: 0 }
  dom.editor = textareaMock()
  dom.previewScroll = { scrollTop: 0 }
  vi.stubGlobal('confirm', vi.fn(() => true))
  window.api = { setUnsaved: vi.fn() }
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  delete window.api
  Object.assign(dom, originalDom)
  dom.editor = null
  dom.previewScroll = null
})

describe('useDocuments addDoc', () => {
  it('创建完整文档对象并追加到集合', () => {
    const doc = addDoc('a.md', '内容', '/path/a.md', { kind: 'file' })
    expect(store.docs).toHaveLength(1)
    expect(doc).toMatchObject({
      name: 'a.md',
      content: '内容',
      filePath: '/path/a.md',
      fileHandle: { kind: 'file' },
      unsaved: false
    })
    expect(doc.id).toMatch(/^[0-9a-z]+$/)
  })

  it('缺省 content 为空串，filePath/fileHandle 为 null', () => {
    const doc = addDoc('b.md')
    expect(doc.content).toBe('')
    expect(doc.filePath).toBe(null)
    expect(doc.fileHandle).toBe(null)
  })
})

describe('useDocuments switchDoc', () => {
  it('未知 id 不改变状态', () => {
    store.docs = [{ id: 'a' }]
    store.activeId = 'a'
    switchDoc('nope')
    expect(store.activeId).toBe('a')
  })

  it('切换文档：写入编辑器、重置历史、渲染预览并保存会话', () => {
    store.docs = [{ id: 'a', name: 'a', content: 'AAA', unsaved: true }]
    const doc = store.docs[0]
    switchDoc('a')
    expect(store.activeId).toBe('a')
    expect(dom.editor.value).toBe('AAA')
    expect(dom.editor.focus).toHaveBeenCalled()
    expect(editorState.history.undo).toHaveLength(1)
    expect(editorState.history.redo).toEqual([])
    expect(store.saveStatus).toEqual({ kind: 'unsaved', text: '未保存' })
    expect(store.previewHtml).toContain('<p>')
    expect(JSON.parse(localStorage.getItem('mdstudio:session')).activeId).toBe('a')
  })

})

describe('useDocuments closeDoc', () => {
  it('未知 id 直接返回', () => {
    closeDoc('nope')
    expect(store.docs).toEqual([])
  })

  it('未保存文档需确认，取消则不关闭', () => {
    const doc = addDoc('a.md', 'x')
    doc.unsaved = true
    window.confirm = vi.fn(() => false)
    closeDoc(doc.id)
    expect(store.docs).toHaveLength(1)
    expect(window.confirm).toHaveBeenCalled()
  })

  it('确认后关闭未保存文档', () => {
    const doc = addDoc('a.md', 'x')
    doc.unsaved = true
    store.activeId = doc.id
    closeDoc(doc.id)
    expect(store.docs).toHaveLength(0)
    expect(store.activeId).toBe(null)
  })

  it('关闭非激活文档保持 activeId', () => {
    const a = addDoc('a.md')
    const b = addDoc('b.md')
    store.activeId = a.id
    closeDoc(b.id)
    expect(store.activeId).toBe(a.id)
  })

  it('关闭激活文档时激活下一个文档', () => {
    const a = addDoc('a.md', 'A')
    const b = addDoc('b.md', 'B')
    store.activeId = a.id
    closeDoc(a.id)
    expect(store.activeId).toBe(b.id)
    expect(dom.editor.value).toBe('B')
  })

  it('关闭最后一个文档时清空编辑器与预览', () => {
    const doc = addDoc('a.md', 'x')
    store.activeId = doc.id
    closeDoc(doc.id)
    expect(dom.editor.value).toBe('')
    expect(store.previewHtml).toBe('')
    expect(store.toc).toEqual([])
  })

  it('关闭后同步未保存标志', () => {
    const a = addDoc('a.md')
    const b = addDoc('b.md')
    b.unsaved = true
    store.activeId = a.id
    closeDoc(b.id)
    expect(window.api.setUnsaved).toHaveBeenCalledWith(false)

    a.unsaved = true
    closeDoc(a.id)
    expect(window.api.setUnsaved).toHaveBeenCalledWith(false)
  })
})

describe('useDocuments newDoc', () => {
  it('新增未命名文档并激活、聚焦编辑器', () => {
    newDoc()
    expect(store.docs).toHaveLength(1)
    expect(store.docs[0].name).toBe('未命名.md')
    expect(store.activeId).toBe(store.docs[0].id)
    expect(dom.editor.focus).toHaveBeenCalled()
  })
})

describe('useDocuments 会话持久化', () => {
  it('saveSession 序列化关键字段', () => {
    const doc = addDoc('a.md', '内容')
    store.activeId = doc.id
    store.mode = 'preview'
    store.sidebar = false
    store.splitPct = 40
    saveSession()
    const data = JSON.parse(localStorage.getItem('mdstudio:session'))
    expect(data.docs[0]).toMatchObject({ id: doc.id, name: 'a.md', content: '内容', unsaved: false })
    expect(data.activeId).toBe(doc.id)
    expect(data.mode).toBe('preview')
    expect(data.sidebar).toBe(false)
    expect(data.split).toBe(40)
  })

  it('localStorage 写入失败时静默', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota')
    })
    expect(() => saveSession()).not.toThrow()
  })

  it('restoreSession 无存档时返回 false', () => {
    expect(restoreSession()).toBe(false)
  })

  it('restoreSession 恢复文档、模式与激活项', () => {
    const doc = addDoc('a.md', '内容')
    doc.unsaved = true
    saveSession()
    store.docs = []
    store.activeId = null
    expect(restoreSession()).toBe(true)
    expect(store.docs).toHaveLength(1)
    expect(store.docs[0].name).toBe('a.md')
    expect(store.docs[0].content).toBe('内容')
    expect(store.docs[0].unsaved).toBe(true)
    expect(store.activeId).toBe(store.docs[0].id)
  })

  it('restoreSession 恢复模式、侧栏与分栏比例', () => {
    addDoc('a.md')
    store.mode = 'editor'
    store.sidebar = false
    store.splitPct = 55
    saveSession()
    store.mode = 'split'
    store.sidebar = true
    store.splitPct = null
    restoreSession()
    expect(store.mode).toBe('editor')
    expect(store.sidebar).toBe(false)
    expect(store.splitPct).toBe(55)
  })

  it('restoreSession 无效 activeId 回退到第一个文档', () => {
    const doc = addDoc('a.md')
    const data = { docs: [{ id: doc.id, name: 'a.md', content: '', unsaved: false }], activeId: 'missing' }
    localStorage.setItem('mdstudio:session', JSON.stringify(data))
    expect(restoreSession()).toBe(true)
    expect(store.activeId).toBe(doc.id)
  })

  it('restoreSession 数据损坏或格式错误时返回 false', () => {
    localStorage.setItem('mdstudio:session', '{broken')
    expect(restoreSession()).toBe(false)
    localStorage.setItem('mdstudio:session', JSON.stringify({ docs: [] }))
    expect(restoreSession()).toBe(false)
  })
})

describe('useDocuments 其他行为', () => {
  it('syncUnsaved 调用 window.api.setUnsaved', () => {
    addDoc('a.md')
    syncUnsaved()
    expect(window.api.setUnsaved).toHaveBeenCalledWith(false)
    store.docs[0].unsaved = true
    syncUnsaved()
    expect(window.api.setUnsaved).toHaveBeenCalledWith(true)
  })

  it('syncUnsaved 无 API 时安全跳过', () => {
    delete window.api
    expect(() => syncUnsaved()).not.toThrow()
  })

  it('scheduleAutosave 设置未保存状态并延时保存会话', () => {
    addDoc('a.md')
    scheduleAutosave()
    expect(store.saveStatus).toEqual({ kind: 'unsaved', text: '未保存' })
    expect(editorState.autosaveTimer).not.toBe(0)
    vi.advanceTimersByTime(1000)
    expect(localStorage.getItem('mdstudio:session')).toContain('a.md')
  })

  it('sampleDoc 返回欢迎文档内容', () => {
    const text = sampleDoc()
    expect(text).toContain('# Markdown Studio 使用指南')
    expect(text).toContain('基础语法')
  })
})
