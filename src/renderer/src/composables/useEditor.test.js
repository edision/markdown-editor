import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { dom, editorState, store } from '../store.js'

vi.mock('./useSearch.js', () => ({
  openSearch: vi.fn()
}))

vi.mock('./useDocuments.js', () => ({
  saveSession: vi.fn()
}))

vi.mock('./useEditorAdapter.js', () => ({
  runCommand: vi.fn(),
  syncEditor: vi.fn(),
  insertBase64Image: vi.fn(),
  handleKeydown: vi.fn()
}))

import { openSearch } from './useSearch.js'
import { saveSession } from './useDocuments.js'
import { handleKeydown as editorKeydown, runCommand, syncEditor } from './useEditorAdapter.js'
import { execCommand, handleKeydown, redo, toggleSidebar, undo } from './useEditor.js'

function textareaMock(props) {
  return Object.assign(
    {
      value: 'abc',
      selectionStart: 1,
      selectionEnd: 2,
      setSelectionRange: vi.fn()
    },
    props
  )
}

const originalDom = { ...dom }

beforeEach(() => {
  store.mode = 'split'
  store.sidebar = true
  store.docs = []
  store.activeId = null
  editorState.history = { undo: [], redo: [], lastPush: 0 }
  dom.editor = textareaMock()
})

afterEach(() => {
  Object.assign(dom, originalDom)
  dom.editor = null
  vi.clearAllMocks()
})

describe('useEditor 撤销与重做', () => {
  it('undo 栈为空时直接返回', () => {
    undo()
    expect(syncEditor).not.toHaveBeenCalled()
  })

  it('undo 将当前快照压入 redo 并应用历史快照', () => {
    dom.editor = textareaMock({ value: 'current', selectionStart: 0, selectionEnd: 0 })
    editorState.history.undo = [{ text: 'old', start: 0, end: 1 }]
    undo()
    expect(dom.editor.value).toBe('old')
    expect(dom.editor.setSelectionRange).toHaveBeenCalledWith(0, 1)
    expect(syncEditor).toHaveBeenCalled()
    expect(editorState.history.redo).toEqual([{ text: 'current', start: 0, end: 0 }])
  })

  it('redo 将当前快照压回 undo 并应用 redo 快照', () => {
    dom.editor = textareaMock({ value: 'current', selectionStart: 0, selectionEnd: 0 })
    editorState.history.redo = [{ text: 'next', start: 2, end: 2 }]
    redo()
    expect(dom.editor.value).toBe('next')
    expect(syncEditor).toHaveBeenCalled()
    expect(editorState.history.undo).toEqual([{ text: 'current', start: 0, end: 0 }])
  })

  it('redo 栈为空时直接返回', () => {
    redo()
    expect(syncEditor).not.toHaveBeenCalled()
  })
})

describe('useEditor 键盘门面', () => {
  it('Ctrl/Cmd+Shift+Z 触发重做并阻止默认行为', () => {
    const e = { key: 'z', ctrlKey: true, shiftKey: true, altKey: false, metaKey: false, preventDefault: vi.fn() }
    handleKeydown(e)
    expect(e.preventDefault).toHaveBeenCalled()
    expect(editorKeydown).not.toHaveBeenCalled()
  })

  it('Ctrl/Cmd+Enter 循环切换视图模式', () => {
    const e = { key: 'Enter', ctrlKey: true, shiftKey: false, altKey: false, metaKey: false, preventDefault: vi.fn() }
    handleKeydown(e)
    expect(store.mode).toBe('editor')
    expect(saveSession).toHaveBeenCalled()
    handleKeydown({ ...e, key: 'Enter' })
    expect(store.mode).toBe('preview')
    handleKeydown({ ...e, key: 'Enter' })
    expect(store.mode).toBe('split')
  })

  it('Ctrl/Cmd+\\ 切换侧栏', () => {
    const e = { key: '\\', ctrlKey: true, shiftKey: false, altKey: false, metaKey: false, preventDefault: vi.fn() }
    handleKeydown(e)
    expect(store.sidebar).toBe(false)
    expect(e.preventDefault).toHaveBeenCalled()
  })

  it('其他按键委托给编辑器适配层', () => {
    const e = { key: 'b', ctrlKey: true, shiftKey: false, altKey: false, metaKey: false, preventDefault: vi.fn() }
    handleKeydown(e)
    expect(editorKeydown).toHaveBeenCalledWith(e)
  })
})

describe('useEditor 命令入口', () => {
  it('search 命令打开搜索面板', () => {
    execCommand('search')
    expect(openSearch).toHaveBeenCalled()
  })

  it('undo/redo 命令进入对应历史操作', () => {
    dom.editor = textareaMock({ value: 'v', selectionStart: 0, selectionEnd: 0 })
    editorState.history.undo = [{ text: 'u', start: 0, end: 0 }]
    execCommand('undo')
    expect(dom.editor.value).toBe('u')

    editorState.history.redo = [{ text: 'r', start: 0, end: 0 }]
    execCommand('redo')
    expect(dom.editor.value).toBe('r')
  })

  it('其他命令委托 runCommand', () => {
    execCommand('bold')
    expect(runCommand).toHaveBeenCalledWith('bold')
  })
})

describe('useEditor toggleSidebar', () => {
  it('切换侧栏状态并持久化', () => {
    store.sidebar = true
    toggleSidebar()
    expect(store.sidebar).toBe(false)
    expect(saveSession).toHaveBeenCalled()
  })
})
